"""The administrator websocket commands that read and change the configuration of a site."""

from collections.abc import Mapping
from typing import TYPE_CHECKING, Any

import probatio

from custom_components.load_shedder.config_flow_handler.live import live_text, numeric_or_unknown, states_of
from custom_components.load_shedder.config_flow_handler.site import other_sites_load_entities, site_draft_of
from custom_components.load_shedder.config_flow_handler.site_import import (
    Blocker,
    ImportedSite,
    import_diff,
    read_document,
    referenced_entities,
)
from custom_components.load_shedder.config_flow_handler.site_save import (
    apply_site_writes,
    plan_site_writes,
    revision_of,
)
from custom_components.load_shedder.config_flow_handler.staging import KINDS, stage_changes
from custom_components.load_shedder.config_flow_handler.validators.site import SiteDraft, SiteErrors, check_site
from custom_components.load_shedder.const import DOMAIN, LOGGER
from custom_components.load_shedder.utils.admin_ws import entry_or_error
from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import entity_registry as er

if TYPE_CHECKING:
    from homeassistant.config_entries import ConfigEntry

__all__ = [
    "CHANGES_SCHEMA",
    "ERR_CONFLICT",
    "async_register_admin_config_commands",
    "commit_staged",
    "config_document",
    "import_blockers",
    "staged_site",
    "ws_config_get",
    "ws_config_import",
    "ws_config_save",
    "ws_config_validate",
    "ws_live_values",
]

ERR_CONFLICT = "conflict"

_ENTRY = {probatio.Required("entry_id"): str}

_ID = probatio.All(str, probatio.Length(min=1))
_PATCH = {probatio.Optional("set", default=dict): dict, probatio.Optional("unset", default=list): [str]}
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
def commit_staged(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg_id: int,
    entry: ConfigEntry,
    staged: SiteDraft,
    errors: SiteErrors,
    *,
    unique_ids: Mapping[str, str | None] | None = None,
) -> None:
    """
    Write a staged site, all or nothing, and answer the command.

    Errors are answered first and nothing is planned, since a planned write needs well-formed items. A write that
    fails is put back and answered as ``home_assistant_error``.
    """
    if errors:
        connection.send_result(msg_id, {"saved": False, "errors": errors})
        return
    try:
        apply_site_writes(hass, entry, plan_site_writes(entry, staged, unique_ids=unique_ids))
    except Exception:  # noqa: BLE001 - any failed write is put back and answered, never raised into the socket
        LOGGER.exception("Saving the configuration of %s failed", entry.title)
        connection.send_error(msg_id, websocket_api.ERR_HOME_ASSISTANT_ERROR, "The configuration could not be saved")
        return
    connection.send_result(msg_id, {"saved": True, "revision": revision_of(entry)})


@websocket_api.websocket_command(
    {
        "type": "load_shedder/admin/config/save",
        **_ENTRY,
        probatio.Required("changes"): CHANGES_SCHEMA,
        probatio.Required("base_revision"): str,
    }
)
@websocket_api.require_admin
@callback
def ws_config_save(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Save a change set on the stored site, unless the site changed since the client read it."""
    if (entry := entry_or_error(hass, connection, msg)) is None:
        return
    if msg["base_revision"] != revision_of(entry):
        connection.send_error(msg["id"], ERR_CONFLICT, "The configuration changed since it was read")
        return
    staged, errors = staged_site(hass, entry, msg["changes"])
    commit_staged(hass, connection, msg["id"], entry, staged, errors)


@callback
def import_blockers(hass: HomeAssistant, entry: ConfigEntry, imported: ImportedSite) -> list[Blocker]:
    """
    Find what stops a read document from being imported into a site.

    Returns:
        An ``id_clash`` per other site that holds an id of the file, ``unknown_entities`` for the entities the file
        refers to that have neither a state nor a registry entry, and ``invalid_format`` for ids that are stored here
        as another type.

    """
    blockers: list[Blocker] = []
    for other in hass.config_entries.async_entries(DOMAIN):
        if other.entry_id == entry.entry_id:
            continue
        if clashing := sorted(imported.types.keys() & other.subentries.keys()):
            blockers.append({"code": "id_clash", "site": other.title, "ids": clashing})
    registry = er.async_get(hass)
    if unknown := sorted(
        entity_id
        for entity_id in referenced_entities(imported.site)
        if hass.states.get(entity_id) is None and registry.async_get(entity_id) is None
    ):
        blockers.append({"code": "unknown_entities", "entity_ids": unknown})
    if retyped := sorted(
        item_id
        for item_id, kind in imported.types.items()
        if (stored := entry.subentries.get(item_id)) is not None and stored.subentry_type != kind
    ):
        blockers.append({"code": "invalid_format", "ids": retyped})
    return blockers


@websocket_api.websocket_command(
    {
        "type": "load_shedder/admin/config/import",
        **_ENTRY,
        probatio.Required("document"): dict,
        probatio.Required("dry_run"): bool,
        probatio.Optional("base_revision"): str,
    }
)
@websocket_api.require_admin
@callback
def ws_config_import(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Preview, or write, the import of an exported site, keeping the ids of the file."""
    if (entry := entry_or_error(hass, connection, msg)) is None:
        return
    dry_run = msg["dry_run"]
    if not dry_run and msg.get("base_revision") != revision_of(entry):
        connection.send_error(msg["id"], ERR_CONFLICT, "The configuration changed since it was read")
        return
    imported, blockers = read_document(msg["document"], current_options=entry.options)
    errors: SiteErrors = {}
    diff: dict[str, Any] = {"added": [], "changed": [], "removed": [], "options": []}
    if imported is not None:
        blockers = import_blockers(hass, entry, imported)
        errors = check_site(
            imported.site,
            is_numeric=lambda entity_id: numeric_or_unknown(hass, entity_id),
            foreign_load_entities=other_sites_load_entities(hass, entry.entry_id),
        )
        stored_types = {item_id: item.subentry_type for item_id, item in entry.subentries.items()}
        titles = {item_id: item.title for item_id, item in entry.subentries.items()}
        diff = import_diff(site_draft_of(entry), stored_types, titles, imported)
    if dry_run:
        connection.send_result(
            msg["id"], {"revision": revision_of(entry), "blockers": blockers, "errors": errors, "diff": diff}
        )
    elif imported is None or blockers or errors:
        connection.send_result(msg["id"], {"saved": False, "blockers": blockers, "errors": errors})
    else:
        commit_staged(hass, connection, msg["id"], entry, imported.site, errors, unique_ids=imported.unique_ids)


@websocket_api.websocket_command(
    {
        "type": "load_shedder/admin/live_values",
        probatio.Required("entities"): probatio.All(
            [{probatio.Required("entity_id"): str, probatio.Optional("sign", default=1): probatio.In((1, -1))}],
            probatio.Length(min=1, max=50),
        ),
    }
)
@websocket_api.require_admin
@callback
def ws_live_values(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Send what the integration reads from each of the given sensors, in request order."""
    connection.send_result(
        msg["id"],
        {
            "values": [
                {
                    "entity_id": item["entity_id"],
                    "text": live_text(hass, item["entity_id"], item["sign"]),
                    "numeric": numeric_or_unknown(hass, item["entity_id"]),
                    "states": states_of(hass, item["entity_id"]),
                }
                for item in msg["entities"]
            ]
        },
    )


@callback
def async_register_admin_config_commands(hass: HomeAssistant) -> None:
    """Register the administrator configuration commands."""
    websocket_api.async_register_command(hass, ws_live_values)
    websocket_api.async_register_command(hass, ws_config_get)
    websocket_api.async_register_command(hass, ws_config_validate)
    websocket_api.async_register_command(hass, ws_config_save)
    websocket_api.async_register_command(hass, ws_config_import)
