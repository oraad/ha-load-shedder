"""The administrator websocket commands that read and change the configuration of a site."""

from typing import TYPE_CHECKING, Any

import probatio

from custom_components.load_shedder.config_flow_handler.site import site_draft_of
from custom_components.load_shedder.config_flow_handler.site_save import revision_of
from custom_components.load_shedder.utils.admin_ws import entry_or_error
from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback

if TYPE_CHECKING:
    from homeassistant.config_entries import ConfigEntry

__all__ = ["async_register_admin_config_commands", "config_document", "ws_config_get"]

_ENTRY = {probatio.Required("entry_id"): str}


def config_document(entry: ConfigEntry) -> dict[str, Any]:
    """
    Build the stored configuration of a site.

    Returns:
        The revision, the site name, the options, and the data of each source, input group, tier and load by id.

    """
    draft = site_draft_of(entry)
    return {
        "revision": revision_of(entry),
        "name": entry.data.get("name") or entry.title,
        "options": draft.options,
        "sources": draft.sources,
        "input_groups": draft.groups,
        "tiers": draft.tiers,
        "loads": draft.loads,
    }


@websocket_api.websocket_command({"type": "load_shedder/admin/config/get", **_ENTRY})
@websocket_api.require_admin
@callback
def ws_config_get(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Send the stored configuration of a site."""
    if (entry := entry_or_error(hass, connection, msg)) is not None:
        connection.send_result(msg["id"], config_document(entry))


@callback
def async_register_admin_config_commands(hass: HomeAssistant) -> None:
    """Register the administrator configuration commands."""
    websocket_api.async_register_command(hass, ws_config_get)
