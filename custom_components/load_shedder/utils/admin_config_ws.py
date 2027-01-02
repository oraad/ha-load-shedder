"""The administrator websocket commands that read and change the configuration of a site."""

from collections.abc import Mapping
import dataclasses
from typing import TYPE_CHECKING, Any

import probatio

from custom_components.load_shedder.config_flow_handler.handler import (
    PROPOSED_KINDS,
    async_suggest_sensors,
    async_suggested_name,
)
from custom_components.load_shedder.config_flow_handler.inverter_hints import suggest_inverter_sensors
from custom_components.load_shedder.config_flow_handler.live import live_text, numeric_or_unknown, states_of
from custom_components.load_shedder.config_flow_handler.load_edit import device_suggestions
from custom_components.load_shedder.config_flow_handler.schemas.load import value_spec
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
from custom_components.load_shedder.config_flow_handler.source_infer import (
    InferRequest,
    async_infer_source,
    default_input_present,
    refused,
)
from custom_components.load_shedder.config_flow_handler.staging import KINDS, stage_changes
from custom_components.load_shedder.config_flow_handler.validators.load import (
    LOAD_DOMAINS,
    action_kinds,
    load_defaults,
    next_order_in,
    value_kinds,
)
from custom_components.load_shedder.config_flow_handler.validators.roles import position_hits
from custom_components.load_shedder.config_flow_handler.validators.site import (
    ErrorLimits,
    SiteDraft,
    SiteErrors,
    band_unit,
    battery_ids,
    check_site,
    existing_members,
    limits_of_errors,
    load_entities,
)
from custom_components.load_shedder.config_flow_handler.validators.source import BATTERY, EXTERNAL_KINDS, STATUS_VALUES
from custom_components.load_shedder.config_flow_handler.validators.tier import TIER_PRESETS, preset_band
from custom_components.load_shedder.const import DOMAIN, LOGGER
from custom_components.load_shedder.data import nominal_voltage_for_country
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
    "site_context",
    "staged_site",
    "ws_config_get",
    "ws_config_import",
    "ws_config_infer_group",
    "ws_config_infer_source",
    "ws_config_save",
    "ws_config_suggest_inverter",
    "ws_config_suggest_load",
    "ws_config_suggest_source",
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


def site_context(hass: HomeAssistant, site: SiteDraft) -> dict[str, Any]:
    """
    Gather what the editors need to know about a site and the server, so the page keeps no rule of its own.

    Returns:
        The default mains voltage, whether the site has a battery or a solar source, the unit of the battery band, the
        band presets, the status words, the sources a tier can allow with the ones it allows by default, and the
        domains a load can manage.

    """
    batteries = battery_ids(site.sources)
    battery = site.sources[batteries[0]] if batteries else None
    battery_section = battery.get("battery") if battery is not None else None
    external = existing_members(site.sources, site.sources)
    tier_sources = [{"id": source_id, "name": site.sources[source_id].get("name")} for source_id in external]
    if battery is not None:
        tier_sources.append({"id": BATTERY, "name": battery.get("name")})
    return {
        "nominal_v_default": nominal_voltage_for_country(hass.config.country),
        "has_battery": battery is not None,
        "has_solar": any(
            isinstance(source, Mapping) and source.get("kind") == "solar" for source in site.sources.values()
        ),
        "band_unit": band_unit(battery_section if isinstance(battery_section, Mapping) else {})
        if battery is not None
        else None,
        "presets": {name: list(preset_band(name) or ()) for name in TIER_PRESETS[1:]},
        "status_values": list(STATUS_VALUES),
        "tier_sources": tier_sources,
        "tier_default_sources": external,
        "load_domains": LOAD_DOMAINS,
    }


def config_document(hass: HomeAssistant, entry: ConfigEntry) -> dict[str, Any]:
    """
    Build the stored configuration of a site.

    Returns:
        The revision, the site name, the options, the data of each source, input group, tier and load by id, and the
        context of the stored site.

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
        "context": site_context(hass, draft),
    }


def _attributes_of(hass: HomeAssistant, entity_id: Any) -> Mapping[str, Any]:
    """Read an entity's attributes; none for an entity without a state or an id that is not text."""
    state = hass.states.get(entity_id) if isinstance(entity_id, str) else None
    return {} if state is None else state.attributes


@websocket_api.websocket_command({"type": "load_shedder/admin/config/get", **_ENTRY})
@websocket_api.require_admin
@callback
def ws_config_get(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Send the stored configuration of a site."""
    if (entry := entry_or_error(hass, connection, msg)) is not None:
        connection.send_result(msg["id"], config_document(hass, entry))


def staged_site(
    hass: HomeAssistant, entry: ConfigEntry, changes: Mapping[str, Any]
) -> tuple[SiteDraft, SiteErrors, ErrorLimits]:
    """
    Stage a change set on the stored site and check the result.

    Returns:
        The staged draft, the errors by item id and the limits of the ``out_of_range`` errors. A change error under
        ``base`` stands alone for its item; any other change error replaces the site check's error for the same
        field, and a limit never outlives the error it belongs to.

    """
    taken_ids = {
        subentry_id
        for other in hass.config_entries.async_entries(DOMAIN)
        if other.entry_id != entry.entry_id
        for subentry_id in other.subentries
    }
    staged, change_errors = stage_changes(site_draft_of(entry), changes, taken_ids=taken_ids)
    found: ErrorLimits = {}
    errors = check_site(
        staged,
        is_numeric=lambda entity_id: numeric_or_unknown(hass, entity_id),
        foreign_load_entities=other_sites_load_entities(hass, entry.entry_id),
        attributes_of=lambda entity_id: _attributes_of(hass, entity_id),
        error_limits=found,
    )
    for item_id, change in change_errors.items():
        errors[item_id] = change if "base" in change else {**errors.get(item_id, {}), **change}
    return staged, errors, limits_of_errors(errors, found)


@websocket_api.websocket_command(
    {"type": "load_shedder/admin/config/validate", **_ENTRY, probatio.Required("changes"): CHANGES_SCHEMA}
)
@websocket_api.require_admin
@callback
def ws_config_validate(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Check a change set against the stored site without writing it."""
    if (entry := entry_or_error(hass, connection, msg)) is not None:
        staged, errors, error_limits = staged_site(hass, entry, msg["changes"])
        connection.send_result(
            msg["id"], {"errors": errors, "error_limits": error_limits, "context": site_context(hass, staged)}
        )


@callback
def commit_staged(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg_id: int,
    entry: ConfigEntry,
    staged: SiteDraft,
    errors: SiteErrors,
    error_limits: ErrorLimits,
    *,
    unique_ids: Mapping[str, str | None] | None = None,
) -> None:
    """
    Write a staged site, all or nothing, and answer the command.

    Errors are answered first and nothing is planned, since a planned write needs well-formed items. A write that
    fails is put back and answered as ``home_assistant_error``.
    """
    if errors:
        connection.send_result(msg_id, {"saved": False, "errors": errors, "error_limits": error_limits})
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
    staged, errors, error_limits = staged_site(hass, entry, msg["changes"])
    commit_staged(hass, connection, msg["id"], entry, staged, errors, error_limits)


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
    error_limits: ErrorLimits = {}
    diff: dict[str, Any] = {"added": [], "changed": [], "removed": [], "options": []}
    if imported is not None:
        blockers = import_blockers(hass, entry, imported)
        found: ErrorLimits = {}
        errors = check_site(
            imported.site,
            is_numeric=lambda entity_id: numeric_or_unknown(hass, entity_id),
            foreign_load_entities=other_sites_load_entities(hass, entry.entry_id),
            attributes_of=lambda entity_id: _attributes_of(hass, entity_id),
            error_limits=found,
        )
        error_limits = limits_of_errors(errors, found)
        stored_types = {item_id: item.subentry_type for item_id, item in entry.subentries.items()}
        titles = {item_id: item.title for item_id, item in entry.subentries.items()}
        diff = import_diff(site_draft_of(entry), stored_types, titles, imported)
    if dry_run:
        connection.send_result(
            msg["id"],
            {
                "revision": revision_of(entry),
                "blockers": blockers,
                "errors": errors,
                "error_limits": error_limits,
                "diff": diff,
            },
        )
    elif imported is None or blockers or errors:
        connection.send_result(
            msg["id"], {"saved": False, "blockers": blockers, "errors": errors, "error_limits": error_limits}
        )
    else:
        commit_staged(
            hass, connection, msg["id"], entry, imported.site, errors, error_limits, unique_ids=imported.unique_ids
        )


@websocket_api.websocket_command(
    {
        "type": "load_shedder/admin/live_values",
        probatio.Required("entities"): probatio.All(
            [
                {
                    probatio.Required("entity_id"): str,
                    probatio.Optional("sign", default=1): probatio.In((1, -1)),
                    probatio.Optional("mapped", default=list): probatio.All([str], probatio.Length(max=50)),
                }
            ],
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
                    "states": states_of(hass, item["entity_id"], item["mapped"]),
                }
                for item in msg["entities"]
            ]
        },
    )


@websocket_api.websocket_command(
    {
        "type": "load_shedder/admin/config/suggest_load",
        **_ENTRY,
        probatio.Required("entity_id"): str,
        probatio.Optional("tier_id"): str,
        probatio.Optional("load_id"): str,
        probatio.Optional("staged_entities", default=list): [str],
    }
)
@websocket_api.require_admin
@callback
def ws_config_suggest_load(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Suggest a load's name, actions, defaults, sensors and order from its target."""
    if (entry := entry_or_error(hass, connection, msg)) is None:
        return
    entity_id = msg["entity_id"]
    load_id = msg.get("load_id")
    loads = site_draft_of(entry).loads
    state = hass.states.get(entity_id)
    kinds = action_kinds(entity_id)
    attributes = {} if state is None else state.attributes
    used = (
        other_sites_load_entities(hass, entry.entry_id)
        | load_entities(loads, skip=load_id)
        | set(msg["staged_entities"])
    )
    power_entity, related = device_suggestions(hass, entity_id, used)
    tier_id = msg.get("tier_id")
    connection.send_result(
        msg["id"],
        {
            "name": entity_id if state is None else state.name,
            "kinds": kinds,
            "values": {kind: value_spec(kind, attributes) for kind in value_kinds(kinds)},
            "default_action": {"kind": "turn_off"} if kinds == ["turn_off"] else None,
            "defaults": load_defaults(entity_id.partition(".")[0]),
            "power_entity": power_entity,
            "related_entities": related,
            "next_order": None if tier_id is None else next_order_in(loads, tier_id, skip=load_id),
        },
    )


_SOURCE_KIND = probatio.In(PROPOSED_KINDS)
_NUMBER = probatio.Maybe(probatio.Coerce(float))


@websocket_api.websocket_command(
    {"type": "load_shedder/admin/config/suggest_source", **_ENTRY, probatio.Required("kind"): _SOURCE_KIND}
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_config_suggest_source(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Suggest a new source's name and sensors, with the Energy dashboard's directions and battery capacity."""
    if (entry := entry_or_error(hass, connection, msg)) is None:
        return
    kind = msg["kind"]
    if kind == BATTERY and battery_ids(site_draft_of(entry).sources):
        connection.send_result(msg["id"], refused("base", "battery_exists"))
        return
    suggestion = await async_suggest_sensors(hass, entry, kind)
    connection.send_result(
        msg["id"],
        {
            "name": await async_suggested_name(hass, entry, kind),
            "entity_ids": list(suggestion.entity_ids),
            "signs": dict(suggestion.signs),
            "shared_with": dict(suggestion.shared_with),
            "capacity_kwh": suggestion.capacity_kwh,
        },
    )


@websocket_api.websocket_command(
    {"type": "load_shedder/admin/config/suggest_inverter", **_ENTRY, probatio.Required("entity_ids"): [str]}
)
@websocket_api.require_admin
@callback
def ws_config_suggest_inverter(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Suggest the sensors that could be the battery inverter's maximum output and output power."""
    if entry_or_error(hass, connection, msg) is None:
        return
    maximum, output = suggest_inverter_sensors(hass, msg["entity_ids"])
    connection.send_result(
        msg["id"],
        {
            "max_output": None if maximum is None else dataclasses.asdict(maximum),
            "output_power": None if output is None else dataclasses.asdict(output),
        },
    )


@websocket_api.websocket_command(
    {
        "type": "load_shedder/admin/config/infer_source",
        **_ENTRY,
        probatio.Required("kind"): _SOURCE_KIND,
        probatio.Required("name"): str,
        probatio.Required("entity_ids"): [str],
        probatio.Required("source_id"): _ID,
        probatio.Optional("group_id"): _ID,
        probatio.Optional("signs", default=dict): {str: probatio.In((1, -1))},
        probatio.Optional("capacity_kwh"): _NUMBER,
        probatio.Optional("breaker_a"): _NUMBER,
        probatio.Optional("shared_with"): str,
        probatio.Optional("can_start", default=False): bool,
        probatio.Optional("output_entity"): str,
        probatio.Optional("household_may_start", default=False): bool,
        probatio.Optional("input_entity"): str,
        probatio.Optional("position_map"): {str: str},
        probatio.Optional("state_map", default=dict): {str: str},
        probatio.Optional("current"): dict,
        probatio.Optional("group"): dict,
    }
)
@websocket_api.require_admin
@websocket_api.async_response
async def ws_config_infer_source(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Work out a source's sensors, its group and what is still to ask, from the answers the panel has so far."""
    if (entry := entry_or_error(hass, connection, msg)) is None:
        return
    fields = {item.name: msg[item.name] for item in dataclasses.fields(InferRequest) if item.name in msg}
    connection.send_result(msg["id"], await async_infer_source(hass, entry, InferRequest(**fields)))


@websocket_api.websocket_command(
    {
        "type": "load_shedder/admin/config/infer_group",
        **_ENTRY,
        probatio.Required("members"): [
            {probatio.Required("id"): _ID, probatio.Required("kind"): probatio.In(EXTERNAL_KINDS)}
        ],
        probatio.Optional("input_entity"): str,
        probatio.Optional("position_entity"): str,
    }
)
@websocket_api.require_admin
@callback
def ws_config_infer_group(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Work out an input group's default input evidence and its position sensor's states and state-to-member map."""
    if (entry := entry_or_error(hass, connection, msg)) is None:
        return
    input_entity = msg.get("input_entity")
    position_entity = msg.get("position_entity")
    position = None
    if position_entity:
        states = states_of(hass, position_entity)
        kinds = {member["id"]: member["kind"] for member in msg["members"]}
        position = {"entity_id": position_entity, "states": states, "map": position_hits(states, kinds)}
    connection.send_result(
        msg["id"],
        {
            "input_present": default_input_present(hass, entry, input_entity) if input_entity else None,
            "position": position,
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
    websocket_api.async_register_command(hass, ws_config_suggest_load)
    websocket_api.async_register_command(hass, ws_config_suggest_source)
    websocket_api.async_register_command(hass, ws_config_suggest_inverter)
    websocket_api.async_register_command(hass, ws_config_infer_source)
    websocket_api.async_register_command(hass, ws_config_infer_group)
