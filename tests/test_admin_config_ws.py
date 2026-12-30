"""Tests for the administrator configuration websocket commands."""

from typing import Any

import pytest
from pytest_homeassistant.common import MockConfigEntry, MockUser
from pytest_homeassistant.typing import WebSocketGenerator

from custom_components.load_shedder.config_flow_handler.site_save import revision_of
from homeassistant.core import HomeAssistant

from .site_builders import ENTRY_ID, capped_grid, entry, load, setup, tier_at  # noqa: TID251 - shared test builders

# Every configuration command: (name after load_shedder/admin/, a valid message body). Later tasks extend it.
ADMIN_COMMANDS: list[tuple[str, dict[str, Any]]] = [("config/get", {"entry_id": ENTRY_ID})]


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
