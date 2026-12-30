"""Tests for the administrator configuration websocket commands."""

from typing import Any

import pytest
from pytest_homeassistant.common import MockConfigEntry, MockUser
from pytest_homeassistant.typing import WebSocketGenerator

from custom_components.load_shedder.config_flow_handler.site_save import revision_of
from custom_components.load_shedder.const import DOMAIN
from homeassistant.core import HomeAssistant

from .site_builders import ENTRY_ID, capped_grid, entry, load, setup, tier_at  # noqa: TID251 - shared test builders

# Every configuration command: (name after load_shedder/admin/, a valid message body). Later tasks extend it.
ADMIN_COMMANDS: list[tuple[str, dict[str, Any]]] = [
    ("config/get", {"entry_id": ENTRY_ID}),
    ("config/validate", {"entry_id": ENTRY_ID, "changes": {"items": []}}),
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
    assert reply["result"] == {"errors": {}}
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
