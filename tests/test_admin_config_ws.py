"""Tests for the administrator configuration websocket commands."""

from datetime import timedelta
from typing import Any
from unittest.mock import AsyncMock, patch

from freezegun.api import FrozenDateTimeFactory
import pytest
from pytest_homeassistant.common import MockConfigEntry, MockUser, async_fire_time_changed_exact
from pytest_homeassistant.typing import WebSocketGenerator

from custom_components.load_shedder import RELOAD_DEBOUNCE_S
from custom_components.load_shedder.config_flow_handler import live
from custom_components.load_shedder.config_flow_handler.site_save import revision_of, snapshot_entry
from custom_components.load_shedder.config_flow_handler.validators.load import LOAD_DOMAINS
from custom_components.load_shedder.config_flow_handler.validators.source import SourceInvalid
from custom_components.load_shedder.const import DOMAIN
from custom_components.load_shedder.data import nominal_voltage_for_country
from custom_components.load_shedder.utils.admin_feed import build_export
from homeassistant.core import HomeAssistant
from homeassistant.helpers import device_registry as dr, entity_registry as er
from homeassistant.util import dt as dt_util

from .flow_helpers import subentry_data  # noqa: TID251 - shared test builders
from .site_builders import ENTRY_ID, capped_grid, entry, group, load, setup, source, tier_at  # noqa: TID251 - shared test builders

# Every configuration command: (name after load_shedder/admin/, a valid message body).
ADMIN_COMMANDS: list[tuple[str, dict[str, Any]]] = [
    ("config/get", {"entry_id": ENTRY_ID}),
    ("config/validate", {"entry_id": ENTRY_ID, "changes": {"items": []}}),
    ("config/save", {"entry_id": ENTRY_ID, "changes": {"items": []}, "base_revision": "x"}),
    ("config/import", {"entry_id": ENTRY_ID, "document": {}, "dry_run": True}),
    ("config/suggest_load", {"entry_id": ENTRY_ID, "entity_id": "switch.x"}),
    ("config/suggest_source", {"entry_id": ENTRY_ID, "kind": "grid"}),
    ("config/suggest_inverter", {"entry_id": ENTRY_ID, "entity_ids": []}),
    (
        "config/infer_source",
        {"entry_id": ENTRY_ID, "kind": "grid", "name": "Grid", "entity_ids": [], "source_id": "S1"},
    ),
    (
        "config/infer_group",
        {"entry_id": ENTRY_ID, "members": [{"id": "grid1", "kind": "grid"}]},
    ),
    ("live_values", {"entities": [{"entity_id": "sensor.grid_w"}]}),
]


@pytest.fixture(autouse=True)
def _enable_all_entities(entity_registry_enabled_by_default: None) -> None:
    """Enable the disabled-by-default entities."""


async def _site(hass: HomeAssistant) -> MockConfigEntry:
    config_entry = entry([capped_grid(), tier_at("t1", 1, ("grid",)), load("l1", name="Fridge", tier_id="t1")])
    await setup(hass, config_entry)
    return config_entry


@pytest.mark.parametrize(("command", "extra"), ADMIN_COMMANDS)
async def test_admin_config_commands_refuse_non_admin(
    hass: HomeAssistant,
    hass_ws_client: WebSocketGenerator,
    hass_read_only_access_token: str,
    hass_read_only_user: MockUser,
    command: str,
    extra: dict[str, Any],
) -> None:
    """A non-admin user is refused every configuration command."""
    await _site(hass)
    assert not hass_read_only_user.is_admin
    client = await hass_ws_client(hass, hass_read_only_access_token)

    await client.send_json_auto_id({"type": f"load_shedder/admin/{command}", **extra})
    reply = await client.receive_json()

    assert not reply["success"]
    assert reply["error"]["code"] == "unauthorized"


async def test_config_get_returns_stored_site(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """The document holds the stored data of each subentry, by type and id, and the revision."""
    config_entry = await _site(hass)
    client = await hass_ws_client(hass)

    await client.send_json_auto_id({"type": "load_shedder/admin/config/get", "entry_id": ENTRY_ID})
    reply = await client.receive_json()

    assert reply["success"], reply
    result = reply["result"]
    assert result["sources"] == {"grid": dict(config_entry.subentries["grid"].data)}
    assert result["tiers"]["t1"]["level"] == 1
    assert result["input_groups"] == {}
    assert set(result["loads"]) == {"l1"}
    assert result["revision"] == revision_of(config_entry)
    assert result["name"] == config_entry.data["name"]


async def test_config_get_name_falls_back_to_title(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """A site without a stored name is named by the entry title, as the site list does."""
    config_entry = await _site(hass)
    hass.config_entries.async_update_entry(config_entry, data={"monitor_only": False})
    client = await hass_ws_client(hass)

    await client.send_json_auto_id({"type": "load_shedder/admin/config/get", "entry_id": ENTRY_ID})
    reply = await client.receive_json()

    assert reply["result"]["name"] == config_entry.title


async def _get(client: Any) -> dict[str, Any]:
    await client.send_json_auto_id({"type": "load_shedder/admin/config/get", "entry_id": ENTRY_ID})
    reply = await client.receive_json()
    assert reply["success"], reply
    return reply["result"]


async def test_config_get_has_context(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """The document carries the server facts the editors need, and the country sets the default voltage."""
    hass.config.country = None
    await _site(hass)
    client = await hass_ws_client(hass)

    assert (await _get(client))["context"] == {
        "nominal_v_default": 230,
        "has_battery": False,
        "has_solar": False,
        "band_unit": None,
        "presets": {"conservative": [25, 40], "balanced": [35, 50], "aggressive": [45, 60]},
        "status_values": ["connected", "running", "starting", "off"],
        "tier_sources": [{"id": "grid", "name": "Grid"}],
        "tier_default_sources": ["grid"],
        "load_domains": [*LOAD_DOMAINS],
    }

    hass.config.country = "US"
    assert (await _get(client))["context"]["nominal_v_default"] == nominal_voltage_for_country("US")


@pytest.mark.parametrize(
    ("battery_extra", "unit"),
    [({"battery": {"soc_entity": "sensor.soc"}}, "%"), ({"battery": {"voltage_entity": "sensor.bat_v"}}, "V")],
)
async def test_context_with_battery_and_solar(
    hass: HomeAssistant, hass_ws_client: WebSocketGenerator, battery_extra: dict[str, Any], unit: str
) -> None:
    """A battery sets the band unit and joins the tier sources, but not the defaults; solar sets its flag."""
    config_entry = entry(
        [
            capped_grid(),
            source("battery", "bat", "House battery", **battery_extra),
            source("solar", "pv", "Roof"),
            tier_at("t1", 1, ("grid",)),
            load("l1", tier_id="t1"),
        ]
    )
    await setup(hass, config_entry)
    client = await hass_ws_client(hass)

    context = (await _get(client))["context"]

    assert context["has_battery"] is True
    assert context["has_solar"] is True
    assert context["band_unit"] == unit
    assert context["tier_sources"][-1] == {"id": "battery", "name": "House battery"}
    assert "battery" not in context["tier_default_sources"]


async def test_validate_returns_staged_context(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """The context of a validation describes the staged site, not the stored one."""
    config_entry = entry(
        [
            capped_grid(),
            source("battery", "bat", "House battery", battery={"soc_entity": "sensor.soc"}),
            tier_at("t1", 1, ("grid",)),
            load("l1", tier_id="t1"),
        ]
    )
    await setup(hass, config_entry)
    client = await hass_ws_client(hass)
    stored = (await _get(client))["context"]
    assert stored["has_battery"] is True

    same = await _validate(client, {"items": []})
    removed = await _validate(client, {"items": [{"op": "remove", "id": "bat"}]})

    assert same["result"]["context"] == stored
    assert removed["result"]["context"]["has_battery"] is False
    assert removed["result"]["context"]["band_unit"] is None


async def test_config_get_unknown_entry_not_found(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """An unknown entry id is not_found."""
    await _site(hass)
    client = await hass_ws_client(hass)

    await client.send_json_auto_id({"type": "load_shedder/admin/config/get", "entry_id": "nope"})
    reply = await client.receive_json()

    assert reply["error"]["code"] == "not_found"


async def test_config_get_entry_not_loaded(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """An entry that is not loaded is not_found."""
    config_entry = await _site(hass)
    assert await hass.config_entries.async_unload(config_entry.entry_id)
    client = await hass_ws_client(hass)

    await client.send_json_auto_id({"type": "load_shedder/admin/config/get", "entry_id": ENTRY_ID})
    reply = await client.receive_json()

    assert reply["error"]["code"] == "not_found"


async def _validate(client: Any, changes: dict[str, Any]) -> dict[str, Any]:
    await client.send_json_auto_id(
        {"type": "load_shedder/admin/config/validate", "entry_id": ENTRY_ID, "changes": changes}
    )
    return await client.receive_json()


async def test_validate_valid_changes(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """A valid change set has no errors and writes nothing."""
    config_entry = await _site(hass)
    before = dict(config_entry.subentries["l1"].data)
    revision = revision_of(config_entry)
    client = await hass_ws_client(hass)

    reply = await _validate(client, {"items": [{"op": "update", "id": "l1", "set": {"name": "Freezer"}}]})

    assert reply["success"], reply
    assert reply["result"]["errors"] == {}
    assert "context" in reply["result"]
    assert dict(config_entry.subentries["l1"].data) == before
    assert revision_of(config_entry) == revision


async def test_validate_reports_flow_errors(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """The site checks run on the staged result."""
    await _site(hass)
    client = await hass_ws_client(hass)

    reply = await _validate(client, {"items": [{"op": "update", "id": "t1", "set": {"name": " "}}]})
    assert reply["result"]["errors"] == {"t1": {"name": "name_required"}}

    second_tier = {"name": "T2", "level": 1, "allowed_sources": ["grid"]}
    reply = await _validate(client, {"items": [{"op": "add", "type": "tier", "id": "t2", "data": second_tier}]})
    assert reply["result"]["errors"] == {"t1": {"level": "level_in_use"}, "t2": {"level": "level_in_use"}}

    reply = await _validate(client, {"items": [{"op": "remove", "id": "t1"}]})
    assert reply["result"]["errors"] == {"l1": {"tier_id": "tier_missing"}}


async def test_validate_sees_other_sites_loads(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """A load on an entity another site manages is refused."""
    await _site(hass)
    second = MockConfigEntry(
        domain=DOMAIN,
        entry_id="02SECOND",
        title="Cabin",
        data={"name": "Cabin", "monitor_only": False},
        subentries_data=[capped_grid(), tier_at("t1", 1, ("grid",)), load("x", name="Heater")],
    )
    second.add_to_hass(hass)
    client = await hass_ws_client(hass)
    data = load("n1", name="New", entity_id="switch.x")["data"]

    reply = await _validate(client, {"items": [{"op": "add", "type": "load", "id": "n1", "data": dict(data)}]})

    assert reply["result"]["errors"] == {"n1": {"entity_id": "entity_in_use"}}


async def test_validate_base_change_error_stands_alone(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """A refused change reports only its own error; the refused op is not applied."""
    await _site(hass)
    client = await hass_ws_client(hass)

    reply = await _validate(client, {"items": [{"op": "update", "id": "gone", "set": {"name": "x"}}]})
    assert reply["result"]["errors"] == {"gone": {"base": "invalid_format"}}

    reply = await _validate(client, {"items": [{"op": "update", "id": "t1", "set": {"group_id": "g", "name": ""}}]})
    assert reply["result"]["errors"] == {"t1": {"group_id": "invalid_format"}}


async def test_validate_bad_schema(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """A change set that does not fit the schema is invalid_format."""
    await _site(hass)
    client = await hass_ws_client(hass)

    reply = await _validate(client, {"items": [{"op": "move", "id": "l1"}]})

    assert not reply["success"]
    assert reply["error"]["code"] == "invalid_format"


async def _save(client: Any, changes: dict[str, Any], revision: str) -> dict[str, Any]:
    await client.send_json_auto_id(
        {"type": "load_shedder/admin/config/save", "entry_id": ENTRY_ID, "changes": changes, "base_revision": revision}
    )
    return await client.receive_json()


async def _reloads(hass: HomeAssistant, freezer: FrozenDateTimeFactory, act: Any) -> int:
    """Run ``act``, let the debounced reload fire and count the reloads."""
    with patch.object(hass.config_entries, "async_reload", wraps=hass.config_entries.async_reload) as reload:
        await act()
        freezer.tick(RELOAD_DEBOUNCE_S + 1)
        async_fire_time_changed_exact(hass, dt_util.utcnow())
        await hass.async_block_till_done()
        return reload.call_count


async def test_save_applies_and_reloads_once(
    hass: HomeAssistant, hass_ws_client: WebSocketGenerator, freezer: FrozenDateTimeFactory
) -> None:
    """A save writes every change, titles written items by name and reloads the entry once."""
    config_entry = await _site(hass)
    client = await hass_ws_client(hass)
    revision = revision_of(config_entry)
    tier = {"name": "Second", "level": 2, "allowed_sources": ["grid"]}
    changes = {
        "items": [
            {"op": "update", "id": "l1", "set": {"name": "Freezer"}},
            {"op": "add", "type": "tier", "id": "t2", "data": tier},
        ],
        "options": {"set": {"margin_w": 25}},
    }
    replies: list[dict[str, Any]] = []

    async def act() -> None:
        replies.append(await _save(client, changes, revision))

    calls = await _reloads(hass, freezer, act)

    assert replies[0]["success"], replies[0]
    assert replies[0]["result"] == {"saved": True, "revision": revision_of(config_entry)}
    assert config_entry.subentries["l1"].data["name"] == "Freezer"
    assert config_entry.subentries["l1"].title == "Freezer"
    assert dict(config_entry.subentries["t2"].data) == tier
    assert config_entry.subentries["t2"].title == "Second"
    assert config_entry.subentries["t1"].title == "t1"
    assert config_entry.options["margin_w"] == 25
    assert calls == 1


async def test_tier_reorder_reloads_once(
    hass: HomeAssistant, hass_ws_client: WebSocketGenerator, freezer: FrozenDateTimeFactory
) -> None:
    """Swapping the levels of five tiers is one save and one reload."""
    tiers = [tier_at(f"t{n}", n, ("grid",)) for n in range(1, 6)]
    config_entry = entry([capped_grid(), *tiers, load("l1", name="Fridge", tier_id="t1")])
    await setup(hass, config_entry)
    client = await hass_ws_client(hass)
    changes = {
        "items": [{"op": "update", "id": f"t{n}", "set": {"level": 6 - n}} for n in range(1, 6)],
    }
    replies: list[dict[str, Any]] = []

    async def act() -> None:
        replies.append(await _save(client, changes, revision_of(config_entry)))

    calls = await _reloads(hass, freezer, act)

    assert replies[0]["result"]["saved"] is True, replies[0]
    assert [config_entry.subentries[f"t{n}"].data["level"] for n in range(1, 6)] == [5, 4, 3, 2, 1]
    assert calls == 1


async def test_save_refuses_on_any_error(
    hass: HomeAssistant, hass_ws_client: WebSocketGenerator, freezer: FrozenDateTimeFactory
) -> None:
    """One invalid item means nothing is written and nothing reloads."""
    config_entry = await _site(hass)
    client = await hass_ws_client(hass)
    revision = revision_of(config_entry)
    changes = {
        "items": [
            {"op": "update", "id": "l1", "set": {"name": "Freezer"}},
            {"op": "update", "id": "t1", "set": {"name": " "}},
        ]
    }
    replies: list[dict[str, Any]] = []

    async def act() -> None:
        replies.append(await _save(client, changes, revision))

    calls = await _reloads(hass, freezer, act)

    assert replies[0]["result"] == {
        "saved": False,
        "errors": {"t1": {"name": "name_required"}},
        "error_limits": {},
    }
    assert config_entry.subentries["l1"].data["name"] == "Fridge"
    assert revision_of(config_entry) == revision
    assert calls == 0


async def test_save_refuses_a_malformed_item_without_raising(
    hass: HomeAssistant, hass_ws_client: WebSocketGenerator, freezer: FrozenDateTimeFactory
) -> None:
    """An add whose data is not a mapping gets per-item errors; nothing is planned or written."""
    config_entry = await _site(hass)
    client = await hass_ws_client(hass)
    before = snapshot_entry(config_entry)
    changes = {"items": [{"op": "update", "id": "l1", "set": {"entity_id": ["x"], "tier_id": {"a": 1}}}]}
    bad_add = {"items": [{"op": "add", "type": "tier", "id": "t9", "data": {"name": "T9", "level": "x"}}]}
    replies: list[dict[str, Any]] = []

    async def act() -> None:
        replies.append(await _save(client, changes, revision_of(config_entry)))
        replies.append(await _save(client, bad_add, revision_of(config_entry)))

    calls = await _reloads(hass, freezer, act)

    for reply in replies:
        assert reply["success"], reply
        assert reply["result"]["saved"] is False
        assert reply["result"]["errors"]
    assert snapshot_entry(config_entry) == before
    assert calls == 0


async def test_save_conflict(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """A write between get and save makes the save a conflict, and nothing is written."""
    config_entry = await _site(hass)
    client = await hass_ws_client(hass)
    await client.send_json_auto_id({"type": "load_shedder/admin/config/get", "entry_id": ENTRY_ID})
    old = (await client.receive_json())["result"]["revision"]
    sub = config_entry.subentries["t1"]
    hass.config_entries.async_update_subentry(config_entry, sub, data={**sub.data, "name": "Other"})
    before = snapshot_entry(config_entry)

    reply = await _save(client, {"items": [{"op": "update", "id": "l1", "set": {"name": "Freezer"}}]}, old)

    assert not reply["success"]
    assert reply["error"]["code"] == "conflict"
    assert snapshot_entry(config_entry) == before


async def test_monitor_only_toggle_is_not_a_conflict(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """Toggling monitor-only between get and save leaves the revision alone and the toggle stands."""
    config_entry = await _site(hass)
    client = await hass_ws_client(hass)
    await client.send_json_auto_id({"type": "load_shedder/admin/config/get", "entry_id": ENTRY_ID})
    old = (await client.receive_json())["result"]["revision"]
    await hass.services.async_call(
        DOMAIN, "set_monitor_only", {"config_entry_id": ENTRY_ID, "enabled": False}, blocking=True
    )

    reply = await _save(client, {"items": [{"op": "update", "id": "l1", "set": {"name": "Freezer"}}]}, old)

    assert reply["success"], reply
    assert reply["result"]["saved"] is True
    assert config_entry.options["monitor_only"] is False
    assert config_entry.subentries["l1"].data["name"] == "Freezer"


async def test_unchanged_save_writes_nothing(
    hass: HomeAssistant, hass_ws_client: WebSocketGenerator, freezer: FrozenDateTimeFactory
) -> None:
    """Updates that equal what is stored write nothing, keep the revision and do not reload."""
    config_entry = await _site(hass)
    client = await hass_ws_client(hass)
    revision = revision_of(config_entry)
    modified = config_entry.modified_at
    changes = {
        "items": [
            {"op": "update", "id": "l1", "set": {"name": "Fridge", "permission_entity": None}, "unset": ["absent"]}
        ]
    }
    replies: list[dict[str, Any]] = []

    async def act() -> None:
        replies.append(await _save(client, changes, revision))

    calls = await _reloads(hass, freezer, act)

    assert replies[0]["result"] == {"saved": True, "revision": revision}
    assert revision_of(config_entry) == revision
    assert config_entry.modified_at == modified
    assert calls == 0


async def test_save_removed_group_member_edited(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """A member renamed in the save that removes its group keeps the edit and gets the input sensor back once."""
    parts = [
        source("grid", "grid1", "Grid 1", evidence=[{"entity_id": "sensor.a", "role": "status"}], group_id="g1"),
        source("grid", "s2", "S2", evidence=[{"entity_id": "sensor.b", "role": "status"}], group_id="g1"),
        group("g1", ("grid1", "s2"), "binary_sensor.input"),
        tier_at("t1", 1, ("grid1", "s2")),
        load("l1", name="Fridge", tier_id="t1"),
    ]
    config_entry = entry(parts)
    await setup(hass, config_entry)
    client = await hass_ws_client(hass)
    changes = {"items": [{"op": "remove", "id": "g1"}, {"op": "update", "id": "grid1", "set": {"name": "Main"}}]}

    reply = await _save(client, changes, revision_of(config_entry))

    assert reply["result"]["saved"] is True, reply
    stored = config_entry.subentries["grid1"]
    assert stored.title == "Main"
    assert stored.data["name"] == "Main"
    assert "group_id" not in stored.data
    assert [item["role"] for item in stored.data["evidence"]].count("line_live") == 1
    assert "g1" not in config_entry.subentries


async def test_save_after_unload_not_found(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """An unloaded entry is not_found; once loaded again the revision of what is stored still matches."""
    config_entry = await _site(hass)
    client = await hass_ws_client(hass)
    await client.send_json_auto_id({"type": "load_shedder/admin/config/get", "entry_id": ENTRY_ID})
    old = (await client.receive_json())["result"]["revision"]
    changes = {"items": [{"op": "update", "id": "l1", "set": {"name": "Freezer"}}]}
    assert await hass.config_entries.async_unload(config_entry.entry_id)

    reply = await _save(client, changes, old)
    assert reply["error"]["code"] == "not_found"

    assert await hass.config_entries.async_setup(config_entry.entry_id)
    reply = await _save(client, changes, old)
    assert reply["result"]["saved"] is True, reply


async def test_save_apply_failure_restores(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """A write that fails is a home_assistant_error and puts everything back."""
    config_entry = await _site(hass)
    client = await hass_ws_client(hass)
    before = snapshot_entry(config_entry)
    real = hass.config_entries.async_update_subentry
    calls: list[int] = []

    def failing(*args: Any, **kwargs: Any) -> Any:
        calls.append(1)
        if len(calls) == 1:
            raise RuntimeError("boom")
        return real(*args, **kwargs)

    changes = {"items": [{"op": "update", "id": "l1", "set": {"name": "Freezer"}}], "options": {"set": {"margin_w": 5}}}
    with patch.object(hass.config_entries, "async_update_subentry", failing):
        reply = await _save(client, changes, revision_of(config_entry))

    assert not reply["success"]
    assert reply["error"]["code"] == "home_assistant_error"
    assert snapshot_entry(config_entry) == before


async def test_validate_cleared_name_is_name_required(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """Clearing the name of a tier, a source or a load reports name_required on the name field."""
    await _site(hass)
    client = await hass_ws_client(hass)

    for item_id in ("t1", "grid", "l1"):
        reply = await _validate(client, {"items": [{"op": "update", "id": item_id, "set": {"name": ""}}]})
        assert reply["result"]["errors"] == {item_id: {"name": "name_required"}}, item_id


OTHER_ID = "02OTHER"
_EMPTY_DIFF = {"added": [], "changed": [], "removed": [], "options": []}


def _set_states(hass: HomeAssistant, *entity_ids: str) -> None:
    for entity_id in entity_ids or ("sensor.grid_status", "sensor.grid_w", "switch.l1"):
        hass.states.async_set(entity_id, "0" if entity_id == "sensor.grid_w" else "on")


async def _other(hass: HomeAssistant) -> MockConfigEntry:
    """A second site with its own items on its own entities."""
    subentries = [
        source("grid", "bgrid", "Other grid", flow={"entity_id": "sensor.b_w", "role": "flow"}),
        tier_at("bt1", 1, ("bgrid",)),
        load("bl1", name="Heater", tier_id="bt1"),
    ]
    other = MockConfigEntry(
        domain=DOMAIN,
        entry_id=OTHER_ID,
        title="Other",
        data={"name": "Other", "monitor_only": True},
        options={"monitor_only": True},
        subentries_data=subentries,
    )
    _set_states(hass, "sensor.b_w", "switch.bl1")
    await setup(hass, other)
    return other


async def _import(
    client: Any, document: dict[str, Any], *, dry_run: bool, revision: str | None = None
) -> dict[str, Any]:
    message: dict[str, Any] = {
        "type": "load_shedder/admin/config/import",
        "entry_id": ENTRY_ID,
        "document": document,
        "dry_run": dry_run,
    }
    if revision is not None:
        message["base_revision"] = revision
    await client.send_json_auto_id(message)
    return await client.receive_json()


async def test_export_round_trips_on_the_same_site(
    hass: HomeAssistant, hass_ws_client: WebSocketGenerator, freezer: FrozenDateTimeFactory
) -> None:
    """Importing a site's own export changes nothing: an empty diff, no write, no reload."""
    config_entry = await _site(hass)
    _set_states(hass)
    client = await hass_ws_client(hass)
    document = await build_export(hass, config_entry)
    revision = revision_of(config_entry)

    dry = await _import(client, document, dry_run=True)
    assert dry["success"], dry
    assert dry["result"] == {
        "revision": revision,
        "blockers": [],
        "errors": {},
        "error_limits": {},
        "diff": _EMPTY_DIFF,
    }

    replies: list[dict[str, Any]] = []

    async def act() -> None:
        replies.append(await _import(client, document, dry_run=False, revision=revision))

    calls = await _reloads(hass, freezer, act)

    assert replies[0]["result"] == {"saved": True, "revision": revision}
    assert revision_of(config_entry) == revision
    assert calls == 0


async def test_import_restores_a_deleted_site_with_its_ids(
    hass: HomeAssistant, hass_ws_client: WebSocketGenerator, freezer: FrozenDateTimeFactory
) -> None:
    """An export of a removed site imports into another one with the same ids, types and data, keeping its name."""
    site_a = await _site(hass)
    _set_states(hass)
    document = await build_export(hass, site_a)
    expected = {sid: (sub.subentry_type, dict(sub.data), sub.unique_id) for sid, sub in site_a.subentries.items()}
    assert await hass.config_entries.async_remove(ENTRY_ID) is not None
    site_b = await _other(hass)
    client = await hass_ws_client(hass)
    await client.send_json_auto_id({"type": "load_shedder/admin/config/get", "entry_id": OTHER_ID})
    revision = (await client.receive_json())["result"]["revision"]
    replies: list[dict[str, Any]] = []

    async def act() -> None:
        await client.send_json_auto_id(
            {
                "type": "load_shedder/admin/config/import",
                "entry_id": OTHER_ID,
                "document": document,
                "dry_run": False,
                "base_revision": revision,
            }
        )
        replies.append(await client.receive_json())

    await _reloads(hass, freezer, act)
    reply = replies[0]

    assert reply["result"]["saved"] is True, reply
    assert {
        sid: (sub.subentry_type, dict(sub.data), sub.unique_id) for sid, sub in site_b.subentries.items()
    } == expected
    assert site_b.title == "Other"
    assert site_b.data["name"] == "Other"
    registry = dr.async_get(hass)
    for subentry_id, subentry in site_b.subentries.items():
        if subentry.subentry_type not in {"source", "load"}:
            continue
        assert registry.async_get_device_by_identifier((DOMAIN, subentry_id), OTHER_ID) is not None


async def test_import_refused_on_id_clash(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """Another site that holds one of the file's ids blocks the import."""
    site_a = await _site(hass)
    _set_states(hass)
    document = await build_export(hass, site_a)
    site_b = await _other(hass)
    client = await hass_ws_client(hass)
    before = snapshot_entry(site_b)
    revision = revision_of(site_b)

    await client.send_json_auto_id(
        {
            "type": "load_shedder/admin/config/import",
            "entry_id": OTHER_ID,
            "document": document,
            "dry_run": False,
            "base_revision": revision,
        }
    )
    reply = await client.receive_json()

    clash = {"code": "id_clash", "site": "Home", "ids": ["grid", "l1", "t1"]}
    assert reply["result"]["saved"] is False
    assert clash in reply["result"]["blockers"]
    assert snapshot_entry(site_b) == before


async def test_import_lists_unknown_entities(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """An entity that has no state and is not in the registry is listed as a blocker."""
    config_entry = await _site(hass)
    _set_states(hass)
    document = await build_export(hass, config_entry)
    next(item for item in document["subentries"] if item["subentry_id"] == "l1")["data"]["entity_id"] = "switch.nowhere"
    client = await hass_ws_client(hass)

    reply = await _import(client, document, dry_run=True)

    assert reply["result"]["blockers"] == [{"code": "unknown_entities", "entity_ids": ["switch.nowhere"]}]


async def test_import_refuses_an_id_stored_as_another_type(
    hass: HomeAssistant, hass_ws_client: WebSocketGenerator
) -> None:
    """A file item whose id is stored here under another type is an invalid_format blocker."""
    config_entry = await _site(hass)
    _set_states(hass)
    document = await build_export(hass, config_entry)
    next(item for item in document["subentries"] if item["subentry_id"] == "t1")["subentry_type"] = "load"
    client = await hass_ws_client(hass)

    reply = await _import(client, document, dry_run=True)

    assert {"code": "invalid_format", "ids": ["t1"]} in reply["result"]["blockers"]


async def test_import_item_errors(
    hass: HomeAssistant, hass_ws_client: WebSocketGenerator, freezer: FrozenDateTimeFactory
) -> None:
    """A malformed item gets a per-item error; a real run refuses before planning, writes and reloads nothing."""
    config_entry = await _site(hass)
    _set_states(hass)
    document = await build_export(hass, config_entry)
    next(item for item in document["subentries"] if item["subentry_id"] == "t1")["data"]["level"] = "x"
    client = await hass_ws_client(hass)
    before = snapshot_entry(config_entry)
    revision = revision_of(config_entry)

    dry = await _import(client, document, dry_run=True)
    assert dry["result"]["errors"] == {"t1": {"base": "invalid_format"}}

    replies: list[dict[str, Any]] = []

    async def act() -> None:
        replies.append(await _import(client, document, dry_run=False, revision=revision))

    calls = await _reloads(hass, freezer, act)

    assert replies[0]["success"], replies[0]
    assert replies[0]["result"]["saved"] is False
    assert replies[0]["result"]["errors"] == {"t1": {"base": "invalid_format"}}
    assert snapshot_entry(config_entry) == before
    assert calls == 0


async def test_import_real_run_needs_the_revision(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """A real run without the revision, or with a stale one, is a conflict."""
    config_entry = await _site(hass)
    _set_states(hass)
    document = await build_export(hass, config_entry)
    client = await hass_ws_client(hass)

    missing = await _import(client, document, dry_run=False)
    stale = await _import(client, document, dry_run=False, revision="stale")

    assert missing["error"]["code"] == "conflict"
    assert stale["error"]["code"] == "conflict"


async def test_import_keeps_monitor_only(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """The site's own monitor_only survives an import whose file says otherwise."""
    config_entry = await _site(hass)
    _set_states(hass)
    await hass.services.async_call(
        DOMAIN, "set_monitor_only", {"config_entry_id": ENTRY_ID, "enabled": True}, blocking=True
    )
    document = await build_export(hass, config_entry)
    document["entry"]["options"]["monitor_only"] = False
    document["entry"]["options"]["margin_w"] = 25
    client = await hass_ws_client(hass)

    reply = await _import(client, document, dry_run=False, revision=revision_of(config_entry))

    assert reply["result"]["saved"] is True, reply
    assert config_entry.options["monitor_only"] is True
    assert config_entry.options["margin_w"] == 25


async def test_live_values(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """Each entity answers with its text, whether it is numeric and its states, in request order."""
    await _site(hass)
    hass.states.async_set("sensor.grid_w", "820", {"unit_of_measurement": "W"})
    hass.states.async_set("sensor.mode", "grid", {"options": ["grid", "gen"]})
    client = await hass_ws_client(hass)

    await client.send_json_auto_id(
        {
            "type": "load_shedder/admin/live_values",
            "entities": [
                {"entity_id": "sensor.grid_w"},
                {"entity_id": "sensor.grid_w", "sign": -1},
                {"entity_id": "sensor.none"},
                {"entity_id": "sensor.mode"},
            ],
        }
    )
    reply = await client.receive_json()

    assert reply["success"], reply
    plain, negated, missing, mode = reply["result"]["values"]
    assert plain["entity_id"] == "sensor.grid_w"
    assert plain["text"] == "820 W"
    assert plain["numeric"] is True
    assert negated["text"] == "-820 W"
    assert missing["text"] == "-"
    assert missing["numeric"] is None
    assert mode["numeric"] is False
    assert mode["states"] == ["grid", "gen"]


async def test_live_values_merges_mapped_states(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """States the entity no longer reports but the mapping names follow its own."""
    await _site(hass)
    hass.states.async_set("sensor.mode", "On", {"options": ["On", "Off"]})
    client = await hass_ws_client(hass)

    await client.send_json_auto_id(
        {
            "type": "load_shedder/admin/live_values",
            "entities": [{"entity_id": "sensor.mode", "mapped": ["Break"]}, {"entity_id": "sensor.mode"}],
        }
    )
    reply = await client.receive_json()

    assert reply["success"], reply
    with_mapped, without = reply["result"]["values"]
    assert with_mapped["states"] == ["On", "Off", "Break"]
    assert without["states"] == ["On", "Off"]


@pytest.mark.parametrize("count", [0, 51])
async def test_live_values_limits(hass: HomeAssistant, hass_ws_client: WebSocketGenerator, count: int) -> None:
    """An empty batch and one over fifty are refused as invalid_format."""
    await _site(hass)
    client = await hass_ws_client(hass)

    await client.send_json_auto_id(
        {
            "type": "load_shedder/admin/live_values",
            "entities": [{"entity_id": f"sensor.s{index}"} for index in range(count)],
        }
    )
    reply = await client.receive_json()

    assert not reply["success"]
    assert reply["error"]["code"] == "invalid_format"


async def test_import_repeated_unique_id_is_a_blocker(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """Two file items with one unique id are an invalid_format blocker; nothing is attempted or written."""
    config_entry = await _site(hass)
    _set_states(hass)
    document = await build_export(hass, config_entry)
    for item in document["subentries"]:
        item["unique_id"] = "same" if item["subentry_id"] in {"t1", "l1"} else item["unique_id"]
    client = await hass_ws_client(hass)
    before = snapshot_entry(config_entry)
    revision = revision_of(config_entry)

    dry = await _import(client, document, dry_run=True)
    real = await _import(client, document, dry_run=False, revision=revision)

    blocker = {"code": "invalid_format", "ids": ["l1", "t1"]}
    assert dry["result"]["blockers"] == [blocker]
    assert real["success"], real
    assert real["result"]["saved"] is False
    assert real["result"]["blockers"] == [blocker]
    assert snapshot_entry(config_entry) == before


async def _suggest(client: Any, **extra: Any) -> dict[str, Any]:
    await client.send_json_auto_id({"type": "load_shedder/admin/config/suggest_load", "entry_id": ENTRY_ID, **extra})
    reply = await client.receive_json()
    assert reply["success"], reply
    return reply["result"]


def _boiler_device(hass: HomeAssistant, config_entry: MockConfigEntry) -> None:
    """A boiler device that holds the target, a power sensor and a second switch."""
    device = dr.async_get(hass).async_get_or_create(
        config_entry_id=config_entry.entry_id, identifiers={("test", "boiler")}
    )
    registry = er.async_get(hass)
    for domain, object_id, extra in (
        ("switch", "boiler", {}),
        ("sensor", "boiler_w", {"original_device_class": "power"}),
        ("switch", "boiler_light", {}),
    ):
        registry.async_get_or_create(
            domain, "test", object_id, suggested_object_id=object_id, device_id=device.id, **extra
        )
    hass.states.async_set("switch.boiler", "on", {"friendly_name": "Boiler"})


async def test_suggest_load_switch(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """A switch gives its name, the one action, the defaults and its device's sensors."""
    _boiler_device(hass, await _site(hass))
    client = await hass_ws_client(hass)

    assert await _suggest(client, entity_id="switch.boiler") == {
        "name": "Boiler",
        "kinds": ["turn_off"],
        "values": {},
        "default_action": {"kind": "turn_off"},
        "defaults": {"surge_factor": 1.0, "min_on_s": 0, "min_off_s": 0, "override_allowed": True},
        "power_entity": "sensor.boiler_w",
        "related_entities": ["switch.boiler_light"],
        "next_order": None,
    }


async def test_suggest_load_climate_values(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """A climate gives its kinds, what each value may be and the compressor defaults."""
    await _site(hass)
    hass.states.async_set("climate.office", "cool", {"hvac_modes": ["off", "cool"], "min_temp": 16, "max_temp": 30})
    client = await hass_ws_client(hass)

    result = await _suggest(client, entity_id="climate.office")

    assert result["kinds"] == ["turn_off", "set_hvac_mode", "set_preset", "set_temperature"]
    assert result["values"]["set_hvac_mode"] == {"options": ["off", "cool"]}
    assert result["values"]["set_temperature"] == {"min": 16, "max": 30, "step": "any"}
    assert result["default_action"] is None
    assert result["defaults"]["surge_factor"] == 3.0
    assert result["defaults"]["min_off_s"] == 300


async def test_suggest_load_unmanageable_entity(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """An entity in no load domain has no kinds, and is not an error."""
    await _site(hass)
    client = await hass_ws_client(hass)

    result = await _suggest(client, entity_id="sensor.nothing")

    assert result["kinds"] == []
    assert result["name"] == "sensor.nothing"
    assert result["default_action"] is None


async def test_suggest_load_subtracts_used_entities(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """A sibling that another load, or a staged load, manages is not suggested; the load's own is."""
    config_entry = entry(
        [
            capped_grid(),
            tier_at("t1", 1, ("grid",)),
            load("l1", entity_id="switch.boiler_light"),
        ]
    )
    await setup(hass, config_entry)
    _boiler_device(hass, config_entry)
    client = await hass_ws_client(hass)

    assert (await _suggest(client, entity_id="switch.boiler"))["related_entities"] == []
    assert (await _suggest(client, entity_id="switch.boiler", load_id="l1"))["related_entities"] == [
        "switch.boiler_light"
    ]


async def test_suggest_load_subtracts_staged_entities(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """An entity of a load that is only staged is not suggested either."""
    _boiler_device(hass, await _site(hass))
    client = await hass_ws_client(hass)

    result = await _suggest(client, entity_id="switch.boiler", staged_entities=["switch.boiler_light"])

    assert result["related_entities"] == []


async def test_suggest_load_next_order(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """The next order follows the tier's highest, ignoring the load being edited."""
    config_entry = entry(
        [
            capped_grid(),
            tier_at("t1", 1, ("grid",)),
            tier_at("t2", 2, ("grid",)),
            load("l1", order=1),
            load("l2", order=4),
        ]
    )
    await setup(hass, config_entry)
    client = await hass_ws_client(hass)

    assert (await _suggest(client, entity_id="switch.x", tier_id="t1"))["next_order"] == 5
    assert (await _suggest(client, entity_id="switch.x", tier_id="t1", load_id="l2"))["next_order"] == 2
    assert (await _suggest(client, entity_id="switch.x", tier_id="t2"))["next_order"] == 1


async def test_suggest_load_unknown_entry_not_found(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """An unknown site is not found."""
    await _site(hass)
    client = await hass_ws_client(hass)

    await client.send_json_auto_id(
        {"type": "load_shedder/admin/config/suggest_load", "entry_id": "nope", "entity_id": "switch.x"}
    )
    reply = await client.receive_json()

    assert reply["error"]["code"] == "not_found"


async def test_suggest_load_without_state(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """A target with no state is named by its id and still gets its kinds."""
    await _site(hass)
    client = await hass_ws_client(hass)

    result = await _suggest(client, entity_id="switch.x")

    assert (result["name"], result["kinds"], result["values"]) == ("switch.x", ["turn_off"], {})


async def test_suggest_load_odd_attributes(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """Attributes of the wrong type give an answer, not an error."""
    await _site(hass)
    hass.states.async_set(
        "climate.office", "cool", {"hvac_modes": None, "preset_modes": "eco", "min_temp": "cold", "max_temp": True}
    )
    client = await hass_ws_client(hass)

    result = await _suggest(client, entity_id="climate.office", tier_id="t1")

    assert result["values"]["set_hvac_mode"] == {"options": []}
    assert result["values"]["set_preset"] == {"options": []}
    assert result["values"]["set_temperature"] == {"min": -1000000, "max": 1000000, "step": "any"}
    assert result["next_order"] == 2


async def test_validate_out_of_range(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """A number outside the form limits is refused by validate and by save."""
    config_entry = await _site(hass)
    options_before = dict(config_entry.options)
    client = await hass_ws_client(hass)
    changes = {"items": [], "options": {"set": {"margin_w": -5}}}

    reply = await _validate(client, changes)
    assert reply["result"]["errors"]["options"]["margin_w"] == "out_of_range"

    await client.send_json_auto_id(
        {
            "type": "load_shedder/admin/config/save",
            "entry_id": ENTRY_ID,
            "changes": changes,
            "base_revision": revision_of(config_entry),
        }
    )
    saved = await client.receive_json()
    assert saved["result"]["saved"] is False
    assert dict(config_entry.options) == options_before


# --- sources ---------------------------------------------------------------------------------------------------------

GEN_W = "sensor.generator_power"
MAINS_W = "sensor.mains_w"
MAINS_LIVE = "binary_sensor.mains"
MAINS = {
    "kind": "grid",
    "flow": {"entity_id": MAINS_W, "role": "flow", "threshold": 50, "sign": 1, "max_age_s": 120},
    "evidence": [{"entity_id": MAINS_LIVE, "role": "line_live", "on_states": ["on"], "max_age_s": 120}],
}


async def _source_site(hass: HomeAssistant, *extra: Any) -> MockConfigEntry:
    """A site with the grid "Mains" (id grid1), a generator power sensor and the grid's sensors."""
    hass.states.async_set(
        GEN_W, "820", {"unit_of_measurement": "W", "device_class": "power", "friendly_name": "Generator power"}
    )
    hass.states.async_set(MAINS_W, "300", {"unit_of_measurement": "W", "device_class": "power"})
    hass.states.async_set(MAINS_LIVE, "on")
    config_entry = entry([subentry_data("grid1", "source", "Mains", MAINS), *extra])
    await setup(hass, config_entry)
    return config_entry


async def _suggest_source(client: Any, kind: str) -> dict[str, Any]:
    await client.send_json_auto_id(
        {"type": "load_shedder/admin/config/suggest_source", "entry_id": ENTRY_ID, "kind": kind}
    )
    reply = await client.receive_json()
    assert reply["success"], reply
    return reply["result"]


async def _infer(client: Any, **extra: Any) -> dict[str, Any]:
    request = {
        "type": "load_shedder/admin/config/infer_source",
        "entry_id": ENTRY_ID,
        "kind": "generator",
        "name": "Generator",
        "entity_ids": [GEN_W],
        "source_id": "S1",
        **extra,
    }
    await client.send_json_auto_id(request)
    reply = await client.receive_json()
    assert reply["success"], reply
    return reply["result"]


async def test_suggest_source_generator(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """A generator is named after its kind and gets the power sensor whose name says generator first."""
    await _source_site(hass)
    client = await hass_ws_client(hass)

    result = await _suggest_source(client, "generator")

    assert set(result) == {"name", "entity_ids", "signs", "shared_with", "capacity_kwh"}
    assert result["name"] == "Generator"
    assert result["entity_ids"][0] == GEN_W
    assert result["shared_with"] == {}
    assert result["capacity_kwh"] is None


async def test_ws_suggest_inverter_answers(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """The command answers the best maximum-output and output-power sensors, or null."""
    await _source_site(hass)
    hass.states.async_set("sensor.inv_rated_power", "8", {"unit_of_measurement": "kW"})
    client = await hass_ws_client(hass)

    await client.send_json_auto_id(
        {"type": "load_shedder/admin/config/suggest_inverter", "entry_id": ENTRY_ID, "entity_ids": []}
    )
    reply = await client.receive_json()

    assert reply["success"], reply
    assert reply["result"] == {
        "max_output": {"entity_id": "sensor.inv_rated_power", "name": "inv rated power", "value_w": 8000.0},
        "output_power": None,
    }


async def test_suggest_source_second_generator_numbered(
    hass: HomeAssistant, hass_ws_client: WebSocketGenerator
) -> None:
    """A second generator is numbered."""
    generator = {
        "kind": "generator",
        "evidence": [{"entity_id": "sensor.gen_status", "role": "status"}],
        "generator": {"household_may_start": False},
    }
    await _source_site(hass, subentry_data("gen1", "source", "Generator", generator))
    client = await hass_ws_client(hass)

    assert (await _suggest_source(client, "generator"))["name"] == "Generator 2"


async def test_infer_source_watched_generator(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """A generator nobody starts asks nothing more; each sensor is listed with its role and live reading."""
    await _source_site(hass)
    client = await hass_ws_client(hass)

    result = await _infer(client)

    assert result["asks"] == []
    assert result["data"]["generator"] == {"household_may_start": False}
    assert result["roles"] == [{"entity_id": GEN_W, "role": "flow", "sign": 1, "text": "820 W"}]
    assert result["items"] == []
    assert result["shared_candidate"] is None
    assert result["position"] is None
    assert result["warnings"] == []


async def test_infer_source_asks_output_then_completes(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """A generator that can be started asks for its output; with a switch it is held on."""
    await _source_site(hass)
    client = await hass_ws_client(hass)

    asked = await _infer(client, can_start=True)
    done = await _infer(client, can_start=True, output_entity="switch.gen")

    assert asked["asks"] == ["output_entity"]
    assert "generator" not in asked["data"]
    assert done["asks"] == []
    assert done["data"]["generator"]["output_mode"] == "hold"


async def test_infer_source_unmatched_states(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """A state no word matches is asked for; the answer maps it on the status sensor."""
    await _source_site(hass)
    hass.states.async_set("select.gen_state", "Running", {"options": ["Running", "Weird"]})
    client = await hass_ws_client(hass)

    asked = await _infer(client, entity_ids=["select.gen_state"])
    done = await _infer(client, entity_ids=["select.gen_state"], state_map={"Weird": "off"})

    shared = await _infer(client, entity_ids=[MAINS_LIVE, "select.gen_state"])

    assert asked["asks"] == ["state_map"]
    assert asked["unmatched_states"] == ["Weird"]
    assert shared["asks"] == ["shared_with", "state_map"]
    assert done["asks"] == []
    (status,) = done["data"]["evidence"]
    assert status["state_map"]["Weird"] == "off"


async def test_infer_source_shared_candidate(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """A sensor the grid reads too offers the grid to share with; "none" keeps the sources apart."""
    await _source_site(hass)
    client = await hass_ws_client(hass)

    asked = await _infer(client, entity_ids=[MAINS_LIVE, GEN_W])
    apart = await _infer(client, entity_ids=[MAINS_LIVE, GEN_W], shared_with="none")

    assert asked["asks"] == ["shared_with"]
    assert asked["shared_candidate"] == {"id": "grid1", "name": "Mains"}
    assert apart["asks"] == []
    assert apart["shared_candidate"] is None
    assert apart["items"] == []


async def test_infer_source_new_group_items(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """Sharing with an ungrouped grid adds a group named after both; the source data holds no group link."""
    await _source_site(hass)
    client = await hass_ws_client(hass)

    result = await _infer(client, shared_with="grid1", input_entity=MAINS_LIVE, group_id="G1")

    assert result["asks"] == []
    assert result["items"][0] == {
        "op": "add",
        "type": "input_group",
        "id": "G1",
        "data": {
            "name": "Mains / Generator",
            "members": ["grid1", "S1"],
            "mode": "manual",
            "input_present": {"entity_id": MAINS_LIVE, "role": "line_live", "on_states": ["on"], "max_age_s": 120},
        },
    }
    assert "group_id" not in result["data"]


async def test_infer_source_new_group_needs_an_id(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """A new group without an id from the page, or a source to share with that does not exist, is invalid."""
    await _source_site(hass)
    client = await hass_ws_client(hass)

    no_id = await _infer(client, shared_with="grid1", input_entity=MAINS_LIVE)
    unknown = await _infer(client, shared_with="nope", input_entity=MAINS_LIVE, group_id="G1")

    assert no_id == {"errors": {"base": "invalid_format"}, "sensor": None}
    assert unknown == {"errors": {"shared_with": "invalid_format"}, "sensor": None}


async def test_infer_source_battery_exists(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """A site has one battery: both commands refuse a second."""
    battery = {"kind": "battery", "battery": {"soc_entity": "sensor.soc", "power_sign": 1}}
    await _source_site(hass, subentry_data("bat1", "source", "Pack", battery))
    client = await hass_ws_client(hass)

    result = await _infer(client, kind="battery", name="Battery", entity_ids=["sensor.soc"])
    suggested = await _suggest_source(client, "battery")

    assert result == {"errors": {"base": "battery_exists"}, "sensor": None}
    assert suggested == {"errors": {"base": "battery_exists"}, "sensor": None}


async def test_infer_source_sensor_error(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """An unusable sensor is reported with the sensor that caused it."""
    await _source_site(hass)
    hass.states.async_set("sensor.text", "5")
    client = await hass_ws_client(hass)

    result = await _infer(client, kind="grid", name="Grid", entity_ids=["sensor.text"])

    assert result == {"errors": {"sensors": "sensor_unusable"}, "sensor": "sensor.text"}


async def test_infer_edit_keeps_tuned_sensor(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """Adding a sensor to a stored source keeps the tuned settings of the sensors it already had."""
    await _source_site(hass)
    hass.states.async_set("select.grid_state", "OK", {"options": ["OK", "Weird"]})
    hass.states.async_set("sensor.grid_v", "230", {"unit_of_measurement": "V", "device_class": "voltage"})
    flow = {"entity_id": "sensor.grid_power", "role": "flow", "threshold": 300, "sign": -1, "max_age_s": 60}
    status = {"entity_id": "select.grid_state", "role": "status", "state_map": {"OK": "connected", "Weird": "off"}}
    hass.states.async_set("sensor.grid_power", "100", {"unit_of_measurement": "W", "device_class": "power"})
    current = {"kind": "grid", "name": "Grid", "flow": flow, "evidence": [status]}
    client = await hass_ws_client(hass)

    result = await _infer(
        client,
        kind="grid",
        name="Grid",
        entity_ids=["sensor.grid_power", "select.grid_state", "sensor.grid_v"],
        current=current,
    )

    assert result["asks"] == []
    assert result["data"]["flow"] == flow
    assert result["data"]["evidence"][0] == status
    assert result["data"]["voltage"]["voltage_entity"] == "sensor.grid_v"
    assert result["items"] == []


@pytest.mark.parametrize(
    "extra",
    [
        {"kind": "grid", "name": "Grid", "entity_ids": [MAINS_W], "current": {"evidence": "x"}},
        {"kind": "grid", "name": "Grid", "entity_ids": [MAINS_W], "current": {"evidence": [1]}},
        {"kind": "grid", "name": "Grid", "entity_ids": [MAINS_W], "current": {"evidence": [{"entity_id": MAINS_LIVE}]}},
        {"kind": "grid", "name": "Grid", "entity_ids": [MAINS_W], "current": {"flow": "x"}},
        {"kind": "grid", "name": "Grid", "entity_ids": [MAINS_W], "current": {}, "group": {"input_present": 5}},
        {"kind": "grid", "name": "Grid", "entity_ids": [MAINS_W], "current": {}, "group": {"position": "x"}},
        {"kind": "battery", "name": "Battery", "entity_ids": ["sensor.soc"], "current": {"battery": "x"}},
    ],
)
async def test_infer_edit_malformed_current_is_refused(
    hass: HomeAssistant, hass_ws_client: WebSocketGenerator, extra: dict[str, Any]
) -> None:
    """A malformed stored source or group in an edit is refused as a whole, never an error reply."""
    await _source_site(hass)
    hass.states.async_set("sensor.soc", "50", {"unit_of_measurement": "%", "device_class": "battery"})
    client = await hass_ws_client(hass)

    result = await _infer(client, **extra)

    assert result == {"errors": {"base": "invalid_format"}, "sensor": None}


async def test_infer_source_existing_group_id_is_refused(
    hass: HomeAssistant, hass_ws_client: WebSocketGenerator
) -> None:
    """A group id the site already has cannot name a new group."""
    await _source_site(hass)
    client = await hass_ws_client(hass)

    result = await _infer(client, shared_with="grid1", input_entity=MAINS_LIVE, group_id="grid1")

    assert result == {"errors": {"base": "invalid_format"}, "sensor": None}


async def test_validate_remove_preferred_member(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """Removing the preferred member of an ATS group, from the group and the site, leaves the group valid."""
    parts = [
        source("grid", "grid1", "Grid", group_id="g1"),
        source("generator", "gen1", "Gen 1", group_id="g1", generator={"household_may_start": False}),
        source("generator", "gen2", "Gen 2", group_id="g1", generator={"household_may_start": False}),
        group("g1", ("grid1", "gen1", "gen2"), "binary_sensor.input", mode="ats", preferred="gen1"),
    ]
    await setup(hass, entry(parts))
    client = await hass_ws_client(hass)
    changes = {
        "items": [
            {"op": "update", "id": "g1", "set": {"members": ["grid1", "gen2"]}},
            {"op": "remove", "id": "gen1"},
        ]
    }

    reply = await _validate(client, changes)

    assert reply["success"], reply
    assert "g1" not in reply["result"]["errors"]


async def test_infer_source_asks_input_then_position(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """Sharing asks for the input sensor when nothing shows it, and for the states of a shared position sensor."""
    hass.states.async_set("select.ac_source", "grid", {"options": ["grid", "generator"]})
    utility = {
        "kind": "grid",
        "evidence": [
            {"entity_id": MAINS_LIVE, "role": "line_live", "on_states": ["on"], "max_age_s": 120},
            {"entity_id": "select.ac_source", "role": "status", "state_map": {"grid": "connected"}},
        ],
    }
    await _source_site(hass, subentry_data("grid2", "source", "Utility", utility))
    client = await hass_ws_client(hass)

    no_input = await _infer(client, shared_with="grid1", group_id="G1")
    position = await _infer(
        client, entity_ids=["select.ac_source"], shared_with="grid2", input_entity=MAINS_LIVE, group_id="G1"
    )

    assert no_input["asks"] == ["input_entity"]
    assert position["asks"] == ["position_map"]
    assert position["position"] == {
        "entity_id": "select.ac_source",
        "states": ["grid", "generator"],
        "map": {"grid": "grid2", "generator": "S1"},
        "members": [{"id": "grid2", "name": "Utility"}, {"id": "S1", "name": "Generator"}],
    }


async def test_infer_source_invalid_group_is_base(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """A group that fails its checks is reported for the whole source, as the flow does."""
    await _source_site(hass)
    client = await hass_ws_client(hass)

    with patch(
        "custom_components.load_shedder.config_flow_handler.source_infer.validate_group",
        side_effect=SourceInvalid("member_in_other_group", "members"),
    ):
        result = await _infer(client, shared_with="grid1", input_entity=MAINS_LIVE, group_id="G1")

    assert result == {"errors": {"base": "member_in_other_group"}, "sensor": None}


async def test_infer_source_slow_sensor_warning(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """A flow sensor too slow for a strict cap is a warning, not an error."""
    await _source_site(hass)
    client = await hass_ws_client(hass)
    now = dt_util.utcnow()
    times = [now + timedelta(seconds=10 * index) for index in range(5)]

    with patch.object(live, "async_recent_update_times", AsyncMock(return_value=times)):
        result = await _infer(client, breaker_a=32)

    assert result["asks"] == []
    assert result["warnings"] == ["slow_sensor"]


@pytest.mark.parametrize("command", ["suggest_source", "infer_source"])
async def test_source_commands_unknown_entry(
    hass: HomeAssistant, hass_ws_client: WebSocketGenerator, command: str
) -> None:
    """An unknown site is not found."""
    await _source_site(hass)
    client = await hass_ws_client(hass)
    body: dict[str, Any] = {"kind": "grid"}
    if command == "infer_source":
        body |= {"name": "Grid", "entity_ids": [], "source_id": "S1"}

    await client.send_json_auto_id({"type": f"load_shedder/admin/config/{command}", "entry_id": "nope", **body})
    reply = await client.receive_json()

    assert reply["error"]["code"] == "not_found"


async def _infer_group(client: Any, **extra: Any) -> dict[str, Any]:
    request = {
        "type": "load_shedder/admin/config/infer_group",
        "entry_id": ENTRY_ID,
        "members": [{"id": "grid1", "kind": "grid"}, {"id": "gen1", "kind": "generator"}],
        **extra,
    }
    await client.send_json_auto_id(request)
    reply = await client.receive_json()
    assert reply["success"], reply
    return reply["result"]


async def test_infer_group_input_numeric(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """A voltage sensor gets half the site's nominal voltage as its threshold."""
    await _site(hass)
    hass.states.async_set("sensor.input_v", "230", {"unit_of_measurement": "V"})
    client = await hass_ws_client(hass)

    result = await _infer_group(client, input_entity="sensor.input_v")

    assert result["input_present"]["entity_id"] == "sensor.input_v"
    assert result["input_present"]["threshold"] == 115.0
    assert result["position"] is None


async def test_infer_group_input_binary(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """A binary sensor counts as present while it is on."""
    await _site(hass)
    hass.states.async_set("binary_sensor.input", "on")
    client = await hass_ws_client(hass)

    result = await _infer_group(client, input_entity="binary_sensor.input")

    assert result["input_present"]["on_states"] == ["on"]


async def test_infer_group_position_hits(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """The states of a position sensor map to the member of the matching kind."""
    await _site(hass)
    hass.states.async_set("select.ats", "Grid", {"options": ["Grid", "Generator"]})
    client = await hass_ws_client(hass)

    result = await _infer_group(client, position_entity="select.ats")

    assert result["input_present"] is None
    assert result["position"] == {
        "entity_id": "select.ats",
        "states": ["Grid", "Generator"],
        "map": {"Grid": "grid1", "Generator": "gen1"},
    }


async def test_infer_group_same_kind_members(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """Two members of one kind make every state ambiguous, so nothing is mapped."""
    await _site(hass)
    hass.states.async_set("select.ats", "Grid", {"options": ["Grid", "Generator"]})
    client = await hass_ws_client(hass)

    result = await _infer_group(
        client,
        members=[{"id": "grid1", "kind": "grid"}, {"id": "grid2", "kind": "grid"}],
        position_entity="select.ats",
    )

    assert result["position"]["states"] == ["Grid", "Generator"]
    assert result["position"]["map"] == {}


async def test_infer_group_unknown_entry(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """An unknown site is not found."""
    await _site(hass)
    client = await hass_ws_client(hass)

    await client.send_json_auto_id({"type": "load_shedder/admin/config/infer_group", "entry_id": "nope", "members": []})

    assert (await client.receive_json())["error"]["code"] == "not_found"


_LEVEL_LIMIT = {"min": 1, "max": 999}


async def test_validate_sends_error_limits(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """A range error carries its limit; a change error that replaces it takes the limit away."""
    await _site(hass)
    client = await hass_ws_client(hass)

    reply = await _validate(client, {"items": [{"op": "update", "id": "t1", "set": {"level": 1000}}]})
    assert reply["result"]["errors"] == {"t1": {"level": "out_of_range"}}
    assert reply["result"]["error_limits"] == {"t1": {"level": _LEVEL_LIMIT}}

    reply = await _validate(client, {"items": [{"op": "update", "id": "t1", "set": {"level": "x"}}]})
    assert reply["result"]["error_limits"] == {}


async def test_validate_error_limits_empty_when_valid(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """Without errors there are no limits."""
    await _site(hass)
    client = await hass_ws_client(hass)

    reply = await _validate(client, {"items": [{"op": "update", "id": "l1", "set": {"name": "Freezer"}}]})

    assert reply["result"]["error_limits"] == {}


async def test_save_failure_sends_error_limits(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """A refused save names the limit too."""
    config_entry = await _site(hass)
    client = await hass_ws_client(hass)

    reply = await _save(
        client, {"items": [{"op": "update", "id": "t1", "set": {"level": 1000}}]}, revision_of(config_entry)
    )

    assert reply["result"] == {
        "saved": False,
        "errors": {"t1": {"level": "out_of_range"}},
        "error_limits": {"t1": {"level": _LEVEL_LIMIT}},
    }


async def test_import_sends_error_limits(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """The import answers, dry run and real run, carry the limits of the file's range errors."""
    config_entry = await _site(hass)
    _set_states(hass)
    document = await build_export(hass, config_entry)
    next(item for item in document["subentries"] if item["subentry_id"] == "t1")["data"]["level"] = 1000
    client = await hass_ws_client(hass)

    dry = await _import(client, document, dry_run=True)
    assert dry["result"]["errors"] == {"t1": {"level": "out_of_range"}}
    assert dry["result"]["error_limits"] == {"t1": {"level": _LEVEL_LIMIT}}

    real = await _import(client, document, dry_run=False, revision=revision_of(config_entry))
    assert real["result"]["saved"] is False
    assert real["result"]["error_limits"] == {"t1": {"level": _LEVEL_LIMIT}}
