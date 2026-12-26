"""Scenario: a house in Lebanon with EDL, a 5 A ishtirak line and an own generator behind one Deye input."""

import itertools

import pytest

from homeassistant.config_entries import ConfigSubentryData
from homeassistant.core import HomeAssistant

from ..site_builders import group, load, source, tier_at  # noqa: TID251, TID252 - shared test builders
from .conftest import Scenario  # noqa: TID251 - the scenario harness

NOMINAL_220 = {"nominal_v": 220}
INPUT_W = "sensor.deye_input_w"
INPUT_V = "sensor.deye_input_v"
SOC = "sensor.deye_soc"
FLOW = {"entity_id": INPUT_W, "role": "flow"}
VOLTAGE = {"voltage_entity": INPUT_V, "current_entity": None, "nominal_v": 220, "min_v": 187}
LINES = {
    "edl": "binary_sensor.edl_live",
    "ishtirak": "binary_sensor.ishtirak_live",
    "own_gen": "binary_sensor.own_gen_live",
}
EVERYTHING = ("edl", "ishtirak", "own_gen", "battery")


def _lines(source_id: str, *, line_sensors: bool) -> list[dict[str, str]]:
    return [{"entity_id": LINES[source_id], "role": "line_live"}] if line_sensors else []


def _house(*, line_sensors: bool, ac_surge: float = 3) -> list[ConfigSubentryData]:
    """EDL, ishtirak (5 A) and the own 5 kVA generator share the Deye grid input; battery 10 kWh and PV."""
    return [
        source("grid", "edl", "EDL", evidence=_lines("edl", line_sensors=line_sensors), flow=FLOW),
        source(
            "generator",
            "ishtirak",
            "Ishtirak",
            evidence=_lines("ishtirak", line_sensors=line_sensors),
            flow=FLOW,
            cap={"max_current_a": 5, "max_power_w": None},
            voltage=VOLTAGE,
        ),
        source(
            "generator",
            "own_gen",
            "Own generator",
            evidence=_lines("own_gen", line_sensors=line_sensors),
            flow=FLOW,
            cap={"max_current_a": None, "max_power_w": 5000},
            voltage=VOLTAGE,
        ),
        source(
            "battery",
            "battery",
            "Deye battery",
            battery={"soc_entity": SOC, "power_entity": "sensor.deye_battery_w", "capacity_kwh": 10},
        ),
        source("solar", "pv", "PV", solar_entities=["sensor.pv_w"]),
        group("ac_in", ("edl", "ishtirak", "own_gen"), "binary_sensor.deye_input_live"),
        tier_at("t1", 1, ("edl",), name="Heavy"),
        tier_at("t2", 2, EVERYTHING, name="Comfort", shed_below=35, restore_above=50),
        tier_at("t3", 3, EVERYTHING, name="Basic"),
        load("heater", name="Water heater", entity_id="switch.water_heater", tier_id="t1", rated_w=2000),
        load("ac", name="Air conditioner", entity_id="switch.ac", tier_id="t2", rated_w=800, surge_factor=ac_surge),
        load("washer", name="Washer", entity_id="switch.washer", tier_id="t2", order=2, rated_w=600),
        load("pump", name="Water pump", entity_id="switch.pump", tier_id="t3", rated_w=300),
    ]


def _states(
    home: Scenario,
    *,
    edl: bool = False,
    ishtirak: bool = False,
    own_gen: bool = False,
    present: bool | None = None,
    soc: float = 70,
    flow_w: float = 600,
    volts: float = 220,
    line_sensors: bool = True,
) -> None:
    """Report the Deye input, the lines, the meter and the battery; every load is on."""
    on = {"edl": edl, "ishtirak": ishtirak, "own_gen": own_gen}
    if line_sensors:
        for source_id, live in on.items():
            home.sensor(LINES[source_id], "on" if live else "off")
    home.sensor("binary_sensor.deye_input_live", "on" if (any(on.values()) if present is None else present) else "off")
    home.sensor(INPUT_W, flow_w, "W")
    home.sensor(INPUT_V, volts, "V")
    home.sensor(SOC, soc, "%")
    home.sensor("sensor.deye_battery_w", 0, "W")
    home.sensor("sensor.pv_w", 0, "W")
    for entity_id in ("heater", "ac", "washer", "pump"):
        home.state(f"switch.{entity_id}" if entity_id != "heater" else "switch.water_heater", "on")


async def test_without_line_sensors_the_supply_is_ambiguous_and_the_5a_cap_applies(
    hass: HomeAssistant, home: Scenario
) -> None:
    """Nothing tells EDL, ishtirak and the generator apart: the tightest cap holds, tiers must allow all."""
    _states(home, edl=True, present=True, line_sensors=False)
    await home.start(_house(line_sensors=False), options=NOMINAL_220)
    await home.elapse(40)

    data = home.coordinator.data
    assert data.supply.state == "ambiguous"
    assert data.supply.candidates == {"edl", "ishtirak", "own_gen"}
    assert home.entity("sensor", None, "supply_state") == "ambiguous"
    assert data.active_headroom is not None
    assert (data.active_headroom.source_id, data.active_headroom.cap_w) == ("ishtirak", 1100)
    # Heavy loads are allowed on EDL only; Comfort and Basic are allowed on all three.
    assert home.commands("turn_off") == ["switch.water_heater"]
    assert home.status("heater").state == "shed"
    assert home.status("heater").reason.key == "ambiguous_supply"
    assert [home.status(load_id).state for load_id in ("ac", "washer", "pump")] == ["on"] * 3

    home.sensor(INPUT_W, 1000, "W")  # 5.4 A at 218 V: over the 4.5 A target of the 5 A line
    home.sensor(INPUT_V, 218, "V")
    await home.settle()
    assert home.coordinator.data.overload is True
    assert home.commands("turn_off") == ["switch.water_heater", "switch.ac"]
    assert home.status("ac").reason.key == "overload"

    home.sensor(INPUT_W, 300, "W")
    await home.elapse(60)
    assert home.commands("turn_on") == []  # an ambiguous supply never restores anything
    assert home.status("ac").state == "shed"
    assert home.status("ac").reason.key == "ambiguous_supply"


async def test_ishtirak_is_identified_by_its_line_sensors(hass: HomeAssistant, home: Scenario) -> None:
    """With a line sensor on each source, only the live ishtirak line is connected."""
    _states(home, ishtirak=True)
    await home.start(_house(line_sensors=True), options=NOMINAL_220)
    await home.elapse(40)

    data = home.coordinator.data
    assert data.supply.state == "ishtirak"
    assert home.entity("sensor", None, "supply_state") == "generator"
    assert data.active_headroom is not None
    assert data.active_headroom.source_id == "ishtirak"
    assert home.commands("turn_off") == ["switch.water_heater"]
    assert home.status("heater").reason.key == "source_not_allowed"
    assert [home.status(load_id).state for load_id in ("ac", "washer", "pump")] == ["on"] * 3


async def test_ishtirak_at_187_volts_sheds_before_five_amps(hass: HomeAssistant, home: Scenario) -> None:
    """Amps are estimated at the live voltage: a sag makes the same watts a bigger current."""
    _states(home, ishtirak=True, flow_w=750, volts=220)
    await home.start(_house(line_sensors=True), options=NOMINAL_220)
    await home.elapse(40)
    assert home.commands("turn_off") == ["switch.water_heater"]  # 750 W at 220 V is 4.0 A: under the 4.5 A target

    home.sensor(INPUT_V, 187, "V")
    home.sensor(INPUT_W, 750, "W")  # the Deye reports voltage and power together
    await home.settle()
    # 750 W at 187 V is 4.7 A: over the 4.5 A target, still under the 5 A cap
    data = home.coordinator.data
    assert data.active_headroom is not None
    assert data.active_headroom.room_a == pytest.approx(4.5 - 750 / (187 * 0.85), abs=0.01)
    assert data.headroom["ishtirak"].over_cap is False
    assert home.commands("turn_off") == ["switch.water_heater", "switch.ac"]
    assert home.status("ac").reason.key == "overload"

    home.sensor(INPUT_W, 1100, "W")  # a reading newer than the shed shows it was not enough
    await home.settle()
    data = home.coordinator.data
    assert data.active_headroom is not None
    assert data.active_headroom.room_a == pytest.approx(-2.42, abs=0.05)
    assert home.commands("turn_off") == ["switch.water_heater", "switch.ac", "switch.washer"]
    assert home.status("pump").state == "on"


@pytest.mark.parametrize(("surge", "restored"), [(3, False), (1, True)])
async def test_admission_refuses_the_air_conditioner_on_the_5a_line(
    hass: HomeAssistant, home: Scenario, surge: float, *, restored: bool
) -> None:
    """The 800 W air conditioner fits the room that is left; only its 3x start-up surge (2400 W) does not."""
    _states(home, ishtirak=True, flow_w=300, volts=218)
    await home.start(_house(line_sensors=True, ac_surge=surge), options=NOMINAL_220)
    await home.elapse(40)
    assert home.commands("turn_off") == ["switch.water_heater"]

    home.sensor(INPUT_W, 1100, "W")
    await home.settle()
    assert home.commands("turn_off") == ["switch.water_heater", "switch.ac"]

    home.sensor(INPUT_W, 20, "W")  # the load is gone: 4.4 A of room, 800 W running draw is 4.3 A
    await home.elapse(15)
    if restored:
        assert home.commands("turn_on") == ["switch.ac"]
        assert home.status("ac").state == "on"
        return
    assert home.status("ac").state == "shed"
    assert home.status("ac").reason.key == "admission"
    await home.elapse(60)
    assert home.commands("turn_on") == []
    assert home.status("ac").reason.key == "admission"


async def test_grid_back_restores_one_load_per_fresh_reading(hass: HomeAssistant, home: Scenario) -> None:
    """EDL returns: loads come back highest tier first, each one verified by a reading newer than the restore."""
    _states(home, soc=30, flow_w=300)
    await home.start(_house(line_sensors=True), options=NOMINAL_220)
    await home.elapse(40)
    assert home.coordinator.data.supply.state == "battery"
    assert sorted(home.commands("turn_off")) == ["switch.ac", "switch.washer", "switch.water_heater"]
    assert home.status("pump").state == "on"

    _states(home, edl=True, soc=30, flow_w=300)
    home.drop(INPUT_W)  # the meter stalls just as the grid returns
    await home.elapse(40)  # EDL has to stay live for 30 s before it counts
    assert home.coordinator.data.supply.state == "edl"
    assert len(home.commands("turn_on")) == 1
    first = home.commands("turn_on")[0]
    assert first == "switch.washer"  # Comfort comes before Heavy; within a tier the last shed returns first

    await home.elapse(60)  # the gap has passed, but no reading is newer than the restore
    assert home.commands("turn_on") == [first]
    waiting = [load_id for load_id in ("ac", "washer", "heater") if home.status(load_id).state == "shed"]
    assert len(waiting) == 2
    assert all(home.status(load_id).reason.key == "waiting_restore" for load_id in waiting)

    home.sensor(INPUT_W, 900, "W")  # the meter is back and shows the first restore
    await home.elapse(15)
    assert len(home.commands("turn_on")) == 2
    assert home.commands("turn_on") == ["switch.washer", "switch.ac"]
    await home.elapse(45)
    assert home.commands("turn_on") == ["switch.washer", "switch.ac", "switch.water_heater"]
    times = home.command_times("turn_on")
    assert all((later - earlier).total_seconds() >= 30 for earlier, later in itertools.pairwise(times))
    assert [home.status(load_id).state for load_id in ("heater", "ac", "washer", "pump")] == ["on"] * 4


async def test_battery_floor_at_night_ends_a_keep_on_override(hass: HomeAssistant, home: Scenario) -> None:
    """On battery at night the household keeps the heater on; at the 20 % floor that override ends."""
    _states(home, soc=60)
    home.sensor("sensor.deye_battery_w", 800, "W")
    await home.start(_house(line_sensors=True), options=NOMINAL_220)
    await home.elapse(20)
    data = home.coordinator.data
    assert data.supply.state == "battery"
    assert data.runtime_h == pytest.approx(5.0)  # (60 - 20) % of 10 kWh at 800 W
    assert home.status("heater").state == "shed"

    home.household("switch.water_heater", "on")
    await home.elapse(15)
    assert home.status("heater").state == "override"
    assert "heater" in home.coordinator.runtime.overrides

    home.sensor(SOC, 30, "%")  # below the 35 % band of Comfort
    await home.elapse(15)
    assert home.status("ac").state == "shed"
    assert home.status("ac").reason.key == "battery_band"
    assert home.status("heater").state == "override"

    assert await home.coordinator.async_set_pause(120) == "granted"
    await home.settle()
    assert home.coordinator.data.paused_until is not None

    home.sensor(SOC, 19, "%")
    await home.elapse(15)
    assert home.coordinator.runtime.overrides == {}
    assert home.coordinator.runtime.pause_until is None
    assert home.coordinator.data.paused_until is None
    assert home.status("heater").state == "shed"
    assert home.status("heater").reason.key == "battery_floor"
    assert home.status("pump").state == "shed"
    assert home.status("pump").reason.key == "battery_floor"
    told = home.entity_attributes("sensor", "heater", "status")
    assert told["reason"] == "battery_floor"
    assert "floor" in told["reason_text"]
    assert "19" in told["reason_text"]
    assert {event["load_id"] for event in home.action_events("shed") if event["reason"] == "battery_floor"} == {
        "heater",
        "pump",
    }
    assert await home.coordinator.async_set_override("pump", "keep_on", 60, "household") == "refused_floor"
    assert await home.coordinator.async_set_pause(60) == "refused_floor"

    home.sensor(SOC, 22, "%")
    await home.elapse(30)
    assert home.status("pump").state == "on"  # Basic returns above the floor; Comfort waits for its band
    assert home.status("ac").state == "shed"
