"""Tests for the actuator, snapshots, persistence and foreign-change tracking."""

from datetime import UTC, datetime, timedelta
from typing import Any

import pytest
from pytest_homeassistant.common import async_fire_time_changed, async_mock_service

from custom_components.load_shedder.coordinator.actuator import Actuator, ForeignChangeTracker
from custom_components.load_shedder.coordinator.store import RuntimeData, RuntimeStore, Snapshot
from custom_components.load_shedder.data import LoadSpec, ShedAction
from homeassistant.core import Context, HomeAssistant
from homeassistant.util import dt as dt_util

T0 = datetime(2026, 12, 10, 12, 0, tzinfo=UTC)


def _load(entity_id: str = "switch.heater", action: ShedAction | None = None, **kw: Any) -> LoadSpec:
    base: dict[str, Any] = {
        "id": "l1",
        "name": "Heater",
        "entity_id": entity_id,
        "tier_id": "t1",
        "order": 1,
        "action": action or ShedAction("turn_off"),
        "power_entity": None,
        "current_entity": None,
        "rated_w": 1000.0,
        "surge_factor": 1.0,
        "min_on_s": 0.0,
        "min_off_s": 0.0,
    }
    base.update(kw)
    return LoadSpec(**base)


def _actuator(
    hass: HomeAssistant, *, monitor_only: bool = False, load_targets: frozenset[str] = frozenset()
) -> Actuator:
    return Actuator(hass, RuntimeStore(hass, "e1"), monitor_only, RuntimeData(), load_targets)


def _calls(calls: list) -> list[tuple[str, dict]]:
    return [(c.service, dict(c.data)) for c in calls]


async def test_shed_switch_snapshot_then_off(hass: HomeAssistant) -> None:
    """A shed takes a snapshot first, then turns the switch off with the actuator's own context."""
    calls = async_mock_service(hass, "switch", "turn_off")
    hass.states.async_set("switch.heater", "on")
    actuator = _actuator(hass)

    result = await actuator.shed(_load())

    assert (result.kind, result.outcome) == ("shed", "applied")
    assert _calls(calls) == [("turn_off", {"entity_id": "switch.heater"})]
    snap = actuator.data.snapshots["l1"]
    assert snap.was_on is True
    assert snap.state == "on"
    assert actuator.is_own_context(calls[0].context)


async def test_second_shed_keeps_first_snapshot(hass: HomeAssistant) -> None:
    """Only the first shed of an episode takes a snapshot."""
    async_mock_service(hass, "switch", "turn_off")
    hass.states.async_set("switch.heater", "on")
    actuator = _actuator(hass)
    await actuator.shed(_load())
    hass.states.async_set("switch.heater", "off")

    result = await actuator.shed(_load())

    assert result.outcome == "already_off"
    assert actuator.data.snapshots["l1"].was_on is True


async def test_shed_already_off_snapshots_was_off(hass: HomeAssistant) -> None:
    """A load already at its shed target gets a was_on False snapshot and no write."""
    calls = async_mock_service(hass, "switch", "turn_off")
    hass.states.async_set("switch.heater", "off")
    actuator = _actuator(hass)

    result = await actuator.shed(_load())

    assert result.outcome == "already_off"
    assert calls == []
    assert actuator.data.snapshots["l1"].was_on is False


@pytest.mark.parametrize("state", ["unavailable", "unknown"])
async def test_shed_snapshot_unavailable(hass: HomeAssistant, state: str) -> None:
    """No readable state means no snapshot and no write."""
    calls = async_mock_service(hass, "switch", "turn_off")
    hass.states.async_set("switch.heater", state)
    actuator = _actuator(hass)

    result = await actuator.shed(_load())

    assert result.outcome == "snapshot_unavailable"
    assert calls == []
    assert actuator.data.snapshots == {}


async def test_shed_missing_entity_snapshot_unavailable(hass: HomeAssistant) -> None:
    """An entity without a state is unreadable."""
    actuator = _actuator(hass)
    result = await actuator.shed(_load())
    assert result.outcome == "snapshot_unavailable"


async def test_shed_climate_set_value_action(hass: HomeAssistant) -> None:
    """A set_temperature action writes the value and snapshots the climate attributes."""
    calls = async_mock_service(hass, "climate", "set_temperature")
    hass.states.async_set("climate.ac", "cool", {"temperature": 22, "preset_mode": "eco", "extra": "x"})
    actuator = _actuator(hass)

    result = await actuator.shed(_load("climate.ac", ShedAction("set_temperature", 28)))

    assert result.outcome == "applied"
    assert _calls(calls) == [("set_temperature", {"entity_id": "climate.ac", "temperature": 28})]
    snap = actuator.data.snapshots["l1"]
    assert snap.state == "cool"
    assert snap.attributes == {"temperature": 22, "preset_mode": "eco"}
    assert snap.was_on is True


@pytest.mark.parametrize(
    ("entity", "state", "action", "domain", "service", "data"),
    [
        ("number.limit", "10", ShedAction("set_number", 5), "number", "set_value", {"value": 5}),
        ("input_number.limit", "10", ShedAction("set_number", 5), "input_number", "set_value", {"value": 5}),
        ("select.mode", "a", ShedAction("set_option", "b"), "select", "select_option", {"option": "b"}),
        ("input_select.mode", "a", ShedAction("set_option", "b"), "input_select", "select_option", {"option": "b"}),
        ("climate.ac", "heat", ShedAction("set_hvac_mode", "off"), "climate", "set_hvac_mode", {"hvac_mode": "off"}),
        ("climate.ac", "heat", ShedAction("set_preset", "eco"), "climate", "set_preset_mode", {"preset_mode": "eco"}),
        (
            "water_heater.tank",
            "electric",
            ShedAction("set_operation_mode", "off"),
            "water_heater",
            "set_operation_mode",
            {"operation_mode": "off"},
        ),
        (
            "water_heater.tank",
            "electric",
            ShedAction("set_water_temperature", 40),
            "water_heater",
            "set_temperature",
            {"temperature": 40},
        ),
        ("light.lamp", "on", ShedAction("turn_off"), "light", "turn_off", {}),
    ],
)
async def test_shed_action_kinds(
    hass: HomeAssistant, entity: str, state: str, action: ShedAction, domain: str, service: str, data: dict
) -> None:
    """Each action kind maps to its service with its own parameter."""
    calls = async_mock_service(hass, domain, service)
    hass.states.async_set(entity, state)
    actuator = _actuator(hass)

    result = await actuator.shed(_load(entity, action))

    assert result.outcome == "applied"
    assert _calls(calls) == [(service, {"entity_id": entity, **data})]
    assert actuator.data.snapshots["l1"].was_on is True


@pytest.mark.parametrize(
    ("entity", "state", "attrs", "action"),
    [
        ("number.limit", "5", {}, ShedAction("set_number", 5)),
        ("select.mode", "b", {}, ShedAction("set_option", "b")),
        ("climate.ac", "off", {}, ShedAction("set_hvac_mode", "off")),
        ("climate.ac", "heat", {"preset_mode": "eco"}, ShedAction("set_preset", "eco")),
        ("climate.ac", "heat", {"temperature": 28}, ShedAction("set_temperature", 28)),
        ("water_heater.tank", "off", {}, ShedAction("set_operation_mode", "off")),
        ("water_heater.tank", "electric", {"temperature": 40}, ShedAction("set_water_temperature", 40)),
    ],
)
async def test_shed_target_already_reached(
    hass: HomeAssistant, entity: str, state: str, attrs: dict, action: ShedAction
) -> None:
    """A shed target already in place is not written again."""
    hass.states.async_set(entity, state, attrs)
    actuator = _actuator(hass)

    result = await actuator.shed(_load(entity, action))

    assert result.outcome == "already_off"
    assert actuator.data.snapshots["l1"].was_on is False


async def test_shed_service_error_keeps_snapshot(hass: HomeAssistant) -> None:
    """A failed service call reports an error; the snapshot taken before it stays."""
    hass.services.async_remove("switch", "turn_off")
    hass.states.async_set("switch.heater", "on")
    actuator = _actuator(hass)

    result = await actuator.shed(_load())

    assert result.outcome == "error"
    assert result.error
    assert actuator.data.snapshots["l1"].was_on is True


async def test_restore_switch(hass: HomeAssistant) -> None:
    """Restore turns a switch back on and clears the snapshot."""
    async_mock_service(hass, "switch", "turn_off")
    calls = async_mock_service(hass, "switch", "turn_on")
    hass.states.async_set("switch.heater", "on")
    actuator = _actuator(hass)
    await actuator.shed(_load())
    hass.states.async_set("switch.heater", "off")

    result = await actuator.restore(_load())

    assert (result.kind, result.outcome) == ("restore", "applied")
    assert _calls(calls) == [("turn_on", {"entity_id": "switch.heater"})]
    assert actuator.data.snapshots == {}
    assert actuator.is_own_context(calls[0].context)


@pytest.mark.parametrize("state", ["unavailable", "unknown", None])
async def test_restore_of_an_unavailable_target_keeps_the_snapshot(hass: HomeAssistant, state: str | None) -> None:
    """An unavailable target cannot be restored: report it and retry later, never drop the snapshot."""
    async_mock_service(hass, "switch", "turn_off")
    calls = async_mock_service(hass, "switch", "turn_on")
    hass.states.async_set("switch.heater", "on")
    actuator = _actuator(hass)
    await actuator.shed(_load())
    if state is None:
        hass.states.async_remove("switch.heater")
    else:
        hass.states.async_set("switch.heater", state)

    result = await actuator.restore(_load())

    assert result.outcome == "snapshot_unavailable"
    assert calls == []
    assert "l1" in actuator.data.snapshots
    hass.states.async_set("switch.heater", "off")
    assert (await actuator.restore(_load())).outcome == "applied"
    assert actuator.data.snapshots == {}


async def test_restore_without_snapshot(hass: HomeAssistant) -> None:
    """Nothing to restore without a snapshot."""
    actuator = _actuator(hass)
    assert (await actuator.restore(_load())).outcome == "no_snapshot"


async def test_restore_skipped_when_was_off(hass: HomeAssistant) -> None:
    """A load that was off before the shed is not turned on; the snapshot is cleared."""
    calls = async_mock_service(hass, "switch", "turn_on")
    hass.states.async_set("switch.heater", "off")
    actuator = _actuator(hass)
    await actuator.shed(_load())

    result = await actuator.restore(_load())

    assert result.outcome == "was_off"
    assert calls == []
    assert actuator.data.snapshots == {}


async def test_restore_climate_full_state(hass: HomeAssistant) -> None:
    """Restore a climate's mode, high/low targets and preset."""
    async_mock_service(hass, "climate", "set_hvac_mode")
    hass.states.async_set(
        "climate.ac",
        "heat_cool",
        {
            "target_temp_high": 24,
            "target_temp_low": 20,
            "temperature": None,
            "preset_mode": "eco",
            "fan_mode": "auto",
        },
    )
    actuator = _actuator(hass)
    await actuator.shed(_load("climate.ac", ShedAction("set_hvac_mode", "off")))
    hass.states.async_set("climate.ac", "off")
    mode = async_mock_service(hass, "climate", "set_hvac_mode")
    temp = async_mock_service(hass, "climate", "set_temperature")
    preset = async_mock_service(hass, "climate", "set_preset_mode")
    fan = async_mock_service(hass, "climate", "set_fan_mode")

    result = await actuator.restore(_load("climate.ac", ShedAction("set_hvac_mode", "off")))

    assert result.outcome == "applied"
    assert _calls(mode) == [("set_hvac_mode", {"entity_id": "climate.ac", "hvac_mode": "heat_cool"})]
    assert _calls(temp) == [
        ("set_temperature", {"entity_id": "climate.ac", "target_temp_high": 24, "target_temp_low": 20})
    ]
    assert _calls(preset) == [("set_preset_mode", {"entity_id": "climate.ac", "preset_mode": "eco"})]
    assert _calls(fan) == [("set_fan_mode", {"entity_id": "climate.ac", "fan_mode": "auto"})]


async def test_restore_climate_single_target(hass: HomeAssistant) -> None:
    """A climate with one target gets that temperature back."""
    async_mock_service(hass, "climate", "set_temperature")
    hass.states.async_set("climate.ac", "heat", {"temperature": 21})
    actuator = _actuator(hass)
    await actuator.shed(_load("climate.ac", ShedAction("set_temperature", 16)))
    temp = async_mock_service(hass, "climate", "set_temperature")
    async_mock_service(hass, "climate", "set_hvac_mode")

    await actuator.restore(_load("climate.ac", ShedAction("set_temperature", 16)))

    assert _calls(temp) == [("set_temperature", {"entity_id": "climate.ac", "temperature": 21})]


async def test_restore_water_heater(hass: HomeAssistant) -> None:
    """Restore a water heater's operation mode and temperature."""
    async_mock_service(hass, "water_heater", "set_operation_mode")
    hass.states.async_set("water_heater.tank", "electric", {"temperature": 55})
    load = _load("water_heater.tank", ShedAction("set_operation_mode", "off"))
    actuator = _actuator(hass)
    await actuator.shed(load)
    hass.states.async_set("water_heater.tank", "off", {"temperature": 30})
    mode = async_mock_service(hass, "water_heater", "set_operation_mode")
    temp = async_mock_service(hass, "water_heater", "set_temperature")

    await actuator.restore(load)

    assert _calls(mode) == [("set_operation_mode", {"entity_id": "water_heater.tank", "operation_mode": "electric"})]
    assert _calls(temp) == [("set_temperature", {"entity_id": "water_heater.tank", "temperature": 55})]


async def test_restore_value_loads(hass: HomeAssistant) -> None:
    """Number and select loads re-apply their previous value."""
    async_mock_service(hass, "number", "set_value")
    async_mock_service(hass, "select", "select_option")
    hass.states.async_set("number.limit", "10")
    hass.states.async_set("select.mode", "fast")
    actuator = _actuator(hass)
    n_load = _load("number.limit", ShedAction("set_number", 5), id="n")
    s_load = _load("select.mode", ShedAction("set_option", "slow"), id="s")
    await actuator.shed(n_load)
    await actuator.shed(s_load)
    num = async_mock_service(hass, "number", "set_value")
    sel = async_mock_service(hass, "select", "select_option")

    await actuator.restore(n_load)
    await actuator.restore(s_load)

    assert _calls(num) == [("set_value", {"entity_id": "number.limit", "value": 10.0})]
    assert _calls(sel) == [("select_option", {"entity_id": "select.mode", "option": "fast"})]


async def test_restore_light_and_fan(hass: HomeAssistant) -> None:
    """Light brightness and fan percentage come back with the turn-on."""
    async_mock_service(hass, "light", "turn_off")
    async_mock_service(hass, "fan", "turn_off")
    hass.states.async_set("light.lamp", "on", {"brightness": 120})
    hass.states.async_set("fan.f", "on", {"percentage": 66})
    actuator = _actuator(hass)
    lamp = _load("light.lamp", id="a")
    fan = _load("fan.f", id="b")
    await actuator.shed(lamp)
    await actuator.shed(fan)
    on_light = async_mock_service(hass, "light", "turn_on")
    on_fan = async_mock_service(hass, "fan", "turn_on")

    await actuator.restore(lamp)
    await actuator.restore(fan)

    assert _calls(on_light) == [("turn_on", {"entity_id": "light.lamp", "brightness": 120})]
    assert _calls(on_fan) == [("turn_on", {"entity_id": "fan.f", "percentage": 66})]


async def test_related_entities_restored_after_main(hass: HomeAssistant) -> None:
    """Related entities are snapshotted with the load and restored after the main entity."""
    async_mock_service(hass, "switch", "turn_off")
    hass.states.async_set("switch.heater", "on")
    hass.states.async_set("number.boost", "7")
    hass.states.async_set("switch.pump", "off")
    hass.states.async_set("switch.gone", "unavailable")
    load = _load(related_entities=("number.boost", "switch.pump", "switch.gone"))
    actuator = _actuator(hass)
    await actuator.shed(load)
    order: list[str] = []
    for domain, service in (("switch", "turn_on"), ("switch", "turn_off"), ("number", "set_value")):
        hass.services.async_register(
            domain, service, lambda call: order.append(f"{call.domain}.{call.service}:{call.data['entity_id']}")
        )

    result = await actuator.restore(load)

    assert result.outcome == "applied"
    assert order == ["switch.turn_on:switch.heater", "number.set_value:number.boost", "switch.turn_off:switch.pump"]


async def test_related_entity_that_is_another_loads_target_is_not_restored(hass: HomeAssistant) -> None:
    """Restoring A leaves B's switch alone; B's own restore turns it back on."""
    async_mock_service(hass, "switch", "turn_off")
    hass.states.async_set("switch.a", "on")
    hass.states.async_set("switch.b", "on")
    hass.states.async_set("switch.pump", "on")
    load_a = _load("switch.a", id="a", related_entities=("switch.b", "switch.pump"))
    load_b = _load("switch.b", id="b")
    actuator = _actuator(hass, load_targets=frozenset({"switch.a", "switch.b"}))
    await actuator.shed(load_a)
    await actuator.shed(load_b)
    assert "switch.b" not in actuator.data.snapshots["a"].related
    hass.states.async_set("switch.b", "off")
    on = async_mock_service(hass, "switch", "turn_on")

    assert (await actuator.restore(load_a)).outcome == "applied"
    assert [c.data["entity_id"] for c in on] == ["switch.a", "switch.pump"]

    assert (await actuator.restore(load_b)).outcome == "applied"
    assert [c.data["entity_id"] for c in on] == ["switch.a", "switch.pump", "switch.b"]


async def test_stored_snapshot_with_another_loads_target_skips_it_on_restore(hass: HomeAssistant) -> None:
    """A snapshot taken before the guard existed still never re-applies another load's target."""
    hass.states.async_set("switch.a", "off")
    hass.states.async_set("switch.b", "off")
    actuator = _actuator(hass, load_targets=frozenset({"switch.a", "switch.b"}))
    actuator.data.snapshots["a"] = Snapshot(
        was_on=True, state="on", attributes={}, related={"switch.b": ("on", {})}, taken=T0
    )
    on = async_mock_service(hass, "switch", "turn_on")

    result = await actuator.restore(_load("switch.a", id="a", related_entities=("switch.b",)))

    assert result.outcome == "applied"
    assert [c.data["entity_id"] for c in on] == ["switch.a"]


async def test_restore_service_error_keeps_snapshot(hass: HomeAssistant) -> None:
    """A failing restore reports an error and keeps the snapshot for a retry."""
    async_mock_service(hass, "switch", "turn_off")
    hass.services.async_remove("switch", "turn_on")
    hass.states.async_set("switch.heater", "on")
    actuator = _actuator(hass)
    await actuator.shed(_load())

    result = await actuator.restore(_load())

    assert result.outcome == "error"
    assert "l1" in actuator.data.snapshots


async def test_monitor_only_no_calls(hass: HomeAssistant) -> None:
    """Monitor-only mode takes no snapshot and writes nothing."""
    off = async_mock_service(hass, "switch", "turn_off")
    on = async_mock_service(hass, "switch", "turn_on")
    hass.states.async_set("switch.heater", "on")
    actuator = _actuator(hass, monitor_only=True)

    shed = await actuator.shed(_load())
    restore = await actuator.restore(_load())

    assert shed.outcome == "would_shed"
    assert restore.outcome == "would_restore"
    assert off == on == []
    assert actuator.data.snapshots == {}


async def test_context_is_own(hass: HomeAssistant) -> None:
    """Only own context ids are recognised (not children); the last 200 are kept."""
    actuator = _actuator(hass)
    ctx = actuator.new_context()
    assert actuator.is_own_context(ctx)
    assert not actuator.is_own_context(Context(parent_id=ctx.id))
    assert not actuator.is_own_context(Context())
    assert not actuator.is_own_context(Context(user_id="u"))
    for _ in range(200):
        actuator.new_context()
    assert not actuator.is_own_context(ctx)


async def test_foreign_on_while_shed_is_override_request() -> None:
    """A person turning a shed load on is an override request."""
    tracker = ForeignChangeTracker(lambda _c: False)
    assert tracker.on_change("l1", Context(), "user1", T0, is_shed=True, turned_on=True) == "override_request"


async def test_own_context_is_ignored() -> None:
    """The actuator's own changes never count."""
    tracker = ForeignChangeTracker(lambda _c: True)
    assert tracker.on_change("l1", Context(), "user1", T0, is_shed=True, turned_on=True) is None


async def test_foreign_off_ends_episode() -> None:
    """A foreign turn-off of a load that is not shed ends the episode."""
    tracker = ForeignChangeTracker(lambda _c: False)
    assert tracker.on_change("l1", Context(), None, T0, is_shed=False, turned_on=False) == "episode_ended"
    assert tracker.on_change("l1", Context(), None, T0, is_shed=False, turned_on=True) is None
    assert tracker.on_change("l1", Context(), None, T0, is_shed=True, turned_on=False) is None


async def test_fight_after_three_reverts_in_10_min() -> None:
    """Three automation reverts inside ten minutes are a fight; older ones expire."""
    tracker = ForeignChangeTracker(lambda _c: False)

    def revert(minutes: float) -> str | None:
        return tracker.on_change("l1", Context(), None, T0 + timedelta(minutes=minutes), is_shed=True, turned_on=True)

    assert revert(0) is None
    assert revert(4) is None
    assert revert(9) == "fight"
    assert revert(25) is None
    assert revert(26) is None
    assert revert(27) == "fight"
    other = tracker.on_change("l2", Context(), None, T0, is_shed=True, turned_on=True)
    assert other is None


async def test_snapshot_json_roundtrip() -> None:
    """A snapshot survives JSON."""
    snap = Snapshot(True, "heat", {"temperature": 21}, {"switch.a": ("on", {})}, T0)
    assert Snapshot.from_json(snap.to_json()) == snap


async def test_store_roundtrip(hass: HomeAssistant, hass_storage: dict[str, Any]) -> None:
    """Runtime data saves with a delay and loads back; an empty store gives defaults."""
    store = RuntimeStore(hass, "abc")
    assert await store.async_load() == RuntimeData()

    data = RuntimeData(
        snapshots={"l1": Snapshot(True, "on", {"brightness": 5}, {"switch.a": ("off", {})}, T0)},
        overrides={"l1": {"mode": "force_on", "until": None}},
        pause_until="2026-12-10T13:00:00+00:00",
        lockouts={"locked": ["l2"]},
        restore_scheduler={"grid": T0.isoformat()},
        generators={"gen": {"state": "running"}},
        tier_allowed={"t1": False},
        floor_latched=True,
        last_on_change={"l1": T0.isoformat()},
        shed=["l1", "l2"],
        release=["l2"],
    )
    store.async_save(data)
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=2))
    await hass.async_block_till_done()
    assert hass_storage["load_shedder.abc"]["version"] == 1

    assert await RuntimeStore(hass, "abc").async_load() == data

    data.floor_latched = False
    await store.async_save_now(data)
    assert hass_storage["load_shedder.abc"]["data"]["floor_latched"] is False


async def test_store_ignores_unreadable_data(hass: HomeAssistant, hass_storage: dict[str, Any]) -> None:
    """Corrupt stored data yields fresh defaults instead of failing setup."""
    hass_storage["load_shedder.abc"] = {"version": 1, "key": "load_shedder.abc", "data": {"snapshots": {"l1": 3}}}
    assert await RuntimeStore(hass, "abc").async_load() == RuntimeData()


async def test_child_context_of_own_counts_as_revert(hass: HomeAssistant) -> None:
    """An automation reacting to our shed carries our id as parent: it is foreign and can fight."""
    actuator = _actuator(hass)
    own = actuator.new_context()
    tracker = ForeignChangeTracker(actuator.is_own_context)

    def revert(minutes: float) -> str | None:
        return tracker.on_change(
            "l1", Context(parent_id=own.id), None, T0 + timedelta(minutes=minutes), is_shed=True, turned_on=True
        )

    assert revert(0) is None
    assert revert(1) is None
    assert revert(2) == "fight"


async def test_restore_climate_heat_sends_temperature_only_preset_first(hass: HomeAssistant) -> None:
    """In heat mode only the single setpoint is sent, after the preset."""
    async_mock_service(hass, "climate", "set_hvac_mode")
    hass.states.async_set(
        "climate.ac",
        "heat",
        {"temperature": 21, "target_temp_high": 24, "target_temp_low": 20, "preset_mode": "eco"},
    )
    load = _load("climate.ac", ShedAction("set_hvac_mode", "off"))
    actuator = _actuator(hass)
    await actuator.shed(load)
    hass.states.async_set("climate.ac", "off")
    order: list[tuple[str, dict]] = []
    for service in ("set_hvac_mode", "set_temperature", "set_preset_mode"):
        hass.services.async_register("climate", service, lambda call: order.append((call.service, dict(call.data))))

    await actuator.restore(load)

    assert order == [
        ("set_hvac_mode", {"entity_id": "climate.ac", "hvac_mode": "heat"}),
        ("set_preset_mode", {"entity_id": "climate.ac", "preset_mode": "eco"}),
        ("set_temperature", {"entity_id": "climate.ac", "temperature": 21}),
    ]


async def test_restore_climate_heat_cool_without_single_target(hass: HomeAssistant) -> None:
    """A snapshot without a single setpoint falls back to high/low."""
    async_mock_service(hass, "climate", "set_temperature")
    hass.states.async_set("climate.ac", "cool", {"target_temp_high": 25, "target_temp_low": 19})
    load = _load("climate.ac", ShedAction("set_temperature", 30))
    actuator = _actuator(hass)
    await actuator.shed(load)
    async_mock_service(hass, "climate", "set_hvac_mode")
    hass.states.async_set("climate.ac", "off")
    temp = async_mock_service(hass, "climate", "set_temperature")

    await actuator.restore(load)

    assert _calls(temp) == [
        ("set_temperature", {"entity_id": "climate.ac", "target_temp_high": 25, "target_temp_low": 19})
    ]


async def test_restore_skips_mode_when_unchanged(hass: HomeAssistant) -> None:
    """A temperature-only shed leaves the mode alone, so restore must not re-send it."""
    async_mock_service(hass, "water_heater", "set_temperature")
    async_mock_service(hass, "climate", "set_temperature")
    hass.states.async_set("water_heater.tank", "electric", {"temperature": 55})
    hass.states.async_set("climate.ac", "heat", {"temperature": 21})
    wh = _load("water_heater.tank", ShedAction("set_water_temperature", 40), id="w")
    ac = _load("climate.ac", ShedAction("set_temperature", 16), id="c")
    actuator = _actuator(hass)
    await actuator.shed(wh)
    await actuator.shed(ac)
    wh_mode = async_mock_service(hass, "water_heater", "set_operation_mode")
    ac_mode = async_mock_service(hass, "climate", "set_hvac_mode")
    wh_temp = async_mock_service(hass, "water_heater", "set_temperature")

    assert (await actuator.restore(wh)).outcome == "applied"
    assert (await actuator.restore(ac)).outcome == "applied"

    assert wh_mode == ac_mode == []
    assert _calls(wh_temp) == [("set_temperature", {"entity_id": "water_heater.tank", "temperature": 55})]


async def test_restore_fan_preset_alone(hass: HomeAssistant) -> None:
    """A fan with a preset gets only the preset back, not the percentage."""
    async_mock_service(hass, "fan", "turn_off")
    hass.states.async_set("fan.f", "on", {"percentage": 66, "preset_mode": "auto"})
    load = _load("fan.f")
    actuator = _actuator(hass)
    await actuator.shed(load)
    on = async_mock_service(hass, "fan", "turn_on")

    await actuator.restore(load)

    assert _calls(on) == [("turn_on", {"entity_id": "fan.f", "preset_mode": "auto"})]


async def test_related_failure_does_not_reapply_main(hass: HomeAssistant) -> None:
    """After the main entity is restored, a retry only redoes the failed related entities."""
    async_mock_service(hass, "switch", "turn_off")
    hass.states.async_set("switch.heater", "on")
    hass.states.async_set("number.boost", "7")
    load = _load(related_entities=("number.boost",))
    actuator = _actuator(hass)
    await actuator.shed(load)
    on = async_mock_service(hass, "switch", "turn_on")

    first = await actuator.restore(load)

    assert first.outcome == "error"
    assert first.error
    assert "number.boost" in first.error
    assert len(on) == 1
    assert "l1" in actuator.data.snapshots
    num = async_mock_service(hass, "number", "set_value")

    second = await actuator.restore(load)

    assert second.outcome == "applied"
    assert len(on) == 1
    assert _calls(num) == [("set_value", {"entity_id": "number.boost", "value": 7.0})]
    assert actuator.data.snapshots == {}


async def test_forget_drops_snapshot_without_calls(hass: HomeAssistant) -> None:
    """forget removes a snapshot silently; an unknown id is fine."""
    async_mock_service(hass, "switch", "turn_off")
    on = async_mock_service(hass, "switch", "turn_on")
    hass.states.async_set("switch.heater", "on")
    actuator = _actuator(hass)
    await actuator.shed(_load())

    actuator.forget("l1")
    actuator.forget("nope")

    assert actuator.data.snapshots == {}
    assert on == []
    assert (await actuator.restore(_load())).outcome == "no_snapshot"


async def test_restore_non_numeric_value_is_error(hass: HomeAssistant) -> None:
    """A non-numeric stored number value gives an error result, never an exception."""
    async_mock_service(hass, "number", "set_value")
    hass.states.async_set("number.limit", "10")
    load = _load("number.limit", ShedAction("set_number", 5))
    actuator = _actuator(hass)
    await actuator.shed(load)
    actuator.data.snapshots["l1"].state = "banana"
    num = async_mock_service(hass, "number", "set_value")

    result = await actuator.restore(load)

    assert result.outcome == "error"
    assert num == []
    assert "l1" in actuator.data.snapshots


async def test_store_logs_and_keeps_good_sections(
    hass: HomeAssistant, hass_storage: dict[str, Any], caplog: pytest.LogCaptureFixture
) -> None:
    """One corrupt section is dropped with a warning; the others load."""
    hass_storage["load_shedder.abc"] = {
        "version": 1,
        "key": "load_shedder.abc",
        "data": {"snapshots": {"l1": 3}, "pause_until": "2026-12-10T13:00:00+00:00", "overrides": {"l1": {"m": 1}}},
    }

    data = await RuntimeStore(hass, "abc").async_load()

    assert data.snapshots == {}
    assert data.pause_until == "2026-12-10T13:00:00+00:00"
    assert data.overrides == {"l1": {"m": 1}}
    assert "Discarding unreadable runtime data for load_shedder.abc" in caplog.text


async def test_store_loads_an_old_document_without_owned_release_and_ignores_garbage(
    hass: HomeAssistant, hass_storage: dict[str, Any], caplog: pytest.LogCaptureFixture
) -> None:
    """``owned_release`` defaults to empty for an old store, and an unreadable value is dropped with a warning."""
    hass_storage["load_shedder.abc"] = {"version": 1, "key": "load_shedder.abc", "data": {"release": ["l1"]}}
    data = await RuntimeStore(hass, "abc").async_load()
    assert data.release == ["l1"]
    assert data.owned_release == []
    assert RuntimeData.from_json({"owned_release": ["l1", 2]}).owned_release == ["l1", "2"]

    caplog.clear()
    assert RuntimeData.from_json({"release": ["l1"], "owned_release": 5}, "k").owned_release == []
    assert "Discarding unreadable runtime data for k (owned_release)" in caplog.text


def test_unreadable_tier_disabled_keeps_other_sections(caplog: pytest.LogCaptureFixture) -> None:
    """A bad ``tier_disabled`` section is dropped alone; a good one round-trips."""
    data = RuntimeData.from_json({"tier_disabled": "garbage", "pause_until": "open"}, "k")
    assert data.tier_disabled == {}
    assert data.pause_until == "open"
    assert "Discarding unreadable runtime data for k (tier_disabled)" in caplog.text
    entry = {"user_id": "u1", "user_name": "Mia", "since": "2027-01-01T00:00:00+00:00"}
    stored = RuntimeData(tier_disabled={"t1": entry})
    assert RuntimeData.from_json(stored.to_json()).tier_disabled == {"t1": entry}
    assert RuntimeData.from_json({}).tier_disabled == {}


def test_one_unreadable_tier_disabled_entry_keeps_the_others(caplog: pytest.LogCaptureFixture) -> None:
    """A bad entry is skipped on its own; the readable ones survive."""
    entry = {"user_id": "u1", "user_name": "Mia", "since": "2027-01-01T00:00:00+00:00"}
    data = RuntimeData.from_json({"tier_disabled": {"t1": entry, "t2": "garbage", "t3": 5}, "pause_until": "open"}, "k")
    assert data.tier_disabled == {"t1": entry}
    assert data.pause_until == "open"
    assert "Discarding unreadable tier switch t2" in caplog.text


async def test_store_logs_non_dict_document(
    hass: HomeAssistant, hass_storage: dict[str, Any], caplog: pytest.LogCaptureFixture
) -> None:
    """A document that is not a mapping gives defaults and a warning."""
    hass_storage["load_shedder.abc"] = {"version": 1, "key": "load_shedder.abc", "data": [1]}
    assert await RuntimeStore(hass, "abc").async_load() == RuntimeData()
    assert "Discarding unreadable runtime data" in caplog.text


async def test_shed_after_partial_restore_resets_main_restored(hass: HomeAssistant) -> None:
    """A new shed after a partial restore makes the next restore turn the main entity on again."""
    async_mock_service(hass, "switch", "turn_off")
    hass.states.async_set("switch.heater", "on")
    hass.states.async_set("number.boost", "7")
    load = _load(related_entities=("number.boost",))
    actuator = _actuator(hass)
    await actuator.shed(load)
    on = async_mock_service(hass, "switch", "turn_on")
    assert (await actuator.restore(load)).outcome == "error"
    assert actuator.data.snapshots["l1"].main_restored is True

    assert (await actuator.shed(load)).outcome == "applied"
    assert actuator.data.snapshots["l1"].main_restored is False
    assert actuator.data.snapshots["l1"].was_on is True
    async_mock_service(hass, "number", "set_value")
    result = await actuator.restore(load)

    assert result.outcome == "applied"
    assert len(on) == 2


async def test_restore_non_string_value_is_error(hass: HomeAssistant) -> None:
    """A non-string stored number state gives an error result."""
    async_mock_service(hass, "number", "set_value")
    hass.states.async_set("number.limit", "10")
    load = _load("number.limit", ShedAction("set_number", 5))
    actuator = _actuator(hass)
    await actuator.shed(load)
    actuator.data.snapshots["l1"].state = None  # type: ignore[assignment]

    assert (await actuator.restore(load)).outcome == "error"


async def test_household_turns_main_off_after_partial_restore(hass: HomeAssistant) -> None:
    """The household's own off after a partial restore is respected: no turn-on follows."""
    async_mock_service(hass, "switch", "turn_off")
    hass.states.async_set("switch.heater", "on")
    hass.states.async_set("number.boost", "7")
    load = _load(related_entities=("number.boost",))
    actuator = _actuator(hass)
    await actuator.shed(load)
    on = async_mock_service(hass, "switch", "turn_on")
    assert (await actuator.restore(load)).outcome == "error"  # related has no service yet
    assert len(on) == 1
    assert actuator.data.snapshots["l1"].main_restored is True

    hass.states.async_set("switch.heater", "off")  # the household turns it off
    assert (await actuator.shed(load)).outcome == "already_off"
    assert actuator.data.snapshots["l1"].main_restored is True

    number = async_mock_service(hass, "number", "set_value")
    result = await actuator.restore(load)

    assert result.outcome == "applied"
    assert len(on) == 1
    assert len(number) == 1
    assert "l1" not in actuator.data.snapshots
