"""Estimate the flow of a source between slow readings and compare it with its caps; unknown is never 0."""

from collections.abc import Sequence
from dataclasses import dataclass, field
from datetime import datetime
from typing import Literal

from custom_components.load_shedder.data import CapSpec, HouseLoadSpec, VoltageSpec
from custom_components.load_shedder.utils.interval import UpdateIntervalTracker
from custom_components.load_shedder.utils.units import amps_from_watts, watts_from_amps


@dataclass
class Flow:
    """Estimated flow of a source: the last reading plus what loads added since."""

    watts: float | None
    amps: float | None
    fresh: bool
    last_reading: datetime | None
    delta_w: float = 0.0


@dataclass
class Headroom:
    """Room left under the target of each cap, and which cap limits first."""

    watts: float | None
    amps: float | None
    binding: Literal["w", "a"] | None
    over_target: bool
    over_cap: bool


@dataclass
class _Reading:
    watts: float | None
    amps: float | None
    ts: datetime


@dataclass
class _SourceState:
    reading: _Reading | None = None
    deltas: list[tuple[datetime, float]] = field(default_factory=list)
    sheds: list[tuple[str, datetime, float]] = field(default_factory=list)
    interval: UpdateIntervalTracker = field(default_factory=UpdateIntervalTracker)


class FlowEstimator:
    """Keep a running flow estimate per source between slow sensor readings."""

    def __init__(self) -> None:
        """Start with no sources known."""
        self._sources: dict[str, _SourceState] = {}

    def _state(self, source_id: str) -> _SourceState:
        return self._sources.setdefault(source_id, _SourceState())

    def on_reading(self, source_id: str, watts: float | None, amps: float | None, ts: datetime) -> None:
        """Take a new sensor reading; deltas and sheds older than it are already in the reading."""
        if watts is None and amps is None:
            return
        state = self._state(source_id)
        if state.reading is not None and ts < state.reading.ts:
            return
        state.reading = _Reading(watts, amps, ts)
        state.interval.record(ts)
        state.deltas = [delta for delta in state.deltas if delta[0] >= ts]
        state.sheds = [shed for shed in state.sheds if shed[1] >= ts]

    def on_load_delta(self, source_id: str, delta_w: float, ts: datetime) -> None:
        """Add a change in load power seen since the last reading."""
        self._state(source_id).deltas.append((ts, delta_w))

    def on_restore(self, source_id: str, load_w: float, ts: datetime) -> None:
        """Add a restored load at once; it may draw before the sensor shows it."""
        self._state(source_id).deltas.append((ts, load_w))

    def on_shed(self, source_id: str, load_id: str, load_w: float, ts: datetime) -> None:
        """Remember a shed. Nothing is subtracted: only a reading proves the load is gone."""
        self._state(source_id).sheds.append((load_id, ts, load_w))

    def pending_sheds(self, source_id: str) -> list[str]:
        """Return loads shed but not yet confirmed by a newer reading."""
        state = self._sources.get(source_id)
        return [] if state is None else [load_id for load_id, _, _ in state.sheds]

    def update_interval_s(self, source_id: str) -> float | None:
        """Return the median seconds between readings of a source, if known."""
        state = self._sources.get(source_id)
        return None if state is None else state.interval.median_s

    def estimate(self, source_id: str, now: datetime, max_age_s: float) -> Flow:
        """Return the flow now; stale readings keep only known increases, never decreases."""
        state = self._sources.get(source_id)
        if state is None or state.reading is None:
            return Flow(None, None, False, None)
        reading = state.reading
        fresh = (now - reading.ts).total_seconds() <= max_age_s
        deltas = [delta for _, delta in state.deltas]
        delta_w = sum(deltas) if fresh else sum(delta for delta in deltas if delta > 0)
        watts = None if reading.watts is None else reading.watts + delta_w
        return Flow(watts, reading.amps, fresh, reading.ts, delta_w)


def _usable(volts: float | None) -> float | None:
    """A live voltage of zero or below is a bad reading, treated as missing."""
    return volts if volts is not None and volts > 0 else None


def _fraction(room: float, target: float) -> float:
    return room / target if target > 0 else float("-inf")


def compute_headroom(
    cap: CapSpec,
    flow: Flow,
    voltage: VoltageSpec,
    live_volts: float | None,
    margin_w: float,
) -> Headroom:
    """
    Compare the flow with the cap targets in watts and amps, converting conservatively.

    Amps from watts use the live voltage or the minimum voltage and the estimate power
    factor; watts from amps use the live voltage or the nominal voltage. A measured
    amps value is never replaced by an estimate. Unknown flow gives no headroom.

    Returns:
        The headroom in each cap, the binding cap and the over-target and over-cap flags.

    """
    if flow.watts is None and flow.amps is None:
        return Headroom(None, None, None, over_target=False, over_cap=False)
    live = _usable(live_volts)
    low_v = live or voltage.min_v
    pf = voltage.pf_estimate

    if flow.watts is not None:
        flow_w = flow.watts
    else:
        assert flow.amps is not None
        flow_w = watts_from_amps(flow.amps, live or voltage.nominal_v) + flow.delta_w
    if flow.amps is not None:
        if flow.delta_w >= 0:
            delta_a = amps_from_watts(flow.delta_w, low_v, pf)
        else:
            delta_a = amps_from_watts(flow.delta_w, live or voltage.nominal_v, 1.0)
        flow_a = flow.amps + delta_a
    else:
        assert flow.watts is not None
        flow_a = amps_from_watts(flow.watts, low_v, pf)

    headroom_w: float | None = None
    headroom_a: float | None = None
    fractions: dict[Literal["w", "a"], float] = {}
    over_target = False
    over_cap = False
    if cap.max_power_w is not None:
        target_w = cap.max_power_w * cap.target_pct / 100
        headroom_w = target_w - flow_w - margin_w
        fractions["w"] = _fraction(headroom_w, target_w)
        over_target |= flow_w > target_w
        over_cap |= flow_w > cap.max_power_w
    if cap.max_current_a is not None:
        target_a = cap.max_current_a * cap.target_pct / 100
        headroom_a = target_a - flow_a - amps_from_watts(margin_w, low_v, pf)
        fractions["a"] = _fraction(headroom_a, target_a)
        over_target |= flow_a > target_a
        over_cap |= flow_a > cap.max_current_a
    binding = min(fractions, key=lambda key: fractions[key], default=None)
    return Headroom(headroom_w, headroom_a, binding, over_target, over_cap)


def house_load_w(
    spec: HouseLoadSpec,
    solar_w: float | None,
    battery_discharge_w: float | None,
    external_flows_w: Sequence[float | None],
    load_powers_w: Sequence[float | None],
    measured_w: float | None,
) -> float | None:
    """
    Return the house load for sources without a flow sensor; None when it cannot be known.

    Returns:
        The load in watts, or None when a needed term is missing or the mode is ``none``.

    """
    if spec.mode == "measured":
        return measured_w
    if spec.mode == "derived":
        terms = (solar_w, battery_discharge_w, *external_flows_w)
        if any(term is None for term in terms):
            return None
        return sum(term for term in terms if term is not None)
    if spec.mode == "sum_of_loads":
        known = [power for power in load_powers_w if power is not None]
        return sum(known) if known else None
    return None


def battery_runtime_h(
    soc_pct: float | None,
    capacity_kwh: float | None,
    discharge_w: float | None,
    floor_pct: float,
) -> float | None:
    """
    Return hours until the battery reaches its floor at the present discharge.

    Returns:
        Hours, or None when inputs are missing or the battery is not discharging.

    """
    if soc_pct is None or capacity_kwh is None or discharge_w is None or discharge_w <= 0:
        return None
    return max(0.0, soc_pct - floor_pct) / 100 * capacity_kwh * 1000 / discharge_w


def solar_surplus_w(solar_w: float | None, house_w: float | None) -> float | None:
    """
    Return solar power left after the house load, never negative.

    Returns:
        Surplus watts, or None when either input is missing.

    """
    if solar_w is None or house_w is None:
        return None
    return max(0.0, solar_w - house_w)
