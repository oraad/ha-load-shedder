"""Tests for flow estimation, headroom and house-load helpers."""

from datetime import datetime, timedelta
import math

import pytest

from custom_components.load_shedder.coordinator.budget import (
    Flow,
    FlowEstimator,
    battery_runtime_h,
    compute_headroom,
    house_load_w,
    solar_surplus_w,
)
from custom_components.load_shedder.data import CapSpec, HouseLoadSpec, VoltageSpec

T0 = datetime(2026, 12, 10, 12, 0, 0)
VOLTAGE = VoltageSpec(None, None, nominal_v=220, min_v=187, pf_estimate=0.85)


def _t(seconds: float) -> datetime:
    return T0 + timedelta(seconds=seconds)


def test_restore_adds_immediately() -> None:
    """A restored load raises the estimate before any reading shows it."""
    est = FlowEstimator()
    est.on_reading("grid", 1000.0, None, _t(0))
    est.on_restore("grid", 500.0, _t(1))
    flow = est.estimate("grid", _t(2), 60)
    assert flow.watts == 1500.0
    assert flow.delta_w == 500.0
    assert flow.fresh is True


def test_load_delta_added_and_may_be_negative_when_fresh() -> None:
    """A load delta moves a fresh estimate either way."""
    est = FlowEstimator()
    est.on_reading("grid", 1000.0, None, _t(0))
    est.on_load_delta("grid", -200.0, _t(1))
    assert est.estimate("grid", _t(2), 60).watts == 800.0


def test_shed_subtracts_after_fresh_reading() -> None:
    """A shed never subtracts; a newer reading clears it as already reflected."""
    est = FlowEstimator()
    est.on_reading("grid", 3000.0, None, _t(0))
    est.on_shed("grid", "boiler", 2000.0, _t(1))
    assert est.estimate("grid", _t(2), 60).watts == 3000.0
    assert est.pending_sheds("grid") == ["boiler"]
    est.on_reading("grid", 1000.0, None, _t(5))
    assert est.pending_sheds("grid") == []
    assert est.estimate("grid", _t(6), 60).watts == 1000.0


def test_reading_not_newer_than_shed_keeps_it_pending() -> None:
    """A reading taken before the shed does not confirm it."""
    est = FlowEstimator()
    est.on_shed("grid", "boiler", 2000.0, _t(10))
    est.on_reading("grid", 3000.0, None, _t(5))
    assert est.pending_sheds("grid") == ["boiler"]
    assert est.pending_sheds("other") == []


def test_fresh_reading_resets() -> None:
    """A newer reading drops the deltas that came before it."""
    est = FlowEstimator()
    est.on_reading("grid", 1000.0, None, _t(0))
    est.on_restore("grid", 500.0, _t(1))
    est.on_reading("grid", 1400.0, None, _t(5))
    flow = est.estimate("grid", _t(6), 60)
    assert flow.watts == 1400.0
    assert flow.delta_w == 0.0
    est.on_restore("grid", 100.0, _t(7))
    assert est.estimate("grid", _t(8), 60).watts == 1500.0


def test_older_reading_ignored() -> None:
    """A reading older than the current one does not replace it."""
    est = FlowEstimator()
    est.on_reading("grid", 1000.0, None, _t(10))
    est.on_reading("grid", 5.0, None, _t(5))
    assert est.estimate("grid", _t(11), 60).watts == 1000.0


def test_stale_flow_not_fresh() -> None:
    """Past max age the flow is not fresh and only known increases stay."""
    est = FlowEstimator()
    est.on_reading("grid", 1000.0, None, _t(0))
    est.on_restore("grid", 500.0, _t(1))
    est.on_load_delta("grid", -300.0, _t(2))
    flow = est.estimate("grid", _t(200), 120)
    assert flow.fresh is False
    assert flow.watts == 1500.0
    assert flow.last_reading == _t(0)
    assert est.estimate("grid", _t(120), 120).fresh is True


def test_no_reading_is_unknown() -> None:
    """Without any reading the flow is unknown, not zero."""
    est = FlowEstimator()
    assert est.estimate("grid", _t(0), 60) == Flow(None, None, False, None)
    est.on_restore("grid", 500.0, _t(1))
    assert est.estimate("grid", _t(2), 60) == Flow(None, None, False, None)


def test_amps_only_reading_keeps_watts_unknown() -> None:
    """A reading with only amps leaves watts None and carries the amps."""
    est = FlowEstimator()
    est.on_reading("grid", None, 8.0, _t(0))
    est.on_restore("grid", 220.0, _t(1))
    flow = est.estimate("grid", _t(2), 60)
    assert (flow.watts, flow.amps, flow.delta_w) == (None, 8.0, 220.0)


def test_update_interval() -> None:
    """The estimator exposes the median reading interval."""
    est = FlowEstimator()
    assert est.update_interval_s("grid") is None
    for offset in (0, 10, 20):
        est.on_reading("grid", 1.0, None, _t(offset))
    assert est.update_interval_s("grid") == 10.0


def test_headroom_amps_from_watts_low_voltage() -> None:
    """Without live voltage, amps from watts use min voltage and the power factor."""
    cap = CapSpec(max_current_a=5, max_power_w=None)
    result = compute_headroom(cap, Flow(1000.0, None, True, T0), VOLTAGE, None, 0)
    assert result.amps is not None
    assert math.isclose(result.amps, 4.5 - 1000 / (187 * 0.85))
    assert result.watts is None
    assert result.binding == "a"
    assert result.over_target is True
    assert result.over_cap is True


def test_headroom_live_voltage_used() -> None:
    """A live voltage replaces the minimum voltage for amps from watts."""
    cap = CapSpec(max_current_a=5, max_power_w=None)
    result = compute_headroom(cap, Flow(1000.0, None, True, T0), VOLTAGE, 230.0, 0)
    assert result.amps is not None
    assert math.isclose(result.amps, 4.5 - 1000 / (230 * 0.85))
    assert result.over_target is True
    assert result.over_cap is True


@pytest.mark.parametrize("bad", [0.0, -5.0])
def test_headroom_non_positive_live_voltage_is_missing(bad: float) -> None:
    """A live voltage of zero or below falls back to min voltage instead of dividing by zero."""
    cap = CapSpec(max_current_a=5, max_power_w=None)
    result = compute_headroom(cap, Flow(1000.0, None, True, T0), VOLTAGE, bad, 0)
    assert result.amps is not None
    assert math.isclose(result.amps, 4.5 - 1000 / (187 * 0.85))


def test_headroom_measured_amps_not_estimated() -> None:
    """Measured amps are used as is; watts come from live or nominal voltage, PF 1."""
    cap = CapSpec(max_current_a=10, max_power_w=2000)
    result = compute_headroom(cap, Flow(None, 6.0, True, T0), VOLTAGE, None, 0)
    assert result.amps == pytest.approx(3.0)
    assert result.watts == pytest.approx(1800 - 6.0 * 220)
    live = compute_headroom(cap, Flow(None, 6.0, True, T0), VOLTAGE, 240.0, 0)
    assert live.watts == pytest.approx(1800 - 6.0 * 240)


def test_headroom_delta_added_to_measured_amps() -> None:
    """A watts delta on top of measured amps is added in amps at low voltage."""
    cap = CapSpec(max_current_a=10, max_power_w=2000)
    result = compute_headroom(cap, Flow(None, 6.0, True, T0, 500.0), VOLTAGE, None, 0)
    assert result.amps == pytest.approx(9.0 - 6.0 - 500 / (187 * 0.85))
    assert result.watts == pytest.approx(1800 - 6.0 * 220 - 500)


def test_headroom_negative_delta_on_measured_amps_conservative() -> None:
    """A negative delta is converted at nominal voltage and PF 1, so the drop is not overstated."""
    cap = CapSpec(max_current_a=10, max_power_w=None)
    result = compute_headroom(cap, Flow(None, 6.0, True, T0, -500.0), VOLTAGE, 230.0, 0)
    assert result.amps == pytest.approx(9.0 - (6.0 - 500 / 230))
    no_live = compute_headroom(cap, Flow(None, 6.0, True, T0, -500.0), VOLTAGE, None, 0)
    assert no_live.amps == pytest.approx(9.0 - (6.0 - 500 / 220))


def test_none_reading_is_ignored() -> None:
    """A reading with neither watts nor amps keeps the last reading, deltas and pending sheds."""
    est = FlowEstimator()
    est.on_reading("grid", 1000.0, None, _t(0))
    est.on_restore("grid", 500.0, _t(1))
    est.on_shed("grid", "boiler", 2000.0, _t(2))
    est.on_reading("grid", None, None, _t(5))
    flow = est.estimate("grid", _t(6), 60)
    assert (flow.watts, flow.last_reading) == (1500.0, _t(0))
    assert est.pending_sheds("grid") == ["boiler"]
    assert est.update_interval_s("grid") is None
    assert est.estimate("grid", _t(100), 60).fresh is False


def test_headroom_margin_applied_in_both_units() -> None:
    """The margin shrinks the headroom in watts and in amps."""
    cap = CapSpec(max_current_a=10, max_power_w=2000)
    result = compute_headroom(cap, Flow(1000.0, None, True, T0), VOLTAGE, None, 100)
    assert result.watts == pytest.approx(1800 - 1000 - 100)
    assert result.amps == pytest.approx(9 - 1000 / (187 * 0.85) - 100 / (187 * 0.85))


def test_headroom_both_caps_binding_reported() -> None:
    """The cap with the smaller headroom fraction is the binding one."""
    flow = Flow(1000.0, None, True, T0)
    amps_bind = compute_headroom(CapSpec(max_current_a=6.5, max_power_w=5000), flow, VOLTAGE, None, 0)
    assert amps_bind.binding == "a"
    assert amps_bind.over_target is True
    assert amps_bind.over_cap is False
    watts_bind = compute_headroom(CapSpec(max_current_a=50, max_power_w=1050), flow, VOLTAGE, None, 0)
    assert watts_bind.binding == "w"
    assert watts_bind.over_target is True


def test_headroom_no_caps_or_unknown_flow() -> None:
    """No caps gives no binding; unknown flow gives no headroom and no over flags."""
    none = compute_headroom(CapSpec(None, None), Flow(1000.0, None, True, T0), VOLTAGE, None, 0)
    assert (none.watts, none.amps, none.binding, none.over_cap) == (None, None, None, False)
    unknown = compute_headroom(CapSpec(10, 2000), Flow(None, None, False, None), VOLTAGE, None, 0)
    assert (unknown.watts, unknown.amps, unknown.binding) == (None, None, None)
    assert unknown.over_target is False
    assert unknown.over_cap is False


def test_headroom_zero_target_binds() -> None:
    """A cap with a zero target never divides by zero and is binding."""
    cap = CapSpec(max_current_a=10, max_power_w=0)
    result = compute_headroom(cap, Flow(100.0, None, True, T0), VOLTAGE, None, 0)
    assert result.binding == "w"
    assert result.over_cap is True


def test_house_load_modes() -> None:
    """measured, sum_of_loads and none modes."""
    assert house_load_w(HouseLoadSpec("measured"), None, None, [], [], 700.0) == 700.0
    assert house_load_w(HouseLoadSpec("measured"), None, None, [], [], None) is None
    assert house_load_w(HouseLoadSpec("sum_of_loads"), None, None, [], [100.0, None, 50.0], None) == 150.0
    assert house_load_w(HouseLoadSpec("sum_of_loads"), None, None, [], [None], None) is None
    assert house_load_w(HouseLoadSpec("none"), 1.0, 1.0, [1.0], [1.0], 1.0) is None


def test_house_load_derived() -> None:
    """Derived load is solar plus battery discharge plus external flows."""
    spec = HouseLoadSpec("derived")
    assert house_load_w(spec, 1000.0, -200.0, [300.0, 100.0], [], None) == 1200.0


def test_house_load_derived_none_if_term_missing() -> None:
    """Any missing term makes the derived load unknown, never a partial sum."""
    spec = HouseLoadSpec("derived")
    assert house_load_w(spec, None, 0.0, [], [], None) is None
    assert house_load_w(spec, 1000.0, None, [], [], None) is None
    assert house_load_w(spec, 1000.0, 0.0, [None], [], None) is None


def test_battery_runtime_to_floor() -> None:
    """80 % of 10 kWh down to a 20 % floor at 1000 W is 6 hours."""
    assert battery_runtime_h(80, 10, 1000, 20) == 6.0


def test_battery_runtime_none_cases() -> None:
    """Missing input or no discharge has no runtime; below the floor is zero."""
    assert battery_runtime_h(None, 10, 1000, 20) is None
    assert battery_runtime_h(80, None, 1000, 20) is None
    assert battery_runtime_h(80, 10, None, 20) is None
    assert battery_runtime_h(80, 10, 0, 20) is None
    assert battery_runtime_h(80, 10, -500, 20) is None
    assert battery_runtime_h(10, 10, 1000, 20) == 0.0


def test_solar_surplus_never_negative() -> None:
    """Surplus is solar minus house, floored at zero; missing input is unknown."""
    assert solar_surplus_w(2000.0, 500.0) == 1500.0
    assert solar_surplus_w(300.0, 500.0) == 0.0
    assert solar_surplus_w(None, 500.0) is None
    assert solar_surplus_w(300.0, None) is None
