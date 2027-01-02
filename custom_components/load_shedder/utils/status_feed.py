"""The household status feed: a read-only picture of one site, built from an explicit whitelist of fields."""

from datetime import datetime
import math
from typing import TYPE_CHECKING, Any

from custom_components.load_shedder.coordinator.base import ANNOUNCED_OUTCOMES
from custom_components.load_shedder.coordinator.reasons import Reason
from custom_components.load_shedder.entity_utils.tiers import tier_state
from custom_components.load_shedder.utils.owners import owner_name
from custom_components.load_shedder.utils.supply_text import supply_source_text
from custom_components.load_shedder.utils.texts import Texts, action_message, common_texts, reason_text, render
from homeassistant.core import HomeAssistant
from homeassistant.util import dt as dt_util

if TYPE_CHECKING:
    from custom_components.load_shedder.coordinator import LoadShedderCoordinator
    from custom_components.load_shedder.coordinator.engine_types import EngineSnapshot
    from custom_components.load_shedder.data import LoadShedderConfigEntry, TierSpec

RECENT_LIMIT = 20

# The logbook kind of each decision the feed shows; "forget" is bookkeeping and is left out.
_LOGBOOK_KIND = {
    "shed": "shed",
    "restore": "restore",
    "gen_start": "generator_start",
    "gen_stop": "generator_stop",
    "tier_off": "tier_off",
    "tier_on": "tier_on",
    "floor_reset": "floor_reset",
}


def _iso(value: datetime | None) -> str | None:
    return None if value is None else value.isoformat()


def _loads(coordinator: LoadShedderCoordinator) -> list[dict[str, Any]]:
    """
    Describe the loads in the engine's own order (tier level, then order).

    A load whose tier was removed has an empty tier name and ``tier_level`` 0, the level the engine sorts it by.
    """
    site = coordinator.site
    tiers = {tier.id: tier for tier in site.tiers}
    texts = common_texts(coordinator.hass)
    result: list[dict[str, Any]] = []
    for load in sorted(
        site.loads.values(), key=lambda item: (getattr(tiers.get(item.tier_id), "level", 0), item.order)
    ):
        status = coordinator.data.loads.get(load.id)
        if status is None:
            continue
        tier = tiers.get(load.tier_id)
        result.append(
            {
                "id": load.id,
                "name": load.name,
                "tier": "" if tier is None else tier.name,
                "tier_level": 0 if tier is None else tier.level,
                "state": status.state,
                "reason_text": reason_text(texts, status.reason.key.value, status.reason.params),
                "eta": _iso(status.reason.eta),
                "override_mode": status.override_mode,
                "override_until": _iso(status.override_until),
                "override_allowed": load.override_allowed,
                "turn_on_requested": status.turn_on_requested,
            }
        )
    return result


def _generators(coordinator: LoadShedderCoordinator) -> list[dict[str, Any]]:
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
                "household_may_start": source.generator.household_may_start,
            }
        )
    return result


def _band_text(coordinator: LoadShedderCoordinator, texts: Texts, tier: TierSpec) -> str:
    """
    Say in words when a tier is off and when it is back on, or which sources it is only on, or nothing.

    The only place a battery limit reaches the household feed, and only as the words the household reads.
    """
    site = coordinator.site
    banded = next(
        (source for source in site.sources.values() if source.kind == "battery" and source.id in tier.band_applies_on),
        None,
    )
    if tier.shed_below is not None and tier.restore_above is not None and banded is not None:
        spec = banded.battery
        unit = "V" if spec is not None and spec.soc_entity is None and spec.voltage_entity is not None else "%"
        return render(texts.get("tier_band", ""), {"below": tier.shed_below, "above": tier.restore_above, "unit": unit})
    names = [source.name for source in site.sources.values() if source.id in tier.allowed_sources]
    if not names or len(names) == len(site.sources):
        return ""
    return render(texts.get("tier_allowed_on", ""), {"sources": ", ".join(names)})


def _tiers(coordinator: LoadShedderCoordinator, texts: Texts) -> list[dict[str, Any]]:
    """Describe the tiers in level order with their switch state, what holds them off and their wording."""
    site = coordinator.site
    snapshot = coordinator.data
    result: list[dict[str, Any]] = []
    for tier in sorted(site.tiers, key=lambda item: item.level):
        decision = snapshot.tiers.get(tier.id)
        loads = sorted((load for load in site.loads.values() if load.tier_id == tier.id), key=lambda item: item.order)
        etas = [
            eta
            for load in loads
            if (status := snapshot.loads.get(load.id)) is not None and (eta := status.reason.eta) is not None
        ]
        held = decision is not None and not decision.allowed and tier.id not in snapshot.tiers_disabled
        result.append(
            {
                "id": tier.id,
                "name": tier.name,
                "level": tier.level,
                "state": tier_state(snapshot, site, tier.id),
                "enabled": tier.id not in snapshot.tiers_disabled,
                "reason_text": reason_text(texts, str(decision.reason), decision.params) if decision and held else "",
                "eta": _iso(min(etas, default=None)),
                "load_ids": [load.id for load in loads],
                "band_text": _band_text(coordinator, texts, tier),
            }
        )
    return result


def _half_up(value: float) -> int:
    """Round half up, as the admin card does (Python's round() goes half to even: 62.5 would read 62)."""
    return math.floor(value + 0.5)


_BATTERY = "battery"  # the supply state the engine names the battery


def _limit_pct(snapshot: EngineSnapshot) -> int | None:
    """
    Return the load on the limiting source as a whole percent of its cap, or None where that is unknown.

    Measured in the unit that binds (amps when the cap has amps, else watts): the load is the target less the room.
    """
    active = snapshot.active_headroom
    if active is None:
        return None
    if active.binding == "a" and active.cap_a:
        size, target, room = active.cap_a, active.target_a, active.room_a
    else:
        size, target, room = active.cap_w, active.target_w, active.room_w
    if not size or target is None or room is None:
        return None
    return max(0, _half_up(100 * (target - room) / size))


def _limit_mark_pct(snapshot: EngineSnapshot, limit_pct: int | None) -> int | None:
    """Return where switching off starts, as a whole percent of the limit; None with no percent."""
    active = snapshot.active_headroom
    return None if limit_pct is None or active is None else _half_up(active.target_pct)


def _limit_missing(snapshot: EngineSnapshot) -> str | None:
    """Return "battery" while the house runs on a battery whose limit is not known."""
    limit = snapshot.battery_limit
    if snapshot.supply.state == _BATTERY and limit is not None and limit.state in ("none", "unknown"):
        return "battery"
    return None


def _happened(decision: dict[str, Any]) -> bool:
    """
    Say whether a decision is one the logbook announces.

    Loads: only the outcomes the coordinator announces. Generators: any outcome but a failed command, and not the
    failure alarm, which has its own entry.
    """
    if decision["action"] in ("gen_start", "gen_stop"):
        return decision["outcome"] != "error" and decision["reason"] != Reason.GENERATOR_FAILED
    return decision["outcome"] in ANNOUNCED_OUTCOMES


def _recent(coordinator: LoadShedderCoordinator) -> list[dict[str, str]]:
    """
    Return today's decisions, newest first, as ``{time, text}`` in the Home Assistant language.

    Read from the engine, not the snapshot: an outcome reported after the last evaluation is already in the log.
    """
    texts = common_texts(coordinator.hass)
    today = dt_util.now().date()
    result: list[dict[str, str]] = []
    for decision in reversed(coordinator.engine.recent_decisions()):
        when = dt_util.parse_datetime(decision["time"])
        kind = _LOGBOOK_KIND.get(decision["action"])
        if kind is None or when is None or dt_util.as_local(when).date() != today or not _happened(decision):
            continue
        owner = owner_name(coordinator, decision["target"])
        message = action_message(
            texts,
            {
                "kind": kind,
                "reason": decision["reason"],
                "reason_params": decision.get("reason_params", {}),
                "monitor_only": str(decision["outcome"]).startswith("would_"),
            },
        )
        result.append({"time": decision["time"], "text": message if owner is None else f"{owner}: {message}"})
        if len(result) == RECENT_LIMIT:
            break
    return result


def build_status(hass: HomeAssistant, entry: LoadShedderConfigEntry) -> dict[str, Any]:
    """
    Build the status of one site for the household.

    The payload is assembled field by field: it never carries limits, bands, notify targets, voltages or the entity
    ids of the inputs, so a non-admin client can receive it. Only two fields derive from limits: each tier's
    ``band_text``, the words that say when it is off and back on, and ``limit_pct``, the load as a whole percent of
    the active cap, with ``limit_mark_pct`` where switching off starts and ``limit_missing`` when the battery's limit is unknown. The ``reason_text`` fields are ready-made sentences that may quote such values (a shed level, a
    floor, volts); no field carries them as numbers.

    Returns:
        The JSON-ready status of the site.

    """
    coordinator = entry.runtime_data.coordinator
    snapshot = coordinator.data
    texts = common_texts(hass)
    limit_pct = _limit_pct(snapshot)
    return {
        "entry_id": entry.entry_id,
        "name": coordinator.site.site.name or entry.title,
        "monitor_only": coordinator.site.site.monitor_only,
        "supply": {"state": snapshot.supply.state, "source": supply_source_text(coordinator, None)},
        "battery_runtime_h": snapshot.runtime_h,
        "paused_until": _iso(snapshot.paused_until),
        "pause_open_ended": snapshot.paused_open_ended,
        "limit_pct": limit_pct,
        "limit_mark_pct": _limit_mark_pct(snapshot, limit_pct),
        "limit_missing": _limit_missing(snapshot),
        "tiers": _tiers(coordinator, texts),
        "loads": _loads(coordinator),
        "generators": _generators(coordinator),
        "recent": _recent(coordinator),
    }
