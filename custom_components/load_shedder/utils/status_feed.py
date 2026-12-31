"""The household status feed: a read-only picture of one site, built from an explicit whitelist of fields."""

from datetime import datetime
from typing import TYPE_CHECKING, Any

from custom_components.load_shedder.coordinator.base import ANNOUNCED_OUTCOMES
from custom_components.load_shedder.coordinator.reasons import Reason
from custom_components.load_shedder.utils.supply_text import supply_source_text
from custom_components.load_shedder.utils.texts import action_message, common_texts, reason_text
from homeassistant.core import HomeAssistant
from homeassistant.util import dt as dt_util

if TYPE_CHECKING:
    from custom_components.load_shedder.coordinator import LoadShedderCoordinator
    from custom_components.load_shedder.data import LoadShedderConfigEntry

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
    site = coordinator.site
    today = dt_util.now().date()
    result: list[dict[str, str]] = []
    for decision in reversed(coordinator.engine.recent_decisions()):
        when = dt_util.parse_datetime(decision["time"])
        kind = _LOGBOOK_KIND.get(decision["action"])
        if kind is None or when is None or dt_util.as_local(when).date() != today or not _happened(decision):
            continue
        target = decision["target"]
        owner = (
            site.loads.get(target) or site.sources.get(target) or next((t for t in site.tiers if t.id == target), None)
        )
        message = action_message(
            texts,
            {
                "kind": kind,
                "reason": decision["reason"],
                "reason_params": decision.get("reason_params", {}),
                "monitor_only": str(decision["outcome"]).startswith("would_"),
            },
        )
        result.append({"time": decision["time"], "text": message if owner is None else f"{owner.name}: {message}"})
        if len(result) == RECENT_LIMIT:
            break
    return result


def build_status(hass: HomeAssistant, entry: LoadShedderConfigEntry) -> dict[str, Any]:
    """
    Build the status of one site for the household.

    The payload is assembled field by field: it never carries limits, bands, notify targets, voltages or the entity
    ids of the inputs, so a non-admin client can receive it.

    Returns:
        The JSON-ready status of the site.

    """
    coordinator = entry.runtime_data.coordinator
    snapshot = coordinator.data
    return {
        "entry_id": entry.entry_id,
        "name": coordinator.site.site.name or entry.title,
        "monitor_only": coordinator.site.site.monitor_only,
        "supply": {"state": snapshot.supply.state, "source": supply_source_text(coordinator, None)},
        "battery_runtime_h": snapshot.runtime_h,
        "paused_until": _iso(snapshot.paused_until),
        "loads": _loads(coordinator),
        "generators": _generators(coordinator),
        "recent": _recent(coordinator),
    }
