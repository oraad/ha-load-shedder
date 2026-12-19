"""Tier policy: which tiers may run, with battery hysteresis and a floor."""

from collections.abc import Mapping, Sequence
from dataclasses import dataclass, field
from typing import Any

from custom_components.load_shedder.data import TierSpec

from .reasons import Reason
from .supply import SupplyState

_BATTERY = "battery"


@dataclass
class PolicyInputs:
    """Everything the tier policy reads."""

    supply: SupplyState
    soc: float | None
    permissions: Mapping[str, bool | None]
    surplus_w: float | None
    battery_floor_pct: float | None
    floor_latched: bool = False
    level_unit: str = "%"


@dataclass
class TierDecision:
    """Whether one tier may run, and why."""

    allowed: bool
    reason: str
    params: Mapping[str, Any] = field(default_factory=dict)


def battery_floor_active(
    supply: SupplyState,
    soc: float | None,
    floor_pct: float | None,
    lowest_tier: TierSpec | None,
    latched: bool,
) -> bool:
    """Whether the admin battery floor holds every tier off (latched with hysteresis)."""
    if floor_pct is None:
        return False
    if latched and supply.state not in (_BATTERY, "undetermined", "off"):
        return False
    if soc is None:
        return latched
    if latched:
        width = 0.0
        if lowest_tier and lowest_tier.shed_below is not None and lowest_tier.restore_above is not None:
            width = lowest_tier.restore_above - lowest_tier.shed_below
        return soc < floor_pct + width
    return supply.state == _BATTERY and soc < floor_pct


def _stale(tier: TierSpec, previous: bool) -> TierDecision:
    if tier.stale_policy == "hold":
        return TierDecision(previous, Reason.STALE_HOLD)
    return TierDecision(False, Reason.STALE_SHED)


def _evaluate_tier(tier: TierSpec, inputs: PolicyInputs, previous: bool) -> TierDecision:
    supply = inputs.supply
    state = supply.state
    if state == "off":
        return TierDecision(False, Reason.SOURCE_NOT_ALLOWED)
    if state == "undetermined":
        return _stale(tier, previous)
    if state == "ambiguous":
        if not supply.candidates <= tier.allowed_sources:
            return TierDecision(False, Reason.AMBIGUOUS_SUPPLY, {"candidates": sorted(supply.candidates)})
        band = bool(supply.candidates & tier.band_applies_on)
    else:
        if state not in tier.allowed_sources:
            return TierDecision(False, Reason.SOURCE_NOT_ALLOWED)
        band = state in tier.band_applies_on

    reason: str = Reason.ON
    params: dict[str, Any] = {}
    if band and tier.shed_below is not None and tier.restore_above is not None:
        soc = inputs.soc
        if soc is None:
            return _stale(tier, previous)
        volts = inputs.level_unit == "V"
        reason = Reason.BATTERY_BAND_VOLTS if volts else Reason.BATTERY_BAND
        params = {"level" if volts else "soc": soc, "shed_below": tier.shed_below, "restore_above": tier.restore_above}
        if soc < tier.shed_below:
            return TierDecision(False, reason, params)
        if soc < tier.restore_above:
            if not previous:
                return TierDecision(False, reason, params)
            params = {}

    if tier.permission_entity is not None:
        permitted = inputs.permissions.get(tier.permission_entity)
        if permitted is None:
            return _stale(tier, previous)
        if not permitted:
            return TierDecision(False, Reason.PERMISSION_OFF)
    if tier.surplus_min_w is not None:
        if inputs.surplus_w is None:
            return _stale(tier, previous)
        if inputs.surplus_w < tier.surplus_min_w:
            return TierDecision(False, Reason.NO_SURPLUS, {"surplus_w": inputs.surplus_w, "min_w": tier.surplus_min_w})
    return TierDecision(True, reason, params)


def evaluate_tiers(
    tiers: Sequence[TierSpec],
    inputs: PolicyInputs,
    previous: Mapping[str, bool],
) -> dict[str, TierDecision]:
    """Decide per tier whether it may run; a shed tier sheds every lower level too."""
    if inputs.floor_latched:
        params = {"soc": inputs.soc, "floor": inputs.battery_floor_pct}
        return {t.id: TierDecision(False, Reason.BATTERY_FLOOR, params) for t in tiers}

    decisions = {t.id: _evaluate_tier(t, inputs, previous.get(t.id, True)) for t in tiers}
    for tier in sorted(tiers, key=lambda t: t.level):
        shed_above = [t for t in tiers if t.level > tier.level and not decisions[t.id].allowed]
        if decisions[tier.id].allowed and shed_above:
            culprit = min(shed_above, key=lambda t: t.level)
            decisions[tier.id] = TierDecision(False, Reason.LOWER_THAN_SHED_TIER, {"tier": culprit.name})
    return decisions
