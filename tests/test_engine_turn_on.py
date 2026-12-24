"""A keep-on request on a shed load is a restore request."""

from typing import Any

from custom_components.load_shedder.coordinator.engine import Engine
from custom_components.load_shedder.coordinator.reasons import Reason, StatusReason
from custom_components.load_shedder.coordinator.store import RuntimeData

from .test_engine import World, applied, at, flow, grid, kinds, load, make, run, tier  # noqa: TID251 - shared test builders


def _held(
    *loads: Any, shed: list[str] | None = None, data: RuntimeData | None = None, **site: Any
) -> tuple[Engine, World, RuntimeData]:
    """A grid site whose only tier is allowed on battery alone: policy holds every load off."""
    loads = loads or (load("l1"), load("l2", order=1))
    data = RuntimeData(shed=[item.id for item in loads] if shed is None else shed) if data is None else data
    engine, world, data = make(
        sources=(grid(1000),), tiers=(tier("t1", 1, ("battery",)),), loads=loads, data=data, **site
    )
    for item in loads:
        world.put(item.entity_id, "off")
    return engine, world, data


def _wait(engine: Engine, world: World, watts: float, seconds: tuple[int, ...], waiting: tuple[str, ...]) -> None:
    """Feed readings inside the stagger gap: nothing may be planned and each waiting load says so."""
    for second in seconds:
        flow(world, watts, second)
        snapshot, actions = run(engine, world, second)
        assert actions == [], f"restore planned inside the stagger gap at {second} s"
        for load_id in waiting:
            assert snapshot.loads[load_id].reason.key == Reason.WAITING_RESTORE


def test_keep_on_restores_a_shed_load_although_its_tier_is_not_allowed() -> None:
    engine, world, _ = _held()
    flow(world, 100)
    snapshot, actions = run(engine, world)
    assert actions == []
    assert snapshot.loads["l1"].reason.key == Reason.SOURCE_NOT_ALLOWED
    assert engine.set_override("l1", "keep_on", 60, "user", at(1)) == "granted"
    flow(world, 100, 2)
    snapshot, actions = run(engine, world, 2)
    assert kinds(actions) == [("restore", "l1")]
    assert snapshot.loads["l1"].state == "restoring"
    applied(engine, actions, 2)
    world.put("switch.l1", "on")
    snapshot, actions = run(engine, world, 3)
    assert actions == []
    assert snapshot.loads["l1"].state == "override"
    assert snapshot.loads["l2"].reason.key == Reason.SOURCE_NOT_ALLOWED


def test_keep_on_on_a_running_load_changes_nothing() -> None:
    engine, world, data = _held(shed=[])
    world.put("switch.l1", "on")
    flow(world, 100)
    assert engine.set_override("l1", "keep_on", 60, "user", at(0)) == "granted"
    snapshot, actions = run(engine, world)
    assert actions == []
    assert snapshot.loads["l1"].state == "override"
    engine.dump_runtime()
    assert data.release == []


def test_a_requested_load_waits_for_its_minimum_off_time() -> None:
    data = RuntimeData(shed=["l1"], last_on_change={"l1": at(-60).isoformat()})
    engine, world, _ = _held(load("l1", min_off_s=300), data=data)
    engine.set_override("l1", "keep_on", 600, "user", at(0))
    flow(world, 100)
    snapshot, actions = run(engine, world)
    assert actions == []
    assert snapshot.loads["l1"].state == "shed"
    assert snapshot.loads["l1"].reason == StatusReason(Reason.MIN_OFF, eta=at(240))
    flow(world, 100, 241)
    _, actions = run(engine, world, 241)
    assert kinds(actions) == [("restore", "l1")]


def test_a_requested_load_that_does_not_fit_says_how_much_room_it_needs() -> None:
    engine, world, _ = _held(load("l1", rated_w=300, surge_factor=2.0))
    engine.set_override("l1", "keep_on", 60, "user", at(0))
    flow(world, 500)
    snapshot, actions = run(engine, world)
    assert actions == []
    reason = snapshot.loads["l1"].reason
    assert reason.key == Reason.ADMISSION
    assert reason.params == {"needed_w": 600}
    flow(world, 100, 5)
    _, actions = run(engine, world, 5)
    assert kinds(actions) == [("restore", "l1")]


def test_a_request_blocked_by_admission_does_not_block_a_normal_restore_behind_it() -> None:
    loads = (load("big", rated_w=800), load("small", "t2", rated_w=100))
    data = RuntimeData(shed=["big", "small"])
    engine, world, _ = make(
        sources=(grid(1000),), tiers=(tier("t1", 1, ("battery",)), tier("t2", 2)), loads=loads, data=data
    )
    world.put("switch.big", "off")
    world.put("switch.small", "off")
    engine.set_override("big", "keep_on", 60, "user", at(0))
    flow(world, 500)
    snapshot, actions = run(engine, world)
    assert kinds(actions) == [("restore", "small")]
    assert snapshot.loads["big"].reason.key == Reason.ADMISSION
    applied(engine, actions)
    world.put("switch.small", "on")
    _wait(engine, world, 0, (10, 20), ("big",))
    flow(world, 0, 31)
    _, actions = run(engine, world, 31)
    assert kinds(actions) == [("restore", "big")]


def test_requested_loads_come_back_before_normal_ones_oldest_request_first() -> None:
    loads = (load("a"), load("b", order=1), load("c", order=2))
    data = RuntimeData(shed=["a", "b", "c"])
    engine, world, _ = make(sources=(grid(5000),), tiers=(tier("t1", 1, ("battery",)),), loads=loads, data=data)
    for load_id in ("a", "b", "c"):
        world.put(f"switch.{load_id}", "off")
    engine.release_all()
    engine.set_override("b", "keep_on", 600, "user", at(0))
    engine.set_override("a", "keep_on", 600, "user", at(1))
    flow(world, 100, 2)
    _, actions = run(engine, world, 2)
    assert kinds(actions) == [("restore", "b")]
    applied(engine, actions, 2)
    world.put("switch.b", "on")
    _wait(engine, world, 100, (10, 20), ("a", "c"))
    flow(world, 100, 40)
    _, actions = run(engine, world, 40)
    assert kinds(actions) == [("restore", "a")]
    applied(engine, actions, 40)
    world.put("switch.a", "on")
    _wait(engine, world, 100, (50, 60), ("c",))
    flow(world, 100, 80)
    _, actions = run(engine, world, 80)
    assert kinds(actions) == [("restore", "c")]


def test_a_second_requested_load_waits_for_the_stagger() -> None:
    engine, world, _ = _held()
    engine.set_override("l1", "keep_on", 600, "user", at(0))
    engine.set_override("l2", "keep_on", 600, "user", at(1))
    flow(world, 100, 2)
    snapshot, actions = run(engine, world, 2)
    assert kinds(actions) == [("restore", "l1")]
    assert snapshot.loads["l2"].reason.key == Reason.WAITING_RESTORE


def test_a_locked_load_refuses_the_request() -> None:
    data = RuntimeData(shed=["l1", "l2"], lockouts={"locked": ["l1"]})
    engine, world, _ = _held(data=data)
    assert engine.set_override("l1", "keep_on", 60, "user", at(0)) == "refused_locked"
    assert engine.set_override("l2", "keep_on", 60, "user", at(0)) == "granted"
    engine.dump_runtime()
    assert data.release == ["l2"]
    flow(world, 100)
    snapshot, actions = run(engine, world)
    assert kinds(actions) == [("restore", "l2")]
    assert snapshot.loads["l1"].state == "locked_out"
    assert snapshot.loads["l1"].turn_on_requested is False


def test_a_lockout_that_starts_after_the_request_holds_the_load() -> None:
    engine, world, _ = _held(load("l1"))
    engine.set_override("l1", "keep_on", 60, "user", at(0))
    for _ in range(3):
        engine._lockouts.record_restore("l1", at(0))  # noqa: SLF001
        engine._lockouts.record_guard_shed("l1", at(5))  # noqa: SLF001
    assert engine.is_locked("l1")
    flow(world, 100, 10)
    snapshot, actions = run(engine, world, 10)
    assert actions == []
    assert snapshot.loads["l1"].state == "locked_out"
    assert snapshot.loads["l1"].turn_on_requested is True


def test_the_battery_floor_refuses_the_request_and_ends_a_pending_one() -> None:
    from .test_engine import battery  # noqa: PLC0415, TID251

    data = RuntimeData(shed=["l1"])
    engine, world, _ = make(
        sources=(grid(1000), battery()),
        tiers=(tier("t1", 1, ("battery",), shed_below=25, restore_above=40),),
        loads=(load("l1"),),
        data=data,
        battery_floor_pct=20,
    )
    world.put("switch.l1", "off")
    world.put("sensor.grid_status", "off")
    world.put("sensor.soc", 30, "%")
    assert engine.set_override("l1", "keep_on", 60, "user", at(0)) == "granted"
    world.put("sensor.soc", 15, "%", at(1))
    snapshot, actions = run(engine, world, 1)
    assert actions == []
    assert snapshot.loads["l1"].reason.key == Reason.BATTERY_FLOOR
    engine.dump_runtime()
    assert data.release == []
    assert engine.set_override("l1", "keep_on", 60, "user", at(2)) == "refused_floor"


def test_automatic_and_keep_off_cancel_a_pending_request() -> None:
    data = RuntimeData(shed=["l1", "l2"], last_on_change={"l1": at(-60).isoformat(), "l2": at(-60).isoformat()})
    engine, world, data = _held(load("l1", min_off_s=300), load("l2", order=1, min_off_s=300), data=data)
    engine.set_override("l1", "keep_on", 600, "user", at(0))
    engine.set_override("l2", "keep_on", 600, "user", at(0))
    engine.dump_runtime()
    assert data.release == ["l1", "l2"]
    engine.clear_override("l1")
    engine.set_override("l2", "keep_off", None, "user", at(1))
    engine.dump_runtime()
    assert data.release == []
    flow(world, 100, 400)
    _, actions = run(engine, world, 400)
    assert "restore" not in [kind for kind, _ in kinds(actions)]


def test_an_expired_override_ends_the_request() -> None:
    data = RuntimeData(shed=["l1"], last_on_change={"l1": at(-60).isoformat()})
    engine, world, _ = _held(load("l1", min_off_s=300), data=data)
    engine.set_override("l1", "keep_on", 1, "user", at(0))
    flow(world, 100, 100)
    run(engine, world, 100)
    engine.dump_runtime()
    assert data.release == []
    flow(world, 100, 400)
    _, actions = run(engine, world, 400)
    assert actions == []


def test_the_request_ends_when_the_supply_changes_and_the_tier_stays_held_off() -> None:
    data = RuntimeData(shed=["l1"], last_on_change={"l1": at(-60).isoformat()})
    engine, world, _ = _held(load("l1", min_off_s=300), data=data)
    flow(world, 100)
    run(engine, world)
    engine.set_override("l1", "keep_on", 600, "user", at(1))
    flow(world, 100, 2)
    snapshot, _ = run(engine, world, 2)
    assert snapshot.loads["l1"].turn_on_requested is True
    assert snapshot.loads["l1"].reason.key == Reason.MIN_OFF
    world.put("sensor.grid_status", "off", when=at(5))
    snapshot, actions = run(engine, world, 5)
    assert snapshot.supply.state == "off"
    assert snapshot.tiers["t1"].allowed is False
    assert snapshot.loads["l1"].turn_on_requested is False
    assert actions == []
    engine.dump_runtime()
    assert engine._data.release == []  # noqa: SLF001


def test_a_restart_keeps_the_order_of_the_requests_and_does_not_restore_en_masse() -> None:
    loads = (load("l1"), load("l2", order=1), load("l3", order=2))
    engine, _world, data = _held(*loads)
    engine.set_override("l3", "keep_on", 600, "user", at(0))
    engine.set_override("l1", "keep_on", 600, "user", at(1))
    engine.dump_runtime()
    restored = RuntimeData.from_json(data.to_json())
    assert restored.release == ["l3", "l1"]
    engine2, world2, _ = _held(*loads, data=restored)
    flow(world2, 100, 2)
    snapshot, actions = run(engine2, world2, 2)
    assert kinds(actions) == [("restore", "l3")]
    assert snapshot.loads["l1"].turn_on_requested is True
    assert snapshot.loads["l2"].reason.key == Reason.SOURCE_NOT_ALLOWED


def _permit_engine(data: RuntimeData | None = None) -> tuple[Engine, World, RuntimeData]:
    """A grid site whose tier follows a permission switch."""
    data = RuntimeData(shed=["l1"], last_on_change={"l1": at(-60).isoformat()}) if data is None else data
    engine, world, data = make(
        sources=(grid(1000),),
        tiers=(tier("t1", 1, permission_entity="switch.permit"),),
        loads=(load("l1", min_off_s=300),),
        data=data,
    )
    world.put("switch.l1", "off")
    world.put("switch.permit", "on")
    return engine, world, data


def test_a_request_made_while_the_tier_is_allowed_survives_the_tier_turning_off() -> None:
    engine, world, data = _permit_engine()
    engine.set_override("l1", "keep_on", 3600, "user", at(0))
    flow(world, 100, 1)
    snapshot, _ = run(engine, world, 1)
    assert snapshot.loads["l1"].reason.key == Reason.MIN_OFF
    world.put("switch.permit", "off")
    flow(world, 100, 100)
    snapshot, _ = run(engine, world, 100)
    assert snapshot.loads["l1"].turn_on_requested is True
    engine.dump_runtime()
    assert data.release == ["l1"]
    flow(world, 100, 400)
    _, actions = run(engine, world, 400)
    assert kinds(actions) == [("restore", "l1")]


def test_a_request_made_while_the_tier_is_allowed_survives_a_restart() -> None:
    engine, world, data = _permit_engine()
    engine.set_override("l1", "keep_on", 3600, "user", at(0))
    flow(world, 100, 1)
    run(engine, world, 1)
    world.put("switch.permit", "off")
    flow(world, 100, 100)
    run(engine, world, 100)
    engine.dump_runtime()
    engine2, world2, _ = _permit_engine(RuntimeData.from_json(data.to_json()))
    world2.put("switch.permit", "off")
    flow(world2, 100, 400)
    snapshot, actions = run(engine2, world2, 400)
    assert kinds(actions) == [("restore", "l1")]
    assert snapshot.loads["l1"].turn_on_requested is True


def test_a_guard_shed_after_the_restore_starts_a_new_episode() -> None:
    engine, world, data = _held(load("l1", rated_w=600), shed=["l1"])
    engine.set_override("l1", "keep_on", 600, "user", at(0))
    flow(world, 100)
    _, actions = run(engine, world)
    applied(engine, actions)
    world.put("switch.l1", "on")
    flow(world, 1000, 10)
    _, actions = run(engine, world, 10)
    assert actions == [
        type(actions[0])("shed", "l1", StatusReason(Reason.OVERLOAD)),
    ]
    applied(engine, actions, 10)
    world.put("switch.l1", "off")
    engine.dump_runtime()
    assert data.release == []
    for seconds in (40, 80):
        flow(world, 100, seconds)
        snapshot, actions = run(engine, world, seconds)
        assert actions == []
    assert snapshot.loads["l1"].state == "shed"
    assert snapshot.loads["l1"].reason.key == Reason.SOURCE_NOT_ALLOWED
    assert snapshot.loads["l1"].turn_on_requested is False
    assert snapshot.loads["l1"].override_mode == "keep_on"  # the override stays, the request does not


def test_asking_again_after_a_guard_shed_requests_the_turn_on_again() -> None:
    engine, world, _ = _held(load("l1", rated_w=600), shed=["l1"])
    engine.set_override("l1", "keep_on", 600, "user", at(0))
    flow(world, 100)
    _, actions = run(engine, world)
    applied(engine, actions)
    world.put("switch.l1", "on")
    flow(world, 1000, 10)
    _, actions = run(engine, world, 10)
    applied(engine, actions, 10)
    world.put("switch.l1", "off")
    assert engine.set_override("l1", "keep_on", 600, "user", at(20)) == "granted"
    flow(world, 100, 25)
    snapshot, _ = run(engine, world, 25)
    assert snapshot.loads["l1"].turn_on_requested is True
    flow(world, 100, 100)
    _, actions = run(engine, world, 100)
    assert kinds(actions) == [("restore", "l1")]


def test_a_request_waits_for_the_stagger_of_a_normal_restore_in_flight() -> None:
    loads = (load("n", "t2", rated_w=100), load("r", rated_w=100))
    data = RuntimeData(shed=["n", "r"])
    engine, world, _ = make(
        sources=(grid(1000),), tiers=(tier("t1", 1, ("battery",)), tier("t2", 2)), loads=loads, data=data
    )
    world.put("switch.n", "off")
    world.put("switch.r", "off")
    flow(world, 100)
    _, actions = run(engine, world)
    assert kinds(actions) == [("restore", "n")]
    applied(engine, actions)
    world.put("switch.n", "on")
    engine.set_override("r", "keep_on", 600, "user", at(1))
    _wait(engine, world, 100, (10, 20), ("r",))
    flow(world, 100, 31)
    _, actions = run(engine, world, 31)
    assert kinds(actions) == [("restore", "r")]


def test_a_request_for_a_load_with_a_restore_in_flight_is_harmless() -> None:
    engine, world, _ = _held(load("l1"), shed=["l1"])
    engine.release_all()
    flow(world, 100)
    snapshot, actions = run(engine, world)
    assert kinds(actions) == [("restore", "l1")]
    assert snapshot.loads["l1"].state == "restoring"
    assert engine.set_override("l1", "keep_on", 60, "user", at(0)) == "granted"
    applied(engine, actions)
    world.put("switch.l1", "on")
    flow(world, 100, 40)
    snapshot, actions = run(engine, world, 40)
    assert actions == []
    assert snapshot.loads["l1"].turn_on_requested is False
    assert snapshot.loads["l1"].state == "override"


def test_cancel_release_cancels_a_request() -> None:
    engine, world, data = _held(
        load("l1", min_off_s=300), data=RuntimeData(shed=["l1"], last_on_change={"l1": at(-60).isoformat()})
    )
    engine.set_override("l1", "keep_on", 600, "user", at(0))
    snapshot, _ = run(engine, world)
    assert snapshot.loads["l1"].turn_on_requested is True
    engine.cancel_release()
    snapshot, _ = run(engine, world, 1)
    assert snapshot.loads["l1"].turn_on_requested is False
    engine.dump_runtime()
    assert data.release == []
    flow(world, 100, 400)
    _, actions = run(engine, world, 400)
    assert actions == []


def test_ending_a_request_keeps_the_release_all_entry_of_the_load() -> None:
    engine, world, data = _held(
        load("l1", min_off_s=300), data=RuntimeData(shed=["l1"], last_on_change={"l1": at(-60).isoformat()})
    )
    engine.release_all()
    engine.set_override("l1", "keep_on", 600, "user", at(0))
    assert run(engine, world)[0].loads["l1"].turn_on_requested is True
    engine.clear_override("l1")
    snapshot, _ = run(engine, world, 1)
    assert snapshot.loads["l1"].turn_on_requested is False
    engine.dump_runtime()
    assert data.release == ["l1"]
    flow(world, 100, 400)
    _, actions = run(engine, world, 400)
    assert kinds(actions) == [("restore", "l1")]


def test_a_release_all_after_a_request_makes_the_release_entry_its_own() -> None:
    engine, _world, data = _held(
        load("l1", min_off_s=300), data=RuntimeData(shed=["l1"], last_on_change={"l1": at(-60).isoformat()})
    )
    engine.set_override("l1", "keep_on", 600, "user", at(0))
    engine.release_all()
    engine.clear_override("l1")
    engine.dump_runtime()
    assert data.release == ["l1"]


def _guard_shed(**kw: Any) -> tuple[Engine, World]:
    """A load the guard shed although its tier is allowed: the request must still be kept and shown."""
    data = RuntimeData(shed=["l1"])
    engine, world, _ = make(
        sources=(grid(1000),),
        tiers=(tier("t1", 1),),
        loads=(load("l1", rated_w=300, surge_factor=2.0, **kw),),
        data=data,
    )
    world.put("switch.l1", "off")
    return engine, world


def test_a_request_on_a_load_whose_tier_is_allowed_stays_pending_with_a_reason() -> None:
    engine, world = _guard_shed()
    assert engine.set_override("l1", "keep_on", 60, "user", at(0)) == "granted"
    flow(world, 500)
    snapshot, actions = run(engine, world)
    assert actions == []
    assert snapshot.loads["l1"].turn_on_requested is True
    assert snapshot.loads["l1"].reason.key == Reason.ADMISSION
    flow(world, 100, 5)
    snapshot, actions = run(engine, world, 5)
    assert kinds(actions) == [("restore", "l1")]


def test_a_pending_request_ends_when_the_override_is_cleared() -> None:
    engine, world = _guard_shed()
    engine.set_override("l1", "keep_on", 60, "user", at(0))
    flow(world, 500)
    run(engine, world)
    engine.set_override("l1", "automatic", None, "user", at(1))
    flow(world, 500, 2)
    snapshot, _ = run(engine, world, 2)
    assert snapshot.loads["l1"].turn_on_requested is False


def test_a_pending_request_on_an_allowed_tier_ends_when_the_override_expires() -> None:
    engine, world = _guard_shed()
    engine.set_override("l1", "keep_on", 1, "user", at(0))
    flow(world, 500)
    snapshot, _ = run(engine, world)
    assert snapshot.loads["l1"].turn_on_requested is True
    flow(world, 500, 120)
    snapshot, _ = run(engine, world, 120)
    assert snapshot.loads["l1"].turn_on_requested is False
    assert snapshot.loads["l1"].state == "shed"


def test_the_battery_floor_ends_a_pending_request_on_an_allowed_tier() -> None:
    from .test_engine import battery  # noqa: PLC0415, TID251

    data = RuntimeData(shed=["l1"])
    engine, world, _ = make(
        sources=(grid(1000), battery()),
        tiers=(tier("t1", 1, ("grid", "battery")),),
        loads=(load("l1", rated_w=300, surge_factor=2.0),),
        data=data,
        battery_floor_pct=20,
    )
    world.put("switch.l1", "off")
    world.put("sensor.grid_status", "on")
    world.put("sensor.soc", 30, "%")
    assert engine.set_override("l1", "keep_on", 60, "user", at(0)) == "granted"
    flow(world, 500)
    snapshot, _ = run(engine, world)
    assert snapshot.loads["l1"].turn_on_requested is True
    world.put("sensor.grid_status", "off", None, at(1))
    world.put("sensor.soc", 15, "%", at(1))
    snapshot, _ = run(engine, world, 1)
    assert snapshot.loads["l1"].turn_on_requested is False


def test_a_request_works_during_a_pause_but_a_normal_load_waits() -> None:
    loads = (load("a"), load("b", order=1))
    data = RuntimeData(shed=["a", "b"])
    engine, world, _ = make(sources=(grid(5000),), tiers=(tier("t1", 1),), loads=loads, data=data)
    world.put("switch.a", "off")
    world.put("switch.b", "off")
    engine.set_pause(60, at(0))
    engine.set_override("b", "keep_on", 600, "user", at(0))
    flow(world, 0)
    snapshot, actions = run(engine, world)
    assert kinds(actions) == [("restore", "b")]
    assert snapshot.loads["a"].reason.key == Reason.PAUSED


def test_a_restart_keeps_a_release_all_entry_of_a_load_that_is_also_requested() -> None:
    data = RuntimeData(shed=["l1"], last_on_change={"l1": at(-60).isoformat()})
    engine, _world, data = _held(load("l1", min_off_s=300), data=data)
    engine.release_all()
    engine.set_override("l1", "keep_on", 600, "user", at(0))
    engine.dump_runtime()
    assert data.release == ["l1"]
    assert data.owned_release == []
    restored = RuntimeData.from_json(data.to_json())
    engine2, world2, _ = _held(load("l1", min_off_s=300), data=restored)
    assert run(engine2, world2, 1)[0].loads["l1"].turn_on_requested is True
    engine2.clear_override("l1")
    engine2.dump_runtime()
    assert restored.release == ["l1"]


def test_a_restart_still_ends_a_release_that_only_the_request_owns() -> None:
    engine, _world, data = _held(load("l1", min_off_s=300), data=RuntimeData(shed=["l1"]))
    engine.set_override("l1", "keep_on", 600, "user", at(0))
    engine.dump_runtime()
    assert data.owned_release == ["l1"]
    restored = RuntimeData.from_json(data.to_json())
    engine2, _world2, _ = _held(load("l1", min_off_s=300), data=restored)
    engine2.clear_override("l1")
    engine2.dump_runtime()
    assert restored.release == []
    assert restored.owned_release == []


def test_stored_ownership_outside_the_requests_is_ignored() -> None:
    data = RuntimeData(shed=["l1", "l2"], release=["l1"], owned_release=["l1", "l2", "ghost"])
    engine, _world, data = _held(load("l1"), load("l2", order=1), data=data)
    engine.dump_runtime()
    assert data.owned_release == []


def test_release_all_active_ignores_household_requests() -> None:
    """Only a Release all counts as a release in force; a turn-on request owns its entry."""
    engine, world, _ = _held()
    flow(world, 100)
    assert engine.set_override("l1", "keep_on", 60, "user", at(0)) == "granted"
    snapshot, _ = run(engine, world)
    assert snapshot.released == {"l1"}
    assert snapshot.release_all_active is False

    engine.release_all()
    flow(world, 100, 1)
    snapshot, _ = run(engine, world, 1)
    assert snapshot.release_all_active is True

    engine.cancel_release()
    flow(world, 100, 2)
    snapshot, _ = run(engine, world, 2)
    assert snapshot.release_all_active is False
