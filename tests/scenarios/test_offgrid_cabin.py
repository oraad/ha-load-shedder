"""Scenario: an off-grid cabin with a battery inverter and a generator whose cap the inverter enforces."""

from typing import Any

import pytest

from homeassistant.config_entries import ConfigSubentryData
from homeassistant.core import HomeAssistant

from ..site_builders import load, source, tier_at  # noqa: TID251, TID252 - shared test builders
from .conftest import Scenario  # noqa: TID251 - the scenario harness

SOC = "sensor.battery_soc"
BATTERY_V = "sensor.battery_v"
INVERTER_W = "sensor.inverter_out_w"
GEN_W = "sensor.gen_w"
ON_GENERATOR_OR_BATTERY = ("gen", "battery")


def _loads() -> list[ConfigSubentryData]:
    return [
        load("washer", name="Washer", entity_id="switch.washer", tier_id="t1", rated_w=1200),
        load("heater", name="Heater", entity_id="switch.heater", tier_id="t1", order=2, rated_w=1500),
        load("pump", name="Water pump", entity_id="switch.pump", tier_id="t2", rated_w=300),
    ]


def _generator() -> ConfigSubentryData:
    """The inverter holds the generator at 3 kW and covers the rest from the battery."""
    return source(
        "generator",
        "gen",
        "Generator",
        evidence=[{"entity_id": "sensor.gen_status", "role": "status"}],
        flow={"entity_id": GEN_W, "role": "flow"},
        cap={"max_current_a": None, "max_power_w": 3000, "inverter_enforced": True},
        generator={"starting": None, "output_entity": None},
    )


def _inverter_cabin() -> list[ConfigSubentryData]:
    """A 5000 W inverter with an output sensor, a state-of-charge battery and the generator."""
    battery = {
        "soc_entity": SOC,
        "capacity_kwh": 15,
        "inverter_limit_w": 5000,
        "inverter_output_entity": INVERTER_W,
    }
    return [
        _generator(),
        source("battery", "battery", "Battery", battery=battery),
        tier_at("t1", 1, ON_GENERATOR_OR_BATTERY, name="Comfort"),
        tier_at("t2", 2, ON_GENERATOR_OR_BATTERY, name="Basic"),
        *_loads(),
    ]


def _states(home: Scenario, *, generator: str, inverter_w: float, gen_w: float = 0) -> None:
    home.sensor("sensor.gen_status", generator)
    home.sensor(GEN_W, gen_w, "W")
    home.sensor(INVERTER_W, inverter_w, "W")
    home.sensor(SOC, 70, "%")
    for entity_id in ("washer", "heater", "pump"):
        home.state(f"switch.{entity_id}", "on")


async def test_on_battery_the_inverter_limit_guards_its_output(hass: HomeAssistant, home: Scenario) -> None:
    """On battery the 5000 W inverter limit is checked against the inverter output, lowest tier first."""
    _states(home, generator="off", inverter_w=3000)
    await home.start(_inverter_cabin())
    await home.elapse(20)
    assert home.coordinator.data.supply.state == "battery"
    assert home.commands("turn_off") == []
    assert home.entity("sensor", None, "active_cap") == "5000"

    home.sensor(INVERTER_W, 4800, "W")  # over the 4500 W target
    await home.settle()
    assert home.commands("turn_off") == ["switch.washer"]
    assert float(home.entity("sensor", None, "headroom_power")) == pytest.approx(-300)
    assert home.coordinator.data.overload is True
    assert home.status("pump").state == "on"


async def test_inverter_enforced_generator_cap_is_a_warning_not_a_shed(hass: HomeAssistant, home: Scenario) -> None:
    """The inverter holds the generator at 3 kW itself; the guard does not shed for that cap."""
    _states(home, generator="running", inverter_w=3400, gen_w=3400)
    await home.start(_inverter_cabin())
    await home.elapse(40)
    data = home.coordinator.data
    assert data.supply.state == "gen"
    assert data.headroom["gen"].over_target is True
    assert "inverter_enforced_battery_draw" in data.warnings
    assert home.commands("turn_off") == []


@pytest.mark.xfail(
    strict=True,
    reason="BUG: with an inverter-enforced generator cap nothing guards the battery inverter limit "
    "(the battery cap is only checked while the battery is the supply)",
)
async def test_inverter_limit_still_guards_the_battery_when_the_generator_is_enforced(
    hass: HomeAssistant, home: Scenario
) -> None:
    """The inverter covers what the generator cannot give from the battery; its 5000 W limit must hold."""
    _states(home, generator="running", inverter_w=5200, gen_w=2800)
    await home.start(_inverter_cabin())
    await home.elapse(40)
    assert home.coordinator.data.supply.state == "gen"
    assert home.commands("turn_off") == ["switch.washer"]


def _lead_acid_cabin(**battery: Any) -> list[ConfigSubentryData]:
    """A 24 V lead-acid bank known by its voltage only; bands are in volts."""
    return [
        source("battery", "battery", "Battery", battery={"voltage_entity": BATTERY_V, "capacity_kwh": 10} | battery),
        tier_at("t1", 1, ("battery",), name="Comfort", shed_below=24.0, restore_above=25.2),
        tier_at("t2", 2, ("battery",), name="Basic"),
        *_loads(),
    ]


@pytest.mark.xfail(
    strict=True,
    reason="BUG: a battery known only by its voltage never sheds on its volt bands (the engine reads no battery voltage)",
)
async def test_voltage_only_battery_bands(hass: HomeAssistant, home: Scenario) -> None:
    """Lead-acid bank: Comfort sheds below 24.0 V and returns above 25.2 V; Basic is never banded."""
    home.sensor(BATTERY_V, 25.6, "V")
    for entity_id in ("washer", "heater", "pump"):
        home.state(f"switch.{entity_id}", "on")
    await home.start(_lead_acid_cabin())
    await home.elapse(20)
    assert [home.status(load_id).state for load_id in ("washer", "heater", "pump")] == ["on"] * 3

    home.sensor(BATTERY_V, 23.8, "V")
    await home.elapse(15)
    assert sorted(home.commands("turn_off")) == ["switch.heater", "switch.washer"]
    assert home.status("washer").reason.key == "battery_band"
    assert home.status("pump").state == "on"

    home.sensor(BATTERY_V, 24.6, "V")  # inside the hysteresis band: stays shed
    await home.elapse(60)
    assert home.commands("turn_on") == []

    home.sensor(BATTERY_V, 25.4, "V")
    await home.elapse(90)
    assert sorted(home.commands("turn_on")) == ["switch.heater", "switch.washer"]
