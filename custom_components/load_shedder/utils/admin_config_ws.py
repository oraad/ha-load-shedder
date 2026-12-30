"""The administrator websocket commands that read and change the configuration of a site."""

from collections.abc import Mapping
from typing import TYPE_CHECKING, Any

import probatio

from custom_components.load_shedder.config_flow_handler.live import numeric_or_unknown
from custom_components.load_shedder.config_flow_handler.site import other_sites_load_entities, site_draft_of
from custom_components.load_shedder.config_flow_handler.site_save import revision_of
from custom_components.load_shedder.config_flow_handler.staging import KINDS, stage_changes
from custom_components.load_shedder.config_flow_handler.validators.site import SiteDraft, SiteErrors, check_site
from custom_components.load_shedder.const import DOMAIN
from custom_components.load_shedder.utils.admin_ws import entry_or_error
from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback

if TYPE_CHECKING:
    from homeassistant.config_entries import ConfigEntry

__all__ = [
    "CHANGES_SCHEMA",
    "async_register_admin_config_commands",
    "config_document",
    "staged_site",
    "ws_config_get",
    "ws_config_validate",
]

_ENTRY = {probatio.Required("entry_id"): str}

_ID = probatio.All(str, probatio.Length(min=1))
_PATCH = {probatio.Optional("set", default={}): dict, probatio.Optional("unset", default=[]): [str]}
CHANGES_SCHEMA = {
    probatio.Required("items"): [
        {
            probatio.Required("op"): "add",
            probatio.Required("type"): probatio.In(list(KINDS)),
            probatio.Required("id"): _ID,
            probatio.Required("data"): dict,
        },
        {probatio.Required("op"): "update", probatio.Required("id"): str, **_PATCH},
        {probatio.Required("op"): "remove", probatio.Required("id"): str},
    ],
    probatio.Optional("options"): _PATCH,
}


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


def staged_site(hass: HomeAssistant, entry: ConfigEntry, changes: Mapping[str, Any]) -> tuple[SiteDraft, SiteErrors]:
    """
    Stage a change set on the stored site and check the result.

    Returns:
        The staged draft and the errors by item id. A change error under ``base`` stands alone for its item; any other
        change error replaces the site check's error for the same field.

    """
    taken_ids = {
        subentry_id
        for other in hass.config_entries.async_entries(DOMAIN)
        if other.entry_id != entry.entry_id
        for subentry_id in other.subentries
    }
    staged, change_errors = stage_changes(site_draft_of(entry), changes, taken_ids=taken_ids)
    errors = check_site(
        staged,
        is_numeric=lambda entity_id: numeric_or_unknown(hass, entity_id),
        foreign_load_entities=other_sites_load_entities(hass, entry.entry_id),
    )
    for item_id, change in change_errors.items():
        errors[item_id] = change if "base" in change else {**errors.get(item_id, {}), **change}
    return staged, errors


@websocket_api.websocket_command(
    {"type": "load_shedder/admin/config/validate", **_ENTRY, probatio.Required("changes"): CHANGES_SCHEMA}
)
@websocket_api.require_admin
@callback
def ws_config_validate(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Check a change set against the stored site without writing it."""
    if (entry := entry_or_error(hass, connection, msg)) is not None:
        connection.send_result(msg["id"], {"errors": staged_site(hass, entry, msg["changes"])[1]})


@callback
def async_register_admin_config_commands(hass: HomeAssistant) -> None:
    """Register the administrator configuration commands."""
    websocket_api.async_register_command(hass, ws_config_get)
    websocket_api.async_register_command(hass, ws_config_validate)
