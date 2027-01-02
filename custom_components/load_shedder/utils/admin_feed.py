"""The admin feed: overview with per-load "why now" checks, trace records and the configuration export."""

from copy import deepcopy
from typing import TYPE_CHECKING, Any

from custom_components.load_shedder.const import (
    DOMAIN,
    SUBENTRY_INPUT_GROUP,
    SUBENTRY_LOAD,
    SUBENTRY_SOURCE,
    SUBENTRY_TIER,
)
from custom_components.load_shedder.coordinator.engine_inputs import battery_source
from custom_components.load_shedder.coordinator.engine_types import EngineSnapshot, LoadStatus
from custom_components.load_shedder.coordinator.reasons import Reason
from custom_components.load_shedder.entity_utils.tiers import tier_state
from custom_components.load_shedder.select.override import AUTOMATIC, KEEP_OFF, KEEP_ON_PREFIX
from custom_components.load_shedder.utils.owners import owner_name
from custom_components.load_shedder.utils.status_feed import _LOGBOOK_KIND, _iso
from custom_components.load_shedder.utils.supply_text import supply_source_text
from custom_components.load_shedder.utils.texts import Texts, action_message, common_texts, reason_text
from custom_components.load_shedder.utils.units import read_percent, read_voltage_v
from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry as er
from homeassistant.loader import async_get_integration
from homeassistant.util import dt as dt_util

if TYPE_CHECKING:
    from custom_components.load_shedder.coordinator import LoadShedderCoordinator
    from custom_components.load_shedder.data import LoadShedderConfigEntry, SourceSpec

EXPORT_FORMAT = "load_shedder.config"
EXPORT_VERSION = 1

_SUBENTRY_ORDER = (SUBENTRY_SOURCE, SUBENTRY_INPUT_GROUP, SUBENTRY_TIER, SUBENTRY_LOAD)
_BLOCKING_SUPPLY = {
    "off": Reason.SOURCE_NOT_ALLOWED,
    "undetermined": Reason.STALE_HOLD,
    "ambiguous": Reason.AMBIGUOUS_SUPPLY,
}
_RESTORE_WAITS = frozenset(
    {
        Reason.MIN_OFF,
        Reason.ADMISSION,
        Reason.WAITING_RESTORE,
        Reason.STALE_HOLD,
        Reason.WARMUP,
        Reason.PAUSED,
        Reason.AMBIGUOUS_SUPPLY,
    }
)


def _check(
    texts: Texts,
    key: str,
    result: str,
    reason: str | None = None,
    params: dict[str, Any] | None = None,
    eta: str | None = None,
    text: str | None = None,
) -> dict[str, Any]:
    """Build one "why now" check; the text is the translated reason unless one is given."""
    values = params or {}
    if text is None and reason is not None:
        text = reason_text(texts, reason, values)
    return {"key": key, "result": result, "reason": reason, "text": text, "params": values, "eta": eta}


def _entity_id(
    hass: HomeAssistant, entry: LoadShedderConfigEntry, subentry_id: str, key: str, platform: str = "sensor"
) -> str | None:
    """Return the entity id of a subentry's entity on a platform, or None when it does not exist."""
    return er.async_get(hass).async_get_entity_id(platform, DOMAIN, f"{entry.entry_id}_{subentry_id}_{key}")


def _override_options(durations_min: tuple[int, ...]) -> list[dict[str, Any]]:
    """List the override select's choices in its order, with the kind and minutes of each."""
    return [
        {"option": AUTOMATIC, "kind": "automatic", "minutes": None},
        *({"option": f"{KEEP_ON_PREFIX}{minutes}", "kind": "keep_on", "minutes": minutes} for minutes in durations_min),
        {"option": KEEP_OFF, "kind": "keep_off", "minutes": None},
    ]


def _update_interval_s(coordinator: LoadShedderCoordinator, source_id: str) -> float | None:
    """Return the median seconds between readings of a source."""
    return coordinator.engine.update_interval_s(source_id)


def _voltage_v(coordinator: LoadShedderCoordinator, source: SourceSpec) -> int | None:
    """Return the reading of a source's voltage sensor in whole volts; None without a sensor or a reading."""
    if source.voltage is not None and source.voltage.voltage_entity is not None:
        entity_id = source.voltage.voltage_entity
    elif source.battery is not None:
        entity_id = source.battery.voltage_entity
    else:
        entity_id = None
    if entity_id is None:
        return None
    volts = read_voltage_v(coordinator.hass.states.get(entity_id))
    return None if volts is None else round(volts)


def _sources(coordinator: LoadShedderCoordinator) -> list[dict[str, Any]]:
    snapshot = coordinator.data
    result: list[dict[str, Any]] = []
    for source in coordinator.site.sources.values():
        presence = snapshot.presences.get(source.id)
        headroom = snapshot.headroom.get(source.id)
        result.append(
            {
                "id": source.id,
                "name": source.name,
                "kind": source.kind,
                "available": None if presence is None else presence.available,
                "connected": None if presence is None else presence.connected,
                "starting": presence is not None and presence.starting,
                "evidence": "" if presence is None else presence.evidence,
                "flow_w": snapshot.flow_w.get(source.id),
                "update_interval_s": _update_interval_s(coordinator, source.id),
                "voltage_v": _voltage_v(coordinator, source),
                "headroom": None
                if headroom is None
                else {
                    "watts": headroom.watts,
                    "amps": headroom.amps,
                    "binding": headroom.binding,
                    "over_target": headroom.over_target,
                    "over_cap": headroom.over_cap,
                },
            }
        )
    return result


def _battery(coordinator: LoadShedderCoordinator) -> dict[str, Any] | None:
    source = battery_source(coordinator.site)
    if source is None or source.battery is None:
        return None
    entity_id = source.battery.soc_entity
    soc = None if entity_id is None else read_percent(coordinator.hass.states.get(entity_id))
    return {"soc": soc, "runtime_h": coordinator.data.runtime_h}


def _battery_limit(coordinator: LoadShedderCoordinator) -> dict[str, Any] | None:
    """Return where the battery's limit comes from this tick, with the limit sensor's friendly name."""
    limit = coordinator.data.battery_limit
    if limit is None:
        return None
    state = None if limit.entity_id is None else coordinator.hass.states.get(limit.entity_id)
    name = limit.entity_id if state is None else state.attributes.get("friendly_name", limit.entity_id)
    return {"state": limit.state, "entity_id": limit.entity_id, "entity_name": name}


def _tiers(coordinator: LoadShedderCoordinator, texts: Texts) -> list[dict[str, Any]]:
    result: list[dict[str, Any]] = []
    for tier in coordinator.site.tiers:
        decision = coordinator.data.tiers.get(tier.id)
        if decision is None:
            continue
        result.append(
            {
                "id": tier.id,
                "name": tier.name,
                "level": tier.level,
                "allowed": decision.allowed,
                "reason": str(decision.reason),
                "reason_text": reason_text(texts, str(decision.reason), decision.params),
                "enabled": tier.id not in coordinator.data.tiers_disabled,
                "state": tier_state(coordinator.data, coordinator.site, tier.id),
            }
        )
    return result


def _generators(coordinator: LoadShedderCoordinator, entry: LoadShedderConfigEntry) -> list[dict[str, Any]]:
    result: list[dict[str, Any]] = []
    for source in coordinator.site.sources.values():
        step = coordinator.data.generators.get(source.id)
        if source.generator is None or step is None:
            continue
        result.append(
            {
                "id": source.id,
                "name": source.name,
                "state": step.state,
                "entity_id": _entity_id(coordinator.hass, entry, source.id, "generator_state"),
            }
        )
    return result


def _guard(coordinator: LoadShedderCoordinator, texts: Texts) -> dict[str, Any]:
    snapshot = coordinator.data
    over = [
        source_id
        for source_id, headroom in snapshot.headroom.items()
        if headroom.over_target and (presence := snapshot.presences.get(source_id)) is not None and presence.connected
    ]
    if not over:
        return _check(texts, "guard", "ok")
    return _check(texts, "guard", "blocks", Reason.OVERLOAD, {"sources": over})


def _why(
    coordinator: LoadShedderCoordinator,
    texts: Texts,
    load_id: str,
    status: LoadStatus,
) -> list[dict[str, Any]]:
    """Build the checks that explain a load's state now, from the snapshot and the config only."""
    snapshot: EngineSnapshot = coordinator.data
    checks: list[dict[str, Any]] = []

    supply_reason = _BLOCKING_SUPPLY.get(snapshot.supply.state)
    if supply_reason is None:
        checks.append(_check(texts, "supply", "ok", text=supply_source_text(coordinator, None)))
    else:
        params = {"candidates": sorted(snapshot.supply.candidates)} if snapshot.supply.state == "ambiguous" else {}
        result = "blocks" if snapshot.supply.state == "off" else "info"  # the tier and restore checks give the verdict
        checks.append(_check(texts, "supply", result, supply_reason, params))

    decision = snapshot.tiers.get(status.tier_id)
    if decision is None:
        checks.append(_check(texts, "tier", "blocks", Reason.TIER_MISSING))
    else:
        checks.append(
            _check(texts, "tier", "ok" if decision.allowed else "blocks", str(decision.reason), dict(decision.params))
        )

    checks.append(_guard(coordinator, texts))

    if status.state == "shed":
        reason = status.reason
        if reason.key in _RESTORE_WAITS:
            checks.append(_check(texts, "restore", "blocks", reason.key, dict(reason.params), _iso(reason.eta)))
        else:
            checks.append(_check(texts, "restore", "ok"))

    if status.state == "locked_out":
        checks.append(_check(texts, "lockout", "blocks", Reason.LOCKED_OUT))

    if status.override_mode is not None or status.turn_on_requested:
        keep_off = status.override_mode == "keep_off"
        params = {
            "mode": status.override_mode,
            "until": _iso(status.override_until),
            "turn_on_requested": status.turn_on_requested,
        }
        reason = None
        if status.override_mode is not None:
            reason = Reason.OVERRIDE_OFF if keep_off else Reason.OVERRIDE_ON
        checks.append(
            _check(texts, "override", "blocks" if keep_off else "info", reason, params, _iso(status.override_until))
        )

    if load_id in snapshot.released:
        checks.append(_check(texts, "release", "info"))

    if coordinator.site.site.monitor_only:
        checks.append(_check(texts, "monitor_only", "info", Reason.MONITOR_ONLY))
    return checks


def _loads(coordinator: LoadShedderCoordinator, entry: LoadShedderConfigEntry, texts: Texts) -> list[dict[str, Any]]:
    site = coordinator.site
    snapshot = coordinator.data
    tiers = {tier.id: tier for tier in site.tiers}
    result: list[dict[str, Any]] = []
    for load in sorted(
        site.loads.values(), key=lambda item: (getattr(tiers.get(item.tier_id), "level", 0), item.order)
    ):
        status = snapshot.loads.get(load.id)
        if status is None:
            continue
        tier = tiers.get(load.tier_id)
        # The select stays in the registry after override is saved off; only a load that allows it offers it.
        override_entity_id = (
            _entity_id(coordinator.hass, entry, load.id, "override", "select") if load.override_allowed else None
        )
        result.append(
            {
                "id": load.id,
                "name": load.name,
                "tier_id": load.tier_id,
                "tier_level": 0 if tier is None else tier.level,
                "entity_id": _entity_id(coordinator.hass, entry, load.id, "status"),
                "state": status.state,
                "reason": str(status.reason.key),
                "reason_text": reason_text(texts, str(status.reason.key), status.reason.params),
                "eta": _iso(status.reason.eta),
                "override_mode": status.override_mode,
                "override_until": _iso(status.override_until),
                "override_entity_id": override_entity_id,
                "override_allowed": load.override_allowed,
                "override_options": (
                    [] if override_entity_id is None else _override_options(site.site.override_durations_min)
                ),
                "turn_on_requested": status.turn_on_requested,
                "released": load.id in snapshot.released,
                "why": _why(coordinator, texts, load.id, status),
            }
        )
    return result


def build_overview(hass: HomeAssistant, entry: LoadShedderConfigEntry) -> dict[str, Any]:
    """
    Build the admin overview of one site: sources, supply, tiers and every load with its "why now" checks.

    Each source carries its voltage reading, the active headroom its limit (target and kind) and each tier its
    household switch. Admin only: it carries ids, entity ids and numbers the household feed leaves out.

    Returns:
        The JSON-ready overview.

    """
    coordinator = entry.runtime_data.coordinator
    snapshot = coordinator.data
    texts = common_texts(hass)
    active = snapshot.active_headroom
    return {
        "entry_id": entry.entry_id,
        "name": coordinator.site.site.name or entry.title,
        "monitor_only": coordinator.site.site.monitor_only,
        "release_active": snapshot.release_all_active,
        "paused_until": _iso(snapshot.paused_until),
        "paused_open_ended": snapshot.paused_open_ended,
        "supply": {
            "state": snapshot.supply.state,
            "source": supply_source_text(coordinator, None),
            "candidates": sorted(snapshot.supply.candidates),
            "evidence": snapshot.supply.evidence,
        },
        "sources": _sources(coordinator),
        "active_headroom": None
        if active is None
        else {
            "source_id": active.source_id,
            "room_w": active.room_w,
            "room_a": active.room_a,
            "cap_w": active.cap_w,
            "target_a": active.target_a,
            "target_w": active.target_w,
            "limit_kind": active.limit_kind,
            "binding": active.binding,
            "cap_a": active.cap_a,
            "target_pct": active.target_pct,
        },
        "battery_limit": _battery_limit(coordinator),
        "overload": snapshot.overload,
        "shed_level": snapshot.shed_level,
        "battery": _battery(coordinator),
        "generators": _generators(coordinator, entry),
        "tiers": _tiers(coordinator, texts),
        "loads": _loads(coordinator, entry, texts),
    }


def trace_records(
    hass: HomeAssistant, entry: LoadShedderConfigEntry, after_seq: int | None = None
) -> list[dict[str, Any]]:
    """
    Return the engine's decision records newer than ``after_seq``, oldest first, with a text in the HA language.

    Returns:
        The records; a removed target keeps its id and has an empty ``target_name``. ``text`` is the whole line
        ("<target>: <message>"); ``reason_text`` is the reason alone, in words, for a second line.

    """
    coordinator = entry.runtime_data.coordinator
    texts = common_texts(hass)
    result: list[dict[str, Any]] = []
    for decision in coordinator.engine.recent_decisions():
        if after_seq is not None and decision["seq"] <= after_seq:
            continue
        target = decision["target"]
        owner = owner_name(coordinator, target)
        params = decision.get("reason_params") or {}
        message = action_message(
            texts,
            {
                "kind": _LOGBOOK_KIND.get(decision["action"], decision["action"]),
                "reason": decision["reason"],
                "reason_params": params,
                "monitor_only": str(decision["outcome"]).startswith("would_"),
            },
        )
        result.append(
            {
                "seq": decision["seq"],
                "time": decision["time"],
                "action": decision["action"],
                "target": target,
                "target_name": owner or "",
                "reason": decision["reason"],
                "reason_params": dict(params),
                "outcome": decision["outcome"],
                "supply": decision.get("supply"),
                "text": message if owner is None else f"{owner}: {message}",
                "reason_text": reason_text(texts, decision["reason"], params),
            }
        )
    return result


async def build_export(hass: HomeAssistant, entry: LoadShedderConfigEntry) -> dict[str, Any]:
    """
    Export the configuration in its stored shape, so an import can re-create the subentries with the same ids.

    Returns:
        The JSON-ready export document.

    """
    integration = await async_get_integration(hass, DOMAIN)
    order = {kind: index for index, kind in enumerate(_SUBENTRY_ORDER)}
    subentries = sorted(
        entry.subentries.values(),
        key=lambda item: (order.get(item.subentry_type, len(order)), item.title),
    )
    return {
        "format": EXPORT_FORMAT,
        "version": EXPORT_VERSION,
        "exported_at": dt_util.utcnow().isoformat(),
        "integration_version": str(integration.version),
        "entry": {
            "title": entry.title,
            "version": entry.version,
            "minor_version": entry.minor_version,
            "data": deepcopy(dict(entry.data)),
            "options": deepcopy(dict(entry.options)),
        },
        "subentries": [
            {
                "subentry_id": item.subentry_id,
                "subentry_type": item.subentry_type,
                "title": item.title,
                "unique_id": item.unique_id,
                "data": deepcopy(dict(item.data)),
            }
            for item in subentries
        ],
    }
