"""Tests for the read-only household websocket commands."""

import asyncio
from collections.abc import Callable
import json
from pathlib import Path
from typing import Any
from unittest.mock import Mock

from freezegun.api import FrozenDateTimeFactory
import pytest
from pytest_homeassistant.common import MockConfigEntry, MockUser, async_fire_time_changed_exact
from pytest_homeassistant.typing import WebSocketGenerator

from custom_components.load_shedder.const import DOMAIN, SIGNAL_SITES_CHANGED
from custom_components.load_shedder.utils import websocket as ws_module
from homeassistant.core import HomeAssistant
from homeassistant.helpers.dispatcher import async_dispatcher_send
from homeassistant.loader import async_get_integration
from homeassistant.util import dt as dt_util

from .site_builders import ENTRY_ID, capped_grid, entry, load, setup, tier, yield_loop  # noqa: TID251 - shared test builders


@pytest.fixture(autouse=True)
def _enable_all_entities(entity_registry_enabled_by_default: None) -> None:
    """Enable the disabled-by-default entities."""


async def _tick(hass: HomeAssistant, freezer: FrozenDateTimeFactory, seconds: float) -> None:
    """Move the clock and fire the timers due at exactly that time."""
    freezer.tick(seconds)
    async_fire_time_changed_exact(hass, dt_util.utcnow())
    await yield_loop()


async def _site(hass: HomeAssistant) -> Any:
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("switch.l1", "on")
    return await setup(hass, entry([capped_grid(), tier(), load("l1", name="Fridge")]))


async def test_status_available_to_non_admin(
    hass: HomeAssistant,
    hass_ws_client: WebSocketGenerator,
    hass_read_only_access_token: str,
    hass_read_only_user: MockUser,
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """A non-admin user gets the status and the version."""
    build_manifest = tmp_path / "build-manifest.json"
    build_manifest.write_text(json.dumps({"card": "card.js", "panel": "panel.js", "build": "abc123"}))
    monkeypatch.setattr(ws_module, "BUILD_MANIFEST_PATH", build_manifest)
    await _site(hass)
    assert not hass_read_only_user.is_admin
    client = await hass_ws_client(hass, hass_read_only_access_token)

    await client.send_json_auto_id({"type": "load_shedder/status"})
    status = await client.receive_json()
    await client.send_json_auto_id({"type": "load_shedder/version"})
    version = await client.receive_json()

    assert status["success"]
    integration = await async_get_integration(hass, DOMAIN)
    assert status["result"]["version"] == str(integration.version)
    assert [site["entry_id"] for site in status["result"]["sites"]] == [ENTRY_ID]
    assert [item["id"] for item in status["result"]["sites"][0]["loads"]] == ["l1"]
    assert version["success"]
    assert version["result"] == {"version": str(integration.version), "build": "abc123"}


async def test_version_build_is_empty_without_a_build(
    hass: HomeAssistant, hass_ws_client: WebSocketGenerator, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """No usable build is registered, so the build id is empty."""
    monkeypatch.setattr(ws_module, "BUILD_MANIFEST_PATH", tmp_path / "missing.json")
    await _site(hass)
    client = await hass_ws_client(hass)

    await client.send_json_auto_id({"type": "load_shedder/version"})
    missing = await client.receive_json()

    assert missing["result"]["build"] == ""


async def test_version_build_is_the_one_registered_at_startup(
    hass: HomeAssistant, hass_ws_client: WebSocketGenerator, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """A build that changes on disk after setup (an update before a restart) does not change the reported id."""
    manifest = tmp_path / "build-manifest.json"
    manifest.write_text(json.dumps({"card": "card.js", "panel": "panel.js", "build": "old"}))
    monkeypatch.setattr(ws_module, "BUILD_MANIFEST_PATH", manifest)
    await _site(hass)
    manifest.write_text(json.dumps({"card": "card2.js", "panel": "panel2.js", "build": "new"}))
    client = await hass_ws_client(hass)

    await client.send_json_auto_id({"type": "load_shedder/version"})
    version = await client.receive_json()

    assert version["result"]["build"] == "old"


async def test_unknown_entry_id_errors(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """An entry id that does not exist is not_found, for the status and the subscription."""
    await _site(hass)
    client = await hass_ws_client(hass)

    await client.send_json_auto_id({"type": "load_shedder/status", "entry_id": "nope"})
    status = await client.receive_json()
    await client.send_json_auto_id({"type": "load_shedder/subscribe_status", "entry_id": "nope"})
    subscribe = await client.receive_json()

    assert status["error"]["code"] == "not_found"
    assert subscribe["error"]["code"] == "not_found"


async def test_site_filter(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """With two sites, entry_id narrows the result to the one named; without it both are listed."""
    await _site(hass)
    second = MockConfigEntry(
        domain=DOMAIN,
        entry_id="02SECOND",
        title="Cabin",
        data={"name": "Cabin", "monitor_only": False},
        subentries_data=[capped_grid(), tier(), load("l1", name="Heater")],
    )
    await setup(hass, second)
    client = await hass_ws_client(hass)

    await client.send_json_auto_id({"type": "load_shedder/status", "entry_id": "02SECOND"})
    one = await client.receive_json()
    await client.send_json_auto_id({"type": "load_shedder/status"})
    both = await client.receive_json()

    assert [site["entry_id"] for site in one["result"]["sites"]] == ["02SECOND"]
    assert sorted(site["entry_id"] for site in both["result"]["sites"]) == [ENTRY_ID, "02SECOND"]


async def test_subscribe_status_pushes_updates(
    hass: HomeAssistant,
    hass_ws_client: WebSocketGenerator,
    freezer: FrozenDateTimeFactory,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """The first event is the payload; two quick updates give one more event, and not before a second has passed."""
    builds = Mock(wraps=ws_module.build_status)
    monkeypatch.setattr(ws_module, "build_status", builds)
    coordinator = await _site(hass)
    client = await hass_ws_client(hass)

    await client.send_json({"id": 10, "type": "load_shedder/subscribe_status"})
    reply = await client.receive_json()
    first = await client.receive_json()
    assert reply["success"]
    assert first["type"] == "event"
    assert first["event"]["sites"][0]["loads"][0]["state"] == "on"
    assert builds.call_count == 1

    await coordinator.async_set_override("l1", "keep_off", 30, None)
    await coordinator.async_set_pause(15)
    await _tick(hass, freezer, 1.0)  # the coordinator's own refresh runs and opens the push window
    assert builds.call_count == 1
    await _tick(hass, freezer, 0.99)
    assert builds.call_count == 1  # still inside the window
    await _tick(hass, freezer, 0.01)  # the window closes exactly one second after it opened

    second = await client.receive_json()
    assert second["id"] == 10
    assert second["event"]["sites"][0]["paused_until"] is not None
    assert second["event"]["sites"][0]["loads"][0]["override_mode"] == "keep_off"
    assert builds.call_count == 2  # the two updates made one event


async def test_unsubscribe_stops_the_feed(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """Closing the subscription removes the coordinator listener."""
    coordinator = await _site(hass)
    client = await hass_ws_client(hass)
    before = len(coordinator._listeners)  # noqa: SLF001

    await client.send_json({"id": 10, "type": "load_shedder/subscribe_status"})
    await client.receive_json()
    await client.receive_json()
    assert len(coordinator._listeners) == before + 1  # noqa: SLF001
    await client.send_json({"id": 11, "type": "unsubscribe_events", "subscription": 10})
    result = await client.receive_json()

    assert result["success"]
    assert len(coordinator._listeners) == before  # noqa: SLF001


async def _receive_until(
    client: Any, wanted: Callable[[dict[str, Any]], bool], max_messages: int = 4
) -> dict[str, Any]:
    """
    Read messages until one is wanted; a debounced trailing push may or may not come before it.

    A reload sends the site-changed signal twice and the new coordinator refreshes once, so one or two pushes of the
    same unpaused state arrive, depending on how the debounce window falls. They carry no news; skip them.
    """
    seen = []
    for _ in range(max_messages):
        message = await client.receive_json()
        seen.append(message)
        if wanted(message):
            return message
    pytest.fail(f"no wanted message among {seen}")


async def test_subscription_follows_an_entry_reload(
    hass: HomeAssistant, hass_ws_client: WebSocketGenerator, freezer: FrozenDateTimeFactory
) -> None:
    """After a reload the feed pushes from the new coordinator, and unsubscribe leaves no listener behind."""
    old = await _site(hass)
    config_entry = hass.config_entries.async_get_entry(ENTRY_ID)
    assert config_entry is not None
    client = await hass_ws_client(hass)
    await client.send_json({"id": 10, "type": "load_shedder/subscribe_status"})
    await client.receive_json()
    await client.receive_json()

    assert await hass.config_entries.async_reload(ENTRY_ID)
    new = config_entry.runtime_data.coordinator
    assert new is not old
    for _ in range(3):
        await _tick(hass, freezer, 1.0)
    pushed = await _receive_until(client, lambda m: m["id"] == 10 and "event" in m)
    assert pushed["event"]["sites"][0]["entry_id"] == ENTRY_ID

    await new.async_set_pause(15)
    for _ in range(4):
        await _tick(hass, freezer, 1.0)
    updated = await _receive_until(
        client, lambda m: m["id"] == 10 and m["event"]["sites"][0]["paused_until"] is not None
    )
    assert updated["event"]["sites"][0]["paused_until"] is not None

    subscribed = len(new._listeners)  # noqa: SLF001
    await client.send_json({"id": 11, "type": "unsubscribe_events", "subscription": 10})
    assert (await _receive_until(client, lambda m: m["id"] == 11))["success"]
    assert len(new._listeners) == subscribed - 1  # noqa: SLF001
    assert not old._listeners  # noqa: SLF001


def _followers(hass: HomeAssistant) -> int:
    """How many dispatcher listeners follow the site-changed signal."""
    return len(hass.data.get("dispatcher", {}).get(SIGNAL_SITES_CHANGED, {}))


def _second_site(hass: HomeAssistant) -> MockConfigEntry:
    second = MockConfigEntry(
        domain=DOMAIN,
        entry_id="02SECOND",
        title="Cabin",
        data={"name": "Cabin", "monitor_only": False},
        subentries_data=[capped_grid(), tier(), load("l1", name="Heater")],
    )
    second.add_to_hass(hass)
    return second


async def test_a_filtered_subscription_ignores_another_entry(
    hass: HomeAssistant,
    hass_ws_client: WebSocketGenerator,
    freezer: FrozenDateTimeFactory,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """A subscription to one site does not push when another site is set up or unloaded."""
    builds = Mock(wraps=ws_module.build_status)
    monkeypatch.setattr(ws_module, "build_status", builds)
    await _site(hass)
    client = await hass_ws_client(hass)
    await client.send_json({"id": 10, "type": "load_shedder/subscribe_status", "entry_id": ENTRY_ID})
    await client.receive_json()
    await client.receive_json()
    assert builds.call_count == 1

    second = _second_site(hass)
    assert await hass.config_entries.async_setup(second.entry_id)
    assert await hass.config_entries.async_unload(second.entry_id)
    await _tick(hass, freezer, 1.0)

    assert builds.call_count == 1

    async_dispatcher_send(hass, SIGNAL_SITES_CHANGED, ENTRY_ID)
    await _tick(hass, freezer, 1.0)

    assert builds.call_count == 2


async def test_an_unfiltered_subscription_follows_every_entry(
    hass: HomeAssistant,
    hass_ws_client: WebSocketGenerator,
    freezer: FrozenDateTimeFactory,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Without a filter a new site is pushed."""
    builds = Mock(wraps=ws_module.build_status)
    monkeypatch.setattr(ws_module, "build_status", builds)
    await _site(hass)
    client = await hass_ws_client(hass)
    await client.send_json({"id": 10, "type": "load_shedder/subscribe_status"})
    await client.receive_json()
    await client.receive_json()

    second = _second_site(hass)
    assert await hass.config_entries.async_setup(second.entry_id)
    for _ in range(3):
        await _tick(hass, freezer, 1.0)

    pushed = await _receive_until(client, lambda m: len(m["event"]["sites"]) == 2)
    assert sorted(site["entry_id"] for site in pushed["event"]["sites"]) == [ENTRY_ID, "02SECOND"]


async def test_a_subscription_ends_when_its_entry_is_removed(
    hass: HomeAssistant,
    hass_ws_client: WebSocketGenerator,
    freezer: FrozenDateTimeFactory,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """After the removal one last event has no sites, then nothing is pushed and nothing stays attached."""
    await _site(hass)
    second = _second_site(hass)
    assert await hass.config_entries.async_setup(second.entry_id)
    client = await hass_ws_client(hass)
    followers = _followers(hass)
    await client.send_json({"id": 10, "type": "load_shedder/subscribe_status", "entry_id": "02SECOND"})
    await client.receive_json()
    first = await client.receive_json()
    assert [site["entry_id"] for site in first["event"]["sites"]] == ["02SECOND"]
    assert _followers(hass) == followers + 1
    assert await hass.config_entries.async_remove("02SECOND")
    builds = Mock(wraps=ws_module.build_status)
    monkeypatch.setattr(ws_module, "build_status", builds)

    for _ in range(3):
        await _tick(hass, freezer, 1.0)

    last = await client.receive_json()
    assert last["id"] == 10
    assert last["event"]["sites"] == []
    assert builds.call_count == 0
    assert _followers(hass) == followers  # the dispatcher listener is released

    async_dispatcher_send(hass, SIGNAL_SITES_CHANGED, "02SECOND")  # a stopped subscription no longer listens
    for _ in range(3):
        await _tick(hass, freezer, 1.0)
    await client.send_json({"id": 11, "type": "unsubscribe_events", "subscription": 10})
    result = await client.receive_json()
    assert result["id"] == 11
    assert result["success"]
    assert builds.call_count == 0


async def test_unsubscribing_during_the_version_lookup_leaves_nothing_attached(
    hass: HomeAssistant, hass_ws_client: WebSocketGenerator, monkeypatch: pytest.MonkeyPatch
) -> None:
    """A client that unsubscribes while the subscription still looks up the version gets no listener re-attached."""
    coordinator = await _site(hass)
    client = await hass_ws_client(hass)
    listeners = len(coordinator._listeners)  # noqa: SLF001
    followers = _followers(hass)
    gate = asyncio.Event()
    real_version = ws_module._version  # noqa: SLF001

    async def slow_version(hass_: HomeAssistant) -> str:
        await gate.wait()
        return await real_version(hass_)

    monkeypatch.setattr(ws_module, "_version", slow_version)
    await client.send_json({"id": 10, "type": "load_shedder/subscribe_status"})
    await client.send_json({"id": 11, "type": "unsubscribe_events", "subscription": 10})
    assert (await client.receive_json())["success"]

    gate.set()
    await client.receive_json()  # the result of the subscription
    for _ in range(5):
        await yield_loop()

    assert len(coordinator._listeners) == listeners  # noqa: SLF001
    assert _followers(hass) == followers
