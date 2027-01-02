"""Tests for the pure decision engine."""

from collections.abc import Mapping
from dataclasses import replace
from datetime import UTC, datetime, timedelta
import json
from typing import Any

import pytest

from custom_components.load_shedder.coordinator.engine import Engine, EngineSnapshot, LoadStatus, PlannedAction
from custom_components.load_shedder.coordinator.engine_types import BatteryLimit
from custom_components.load_shedder.coordinator.freshness import ReportLog
from custom_components.load_shedder.coordinator.reasons import Reason, StatusReason
from custom_components.load_shedder.coordinator.store import RuntimeData
from custom_components.load_shedder.data import (
    BatterySpec,
    CapSpec,
    EvidenceSpec,
    GeneratorSpec,
    HouseLoadSpec,
    InputGroupSpec,
    LoadSpec,
    ShedAction,
    SiteConfig,
    SiteSpec,
    SourceSpec,
    TierSpec,
    VoltageSpec,
)
from homeassistant.core import State

T0 = datetime(2026, 12, 10, 12, 0, tzinfo=UTC)
FOREVER = 1e9


def at(seconds: float) -> datetime:
    return T0 + timedelta(seconds=seconds)


class World:
    """A fake state machine: entity id to State."""

    def __init__(self) -> None:
        self.states: dict[str, State] = {}

    def put(self, entity_id: str, value: Any, unit: str | None = None, when: datetime = T0) -> None:
        attributes = {} if unit is None else {"unit_of_measurement": unit}
        self.states[entity_id] = State(
            entity_id, str(value), attributes, last_changed=when, last_reported=when, last_updated=when
        )

    def drop(self, entity_id: str) -> None:
        self.states.pop(entity_id, None)

    def __call__(self, entity_id: str) -> State | None:
        return self.states.get(entity_id)


def tier(tier_id: str, level: int, allowed: tuple[str, ...] = ("grid", "battery"), **kwargs: Any) -> TierSpec:
    return TierSpec(tier_id, tier_id, level, frozenset(allowed), **kwargs)


def load(
    load_id: str,
    tier_id: str = "t1",
    order: int = 0,
    rated_w: float = 300,
    **kwargs: Any,
) -> LoadSpec:
    return LoadSpec(
        id=load_id,
        name=load_id,
        entity_id=kwargs.pop("entity_id", f"switch.{load_id}"),
        tier_id=tier_id,
        order=order,
        action=ShedAction("turn_off"),
        power_entity=kwargs.pop("power_entity", None),
        current_entity=None,
        rated_w=rated_w,
        surge_factor=kwargs.pop("surge_factor", 1.0),
        min_on_s=kwargs.pop("min_on_s", 0),
        min_off_s=kwargs.pop("min_off_s", 0),
        **kwargs,
    )


def grid(cap_w: float | None = 1000, *, flow: bool = True, source_id: str = "grid", **kwargs: Any) -> SourceSpec:
    return SourceSpec(
        id=source_id,
        kind="grid",
        name=source_id,
        evidence=(EvidenceSpec(f"sensor.{source_id}_status", "status", max_age_s=FOREVER),),
        flow=EvidenceSpec(f"sensor.{source_id}_w", "flow", max_age_s=FOREVER) if flow else None,
        cap=None if cap_w is None else CapSpec(None, cap_w),
        **kwargs,
    )


def battery(**kwargs: Any) -> SourceSpec:
    spec = BatterySpec(
        soc_entity=kwargs.pop("soc_entity", "sensor.soc"),
        voltage_entity=None,
        power_entity=kwargs.pop("power_entity", None),
        **kwargs,
    )
    return SourceSpec(id="bat", kind="battery", name="bat", battery=spec)


def generator(**kwargs: Any) -> SourceSpec:
    spec = {"starting": None, "warmup_s": 60, "output_entity": "switch.gen_out"} | kwargs
    return SourceSpec(
        id="gen",
        kind="generator",
        name="gen",
        evidence=(EvidenceSpec("sensor.gen_status", "status", max_age_s=FOREVER),),
        generator=GeneratorSpec(**spec),
    )


def make(
    *,
    sources: tuple[SourceSpec, ...] | None = None,
    tiers: tuple[TierSpec, ...] | None = None,
    loads: tuple[LoadSpec, ...] | None = None,
    groups: tuple[InputGroupSpec, ...] = (),
    data: RuntimeData | None = None,
    decisions: list[dict[str, Any]] | None = None,
    house: HouseLoadSpec = HouseLoadSpec("none"),
    grid_status: str = "connected",
    reports: ReportLog | None = None,
    **site: Any,
) -> tuple[Engine, World, RuntimeData]:
    sources = (grid(),) if sources is None else sources
    tiers = (tier("t1", 1), tier("t2", 2)) if tiers is None else tiers
    loads = (load("l1", order=0), load("l2", order=1), load("l3", "t2")) if loads is None else loads
    config = SiteConfig(
        site=SiteSpec(**{"name": "Home", "monitor_only": False, "house_load": house, **site}),
        sources={source.id: source for source in sources},
        groups={group.id: group for group in groups},
        tiers=tiers,
        loads={item.id: item for item in loads},
    )
    world = World()
    for item in loads:
        world.put(item.entity_id, "on")
    for source in sources:
        if source.kind == "grid":
            world.put(f"sensor.{source.id}_status", grid_status)
    data = RuntimeData() if data is None else data
    return Engine(config, data, decisions or (), reports=reports), world, data


def run(engine: Engine, world: World, seconds: float = 0) -> tuple[EngineSnapshot, list[PlannedAction]]:
    return engine.evaluate(world, at(seconds), at(seconds))


def kinds(actions: list[PlannedAction]) -> list[tuple[str, str]]:
    return [(action.kind, action.target_id) for action in actions]


def flow(world: World, watts: float, seconds: float = 0, source_id: str = "grid") -> None:
    world.put(f"sensor.{source_id}_w", watts, "W", at(seconds))


def applied(engine: Engine, actions: list[PlannedAction], seconds: float = 0, outcome: str = "applied") -> None:
    for action in actions:
        engine.apply_result(action, outcome, at(seconds))


# --- guard ---------------------------------------------------------------------------------------------------------


def test_engine_sheds_lowest_first_on_overload() -> None:
    engine, world, _ = make()
    flow(world, 1000)
    snapshot, actions = run(engine, world)
    assert actions == [PlannedAction("shed", "l1", StatusReason(Reason.OVERLOAD))]
    assert snapshot.overload is True
    assert snapshot.supply.state == "grid"
    assert snapshot.headroom["grid"].watts == pytest.approx(-100)
    assert snapshot.loads["l1"] == LoadStatus("shed", StatusReason(Reason.OVERLOAD), "t1", None)
    assert snapshot.loads["l3"].state == "on"


def test_guard_sheds_as_many_loads_as_the_deficit_needs() -> None:
    engine, world, _ = make()
    flow(world, 1500)
    _, actions = run(engine, world)
    assert kinds(actions) == [("shed", "l1"), ("shed", "l2")]


def test_known_w_prefers_measurement_and_falls_back_to_rating() -> None:
    loads = (load("l1", power_entity="sensor.l1_w"), load("l2", order=1), load("l3", order=2))
    engine, world, _ = make(loads=loads)
    flow(world, 1400)
    world.put("sensor.l1_w", 800, "W")
    _, actions = run(engine, world)
    assert kinds(actions) == [("shed", "l1")]

    engine, world, _ = make(loads=loads)
    flow(world, 1400)
    world.put("sensor.l1_w", 0, "W")
    _, actions = run(engine, world)
    assert kinds(actions) == [("shed", "l1"), ("shed", "l2")]


def test_engine_override_does_not_protect_from_guard() -> None:
    engine, world, _ = make()
    assert engine.set_override("l1", "keep_on", 60, "user", at(0)) == "granted"
    flow(world, 1000)
    _, actions = run(engine, world)
    assert kinds(actions) == [("shed", "l1")]


def test_engine_paused_still_guards() -> None:
    engine, world, _ = make()
    assert engine.set_pause(60, at(0)) == "granted"
    flow(world, 1000)
    _, actions = run(engine, world)
    assert kinds(actions) == [("shed", "l1")]


def test_guard_waits_for_a_fresh_reading_after_a_shed() -> None:
    engine, world, _ = make()
    flow(world, 1500)
    _, actions = run(engine, world)
    applied(engine, actions)
    world.put("switch.l1", "off")
    world.put("switch.l2", "off")
    _, actions = run(engine, world, 1)
    assert actions == []
    flow(world, 1000, 2)
    _, actions = run(engine, world, 2)
    assert kinds(actions) == [("shed", "l3")]


def test_guard_idle_without_any_flow() -> None:
    engine, world, _ = make()
    snapshot, actions = run(engine, world)
    assert actions == []
    assert snapshot.headroom["grid"].watts is None
    assert snapshot.overload is False


def test_third_guard_shed_after_restore_locks_the_load_out() -> None:
    engine, world, _ = make(loads=(load("l1"),))
    engine.apply_result(PlannedAction("restore", "l1", StatusReason(Reason.ON)), "applied", at(0))
    reasons = []
    for index in range(3):
        flow(world, 1000, 10 * index + 1)
        _, actions = run(engine, world, 10 * index + 1)
        reasons.append(actions[0].reason.key)
        applied(engine, actions, 10 * index + 1)
        if index < 2:
            engine.apply_result(PlannedAction("restore", "l1", StatusReason(Reason.ON)), "applied", at(10 * index + 2))
    assert reasons == [Reason.OVERLOAD] * 3
    snapshot, _ = run(engine, world, 40)
    assert snapshot.loads["l1"].state == "locked_out"
    assert engine.set_override("l1", "keep_on", 60, "user", at(40)) == "refused_locked"
    engine.clear_lockout("l1")
    assert engine.set_override("l1", "keep_on", 60, "user", at(40)) == "granted"


def test_failed_guard_sheds_never_lock_a_load_out() -> None:
    engine, world, _ = make(loads=(load("l1"),))
    engine.apply_result(PlannedAction("restore", "l1", StatusReason(Reason.ON)), "applied", at(0))
    for index in range(5):
        flow(world, 1000, index + 1)
        _, actions = run(engine, world, index + 1)
        assert kinds(actions) == [("shed", "l1")]
        applied(engine, actions, index + 1, "error")
    assert engine.set_override("l1", "keep_on", 60, "user", at(10)) == "granted"


def test_battery_supply_uses_inverter_limit() -> None:
    sources = (
        grid(None, flow=False),
        battery(inverter_limit_w=1000, inverter_output_entity="sensor.inv_w"),
    )
    engine, world, _ = make(sources=sources, grid_status="off")
    world.put("sensor.soc", 80, "%")
    world.put("sensor.inv_w", 1000, "W")
    snapshot, actions = run(engine, world)
    assert snapshot.supply.state == "battery"
    assert snapshot.headroom["battery"].watts == pytest.approx(-100)
    assert kinds(actions) == [("shed", "l1")]


def _limited_battery(**kwargs: Any) -> tuple[Engine, World]:
    sources = (grid(None, flow=False), battery(inverter_output_entity="sensor.inv_w", **kwargs))
    engine, world, _ = make(sources=sources, grid_status="off")
    world.put("sensor.soc", 80, "%")
    world.put("sensor.inv_w", 500, "W")
    return engine, world


def test_battery_cap_reads_limit_sensor() -> None:
    engine, world = _limited_battery(inverter_limit_entity="sensor.limit")
    world.put("sensor.limit", 9000, "W")
    run(engine, world)
    assert engine._cap_for("battery") == CapSpec(max_current_a=None, max_power_w=9000)  # noqa: SLF001 - the tick's cap is what is under test


def test_battery_cap_converts_kw() -> None:
    engine, world = _limited_battery(inverter_limit_entity="sensor.limit")
    world.put("sensor.limit", "12", "kW")
    run(engine, world)
    assert engine._cap_for("battery") == CapSpec(max_current_a=None, max_power_w=12000)  # noqa: SLF001 - the tick's cap is what is under test


def test_battery_cap_falls_back_to_number_when_sensor_unavailable() -> None:
    engine, world = _limited_battery(inverter_limit_entity="sensor.limit", inverter_limit_w=8000)
    world.put("sensor.limit", "unavailable", "W")
    run(engine, world)
    assert engine._cap_for("battery") == CapSpec(max_current_a=None, max_power_w=8000)  # noqa: SLF001 - the tick's cap is what is under test


@pytest.mark.parametrize("reading", [0, -500])
def test_battery_cap_falls_back_to_number_when_sensor_reads_zero_or_negative(reading: float) -> None:
    engine, world = _limited_battery(inverter_limit_entity="sensor.limit", inverter_limit_w=8000)
    world.put("sensor.limit", reading, "W")
    run(engine, world)
    assert engine._cap_for("battery") == CapSpec(max_current_a=None, max_power_w=8000)  # noqa: SLF001 - the tick's cap is what is under test


def test_battery_cap_absent_when_sensor_unreadable_and_no_number() -> None:
    engine, world = _limited_battery(inverter_limit_entity="sensor.limit")
    world.put("sensor.limit", "abc", "W")
    run(engine, world)
    assert engine._cap_for("battery") is None  # noqa: SLF001 - the tick's cap is what is under test


def test_battery_limit_states() -> None:
    engine, world = _limited_battery(inverter_limit_entity="sensor.limit", inverter_limit_w=12000)
    world.put("sensor.limit", 12000, "W")
    snapshot, _ = run(engine, world)
    assert snapshot.battery_limit == BatteryLimit("sensor", "sensor.limit")
    world.put("sensor.limit", "unavailable", "W")
    snapshot, _ = run(engine, world, 10)
    assert snapshot.battery_limit == BatteryLimit("number", "sensor.limit")
    assert engine._cap_for("battery") == CapSpec(max_current_a=None, max_power_w=12000)  # noqa: SLF001 - the tick's cap is under test
    world.put("sensor.limit", 12000, "W")
    snapshot, _ = run(engine, world, 20)
    assert snapshot.battery_limit == BatteryLimit("sensor", "sensor.limit")

    engine, world = _limited_battery()
    assert run(engine, world)[0].battery_limit == BatteryLimit("none", None)

    engine, world = _limited_battery(inverter_limit_w=12000)
    assert run(engine, world)[0].battery_limit == BatteryLimit("entered", None)

    engine, world = _limited_battery(inverter_limit_entity="sensor.limit")
    world.put("sensor.limit", "unavailable", "W")
    assert run(engine, world)[0].battery_limit == BatteryLimit("unknown", "sensor.limit")

    engine, world, _ = make(sources=(grid(),))
    assert run(engine, world)[0].battery_limit is None


def test_active_headroom_cap_a_and_target_pct() -> None:
    engine, world, _ = make(
        sources=(
            SourceSpec(
                id="grid",
                kind="grid",
                name="grid",
                flow=EvidenceSpec("sensor.grid_w", "flow", max_age_s=FOREVER),
                evidence=(EvidenceSpec("sensor.grid_status", "status", max_age_s=FOREVER),),
                cap=CapSpec(max_current_a=10, max_power_w=None, target_pct=90),
            ),
        )
    )
    flow(world, 500)
    active = run(engine, world)[0].active_headroom
    assert active is not None
    assert (active.cap_a, active.target_pct) == (10, 90)

    engine, world, _ = make(sources=(grid(1000),))
    flow(world, 500)
    active = run(engine, world)[0].active_headroom
    assert active is not None
    assert active.cap_a is None


def test_inverter_enforced_cap_warns_instead_of_shedding() -> None:
    source = SourceSpec(
        id="grid",
        kind="grid",
        name="grid",
        evidence=(EvidenceSpec("sensor.grid_status", "status", max_age_s=FOREVER),),
        flow=EvidenceSpec("sensor.grid_w", "flow", max_age_s=FOREVER),
        cap=CapSpec(None, 1000, inverter_enforced=True),
    )
    engine, world, _ = make(sources=(source,))
    flow(world, 1000)
    snapshot, actions = run(engine, world)
    assert actions == []
    assert "inverter_enforced_battery_draw" in snapshot.warnings


def test_flow_fallback_to_house_load() -> None:
    engine, world, _ = make(sources=(grid(flow=False),), house=HouseLoadSpec("measured", "sensor.house"))
    _, actions = run(engine, world)
    assert actions == []
    world.put("sensor.house", 1000, "W", at(5))
    _, actions = run(engine, world, 5)
    assert kinds(actions) == [("shed", "l1")]


def test_load_power_delta_raises_the_estimate_between_readings() -> None:
    loads = (load("l1", power_entity="sensor.l1_w"), load("l2", order=1))
    engine, world, _ = make(loads=loads)
    flow(world, 700)
    world.put("sensor.l1_w", 100, "W")
    snapshot, _ = run(engine, world)
    assert snapshot.headroom["grid"].watts == pytest.approx(200)
    world.put("sensor.l1_w", 400, "W", at(5))
    snapshot, _ = run(engine, world, 5)
    assert snapshot.headroom["grid"].watts == pytest.approx(-100)


def test_live_voltage_feeds_amps_headroom() -> None:
    source = SourceSpec(
        id="grid",
        kind="grid",
        name="grid",
        evidence=(EvidenceSpec("sensor.grid_status", "status", max_age_s=FOREVER),),
        flow=EvidenceSpec("sensor.grid_w", "flow", max_age_s=FOREVER),
        cap=CapSpec(10, None),
        voltage=VoltageSpec(None, "sensor.grid_v", 230, 195),
    )
    engine, world, _ = make(sources=(source,))
    flow(world, 2200)
    world.put("sensor.grid_v", 220, "V")
    snapshot, actions = run(engine, world)
    assert snapshot.headroom["grid"].amps == pytest.approx(9 - 2200 / (220 * 0.85))
    assert snapshot.headroom["grid"].binding == "a"
    assert kinds(actions)[0] == ("shed", "l1")


def test_admission_uses_the_conservative_room_when_the_amps_cap_binds() -> None:
    source = SourceSpec(
        id="grid",
        kind="grid",
        name="grid",
        evidence=(EvidenceSpec("sensor.grid_status", "status", max_age_s=FOREVER),),
        flow=EvidenceSpec("sensor.grid_w", "flow", max_age_s=FOREVER),
        cap=CapSpec(10, None),
        voltage=VoltageSpec(None, "sensor.grid_v", 230, 195),
    )
    engine, world, _ = make(sources=(source,), loads=(load("l1", rated_w=1600),), data=RuntimeData(shed=["l1"]))
    world.put("switch.l1", "off")
    world.put("sensor.grid_v", 187, "V")
    flow(world, 100)
    snapshot, actions = run(engine, world)
    # 8.37 A of room: 1925 W at the nominal 230 V, but only 1330 W at 187 V and pf 0.85
    assert snapshot.headroom["grid"].binding == "a"
    assert actions == []
    assert snapshot.loads["l1"].reason.key == Reason.ADMISSION


# --- policy and statuses ---------------------------------------------------------------------------------------------


def test_policy_sheds_a_disallowed_tier() -> None:
    engine, world, _ = make(tiers=(tier("t1", 1, ("battery",)), tier("t2", 2)))
    snapshot, actions = run(engine, world)
    assert kinds(actions) == [("shed", "l1"), ("shed", "l2")]
    assert actions[0].reason.key == Reason.SOURCE_NOT_ALLOWED
    assert snapshot.shed_level == 1
    assert snapshot.tiers["t1"].allowed is False


def test_min_on_delays_policy_shed_not_guard() -> None:
    data = RuntimeData(last_on_change={"l1": at(-100).isoformat()})
    loads = (load("l1", min_on_s=600),)
    engine, world, _ = make(tiers=(tier("t1", 1, ("battery",)),), loads=loads, data=data)
    snapshot, actions = run(engine, world)
    assert actions == []
    status = snapshot.loads["l1"]
    assert (status.state, status.reason.key, status.reason.eta) == ("on", Reason.MIN_ON, at(500))
    _, actions = run(engine, world, 501)
    assert kinds(actions) == [("shed", "l1")]

    engine, world, _ = make(loads=loads, data=RuntimeData(last_on_change={"l1": at(-100).isoformat()}))
    flow(world, 1000)
    _, actions = run(engine, world)
    assert actions == [PlannedAction("shed", "l1", StatusReason(Reason.OVERLOAD))]


def test_keep_on_override_stays_on_when_tier_not_allowed_and_keep_off_sheds() -> None:
    engine, world, _ = make(tiers=(tier("t1", 1, ("battery",)), tier("t2", 2)))
    engine.set_override("l1", "keep_on", 60, "user", at(0))
    engine.set_override("l3", "keep_off", None, "user", at(0))
    snapshot, actions = run(engine, world)
    assert kinds(actions) == [("shed", "l2"), ("shed", "l3")]
    assert actions[1].reason.key == Reason.OVERRIDE_OFF
    assert snapshot.loads["l1"].state == "override"
    assert snapshot.loads["l1"].reason.key == Reason.OVERRIDE_ON
    assert snapshot.loads["l1"].override_until == at(3600)


def test_paused_skips_policy_sheds_and_restores() -> None:
    data = RuntimeData(shed=["l3"])
    engine, world, _ = make(tiers=(tier("t1", 1, ("battery",)), tier("t2", 2)), data=data)
    engine.set_pause(60, at(0))
    snapshot, actions = run(engine, world)
    assert actions == []
    assert snapshot.loads["l1"].state == "on"
    assert snapshot.loads["l3"].reason.key == Reason.PAUSED
    flow(world, 100, 3601)
    _, actions = run(engine, world, 3601)
    assert kinds(actions) == [("shed", "l1"), ("shed", "l2"), ("restore", "l3")]


def test_load_with_missing_tier_unmanaged() -> None:
    engine, world, _ = make(loads=(load("l1", "gone"),))
    flow(world, 1000)
    snapshot, actions = run(engine, world)
    assert actions == []
    assert snapshot.loads["l1"] == LoadStatus("unmanaged", StatusReason(Reason.TIER_MISSING), "gone", None)


def test_load_with_missing_entity_unmanaged_and_unavailable_unknown() -> None:
    engine, world, _ = make(loads=(load("l1"), load("l2", order=1)))
    world.drop("switch.l1")
    world.put("switch.l2", "unavailable")
    flow(world, 1000)
    snapshot, actions = run(engine, world)
    assert actions == []
    assert snapshot.loads["l1"].state == "unmanaged"
    assert snapshot.loads["l1"].reason.key == Reason.UNMANAGED
    assert snapshot.loads["l2"].state == "undetermined"


def test_off_loads_are_not_guard_candidates() -> None:
    engine, world, _ = make()
    world.put("switch.l1", "off")
    flow(world, 1000)
    _, actions = run(engine, world)
    assert kinds(actions) == [("shed", "l2")]


# --- restores --------------------------------------------------------------------------------------------------------


def test_engine_restore_one_per_evaluation() -> None:
    data = RuntimeData(shed=["l1", "l2", "l3"])
    engine, world, _ = make(data=data)
    flow(world, 100)
    snapshot, actions = run(engine, world)
    assert actions == [PlannedAction("restore", "l3", StatusReason(Reason.ON))]
    assert snapshot.loads["l3"].state == "restoring"
    applied(engine, actions)
    snapshot, actions = run(engine, world, 1)
    assert actions == []
    assert snapshot.loads["l2"].reason.key == Reason.WAITING_RESTORE
    for seconds in (10, 20):
        flow(world, 100, seconds)
        _, actions = run(engine, world, seconds)
        assert actions == []
    flow(world, 100, 31)
    _, actions = run(engine, world, 31)
    assert kinds(actions) == [("restore", "l2")]
    applied(engine, actions, 31)
    flow(world, 100, 62)
    _, actions = run(engine, world, 62)
    assert kinds(actions) == [("restore", "l1")]


def test_restore_waits_for_a_reading_newer_than_the_previous_restore() -> None:
    engine, world, _ = make()
    for seconds in (-10, -5):
        flow(world, 100, seconds)
        run(engine, world, seconds)
    for load_id in ("l1", "l2"):
        engine.apply_result(PlannedAction("shed", load_id, StatusReason(Reason.OVERLOAD)), "applied", at(-4))
    flow(world, 100)
    _, actions = run(engine, world)
    assert kinds(actions) == [("restore", "l2")]
    applied(engine, actions)
    _, actions = run(engine, world, 60)
    assert actions == []
    flow(world, 100, 61)
    _, actions = run(engine, world, 61)
    assert kinds(actions) == [("restore", "l1")]


def test_admission_blocks_a_restore_that_does_not_fit() -> None:
    engine, world, _ = make(loads=(load("l1", surge_factor=3.0), load("l2", order=1)), data=RuntimeData(shed=["l1"]))
    flow(world, 100)
    snapshot, actions = run(engine, world)
    assert actions == []
    assert snapshot.loads["l1"].reason.key == Reason.ADMISSION
    flow(world, 0, 5)
    _, actions = run(engine, world, 5)
    assert kinds(actions) == [("restore", "l1")]


def test_min_off_blocks_restore_with_eta() -> None:
    loads = (load("l1", min_off_s=300),)
    data = RuntimeData(shed=["l1"], last_on_change={"l1": at(-60).isoformat()})
    engine, world, _ = make(loads=loads, data=data)
    flow(world, 100)
    snapshot, actions = run(engine, world)
    assert actions == []
    assert snapshot.loads["l1"].reason.key == Reason.MIN_OFF
    assert snapshot.loads["l1"].reason.eta == at(240)
    flow(world, 100, 241)
    _, actions = run(engine, world, 241)
    assert kinds(actions) == [("restore", "l1")]


def test_no_restore_for_locked_or_keep_off_loads() -> None:
    data = RuntimeData(shed=["l1", "l2"], lockouts={"locked": ["l1"]})
    engine, world, _ = make(data=data)
    engine.set_override("l2", "keep_off", None, "user", at(0))
    world.put("switch.l1", "off")
    world.put("switch.l2", "off")
    flow(world, 100)
    snapshot, actions = run(engine, world)
    assert actions == []
    assert snapshot.loads["l1"].state == "locked_out"
    assert snapshot.loads["l2"].reason.key == Reason.OVERRIDE_OFF


def test_engine_ambiguous_never_restores() -> None:
    group = InputGroupSpec("grp", "grp", EvidenceSpec("binary_sensor.in", "line_live"), ("g1", "g2"))
    sources = (
        SourceSpec("g1", "grid", "g1", group_id="grp"),
        SourceSpec("g2", "generator", "g2", group_id="grp"),
    )
    engine, world, _ = make(
        sources=sources, groups=(group,), tiers=(tier("t1", 1, ("g1", "g2")),), data=RuntimeData(shed=["l1"])
    )
    snapshot, actions = run(engine, world)
    assert snapshot.supply.state == "ambiguous"
    assert actions == []
    assert snapshot.loads["l1"].reason.key == Reason.AMBIGUOUS_SUPPLY


def test_unknown_and_off_supply_never_restore() -> None:
    engine, world, _ = make(sources=(grid(),), data=RuntimeData(shed=["l1"]), grid_status="connected")
    world.drop("sensor.grid_status")
    snapshot, actions = run(engine, world)
    assert snapshot.supply.state == "undetermined"
    assert actions == []
    engine, world, _ = make(sources=(grid(),), data=RuntimeData(shed=["l1"]), grid_status="off")
    snapshot, actions = run(engine, world)
    assert snapshot.supply.state == "off"
    assert "restore" not in [action.kind for action in actions]
    assert snapshot.loads["l1"].reason.key == Reason.SOURCE_NOT_ALLOWED


def test_generator_ready_gates_restores() -> None:
    sources = (grid(), generator())
    tiers = (tier("t1", 1, ("gen",)),)
    engine, world, _ = make(
        sources=sources, tiers=tiers, loads=(load("l1"),), data=RuntimeData(shed=["l1"]), grid_status="off"
    )
    world.put("sensor.gen_status", "running")
    snapshot, actions = run(engine, world)
    assert snapshot.supply.state == "gen"
    assert actions == []
    assert snapshot.loads["l1"].reason.key == Reason.WARMUP
    assert snapshot.generators["gen"].ready is False
    _, actions = run(engine, world, 61)
    assert kinds(actions) == [("restore", "l1")]


def test_generator_without_output_still_warms_up() -> None:
    sources = (grid(), generator(output_entity=None))
    engine, world, _ = make(
        sources=sources,
        tiers=(tier("t1", 1, ("gen",)),),
        loads=(load("l1"),),
        data=RuntimeData(shed=["l1"]),
        grid_status="off",
    )
    world.put("sensor.gen_status", "running")
    _, actions = run(engine, world)
    assert actions == []
    _, actions = run(engine, world, 61)
    assert kinds(actions) == [("restore", "l1")]


def _release_engine() -> tuple[Engine, World, RuntimeData]:
    sources = (grid(), battery())
    tiers = (tier("t1", 1, ("battery",), shed_below=25, restore_above=40),)
    data = RuntimeData(shed=["l1", "l2", "l3"], tier_allowed={"t1": False})
    loads = (load("l1"), load("l2", order=1), load("l3", order=2))
    engine, world, data = make(sources=sources, tiers=tiers, loads=loads, data=data)
    world.put("sensor.soc", 30, "%")
    world.put("sensor.grid_status", "off")
    for load_id in ("l1", "l2", "l3"):
        world.put(f"switch.{load_id}", "off")
    return engine, world, data


def test_release_all_restores_staggered_ignoring_policy_and_does_not_flap() -> None:
    engine, world, data = _release_engine()
    engine.set_override("l1", "keep_off", None, "user", at(0))
    snapshot, actions = run(engine, world)
    assert actions == []
    assert snapshot.loads["l3"].reason.key == Reason.BATTERY_BAND
    engine.release_all()
    _, actions = run(engine, world, 1)
    assert kinds(actions) == [("forget", "l1"), ("restore", "l3")]
    applied(engine, actions[1:], 1)
    world.put("switch.l3", "on")
    _, actions = run(engine, world, 2)
    assert actions == []
    _, actions = run(engine, world, 40)
    assert kinds(actions) == [("restore", "l2")]
    applied(engine, actions, 40)
    world.put("switch.l2", "on")
    engine.dump_runtime()
    assert data.shed == []
    assert data.release == ["l2", "l3"]
    for seconds in (41, 100, 500):
        snapshot, actions = run(engine, world, seconds)
        assert actions == []
        assert snapshot.loads["l2"].state == "on"
    restored = RuntimeData.from_json(data.to_json())
    engine2, world2, _ = make(
        sources=(grid(), battery()),
        tiers=(tier("t1", 1, ("battery",), shed_below=25, restore_above=40),),
        loads=(load("l1"), load("l2", order=1), load("l3", order=2)),
        data=restored,
    )
    world2.states = dict(world.states)
    _, actions = run(engine2, world2, 600)
    assert actions == []


def test_cancel_release_resumes_policy() -> None:
    engine, world, data = _release_engine()
    engine.release_all()
    run(engine, world)
    engine.cancel_release()
    engine.dump_runtime()
    assert data.release == []
    _, actions = run(engine, world, 1)
    assert "restore" not in [action.kind for action in actions]


def test_release_ends_when_the_supply_changes() -> None:
    engine, world, data = _release_engine()
    engine.release_all()
    run(engine, world)
    world.put("sensor.grid_status", "connected", when=at(5))
    snapshot, _ = run(engine, world, 5)
    assert snapshot.supply.state == "grid"
    engine.dump_runtime()
    assert data.release == []


def test_release_ends_for_a_load_whose_tier_is_allowed_again() -> None:
    engine, world, data = _release_engine()
    engine.release_all()
    run(engine, world)
    world.put("sensor.soc", 90, "%", at(5))
    run(engine, world, 5)
    engine.dump_runtime()
    assert data.release == []


# --- battery floor ---------------------------------------------------------------------------------------------------


def _floor_engine() -> tuple[Engine, World, RuntimeData]:
    tiers = (tier("t1", 1, ("battery",), shed_below=25, restore_above=40),)
    engine, world, data = make(
        sources=(grid(), battery()), tiers=tiers, loads=(load("l1"), load("l2", order=1)), grid_status="off"
    )
    world.put("sensor.soc", 50, "%")
    return engine, world, data


def test_floor_uses_level_one_tier_hysteresis_ends_overrides_and_refuses_pause() -> None:
    engine, world, data = _floor_engine()
    assert engine.set_override("l1", "keep_on", None, "user", at(0)) == "granted"
    assert engine.set_pause(60, at(0)) == "granted"
    snapshot, _ = run(engine, world)
    assert snapshot.tiers["t1"].allowed is True

    world.put("sensor.soc", 19, "%", at(1))
    snapshot, actions = run(engine, world, 1)
    assert snapshot.tiers["t1"].reason == Reason.BATTERY_FLOOR
    assert kinds(actions) == [("shed", "l1"), ("shed", "l2")]
    assert actions[0].reason.key == Reason.BATTERY_FLOOR
    assert data.overrides == {}
    assert data.pause_until is None
    assert snapshot.loads["l1"].reason.key == Reason.BATTERY_FLOOR
    assert engine.set_pause(60, at(1)) == "refused_floor"
    assert engine.set_override("l1", "keep_on", 60, "user", at(1)) == "refused_floor"

    world.put("sensor.soc", 30, "%", at(2))
    snapshot, _ = run(engine, world, 2)
    assert snapshot.tiers["t1"].reason == Reason.BATTERY_FLOOR  # latched until floor + (40 - 25)

    world.put("sensor.soc", 36, "%", at(3))
    snapshot, _ = run(engine, world, 3)
    assert snapshot.tiers["t1"].reason == Reason.BATTERY_BAND
    engine.dump_runtime()
    assert data.floor_latched is False
    assert engine.set_pause(60, at(3)) == "granted"


def test_floor_params_drop_soc_when_unknown() -> None:
    engine, world, _ = _floor_engine()
    world.put("sensor.soc", 19, "%", at(1))
    run(engine, world, 1)
    world.drop("sensor.soc")
    snapshot, _ = run(engine, world, 2)
    assert snapshot.tiers["t1"].reason == Reason.BATTERY_FLOOR
    assert "soc" not in snapshot.tiers["t1"].params
    assert snapshot.tiers["t1"].params["floor"] == 20


def _voltage_engine() -> tuple[Engine, World, RuntimeData]:
    tiers = (tier("t1", 1, ("battery",), shed_below=24.0, restore_above=25.2),)
    spec = BatterySpec(soc_entity=None, voltage_entity="sensor.bat_v", power_entity=None, capacity_kwh=10)
    bat = SourceSpec(id="bat", kind="battery", name="bat", battery=spec)
    engine, world, data = make(
        sources=(grid(), bat), tiers=tiers, loads=(load("l1"), load("l2", order=1)), grid_status="off"
    )
    world.put("sensor.bat_v", 25.6, "V")
    return engine, world, data


def test_voltage_only_battery_bands_compare_in_volts() -> None:
    engine, world, _ = _voltage_engine()
    snapshot, _ = run(engine, world)
    assert snapshot.tiers["t1"].allowed is True

    world.put("sensor.bat_v", 23.8, "V", at(1))
    snapshot, actions = run(engine, world, 1)
    assert snapshot.tiers["t1"].reason == Reason.BATTERY_BAND_VOLTS
    assert kinds(actions) == [("shed", "l1"), ("shed", "l2")]
    assert snapshot.runtime_h is None

    world.put("sensor.bat_v", 24.6, "V", at(2))
    snapshot, _ = run(engine, world, 2)
    assert snapshot.tiers["t1"].reason == Reason.BATTERY_BAND_VOLTS  # hysteresis: stays shed

    world.put("sensor.bat_v", 25.4, "V", at(3))
    snapshot, _ = run(engine, world, 3)
    assert snapshot.tiers["t1"].allowed is True


def test_voltage_only_battery_never_latches_the_percent_floor() -> None:
    engine, world, _ = _voltage_engine()
    world.put("sensor.bat_v", 10.0, "V", at(1))  # far below 20, which would trip a % floor
    snapshot, _ = run(engine, world, 1)
    assert snapshot.tiers["t1"].reason == Reason.BATTERY_BAND_VOLTS
    assert engine.set_pause(60, at(1)) == "granted"


# --- supply change ---------------------------------------------------------------------------------------------------


def test_supply_change_clears_lockouts_and_supply_scoped_overrides() -> None:
    sources = (grid(), battery())
    data = RuntimeData(shed=["l1"], lockouts={"locked": ["l1"], "counts": {"l1": 3}})
    engine, world, _ = make(sources=sources, data=data)
    engine.set_override("l2", "keep_on", None, "user", at(0), until_supply_changes=True)
    engine.set_override("l3", "keep_on", None, "user", at(0))
    world.put("sensor.soc", 80, "%")
    run(engine, world)
    engine.dump_runtime()
    assert data.lockouts["locked"] == ["l1"]
    assert set(data.overrides) == {"l2", "l3"}

    world.put("sensor.grid_status", "off", when=at(5))
    snapshot, _ = run(engine, world, 5)
    assert snapshot.supply.state == "battery"
    engine.dump_runtime()
    assert data.lockouts["locked"] == []
    assert set(data.overrides) == {"l3"}


# --- generators ------------------------------------------------------------------------------------------------------


def test_generator_commands_and_alarm_emitted_once_on_transition() -> None:
    engine, world, _ = make(sources=(grid(), generator()), tiers=(tier("t1", 1),), loads=(load("l1"),))
    world.put("sensor.gen_status", "off")
    assert engine.generator_request("gen", "start", "admin", at(0)) == "accepted"
    snapshot, actions = run(engine, world)
    assert kinds(actions) == [("gen_start", "gen")]
    assert snapshot.generators["gen"].state == "start_requested"
    assert snapshot.new_alarms == []
    snapshot, actions = run(engine, world, 100)
    assert kinds(actions) == [("gen_stop", "gen")]
    assert snapshot.generators["gen"].alarm == "failed_start"
    assert snapshot.new_alarms == [("gen", "failed_start")]
    snapshot, actions = run(engine, world, 110)
    assert actions == []
    assert snapshot.generators["gen"].alarm == "failed_start"
    assert snapshot.new_alarms == []
    engine.clear_failed_start("gen")
    snapshot, _ = run(engine, world, 120)
    assert snapshot.generators["gen"].alarm is None


def test_generator_request_without_output_or_unknown_source_is_refused() -> None:
    engine, _, _ = make(sources=(grid(), generator(output_entity=None)))
    assert engine.generator_request("gen", "start", "admin", at(0)) == "refused_no_output"
    assert engine.generator_request("grid", "start", "admin", at(0)) == "refused_no_output"


def test_generator_inputs_use_soc_and_load() -> None:
    sources = (grid(), generator(start_soc_below=30), battery())
    engine, world, _ = make(sources=sources, loads=(load("l1"),), grid_status="off")
    world.put("sensor.gen_status", "off")
    world.put("sensor.soc", 25, "%")
    run(engine, world)
    world.put("sensor.soc", 25, "%", at(61))
    _, actions = run(engine, world, 61)
    assert kinds(actions) == [("gen_start", "gen")]


def test_generator_thresholds_act_in_volts_for_a_voltage_only_battery() -> None:
    spec = BatterySpec(soc_entity=None, voltage_entity="sensor.bat_v", power_entity=None)
    bat = SourceSpec(id="bat", kind="battery", name="bat", battery=spec)
    sources = (grid(), generator(start_soc_below=24.0), bat)
    engine, world, _ = make(sources=sources, loads=(load("l1"),), grid_status="off")
    world.put("sensor.gen_status", "off")
    world.put("sensor.bat_v", 25.6, "V")
    run(engine, world)
    world.put("sensor.bat_v", 25.6, "V", at(61))
    _, actions = run(engine, world, 61)
    assert actions == []
    world.put("sensor.bat_v", 23.5, "V", at(62))
    run(engine, world, 62)  # the condition must hold for the start delay
    world.put("sensor.bat_v", 23.5, "V", at(125))
    _, actions = run(engine, world, 125)
    assert kinds(actions) == [("gen_start", "gen")]


# --- outcomes and requests -------------------------------------------------------------------------------------------


@pytest.mark.parametrize("outcome", ["applied", "would_shed", "already_off"])
def test_shed_outcomes_mark_the_load_shed_the_same_way(outcome: str) -> None:
    engine, world, data = make()
    flow(world, 1000)
    snapshot, actions = run(engine, world)
    applied(engine, actions, 0, outcome)
    engine.dump_runtime()
    assert data.shed == ["l1"]
    assert data.last_on_change["l1"] == at(0).isoformat()
    flow(world, 100, 31)
    snapshot, _ = run(engine, world, 31)
    assert snapshot.loads["l1"].state == "restoring"


@pytest.mark.parametrize("outcome", ["error", "snapshot_unavailable"])
def test_failed_outcomes_leave_state_for_a_retry(outcome: str) -> None:
    engine, world, data = make()
    flow(world, 1000)
    _, actions = run(engine, world)
    applied(engine, actions, 0, outcome)
    engine.dump_runtime()
    assert data.shed == []
    assert data.last_on_change == {}
    _, actions = run(engine, world, 1)
    assert kinds(actions) == [("shed", "l1")]


@pytest.mark.parametrize("outcome", ["applied", "would_restore", "was_off", "no_snapshot"])
def test_restore_outcomes_clear_shed(outcome: str) -> None:
    engine, world, data = make(data=RuntimeData(shed=["l1"]))
    flow(world, 100)
    _, actions = run(engine, world)
    applied(engine, actions, 0, outcome)
    engine.dump_runtime()
    assert data.shed == []
    assert data.restore_scheduler != {}
    assert "l1" in data.lockouts["restored"]


def test_apply_result_ignores_unknown_targets_and_logs_generator_actions() -> None:
    engine, world, _ = make()
    engine.apply_result(PlannedAction("shed", "nope", StatusReason(Reason.OVERLOAD)), "applied", at(0))
    engine.apply_result(PlannedAction("gen_start", "gen", StatusReason(Reason.ON)), "error", at(0))
    snapshot, _ = run(engine, world)
    assert [entry["action"] for entry in snapshot.decisions] == ["shed", "gen_start"]
    assert snapshot.decisions[1]["outcome"] == "error"


def test_decision_log_keeps_500() -> None:
    engine, world, _ = make()
    for index in range(520):
        engine.apply_result(PlannedAction("shed", "l1", StatusReason(Reason.OVERLOAD)), "applied", at(index))
    snapshot, _ = run(engine, world, 520)
    assert len(snapshot.decisions) == 500
    assert snapshot.decisions.maxlen == 500
    assert len(engine.recent_decisions()) == 500
    assert snapshot.decisions[0]["time"] == at(20).isoformat()
    assert snapshot.decisions[-1]["time"] == at(519).isoformat()
    seqs = [entry["seq"] for entry in snapshot.decisions]
    assert seqs == sorted(set(seqs))
    assert set(snapshot.decisions[0]) == {
        "time",
        "action",
        "target",
        "reason",
        "outcome",
        "reason_params",
        "seq",
        "supply",
    }


def test_decision_records_supply() -> None:
    engine, world, _ = make()
    engine.apply_result(PlannedAction("shed", "l1", StatusReason(Reason.OVERLOAD)), "applied", at(0))
    snapshot, _ = run(engine, world, 1)
    assert snapshot.decisions[0]["supply"] is None  # nothing evaluated yet
    engine.apply_result(PlannedAction("shed", "l1", StatusReason(Reason.OVERLOAD)), "applied", at(2))
    assert engine.recent_decisions()[-1]["supply"] == "grid"


def test_decision_seq_continues_after_a_restart() -> None:
    engine, _, _ = make()
    for index in range(3):
        engine.apply_result(PlannedAction("shed", "l1", StatusReason(Reason.OVERLOAD)), "applied", at(index))
    engine2, _, _ = make(decisions=json.loads(json.dumps(list(engine.recent_decisions()))))
    engine2.apply_result(PlannedAction("shed", "l1", StatusReason(Reason.OVERLOAD)), "applied", at(3))
    assert [entry["seq"] for entry in engine2.recent_decisions()] == [1, 2, 3, 4]


def test_snapshot_reports_released() -> None:
    engine, world, _ = _release_engine()
    snapshot, _ = run(engine, world)
    assert snapshot.released == frozenset()
    engine.release_all()
    snapshot, _ = run(engine, world, 1)
    assert snapshot.released == {"l1", "l2", "l3"}
    engine.cancel_release()
    snapshot, _ = run(engine, world, 2)
    assert snapshot.released == frozenset()


def test_set_override_results() -> None:
    engine, _, data = make(loads=(load("l1"), load("l2", override_allowed=False)))
    assert engine.set_override("nope", "keep_on", 5, None, at(0)) == "refused_unknown_load"
    assert engine.set_override("l2", "keep_on", 5, None, at(0)) == "refused_not_allowed"
    assert engine.set_override("l1", "keep_off", None, "u", at(0)) == "granted"
    assert data.overrides["l1"]["until"] is None
    engine.clear_override("l1")
    assert data.overrides == {}


def test_foreign_override_request_grants_keep_on() -> None:
    engine, world, data = make(data=RuntimeData(shed=["l1"]))
    flow(world, 100)
    engine.on_foreign_change("l1", "override_request", "user1", at(0))
    engine.dump_runtime()
    assert data.shed == []
    assert data.overrides["l1"]["mode"] == "keep_on"
    assert data.overrides["l1"]["until"] == at(3600).isoformat()
    assert data.overrides["l1"]["user_id"] == "user1"
    snapshot, _ = run(engine, world)
    assert snapshot.loads["l1"].state == "override"
    assert snapshot.loads["l1"].reason.key == Reason.OVERRIDE_ON


def test_foreign_override_request_refused_is_reshed() -> None:
    engine, world, data = make(
        tiers=(tier("t1", 1, ("battery",)),),
        loads=(load("l1", override_allowed=False),),
        data=RuntimeData(shed=["l1"]),
    )
    flow(world, 100)
    engine.on_foreign_change("l1", "override_request", "user1", at(0))
    engine.dump_runtime()
    assert data.shed == ["l1"]
    snapshot, actions = run(engine, world)
    assert actions == [PlannedAction("shed", "l1", StatusReason(Reason.OVERRIDE_REFUSED))]
    assert snapshot.loads["l1"].state == "shed"
    assert snapshot.loads["l1"].reason.key == Reason.OVERRIDE_REFUSED
    world.put("switch.l1", "off")
    snapshot, actions = run(engine, world, 1)
    assert actions == []
    assert snapshot.loads["l1"].reason.key == Reason.OVERRIDE_REFUSED


def test_refused_load_that_draws_power_counts_for_the_guard() -> None:
    engine, world, _ = make(
        loads=(load("l1", override_allowed=False), load("l2", order=1)), data=RuntimeData(shed=["l1"])
    )
    engine.on_foreign_change("l1", "override_request", "user1", at(0))
    world.put("switch.l2", "off")
    flow(world, 1000)
    _, actions = run(engine, world)
    assert actions == [PlannedAction("shed", "l1", StatusReason(Reason.OVERLOAD))]


def test_foreign_episode_end_and_fight_verdicts() -> None:
    engine, _, data = make(data=RuntimeData(shed=["l1", "l2"]))
    engine.on_foreign_change("l1", "episode_ended", "user1", at(0))
    engine.on_foreign_change("l2", "fight", None, at(0))
    engine.dump_runtime()
    assert data.shed == ["l2"]


def test_pause_resume_and_expiry() -> None:
    engine, world, data = make(tiers=(tier("t1", 1, ("battery",)), tier("t2", 2)))
    engine.set_pause(10, at(0))
    _, actions = run(engine, world, 1)
    assert actions == []
    engine.resume()
    assert data.pause_until is None
    _, actions = run(engine, world, 3)
    assert kinds(actions) == [("shed", "l1"), ("shed", "l2")]


def test_open_pause_holds_until_resumed() -> None:
    engine, world, _ = make(tiers=(tier("t1", 1, ("battery",)), tier("t2", 2)))
    assert engine.set_pause("until_resumed", at(0)) == "granted"
    snapshot, actions = run(engine, world, 10_000)
    assert actions == []
    assert snapshot.paused_until is None
    assert snapshot.paused_open_ended is True
    engine.resume()
    snapshot, actions = run(engine, world, 10_001)
    assert snapshot.paused_open_ended is False
    assert kinds(actions) == [("shed", "l1"), ("shed", "l2")]


def test_open_pause_survives_restart() -> None:
    engine, _, data = make()
    engine.set_pause("until_resumed", at(0))
    engine.dump_runtime()
    again, world, _ = make(data=RuntimeData.from_json(data.to_json()))
    snapshot, _ = run(again, world, 10_000)
    assert snapshot.paused_open_ended is True


def test_open_pause_refused_at_battery_floor() -> None:
    engine, world, _ = _floor_engine()
    world.put("sensor.soc", 19, "%", at(1))
    run(engine, world, 1)
    assert engine.set_pause("until_resumed", at(1)) == "refused_floor"


# --- tier switches -------------------------------------------------------------------------------------------------


def _off(engine: Engine, tier_id: str = "t1", seconds: float = 0) -> str:
    return engine.set_tier_enabled(tier_id, False, "u1", "Mia", at(seconds))


def _actions_logged(engine: Engine) -> list[str]:
    return [record["action"] for record in engine.recent_decisions()]


def test_tier_off_keeps_its_loads_on_when_policy_would_shed() -> None:
    engine, world, _ = make(tiers=(tier("t1", 1, ("battery",)), tier("t2", 2)))
    assert _off(engine) == "granted"
    snapshot, actions = run(engine, world)
    assert kinds(actions) == []
    assert snapshot.loads["l1"].state == "on"
    assert snapshot.loads["l1"].reason.key == Reason.ON
    assert snapshot.tiers["t1"].allowed is False
    assert snapshot.shed_level == 1
    assert set(snapshot.tiers_disabled) == {"t1"}
    assert snapshot.tiers_disabled["t1"].user_name == "Mia"
    assert snapshot.tiers_disabled["t1"].since == at(0)
    [record] = engine.recent_decisions()
    assert (record["action"], record["target"], record["reason"], record["outcome"]) == (
        "tier_off",
        "t1",
        "tier_switch",
        "applied",
    )
    assert _off(engine) == "granted"
    assert len(engine.recent_decisions()) == 1


def test_tier_back_on_sheds_by_policy_again() -> None:
    engine, world, _ = make(tiers=(tier("t1", 1, ("battery",)), tier("t2", 2)))
    _off(engine)
    run(engine, world)
    assert engine.set_tier_enabled("t1", True, "u1", "Mia", at(1)) == "granted"
    snapshot, actions = run(engine, world, 1)
    assert ("shed", "l1") in kinds(actions)
    assert snapshot.tiers_disabled == {}
    assert _actions_logged(engine) == ["tier_off", "tier_on"]
    assert engine.set_tier_enabled("t1", True, None, None, at(2)) == "granted"
    assert _actions_logged(engine) == ["tier_off", "tier_on"]


def test_unknown_tier_is_refused() -> None:
    engine, _, _ = make()
    assert engine.set_tier_enabled("nope", False, None, None, at(0)) == "refused_unknown_tier"
    assert engine.set_tier_enabled("nope", True, None, None, at(0)) == "refused_unknown_tier"
    assert len(engine.recent_decisions()) == 0


def test_tier_off_loads_are_shed_last_on_overload() -> None:
    engine, world, _ = make(loads=(load("l1"), load("l2", "t2", order=1)))
    _off(engine)
    flow(world, 1200)  # 200 W over the 1000 W cap: one 300 W load is enough
    _, actions = run(engine, world)
    assert kinds(actions) == [("shed", "l2")]
    assert actions[0].reason.key == Reason.OVERLOAD

    engine, world, _ = make(loads=(load("l1"), load("l2", "t2", order=1)))
    _off(engine)
    flow(world, 1500)  # 500 W over: both are needed, the covered one last
    _, actions = run(engine, world)
    assert kinds(actions) == [("shed", "l2"), ("shed", "l1")]


def test_tier_off_does_not_cover_loads_that_refuse_overrides() -> None:
    loads = (load("l1"), load("l2", order=1, override_allowed=False))
    engine, world, _ = make(tiers=(tier("t1", 1, ("battery",)), tier("t2", 2)), loads=loads)
    _off(engine)
    snapshot, actions = run(engine, world)
    assert kinds(actions) == [("shed", "l2")]
    assert actions[0].reason.key == Reason.SOURCE_NOT_ALLOWED
    assert snapshot.loads["l1"].state == "on"


def test_tier_off_restores_its_shed_loads_paced_and_after_a_pause() -> None:
    engine, world, _ = make(
        tiers=(tier("t1", 1, ("battery",)), tier("t2", 2)),
        data=RuntimeData(shed=["l1", "l2"]),
    )
    engine.set_pause(60, at(0))
    _off(engine)
    flow(world, 100)
    snapshot, actions = run(engine, world)
    assert actions == []
    assert snapshot.loads["l1"].state == "shed"
    assert snapshot.loads["l1"].reason.key == Reason.PAUSED
    assert snapshot.loads["l2"].reason.key == Reason.PAUSED

    engine.resume()
    flow(world, 100, 10)
    _, actions = run(engine, world, 10)
    assert kinds(actions) == [("restore", "l2")]
    applied(engine, actions, 10)
    flow(world, 100, 20)
    snapshot, actions = run(engine, world, 20)
    assert actions == []
    assert snapshot.loads["l1"].reason.key == Reason.WAITING_RESTORE
    flow(world, 100, 41)
    _, actions = run(engine, world, 41)
    assert kinds(actions) == [("restore", "l1")]


def test_battery_floor_turns_tier_switches_back_on() -> None:
    engine, world, data = _floor_engine()
    assert _off(engine) == "granted"
    run(engine, world)
    world.put("sensor.soc", 19, "%", at(1))
    snapshot, actions = run(engine, world, 1)
    assert snapshot.tiers_disabled == {}
    assert kinds(actions) == [("shed", "l1"), ("shed", "l2")]
    assert actions[0].reason.key == Reason.BATTERY_FLOOR
    [record] = [r for r in engine.recent_decisions() if r["action"] == "floor_reset"]
    assert record["target"] == "site"
    assert record["reason"] == "battery_floor"
    assert record["outcome"] == "applied"
    assert record["reason_params"] == {"overrides": 0, "pause": False, "tiers": 1}
    assert _off(engine, seconds=2) == "refused_floor"
    engine.dump_runtime()
    assert data.tier_disabled == {}
    world.put("sensor.soc", 30, "%", at(3))
    run(engine, world, 3)
    assert [r["action"] for r in engine.recent_decisions()].count("floor_reset") == 1


def test_a_stored_tier_switch_never_covers_loads_while_the_floor_holds() -> None:
    entry = {"user_id": "u1", "user_name": "Mia", "since": at(-10).isoformat()}
    tiers = (tier("t1", 1, ("battery",), shed_below=25, restore_above=40),)
    engine, world, _ = make(
        sources=(grid(), battery()),
        tiers=tiers,
        loads=(load("l1"), load("l2", order=1)),
        grid_status="off",
        data=RuntimeData(floor_latched=True, tier_disabled={"t1": entry}),
    )
    world.put("sensor.soc", 30, "%")
    snapshot, actions = run(engine, world)
    assert snapshot.tiers_disabled == {}
    assert kinds(actions) == [("shed", "l1"), ("shed", "l2")]
    assert actions[0].reason.key == Reason.BATTERY_FLOOR
    assert "floor_reset" not in _actions_logged(engine)


def test_battery_floor_reset_counts_overrides_and_pause() -> None:
    engine, world, _ = _floor_engine()
    engine.set_override("l1", "keep_on", None, "user", at(0))
    engine.set_pause("until_resumed", at(0))
    run(engine, world)
    world.put("sensor.soc", 19, "%", at(1))
    run(engine, world, 1)
    [record] = [r for r in engine.recent_decisions() if r["action"] == "floor_reset"]
    assert record["reason_params"] == {"overrides": 1, "pause": True, "tiers": 0}


def test_battery_floor_with_nothing_to_end_writes_no_record() -> None:
    engine, world, _ = _floor_engine()
    run(engine, world)
    world.put("sensor.soc", 19, "%", at(1))
    run(engine, world, 1)
    assert "floor_reset" not in _actions_logged(engine)


def test_tier_switch_works_in_monitor_only() -> None:
    engine, world, _ = make(tiers=(tier("t1", 1, ("battery",)), tier("t2", 2, ("battery",))), monitor_only=True)
    assert _off(engine) == "granted"
    snapshot, actions = run(engine, world)
    assert kinds(actions) == [("shed", "l3")]
    assert snapshot.loads["l1"].state == "on"
    [record] = engine.recent_decisions()
    assert (record["action"], record["outcome"]) == ("tier_off", "applied")


def test_tier_disabled_survives_restart() -> None:
    engine, _, data = make(tiers=(tier("t1", 1, ("battery",)), tier("t2", 2)))
    _off(engine)
    engine.dump_runtime()
    again, world2, _ = make(
        tiers=(tier("t1", 1, ("battery",)), tier("t2", 2)), data=RuntimeData.from_json(data.to_json())
    )
    snapshot, _ = run(again, world2)
    assert snapshot.tiers_disabled["t1"].user_name == "Mia"
    assert snapshot.tiers_disabled["t1"].since == at(0)
    assert snapshot.loads["l1"].state == "on"


def test_tier_disabled_drops_removed_tier_and_unreadable_entries() -> None:
    entry = {"user_id": None, "user_name": None, "since": at(0).isoformat()}
    data = RuntimeData(tier_disabled={"gone": entry, "t2": {"user_id": None, "user_name": None, "since": "garbage"}})
    engine, world, _ = make(data=data)
    snapshot, _ = run(engine, world)
    assert snapshot.tiers_disabled == {}
    engine.dump_runtime()
    assert data.tier_disabled == {}


# --- snapshot figures and persistence --------------------------------------------------------------------------------


def test_snapshot_runtime_surplus_and_levels() -> None:
    solar = SourceSpec("pv", "solar", "pv", solar_entities=("sensor.pv",))
    bat = battery(power_entity="sensor.bat_w", capacity_kwh=10)
    engine, world, _ = make(
        sources=(grid(), solar, bat), house=HouseLoadSpec("measured", "sensor.house"), grid_status="off"
    )
    world.put("sensor.soc", 60, "%")
    world.put("sensor.bat_w", 1000, "W")
    world.put("sensor.pv", 1000, "W")
    world.put("sensor.house", 400, "W")
    snapshot, _ = run(engine, world)
    assert snapshot.runtime_h == pytest.approx(4.0)
    assert snapshot.surplus_w == pytest.approx(600)
    assert snapshot.shed_level == 0
    assert snapshot.presences["grid"].connected is False


def test_battery_capacity_entity_in_wh_and_signed_power() -> None:
    bat = battery(power_entity="sensor.bat_w", power_sign=-1, capacity_entity="sensor.cap")
    engine, world, _ = make(sources=(grid(), bat), grid_status="off")
    world.put("sensor.soc", 60, "%")
    world.put("sensor.bat_w", -1000, "W")
    world.put("sensor.cap", 10000, "Wh")
    snapshot, _ = run(engine, world)
    assert snapshot.runtime_h == pytest.approx(4.0)


def test_derived_house_load_feeds_surplus() -> None:
    solar = SourceSpec("pv", "solar", "pv", solar_entities=("sensor.pv",))
    engine, world, _ = make(
        sources=(grid(), solar, battery(power_entity="sensor.bat_w")), house=HouseLoadSpec("derived")
    )
    world.put("sensor.pv", 1000, "W")
    world.put("sensor.bat_w", 0, "W")
    flow(world, -400)
    snapshot, _ = run(engine, world)
    assert snapshot.surplus_w == pytest.approx(400)


def test_derived_house_load_counts_a_shared_flow_sensor_once() -> None:
    shared = EvidenceSpec("sensor.ac_in_w", "flow", max_age_s=FOREVER)
    gen = replace(generator(), flow=shared)
    engine, world, _ = make(
        sources=(replace(grid(flow=False), flow=shared), gen, battery(power_entity="sensor.bat_w")),
        house=HouseLoadSpec("derived"),
    )
    world.put("sensor.bat_w", 0, "W")
    world.put("sensor.ac_in_w", 1200, "W")
    snapshot, _ = run(engine, world)
    assert snapshot.house_w == pytest.approx(1200)


def test_sum_of_loads_house_load() -> None:
    loads = (load("l1", power_entity="sensor.l1_w"), load("l2", power_entity="sensor.l2_w", order=1))
    engine, world, _ = make(sources=(grid(flow=False),), loads=loads, house=HouseLoadSpec("sum_of_loads"))
    world.put("sensor.l1_w", 600, "W")
    world.put("sensor.l2_w", 500, "W")
    snapshot, actions = run(engine, world)
    assert snapshot.headroom["grid"].watts == pytest.approx(-200)
    assert kinds(actions) == [("shed", "l1")]


def test_house_load_is_only_as_fresh_as_its_oldest_input() -> None:
    loads = (load("l1", power_entity="sensor.l1_w"), load("l2", power_entity="sensor.l2_w", order=1))
    engine, world, _ = make(
        sources=(grid(flow=False),), loads=loads, house=HouseLoadSpec("sum_of_loads"), data=RuntimeData(shed=["l2"])
    )
    world.put("switch.l2", "off")
    world.put("sensor.l1_w", 100, "W", at(0))  # not reported for 1000 s
    world.put("sensor.l2_w", 0, "W", at(1000))
    snapshot, actions = run(engine, world, 1000)
    assert actions == []
    assert snapshot.loads["l2"].reason.key == Reason.STALE_HOLD


def test_tier_permission_entity_is_read() -> None:
    engine, world, _ = make(tiers=(tier("t1", 1, permission_entity="switch.permit"), tier("t2", 2)))
    world.put("switch.permit", "off")
    snapshot, actions = run(engine, world)
    assert snapshot.tiers["t1"].reason == Reason.PERMISSION_OFF
    assert kinds(actions) == [("shed", "l1"), ("shed", "l2")]


def test_dump_runtime_round_trips_and_a_restart_does_not_restore_en_masse() -> None:
    engine, world, data = make(data=RuntimeData(shed=["l1", "l2"]))
    flow(world, 100)
    _, actions = run(engine, world)
    applied(engine, actions)
    engine.dump_runtime()
    assert data.shed == ["l1"]
    assert data.tier_allowed == {"t1": True, "t2": True}

    restored = RuntimeData.from_json(data.to_json())
    assert restored == data
    engine2, world2, _ = make(data=restored)
    world2.states = dict(world.states)
    _, actions = run(engine2, world2, 1)
    assert actions == []
    for seconds in (10, 31):
        flow(world2, 100, seconds)
        _, actions = run(engine2, world2, seconds)
    assert kinds(actions) == [("restore", "l1")]


def test_mapping_inputs_are_not_mutated() -> None:
    engine, world, data = make()
    before: Mapping[str, Any] = data.to_json()
    run(engine, world)
    assert data.to_json() == before


def _stale_grid(**kwargs: Any) -> SourceSpec:
    return SourceSpec(
        id="grid",
        kind="grid",
        name="grid",
        evidence=(EvidenceSpec("sensor.grid_status", "status", max_age_s=FOREVER),),
        flow=EvidenceSpec("sensor.grid_w", "flow", max_age_s=30),
        cap=CapSpec(None, 1000),
        **kwargs,
    )


def test_stale_flow_never_restores() -> None:
    engine, world, _ = make(sources=(_stale_grid(),), data=RuntimeData(shed=["l1"]))
    flow(world, 100)
    _, actions = run(engine, world)
    assert kinds(actions) == [("restore", "l1")]
    engine, world, _ = make(sources=(_stale_grid(),), data=RuntimeData(shed=["l1"]))
    flow(world, 100)
    snapshot, actions = run(engine, world, 100)
    assert actions == []
    assert snapshot.loads["l1"].reason.key == Reason.STALE_HOLD
    flow(world, 100, 101)
    _, actions = run(engine, world, 101)
    assert kinds(actions) == [("restore", "l1")]


def test_no_flow_reading_at_all_never_restores_but_uncapped_sources_stay_policy_only() -> None:
    engine, world, _ = make(data=RuntimeData(shed=["l1"]))
    snapshot, actions = run(engine, world)
    assert actions == []
    assert snapshot.loads["l1"].reason.key == Reason.STALE_HOLD
    engine, world, _ = make(sources=(grid(None, flow=False),), data=RuntimeData(shed=["l1"]))
    _, actions = run(engine, world)
    assert kinds(actions) == [("restore", "l1")]
    engine, world, _ = make(sources=(grid(flow=False),), data=RuntimeData(shed=["l1"]))
    _, actions = run(engine, world)
    assert kinds(actions) == [("restore", "l1")]  # cap but no flow input at all: policy-only


def test_house_load_fallback_must_be_fresh_to_restore() -> None:
    engine, world, _ = make(
        sources=(grid(flow=False),), house=HouseLoadSpec("measured", "sensor.house"), data=RuntimeData(shed=["l1"])
    )
    _, actions = run(engine, world)
    assert actions == []
    world.put("sensor.house", 100, "W", at(5))
    _, actions = run(engine, world, 5)
    assert kinds(actions) == [("restore", "l1")]


def test_restart_with_debounced_evidence_keeps_stored_lockouts() -> None:
    source = SourceSpec(
        id="grid", kind="grid", name="grid", evidence=(EvidenceSpec("binary_sensor.grid", "line_live"),)
    )
    data = RuntimeData(lockouts={"locked": ["l1"], "counts": {"l1": 3}})
    engine, world, _ = make(sources=(source,), data=data)
    world.put("binary_sensor.grid", "on")
    snapshot, _ = run(engine, world)
    assert snapshot.supply.state == "undetermined"
    world.put("binary_sensor.grid", "on", when=at(31))
    snapshot, _ = run(engine, world, 31)
    assert snapshot.supply.state == "grid"
    world.put("binary_sensor.grid", "unavailable", when=at(40))
    snapshot, _ = run(engine, world, 40)
    assert snapshot.supply.state == "undetermined"
    world.put("binary_sensor.grid", "on", when=at(41))
    run(engine, world, 41)
    run(engine, world, 80)
    engine.dump_runtime()
    assert data.lockouts["locked"] == ["l1"]


def _number_load() -> LoadSpec:
    return replace(load("l1", entity_id="number.l1", override_allowed=False), action=ShedAction("set_number", 0.0))


def test_refused_value_load_at_its_shed_value_is_left_alone() -> None:
    engine, world, _ = make(
        tiers=(tier("t1", 1, ("battery",)), tier("t2", 2)),
        loads=(_number_load(), load("l2", "t2")),
        data=RuntimeData(shed=["l1"]),
    )
    world.put("number.l1", "0")
    engine.on_foreign_change("l1", "override_request", "user1", at(0))
    for seconds in range(5):
        flow(world, 100, seconds)
        snapshot, actions = run(engine, world, seconds)
        assert actions == []
        assert snapshot.loads["l1"].reason.key == Reason.OVERRIDE_REFUSED
    flow(world, 1000, 10)
    _, actions = run(engine, world, 10)
    assert kinds(actions) == [("shed", "l2")]
    assert list(engine.evaluate(world, at(11), at(11))[0].decisions) == []
    world.put("number.l1", "50")
    flow(world, 100, 12)
    _, actions = run(engine, world, 12)
    assert actions == [PlannedAction("shed", "l1", StatusReason(Reason.OVERRIDE_REFUSED))]


def test_already_off_for_a_shed_load_changes_nothing() -> None:
    engine, world, data = make(data=RuntimeData(shed=["l1"], last_on_change={"l1": at(-500).isoformat()}))
    action = PlannedAction("shed", "l1", StatusReason(Reason.OVERRIDE_REFUSED))
    engine.apply_result(action, "already_off", at(0))
    engine.apply_result(action, "already_off", at(1))
    engine.dump_runtime()
    assert data.last_on_change["l1"] == at(-500).isoformat()
    world.put("switch.l1", "off")
    flow(world, 1000)
    _, actions = run(engine, world, 2)
    assert kinds(actions) == [("shed", "l2")]


def _release_guard_engine(data: RuntimeData) -> tuple[Engine, World]:
    engine, world, _ = make(tiers=(tier("t1", 1, ("battery",)),), loads=(load("l1"),), data=data)
    world.put("switch.l1", "off")
    return engine, world


def test_release_never_bypasses_a_lockout() -> None:
    data = RuntimeData(shed=["l1"], release=["l1"], lockouts={"locked": ["l1"]})
    engine, world = _release_guard_engine(data)
    flow(world, 100)
    snapshot, actions = run(engine, world)
    assert actions == []
    assert snapshot.loads["l1"].state == "locked_out"


def test_a_guard_shed_ends_the_release_of_that_load() -> None:
    engine, world = _release_guard_engine(RuntimeData(shed=["l1"]))
    engine.release_all()
    flow(world, 100)
    _, actions = run(engine, world)
    assert kinds(actions) == [("restore", "l1")]
    applied(engine, actions)
    world.put("switch.l1", "on")
    flow(world, 1000, 1)
    _, actions = run(engine, world, 1)
    assert actions == [PlannedAction("shed", "l1", StatusReason(Reason.OVERLOAD))]
    applied(engine, actions, 1)
    world.put("switch.l1", "off")
    for seconds in (40, 80, 120):
        flow(world, 100, seconds)
        _, actions = run(engine, world, seconds)
        assert actions == []


def test_would_shed_for_a_load_already_shed_changes_nothing() -> None:
    """Monitor-only re-plans a shed every evaluation; repeating it must not restart min-off or the estimator."""
    engine, _, data = make(data=RuntimeData(shed=["l1"], last_on_change={"l1": at(-500).isoformat()}))
    action = PlannedAction("shed", "l1", StatusReason(Reason.OVERLOAD))
    engine.apply_result(action, "would_shed", at(0))
    engine.apply_result(action, "would_shed", at(1))
    engine.dump_runtime()
    assert data.last_on_change["l1"] == at(-500).isoformat()
    assert data.lockouts["counts"] == {}


def test_monitor_only_generator_never_latches_failed_start() -> None:
    engine, world, _ = make(sources=(grid(), generator()), monitor_only=True)
    world.put("sensor.gen_status", "off")
    assert engine.generator_request("gen", "start", "admin", at(0)) == "accepted"
    _, actions = run(engine, world, 0)
    assert ("gen_start", "gen") in kinds(actions)
    snapshot, _ = run(engine, world, 500)
    assert snapshot.generators["gen"].alarm is None
    assert snapshot.generators["gen"].state == "idle"


def test_generators_reset_when_the_monitor_only_flag_changed() -> None:
    stored = {"state": "running", "external": False, "alarm": None, "connected_at": at(-100).isoformat()}
    for last, expected in ((False, "idle"), (True, "running"), (None, "running")):
        data = RuntimeData(generators={"gen": dict(stored)}, monitor_only_last=last)
        engine, _, _ = make(sources=(grid(), generator()), monitor_only=True, data=data)
        engine.dump_runtime()
        assert data.generators["gen"]["state"] == expected
        assert data.monitor_only_last is True
        assert RuntimeData.from_json(data.to_json()).monitor_only_last is True


def test_shed_load_turned_on_without_a_user_is_shed_again_by_policy() -> None:
    engine, world, _ = make(tiers=(tier("t1", 1, ("battery",)), tier("t2", 2)))
    _, actions = run(engine, world)
    assert kinds(actions) == [("shed", "l1"), ("shed", "l2")]
    applied(engine, actions)
    world.put("switch.l1", "off")
    world.put("switch.l2", "off")
    _, actions = run(engine, world, 5)
    assert actions == []
    world.put("switch.l1", "on", when=at(6))  # a device button: no user, no other sensor re-reports
    snapshot, actions = run(engine, world, 10)
    assert actions == [PlannedAction("shed", "l1", StatusReason(Reason.SOURCE_NOT_ALLOWED))]
    assert snapshot.loads["l1"].state == "shed"


def test_refused_turn_on_is_shed_again_with_the_refusal_reason() -> None:
    engine, world, _ = make(
        tiers=(tier("t1", 1, ("battery",)), tier("t2", 2)), loads=(load("l1", override_allowed=False),)
    )
    _, actions = run(engine, world)
    applied(engine, actions)
    world.put("switch.l1", "off")
    engine.load_state_event("l1", reached=True)
    engine.on_foreign_change("l1", "override_request", "user", at(1))
    world.put("switch.l1", "on", when=at(2))
    _, actions = run(engine, world, 3)
    assert actions == [PlannedAction("shed", "l1", StatusReason(Reason.OVERRIDE_REFUSED))]


def test_guard_sheds_a_shed_load_that_a_device_turned_back_on() -> None:
    engine, world, _ = make()
    flow(world, 1000)
    _, actions = run(engine, world)
    assert kinds(actions) == [("shed", "l1")]
    applied(engine, actions)
    world.put("switch.l1", "off")
    engine.load_state_event("l1", reached=True)
    world.put("switch.l1", "on", when=at(5))  # no-user turn-on; the guard must see it as running
    flow(world, 1000, 6)
    _, actions = run(engine, world, 6)
    assert kinds(actions) == [("shed", "l1")]
    assert actions[0].reason.key == Reason.OVERLOAD


def test_keep_on_override_stops_the_reshed() -> None:
    engine, world, _ = make(tiers=(tier("t1", 1, ("battery",)), tier("t2", 2)))
    _, actions = run(engine, world)
    applied(engine, actions)
    assert engine.set_override("l1", "keep_on", 60, "user", at(1)) == "granted"
    world.put("switch.l1", "on", when=at(2))
    _, actions = run(engine, world, 3)
    assert ("shed", "l1") not in kinds(actions)


def test_going_live_drops_would_shed_loads_so_policy_sheds_them_for_real() -> None:
    engine, world, data = make(monitor_only=True)
    flow(world, 1000)
    _, actions = run(engine, world)
    assert kinds(actions) == [("shed", "l1")]
    applied(engine, actions, 0, "would_shed")
    engine.dump_runtime()
    assert data.shed == ["l1"]

    live, world, data = make(monitor_only=False, data=data)
    flow(world, 1000, 5)
    snapshot, actions = run(live, world, 5)
    assert actions == [PlannedAction("shed", "l1", StatusReason(Reason.OVERLOAD))]
    assert snapshot.loads["l1"].state == "shed"
    applied(live, actions, 5)
    live.dump_runtime()
    assert data.shed == ["l1"]
    assert data.monitor_only_last is False


def test_reanchor_generators_restarts_the_failure_timers() -> None:
    engine, world, _ = make(sources=(grid(), generator(fail_start_s=30)))
    world.put("sensor.gen_status", "off")
    assert engine.generator_request("gen", "start", "admin", at(0)) == "accepted"
    run(engine, world, 0)
    engine.reanchor_generators()
    snapshot, _ = run(engine, world, 10000)
    assert snapshot.generators["gen"].alarm is None


def test_monitor_only_plans_a_would_shed_load_once() -> None:
    """A would-shed load never turns off, so it must not be re-planned or become a guard candidate."""
    engine, world, _ = make(
        tiers=(tier("t1", 1, ("battery",)),), loads=(load("l1"), load("l2", order=1)), monitor_only=True
    )
    flow(world, 1200)
    _, actions = run(engine, world, 0)
    assert kinds(actions) == [("shed", "l1"), ("shed", "l2")]
    applied(engine, actions, 0, "would_shed")
    for seconds in (30, 60, 90):
        flow(world, 1200, seconds)
        snapshot, actions = run(engine, world, seconds)
        assert actions == []
        assert snapshot.loads["l1"].state == "shed"
    shed_decisions = [d for d in engine.recent_decisions() if d["target"] == "l1" and d["action"] == "shed"]
    assert len(shed_decisions) == 1


# --- a load that does not respond ------------------------------------------------------------------------------------


def _unresponsive_engine() -> tuple[Engine, World]:
    engine, world, _ = make(tiers=(tier("t1", 1, ("battery",)),), loads=(load("l1"),))
    return engine, world


def _command(engine: Engine, world: World, seconds: float) -> list[PlannedAction]:
    snapshot, actions = run(engine, world, seconds)
    applied(engine, actions, seconds)
    assert snapshot.loads["l1"].state == "shed"
    return actions


def test_unresponsive_load_is_re_commanded_at_most_once_a_minute() -> None:
    engine, world = _unresponsive_engine()
    assert kinds(_command(engine, world, 0)) == [("shed", "l1")]
    for seconds in (1, 10, 30, 59):
        assert _command(engine, world, seconds) == []
    assert kinds(_command(engine, world, 60)) == [("shed", "l1")]
    assert _command(engine, world, 61) == []
    assert kinds(_command(engine, world, 120)) == [("shed", "l1")]


def test_load_not_responding_after_three_commands_stops_the_commands() -> None:
    engine, world = _unresponsive_engine()
    for seconds in (0, 60, 120):
        assert kinds(_command(engine, world, seconds)) == [("shed", "l1")]
    snapshot, actions = run(engine, world, 150)
    assert actions == []
    assert snapshot.not_responding == []  # the third command still gets its minute
    snapshot, actions = run(engine, world, 180)
    assert actions == []
    assert snapshot.not_responding == ["l1"]
    assert snapshot.loads["l1"] == LoadStatus("shed", StatusReason(Reason.NOT_RESPONDING), "t1", None)
    for seconds in (240, 600, 3600):
        snapshot, actions = run(engine, world, seconds)
        assert actions == []
        assert snapshot.not_responding == ["l1"]


def test_a_new_state_event_ends_not_responding_and_allows_a_command() -> None:
    engine, world = _unresponsive_engine()
    for seconds in (0, 60, 120):
        _command(engine, world, seconds)
    snapshot, _ = run(engine, world, 200)
    assert snapshot.not_responding == ["l1"]
    engine.load_state_event("l1", reached=False)
    snapshot, actions = run(engine, world, 201)
    assert snapshot.not_responding == []
    assert kinds(actions) == [("shed", "l1")]


def test_a_state_event_keeps_the_one_minute_spacing() -> None:
    engine, world = _unresponsive_engine()
    _command(engine, world, 0)
    engine.load_state_event("l1", reached=False)
    assert _command(engine, world, 10) == []


def test_reaching_the_target_forgets_the_failed_commands() -> None:
    engine, world = _unresponsive_engine()
    for seconds in (0, 60):
        _command(engine, world, seconds)
    world.put("switch.l1", "off", when=at(70))
    snapshot, actions = run(engine, world, 70)
    assert actions == []
    world.put("switch.l1", "on", when=at(80))  # something turned it back on: a fresh run of commands
    for seconds in (80, 140, 200):
        assert kinds(_command(engine, world, seconds)) == [("shed", "l1")]
    snapshot, _ = run(engine, world, 260)
    assert snapshot.not_responding == ["l1"]


def test_going_live_sheds_a_would_shed_load_by_policy_not_by_the_guard() -> None:
    """Monitor-only "sheds" never turned anything off: after going live policy decides afresh, with its own reason."""
    data = RuntimeData(shed=["l1"], release=["l1"], monitor_only_last=True)
    engine, world, _ = make(tiers=(tier("t1", 1, ("battery",)),), loads=(load("l1"),), data=data)
    flow(world, 100)  # no overload
    snapshot, actions = run(engine, world, 0)
    assert snapshot.overload is False
    assert actions == [PlannedAction("shed", "l1", StatusReason(Reason.SOURCE_NOT_ALLOWED))]
    assert snapshot.loads["l1"].reason.key != Reason.OVERLOAD


def test_staying_live_keeps_the_stored_release() -> None:
    data = RuntimeData(shed=["l1"], release=["l1"], monitor_only_last=False)
    engine, world, _ = make(tiers=(tier("t1", 1, ("battery",)),), loads=(load("l1"),), data=data)
    _, actions = run(engine, world, 0)
    assert actions == []


def test_retries_of_an_unresponsive_load_do_not_count_toward_lockout() -> None:
    """Only the first guard command of a run counts: a stuck load re-shed at 0/60/120 s is not "repeated overloads"."""
    engine, world, _ = make(loads=(load("l1"),))
    engine.apply_result(PlannedAction("restore", "l1", StatusReason(Reason.ON)), "applied", at(-1))
    for seconds in (0, 60, 120):
        flow(world, 1000, seconds)
        snapshot, actions = run(engine, world, seconds)
        assert kinds(actions) == [("shed", "l1")]
        assert actions[0].reason.key == Reason.OVERLOAD
        applied(engine, actions, seconds)
    assert engine.is_locked("l1") is False
    flow(world, 1000, 180)
    snapshot, actions = run(engine, world, 180)
    assert actions == []
    assert snapshot.not_responding == ["l1"]
    assert engine.is_locked("l1") is False


def test_an_own_state_event_that_reached_the_target_forgets_the_commands() -> None:
    """After our own off, a quick foreign turn-on is a new episode and is re-shed without the 60 s hold."""
    engine, world = _unresponsive_engine()
    _command(engine, world, 0)
    engine.load_state_event("l1", reached=True)
    world.put("switch.l1", "on", when=at(5))
    assert kinds(_command(engine, world, 5)) == [("shed", "l1")]


def test_a_load_with_a_restore_planned_is_not_marked_not_responding() -> None:
    engine, world, _ = make(loads=(load("l1"),))
    for seconds in (0, 60, 120):
        flow(world, 1000, seconds)
        _, actions = run(engine, world, seconds)
        applied(engine, actions, seconds)
    flow(world, 100, 180)  # the overload is over and its tier is allowed, yet the load still reads on
    snapshot, actions = run(engine, world, 180)
    assert kinds(actions) == [("restore", "l1")]
    assert snapshot.not_responding == []


# --- freshness learned from the report rate ------------------------------------------------------------------------


def _slow_generator() -> SourceSpec:
    return SourceSpec(
        id="gen",
        kind="generator",
        name="gen",
        evidence=(EvidenceSpec("sensor.gen_v", "line_live", threshold=110, max_age_s=120),),
        generator=GeneratorSpec(starting=None, warmup_s=60, output_entity=None),
    )


def test_engine_judges_evidence_by_learned_window() -> None:
    """A generator voltage reported every 180 s stays fresh 150 s after a report, and goes unknown past 450 s."""
    engine, world, _ = make(sources=(grid(), _slow_generator()), loads=(), tiers=())
    for second in (0, 180, 360, 540):
        world.put("sensor.gen_v", 234, "V", at(second))
        engine.note_report("sensor.gen_v", at(second))
        run(engine, world, second)
        run(engine, world, second + 40)
    snapshot, _ = run(engine, world, 540 + 150)
    assert snapshot.presences["gen"].available is True
    snapshot, _ = run(engine, world, 540 + 460)
    assert snapshot.presences["gen"].available is None


def test_flow_estimate_uses_learned_window() -> None:
    """A grid flow reported every 180 s is still fresh 150 s after the last report."""
    engine, world, _ = make(
        sources=(
            grid(flow=False, cap_w=None),
            replace(grid(), id="g2", flow=EvidenceSpec("sensor.g2_w", "flow", max_age_s=120)),
        ),
        loads=(),
        tiers=(),
    )
    world.put("sensor.g2_status", "connected")
    for second in (0, 180, 360, 540):
        world.put("sensor.g2_w", 500, "W", at(second))
        engine.note_report("sensor.g2_w", at(second))
        run(engine, world, second)
    snapshot, _ = run(engine, world, 540 + 150)
    assert snapshot.flow_w["g2"] == 500


def test_freshness_lists_only_aged_inputs_with_their_own_age() -> None:
    """Diagnostics list the inputs whose age matters, each with its own configured maximum age."""
    gen = replace(
        _slow_generator(),
        evidence=(EvidenceSpec("sensor.gen_v", "line_live", threshold=110, max_age_s=300),),
    )
    engine, _, _ = make(sources=(grid(), gen))
    engine.note_report("sensor.gen_v", at(0))
    engine.note_report("switch.l1", at(0))
    engine.note_report("switch.l1", at(5))
    freshness = engine.freshness()
    assert freshness["sensor.gen_v"] == {"median_s": None, "peak_gap_s": None, "window_s": 300}
    assert "switch.l1" not in freshness
    assert "sensor.grid_status" not in freshness  # a status input never ages
    assert set(engine.freshness_entities()) == {"sensor.gen_v", "sensor.grid_w"}


def test_update_interval_follows_flow_reports() -> None:
    """A source's update interval is its flow sensor's report cadence, the same one freshness uses."""
    engine, _, _ = make()
    for second in (0, 7, 14):
        engine.note_report("sensor.grid_w", at(second))
    assert engine.update_interval_s("grid") == 7.0


def test_engine_keeps_a_report_log_it_is_given() -> None:
    """A report log handed in (kept across a reload) is used as it is."""
    log = ReportLog()
    for second in (0, 180):
        log.record("sensor.gen_v", at(second))
    engine, _, _ = make(sources=(grid(), _slow_generator()), reports=log)
    assert engine.freshness()["sensor.gen_v"]["window_s"] == 450.0
