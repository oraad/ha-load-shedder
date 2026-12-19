"""Tests for the budget guard, admission control, restore pacing and lockout."""

from datetime import UTC, datetime, timedelta

import pytest

from custom_components.load_shedder.coordinator.budget import Headroom
from custom_components.load_shedder.coordinator.guard import (
    LockoutTracker,
    RestoreScheduler,
    admission_ok,
    guard_should_shed,
    select_sheds,
)
from custom_components.load_shedder.data import CapSpec, LoadSpec, ShedAction

T0 = datetime(2026, 12, 10, 12, 0, tzinfo=UTC)


def _load(load_id: str) -> LoadSpec:
    return LoadSpec(
        id=load_id,
        name=load_id,
        entity_id=f"switch.{load_id}",
        tier_id="t",
        order=0,
        action=ShedAction(kind="turn_off"),
        power_entity=None,
        current_entity=None,
        rated_w=1000,
        surge_factor=1,
        min_on_s=0,
        min_off_s=0,
    )


def _hr(watts: float | None, amps: float | None = None, *, over_target: bool, over_cap: bool = False) -> Headroom:
    return Headroom(watts=watts, amps=amps, binding="w", over_target=over_target, over_cap=over_cap)


def test_select_sheds_multiple_for_large_deficit() -> None:
    loads = [_load("a"), _load("b"), _load("c")]
    assert select_sheds(loads, 2500, {"a": 1000, "b": 2000, "c": 500}) == ["a", "b"]


def test_select_sheds_at_least_one() -> None:
    loads = [_load("a"), _load("b")]
    assert select_sheds(loads, 0, {"a": 100}) == ["a"]
    assert select_sheds(loads, 500, {}) == ["a", "b"]
    assert select_sheds([], 500, {}) == []


def test_strict_sheds_over_target() -> None:
    cap = CapSpec(max_current_a=None, max_power_w=10000)
    assert guard_should_shed(cap, _hr(-100, over_target=True), None, T0)
    assert not guard_should_shed(cap, _hr(100, over_target=False), None, T0)


def test_unknown_headroom_never_sheds() -> None:
    cap = CapSpec(max_current_a=None, max_power_w=10000)
    assert not guard_should_shed(cap, None, None, T0)
    assert not guard_should_shed(cap, _hr(None, None, over_target=True), None, T0)


def test_tolerant_waits_allowance() -> None:
    cap = CapSpec(
        max_current_a=None, max_power_w=10000, profile="tolerant", tolerant_over_pct=10, tolerant_duration_s=60
    )
    # target 9000 W, allowance 900 W
    assert not guard_should_shed(cap, _hr(-500, over_target=True), None, T0)
    assert guard_should_shed(cap, _hr(-1000, over_target=True), None, T0)
    # within allowance but over for long enough
    assert not guard_should_shed(cap, _hr(-500, over_target=True), T0 - timedelta(seconds=30), T0)
    assert guard_should_shed(cap, _hr(-500, over_target=True), T0 - timedelta(seconds=60), T0)
    # not over target at all
    assert not guard_should_shed(cap, _hr(500, over_target=False), T0 - timedelta(hours=1), T0)


def test_tolerant_amps_allowance() -> None:
    cap = CapSpec(max_current_a=50, max_power_w=None, profile="tolerant", tolerant_over_pct=10, tolerant_duration_s=60)
    # target 45 A, allowance 4.5 A
    assert not guard_should_shed(cap, _hr(None, -3, over_target=True), None, T0)
    assert guard_should_shed(cap, _hr(None, -5, over_target=True), None, T0)


def _both_limits() -> CapSpec:
    return CapSpec(
        max_current_a=50, max_power_w=10000, profile="tolerant", tolerant_over_pct=10, tolerant_duration_s=60
    )


def test_tolerant_sheds_when_only_the_amps_limit_is_over_target() -> None:
    # watts: 500 W free; amps: target 45 A, allowance 4.5 A, 5 A over
    assert guard_should_shed(_both_limits(), _hr(500, -5, over_target=True), None, T0)


def test_tolerant_sheds_when_the_amps_allowance_is_exceeded_but_watts_is_not() -> None:
    # watts: 500 W over, allowance 900 W; amps: 5 A over, allowance 4.5 A
    assert guard_should_shed(_both_limits(), _hr(-500, -5, over_target=True), None, T0)
    # both inside their allowance: wait for the duration
    assert not guard_should_shed(_both_limits(), _hr(-500, -3, over_target=True), None, T0)


def test_tolerant_immediate_over_cap() -> None:
    cap = CapSpec(
        max_current_a=None, max_power_w=10000, profile="tolerant", tolerant_over_pct=10, tolerant_duration_s=60
    )
    assert guard_should_shed(cap, _hr(-50, over_target=True, over_cap=True), None, T0)


def test_tolerant_missing_fields_behaves_strict() -> None:
    cap = CapSpec(max_current_a=None, max_power_w=10000, profile="tolerant")
    assert guard_should_shed(cap, _hr(-1, over_target=True), None, T0)


def test_inverter_enforced_cap_does_not_shed() -> None:
    cap = CapSpec(max_current_a=None, max_power_w=10000, inverter_enforced=True)
    assert not guard_should_shed(cap, _hr(-5000, over_target=True, over_cap=True), None, T0)


def test_admission_surge() -> None:
    assert not admission_ok(2000, 800, 3, 0)
    assert admission_ok(2400, 800, 3, 0)
    assert not admission_ok(2400, 800, 3, 50)
    assert admission_ok(None, 800, 3, 0)


def test_restore_first_always_ready() -> None:
    assert RestoreScheduler().ready("s", T0, 30, None, None)


def test_restore_gap_uses_interval() -> None:
    sch = RestoreScheduler()
    sch.mark_restored("s", T0)
    reading = T0 + timedelta(seconds=5)
    assert not sch.ready("s", T0 + timedelta(seconds=39), 30, 20, reading)
    assert sch.ready("s", T0 + timedelta(seconds=40), 30, 20, reading)
    # no interval: plain gap
    assert not sch.ready("s", T0 + timedelta(seconds=29), 30, None, reading)
    assert sch.ready("s", T0 + timedelta(seconds=30), 30, None, reading)


def test_restore_needs_newer_reading() -> None:
    sch = RestoreScheduler()
    sch.mark_restored("s", T0)
    later = T0 + timedelta(seconds=60)
    assert not sch.ready("s", later, 30, None, None)
    assert not sch.ready("s", later, 30, None, T0)
    assert sch.ready("s", later, 30, None, T0 + timedelta(seconds=1))
    # policy-only restore: gap only
    assert sch.ready("s", later, 30, None, None, measured=False)


def test_restore_scheduler_roundtrip() -> None:
    sch = RestoreScheduler()
    sch.mark_restored("s", T0)
    again = RestoreScheduler.restore(sch.dump())
    assert not again.ready("s", T0 + timedelta(seconds=5), 30, None, None, measured=False)
    assert again.ready("s", T0 + timedelta(seconds=30), 30, None, None, measured=False)


def test_lockout_after_three() -> None:
    lock = LockoutTracker()
    results = []
    for i in range(3):
        now = T0 + timedelta(minutes=i * 10)
        lock.record_restore("l", now)
        results.append(lock.record_guard_shed("l", now + timedelta(minutes=1)))
    assert results == [False, False, True]
    assert lock.is_locked("l")
    assert lock.record_guard_shed("l", T0 + timedelta(hours=5))


def test_lockout_shed_without_recent_restore_resets() -> None:
    lock = LockoutTracker()
    lock.record_restore("l", T0)
    assert not lock.record_guard_shed("l", T0 + timedelta(minutes=1))
    assert not lock.record_guard_shed("l", T0 + timedelta(minutes=45))
    lock.record_restore("l", T0 + timedelta(minutes=50))
    assert not lock.record_guard_shed("l", T0 + timedelta(minutes=51))
    assert not lock.record_guard_shed("m", T0)  # never restored


def test_lockout_cleared_on_supply_change() -> None:
    lock = LockoutTracker()
    for load in ("a", "b"):
        for _ in range(3):
            lock.record_restore(load, T0)
            lock.record_guard_shed(load, T0)
    assert lock.is_locked("a")
    assert lock.is_locked("b")
    lock.clear("a")
    assert not lock.is_locked("a")
    assert lock.is_locked("b")
    lock.on_supply_change()
    assert not lock.is_locked("b")


def test_lockout_roundtrip() -> None:
    lock = LockoutTracker()
    for _ in range(3):
        lock.record_restore("a", T0)
        lock.record_guard_shed("a", T0)
    lock.record_restore("b", T0)
    lock.record_guard_shed("b", T0)
    again = LockoutTracker.restore(lock.dump())
    assert again.is_locked("a")
    assert not again.is_locked("b")
    again.record_restore("b", T0)
    assert not again.record_guard_shed("b", T0)
    assert again.record_guard_shed("b", T0)


def test_restore_scheduler_drops_unreadable_entries(caplog: pytest.LogCaptureFixture) -> None:
    again = RestoreScheduler.restore({"good": T0.isoformat(), "bad": "not a time", "worse": 5})
    assert again.dump() == {"good": T0.isoformat()}
    assert "bad" in caplog.text


def test_lockout_restore_drops_unreadable_entries(caplog: pytest.LogCaptureFixture) -> None:
    again = LockoutTracker.restore(
        {"restored": {"a": T0.isoformat(), "b": "garbage"}, "counts": {"a": 1, "b": "x"}, "locked": ["a"]}
    )
    assert again.dump() == {"restored": {"a": T0.isoformat()}, "counts": {"a": 1}, "locked": ["a"]}
    messages = [record.getMessage() for record in caplog.records]
    assert any(m.startswith("Dropping unreadable stored lockout restore time for b:") for m in messages)


def test_lockout_and_scheduler_restore_tolerate_wrong_shapes() -> None:
    assert LockoutTracker.restore({"restored": "nope", "counts": 3, "locked": None}).dump() == {
        "restored": {},
        "counts": {},
        "locked": [],
    }
    assert RestoreScheduler.restore({}).dump() == {}
