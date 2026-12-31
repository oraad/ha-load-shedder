"""Tests for the admin-only websocket commands: sites, overview and trace feeds, export."""

from typing import Any

from freezegun.api import FrozenDateTimeFactory
import pytest
from pytest_homeassistant.common import MockConfigEntry, MockUser, async_fire_time_changed_exact, async_mock_service
from pytest_homeassistant.typing import WebSocketGenerator

from custom_components.load_shedder.config_flow_handler.site_save import revision_of
from custom_components.load_shedder.const import DOMAIN, SIGNAL_SITES_CHANGED
from custom_components.load_shedder.coordinator import LoadShedderCoordinator
from custom_components.load_shedder.utils.admin_feed import build_export
from homeassistant.core import HomeAssistant
from homeassistant.helpers.dispatcher import async_dispatcher_send
from homeassistant.util import dt as dt_util

from .site_builders import ENTRY_ID, advance, capped_grid, entry, load, setup, tier_at, yield_loop  # noqa: TID251 - shared test builders


@pytest.fixture(autouse=True)
def _enable_all_entities(entity_registry_enabled_by_default: None) -> None:
    """Enable the disabled-by-default entities."""


async def _tick(hass: HomeAssistant, freezer: FrozenDateTimeFactory, seconds: float) -> None:
    """Move the clock and fire the timers due at exactly that time."""
    freezer.tick(seconds)
    async_fire_time_changed_exact(hass, dt_util.utcnow())
    await yield_loop()


async def _ticks(hass: HomeAssistant, freezer: FrozenDateTimeFactory, count: int = 4) -> None:
    for _ in range(count):
        await _tick(hass, freezer, 1.0)


async def _site(hass: HomeAssistant) -> LoadShedderCoordinator:
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("sensor.grid_w", 1200, {"unit_of_measurement": "W"})
    hass.states.async_set("switch.l1", "on")
    async_mock_service(hass, "switch", "turn_off")
    return await setup(
        hass, entry([capped_grid(), tier_at("t1", 1, ("grid",)), load("l1", name="Fridge", tier_id="t1")])
    )


def _followers(hass: HomeAssistant) -> int:
    return len(hass.data.get("dispatcher", {}).get(SIGNAL_SITES_CHANGED, {}))


def _second_site(hass: HomeAssistant) -> MockConfigEntry:
    second = MockConfigEntry(
        domain=DOMAIN,
        entry_id="02SECOND",
        title="Cabin",
        data={"name": "Cabin", "monitor_only": False},
        subentries_data=[capped_grid(), tier_at("t1", 1, ("grid",)), load("l1", name="Heater")],
    )
    second.add_to_hass(hass)
    return second


async def _receive_until(client: Any, wanted: Any, max_messages: int = 6) -> dict[str, Any]:
    """Read messages until one is wanted; debounced pushes without news may come first."""
    seen = []
    for _ in range(max_messages):
        message = await client.receive_json()
        seen.append(message)
        if wanted(message):
            return message
    pytest.fail(f"no wanted message among {seen}")


async def _subscribe(client: Any, kind: str, entry_id: str = ENTRY_ID, sub_id: int = 10) -> dict[str, Any]:
    await client.send_json({"id": sub_id, "type": f"load_shedder/admin/{kind}", "entry_id": entry_id})
    reply = await client.receive_json()
    assert reply["success"], reply
    first = await client.receive_json()
    assert first["type"] == "event"
    return first["event"]


@pytest.mark.parametrize(
    ("command", "extra"),
    [
        ("sites", {}),
        ("subscribe_overview", {"entry_id": ENTRY_ID}),
        ("subscribe_trace", {"entry_id": ENTRY_ID}),
        ("export", {"entry_id": ENTRY_ID}),
    ],
)
async def test_admin_commands_refuse_non_admin(
    hass: HomeAssistant,
    hass_ws_client: WebSocketGenerator,
    hass_read_only_access_token: str,
    hass_read_only_user: MockUser,
    command: str,
    extra: dict[str, Any],
) -> None:
    """A non-admin user is refused every admin command."""
    await _site(hass)
    assert not hass_read_only_user.is_admin
    client = await hass_ws_client(hass, hass_read_only_access_token)

    await client.send_json_auto_id({"type": f"load_shedder/admin/{command}", **extra})
    reply = await client.receive_json()

    assert not reply["success"]
    assert reply["error"]["code"] == "unauthorized"


async def test_sites_lists_loaded_entries(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """Loaded sites are listed by name; an entry that is not loaded is left out."""
    await _site(hass)
    second = _second_site(hass)
    assert await hass.config_entries.async_setup(second.entry_id)
    third = MockConfigEntry(domain=DOMAIN, entry_id="03NOTLOADED", title="Aaa", data={"name": "Aaa"})
    third.add_to_hass(hass)
    client = await hass_ws_client(hass)

    await client.send_json_auto_id({"type": "load_shedder/admin/sites"})
    reply = await client.receive_json()

    assert reply["result"] == {
        "sites": [{"entry_id": "02SECOND", "name": "Cabin"}, {"entry_id": ENTRY_ID, "name": "Home"}]
    }


async def test_sites_use_the_site_name_like_the_overview(
    hass: HomeAssistant, hass_ws_client: WebSocketGenerator
) -> None:
    """The site list names a site as the overview does: the site's own name, not the entry title."""
    await _site(hass)
    second = _second_site(hass)
    hass.config_entries.async_update_entry(second, title="Renamed entry title")
    assert await hass.config_entries.async_setup(second.entry_id)
    client = await hass_ws_client(hass)

    await client.send_json_auto_id({"type": "load_shedder/admin/sites"})
    sites = (await client.receive_json())["result"]["sites"]
    overview = await _subscribe(client, "subscribe_overview", "02SECOND")

    assert {"entry_id": "02SECOND", "name": "Cabin"} in sites
    assert overview["name"] == "Cabin"


async def test_unknown_entry_not_found(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """An unknown or not loaded entry id is not_found for every entry command."""
    await _site(hass)
    MockConfigEntry(domain=DOMAIN, entry_id="03NOTLOADED", title="Aaa", data={"name": "Aaa"}).add_to_hass(hass)
    client = await hass_ws_client(hass)

    for entry_id in ("nope", "03NOTLOADED"):
        for command in ("subscribe_overview", "subscribe_trace", "export"):
            await client.send_json_auto_id({"type": f"load_shedder/admin/{command}", "entry_id": entry_id})
            reply = await client.receive_json()
            assert reply["error"]["code"] == "not_found", (entry_id, command)


async def test_export_returns_document(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """The export command returns the export document of the entry."""
    await _site(hass)
    config_entry = hass.config_entries.async_get_entry(ENTRY_ID)
    assert config_entry is not None
    client = await hass_ws_client(hass)

    await client.send_json_auto_id({"type": "load_shedder/admin/export", "entry_id": ENTRY_ID})
    reply = await client.receive_json()

    assert reply["success"]
    assert reply["result"] == await build_export(hass, config_entry) | {"exported_at": reply["result"]["exported_at"]}
    assert {item["subentry_type"] for item in reply["result"]["subentries"]} >= {"load"}


async def test_overview_pushes_after_update(
    hass: HomeAssistant, hass_ws_client: WebSocketGenerator, freezer: FrozenDateTimeFactory
) -> None:
    """The first event is the overview; an update gives another one, a second after it opened the window."""
    coordinator = await _site(hass)
    client = await hass_ws_client(hass)

    first = await _subscribe(client, "subscribe_overview")
    assert first["entry_id"] == ENTRY_ID
    assert first["paused_until"] is None

    await coordinator.async_set_pause(15)
    await _tick(hass, freezer, 1.0)
    await _tick(hass, freezer, 1.0)
    second = await _receive_until(client, lambda m: m["event"].get("paused_until") is not None)

    assert second["id"] == 10
    assert second["event"]["paused_until"] is not None


async def test_overview_event_carries_revision(
    hass: HomeAssistant, hass_ws_client: WebSocketGenerator, freezer: FrozenDateTimeFactory
) -> None:
    """Each overview event names the stored revision of the site; an edit of the site changes it."""
    await _site(hass)
    config_entry = hass.config_entries.async_get_entry(ENTRY_ID)
    assert config_entry is not None
    client = await hass_ws_client(hass)

    first = await _subscribe(client, "subscribe_overview")
    assert first["revision"] == revision_of(config_entry)
    before = first["revision"]

    hass.config_entries.async_update_subentry(
        config_entry, config_entry.subentries["t1"], data={**config_entry.subentries["t1"].data, "name": "Renamed"}
    )
    await yield_loop()
    await _ticks(hass, freezer)
    changed = await _receive_until(client, lambda m: m["id"] == 10 and m["event"].get("revision") != before)

    assert changed["event"]["revision"] == revision_of(config_entry)


async def test_overview_follows_reload(
    hass: HomeAssistant, hass_ws_client: WebSocketGenerator, freezer: FrozenDateTimeFactory
) -> None:
    """Toggling monitor-only reloads the entry; the same subscription then carries the new value."""
    old = await _site(hass)
    config_entry = hass.config_entries.async_get_entry(ENTRY_ID)
    assert config_entry is not None
    client = await hass_ws_client(hass)
    first = await _subscribe(client, "subscribe_overview")
    assert first["monitor_only"] is False

    await hass.services.async_call(
        DOMAIN, "set_monitor_only", {"config_entry_id": ENTRY_ID, "enabled": True}, blocking=True
    )
    await yield_loop()
    await _ticks(hass, freezer)
    changed = await _receive_until(client, lambda m: m["id"] == 10 and m["event"]["monitor_only"] is True)

    assert changed["event"]["monitor_only"] is True
    new = config_entry.runtime_data.coordinator
    assert new is not old
    assert not old._listeners  # noqa: SLF001
    subscribed = len(new._listeners)  # noqa: SLF001
    await client.send_json({"id": 11, "type": "unsubscribe_events", "subscription": 10})
    assert (await _receive_until(client, lambda m: m["id"] == 11))["success"]
    assert len(new._listeners) == subscribed - 1  # noqa: SLF001


async def test_overview_ends_when_entry_removed(
    hass: HomeAssistant, hass_ws_client: WebSocketGenerator, freezer: FrozenDateTimeFactory
) -> None:
    """After the removal the last event says so, then nothing more is pushed and nothing stays attached."""
    await _site(hass)
    second = _second_site(hass)
    assert await hass.config_entries.async_setup(second.entry_id)
    client = await hass_ws_client(hass)
    followers = _followers(hass)
    await _subscribe(client, "subscribe_overview", "02SECOND")
    assert _followers(hass) == followers + 1
    assert await hass.config_entries.async_remove("02SECOND")

    await _ticks(hass, freezer)

    last = await _receive_until(client, lambda m: m["id"] == 10 and m["event"].get("removed"))
    assert last["event"] == {"removed": True}
    assert _followers(hass) == followers
    async_dispatcher_send(hass, SIGNAL_SITES_CHANGED, "02SECOND")
    await _ticks(hass, freezer)
    await client.send_json({"id": 11, "type": "unsubscribe_events", "subscription": 10})
    result = await client.receive_json()
    assert result["id"] == 11
    assert result["success"]


async def test_trace_sends_only_new_records(
    hass: HomeAssistant, hass_ws_client: WebSocketGenerator, freezer: FrozenDateTimeFactory
) -> None:
    """The first event is the whole log; later events carry only the records newer than the last one sent."""
    coordinator = await _site(hass)
    hass.states.async_set("sensor.grid_w", 1300, {"unit_of_measurement": "W"})
    await advance(hass, freezer, 1.5)
    assert coordinator.engine.recent_decisions()
    client = await hass_ws_client(hass)

    first = await _subscribe(client, "subscribe_trace")
    seqs = [item["seq"] for item in first["records"]]
    assert seqs
    assert first["reset"] is True

    template = dict(coordinator.engine.recent_decisions()[-1])
    coordinator.engine._decisions.append({**template, "seq": seqs[-1] + 1})  # noqa: SLF001
    await coordinator.async_request_refresh()
    await _ticks(hass, freezer)
    second = await _receive_until(client, lambda m: m["id"] == 10 and m["event"]["records"])

    assert [item["seq"] for item in second["event"]["records"]] == [seqs[-1] + 1]
    assert "reset" not in second["event"]


async def _trace_after_reload(
    hass: HomeAssistant, hass_ws_client: WebSocketGenerator, freezer: FrozenDateTimeFactory, *, restart_log: bool
) -> tuple[dict[str, Any], int]:
    coordinator = await _site(hass)
    hass.states.async_set("sensor.grid_w", 1300, {"unit_of_measurement": "W"})
    await advance(hass, freezer, 1.5)
    template = dict(coordinator.engine.recent_decisions()[-1])
    coordinator.engine._decisions.append({**template, "seq": 10})  # noqa: SLF001
    client = await hass_ws_client(hass)
    first = await _subscribe(client, "subscribe_trace")
    cursor = first["records"][-1]["seq"]
    assert cursor == 10
    config_entry = hass.config_entries.async_get_entry(ENTRY_ID)
    assert config_entry is not None

    assert await hass.config_entries.async_reload(ENTRY_ID)
    new = config_entry.runtime_data.coordinator
    assert new is not coordinator
    if restart_log:
        new.engine._decisions.clear()  # noqa: SLF001
        new.engine._decisions.append({**template, "seq": 1})  # noqa: SLF001
        new.engine._next_seq = 2  # noqa: SLF001
    else:
        new.engine._decisions.append({**template, "seq": 11})  # noqa: SLF001
    await _ticks(hass, freezer)
    pushed = await _receive_until(client, lambda m: m["id"] == 10 and m["event"]["records"])
    return pushed["event"], cursor


async def test_trace_follows_reload(
    hass: HomeAssistant, hass_ws_client: WebSocketGenerator, freezer: FrozenDateTimeFactory
) -> None:
    """After a reload the cursor is kept: only the records newer than it are sent."""
    event, cursor = await _trace_after_reload(hass, hass_ws_client, freezer, restart_log=False)

    seqs = [item["seq"] for item in event["records"]]
    assert 11 in seqs
    assert min(seqs) > cursor
    assert "reset" not in event


async def test_trace_resets_when_the_log_restarted(
    hass: HomeAssistant, hass_ws_client: WebSocketGenerator, freezer: FrozenDateTimeFactory
) -> None:
    """A reload whose log restarted below the cursor sends the whole log again, marked as a reset."""
    event, cursor = await _trace_after_reload(hass, hass_ws_client, freezer, restart_log=True)

    assert event["reset"] is True
    seqs = [item["seq"] for item in event["records"]]
    assert seqs[0] == 1
    assert max(seqs) < cursor


async def test_trace_ends_when_entry_removed(
    hass: HomeAssistant, hass_ws_client: WebSocketGenerator, freezer: FrozenDateTimeFactory
) -> None:
    """A removed entry ends the trace subscription with one last event."""
    await _site(hass)
    second = _second_site(hass)
    assert await hass.config_entries.async_setup(second.entry_id)
    client = await hass_ws_client(hass)
    followers = _followers(hass)
    await _subscribe(client, "subscribe_trace", "02SECOND")
    assert await hass.config_entries.async_remove("02SECOND")

    await _ticks(hass, freezer)

    last = await _receive_until(client, lambda m: m["id"] == 10 and m["event"].get("removed"))
    assert last["event"] == {"records": [], "removed": True}
    assert _followers(hass) == followers


async def test_unsubscribe_detaches_listeners(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """Closing either subscription removes the coordinator listener and the dispatcher follower."""
    coordinator = await _site(hass)
    client = await hass_ws_client(hass)
    listeners = len(coordinator._listeners)  # noqa: SLF001
    followers = _followers(hass)

    await _subscribe(client, "subscribe_overview", sub_id=10)
    await _subscribe(client, "subscribe_trace", sub_id=11)
    assert len(coordinator._listeners) == listeners + 2  # noqa: SLF001
    assert _followers(hass) == followers + 2
    for subscription, request in ((10, 12), (11, 13)):
        await client.send_json({"id": request, "type": "unsubscribe_events", "subscription": subscription})
        assert (await _receive_until(client, lambda m, request=request: m["id"] == request))["success"]

    assert len(coordinator._listeners) == listeners  # noqa: SLF001
    assert _followers(hass) == followers
