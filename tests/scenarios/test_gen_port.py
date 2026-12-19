"""Scenario: a Deye with a dedicated GEN port whose power says the generator runs, started by the integration."""

from datetime import datetime
from typing import Any

import pytest
from pytest_homeassistant.common import async_mock_service

from custom_components.load_shedder.const import DOMAIN
from homeassistant.config_entries import ConfigSubentryData
from homeassistant.core import HomeAssistant
from homeassistant.helpers import issue_registry as ir

from ..site_builders import ENTRY_ID, load, source, tier_at  # noqa: TID251, TID252 - shared test builders
from .conftest import Scenario  # noqa: TID251 - the scenario harness

GEN_W = "sensor.deye_gen_w"
SOC = "sensor.deye_soc"
OUTPUT = "switch.gen_start"
EVERYTHING = ("edl", "gen", "battery")


def _house(**generator: Any) -> list[ConfigSubentryData]:
    """EDL on its own port, a generator on the GEN port (power above 50 W means it feeds), battery and loads."""
    spec = {
        "starting": None,
        "output_entity": OUTPUT,
        "start_soc_below": 25,
        "stop_soc_above": 80,
        "quiet_start": "22:00",
        "quiet_end": "06:00",
        "quiet_start_soc_below": 15,
        "min_run_s": 0,
        "cooldown_s": 0,
    } | generator
    return [
        source("grid", "edl", "EDL", evidence=[{"entity_id": "binary_sensor.edl_live", "role": "line_live"}]),
        source(
            "generator",
            "gen",
            "Generator",
            flow={"entity_id": GEN_W, "role": "flow", "threshold": 50},
            generator=spec,
        ),
        source("battery", "battery", "Deye battery", battery={"soc_entity": SOC, "capacity_kwh": 10}),
        tier_at("t1", 1, EVERYTHING, name="Comfort", shed_below=30, restore_above=45),
        tier_at("t2", 2, EVERYTHING, name="Basic"),
        load("ac", name="Air conditioner", entity_id="switch.ac", tier_id="t1", rated_w=800),
        load("pump", name="Water pump", entity_id="switch.pump", tier_id="t2", rated_w=300),
    ]


@pytest.fixture(autouse=True)
async def _daytime(hass: HomeAssistant, home: Scenario) -> None:
    """Start every scenario at noon in Beirut, so the wall clock never decides between quiet and normal hours."""
    await hass.config.async_set_time_zone("Asia/Beirut")
    home.freezer.move_to("2026-12-19 10:00:00+00:00")


def _grid_down(home: Scenario, soc: float) -> None:
    home.sensor("binary_sensor.edl_live", "off")
    home.sensor(GEN_W, 0, "W")
    home.sensor(SOC, soc, "%")
    home.state("switch.ac", "on")
    home.state("switch.pump", "on")
    home.state(OUTPUT, "off")


async def test_generator_starts_on_low_battery_and_loads_wait_for_the_warm_up(
    hass: HomeAssistant, home: Scenario
) -> None:
    """SoC under 25 % held for a minute starts it; once it feeds, restores wait the 60 s warm-up."""
    _grid_down(home, 40)
    await home.start(_house())
    await home.elapse(20)
    assert home.coordinator.data.supply.state == "battery"
    assert home.status("ac").state == "on"

    home.sensor(SOC, 28, "%")  # below Comfort's 30 % band, above the start threshold
    await home.elapse(80)
    assert home.status("ac").state == "shed"
    assert home.status("ac").reason.key == "battery_band"
    assert home.commands("turn_on") == []
    assert home.entity("sensor", "gen", "generator_state") == "idle"

    home.sensor(SOC, 24, "%")
    await home.elapse(30)
    assert home.commands("turn_on") == []  # the condition has to hold for a minute
    await home.elapse(45)
    assert home.commands("turn_on") == [OUTPUT]
    assert home.entity("sensor", "gen", "generator_state") == "starting"
    [started] = home.action_events("generator_start")
    assert started["reason"] == "generator_start_condition"
    assert started["source_id"] == "gen"

    home.sensor(GEN_W, 1500, "W")  # the generator catches and feeds the GEN port
    await home.elapse(20)
    assert home.coordinator.data.supply.state == "battery"  # presence settles for 30 s
    await home.elapse(25)
    assert home.coordinator.data.supply.state == "gen"
    assert home.entity("sensor", "gen", "generator_state") == "running"
    await home.elapse(25)
    assert home.status("ac").state == "shed"
    assert home.status("ac").reason.key == "warmup"
    assert home.commands("turn_on") == [OUTPUT]
    await home.elapse(60)
    assert home.commands("turn_on") == [OUTPUT, "switch.ac"]
    assert home.status("ac").state == "on"
    connected = datetime.fromisoformat(home.coordinator.runtime.generators["gen"]["connected_at"])
    restored = home.command_times("turn_on")[1]
    assert (restored - connected).total_seconds() >= 60  # the warm-up is never cut short


@pytest.mark.parametrize(
    ("utc_clock", "soc", "starts"),
    [
        ("10:00:00", 20, True),  # noon in Beirut: the normal 25 % threshold
        ("21:00:00", 20, False),  # 23:00: quiet hours want 15 %
        ("21:00:00", 14, True),
        ("03:30:00", 20, False),  # 05:30: still quiet, the window crosses midnight
        ("04:30:00", 20, True),  # 06:30: quiet hours are over
    ],
)
async def test_quiet_hours_use_the_stricter_start_threshold(
    hass: HomeAssistant, home: Scenario, utc_clock: str, soc: float, *, starts: bool
) -> None:
    """Between 22:00 and 06:00 local time the generator starts only below the quiet threshold."""
    await hass.config.async_set_time_zone("Asia/Beirut")
    home.freezer.move_to(f"2026-12-19 {utc_clock}+00:00")
    _grid_down(home, soc)
    await home.start(_house())
    await home.elapse(150)
    assert home.commands("turn_on") == ([OUTPUT] if starts else [])


async def test_failed_start_alarms_once_and_is_not_retried(hass: HomeAssistant, home: Scenario) -> None:
    """No power within 90 s of the start request: alarm, release the output, stop trying until cleared."""
    notify = async_mock_service(hass, "notify", "mobile")
    _grid_down(home, 20)
    await home.start(_house(), options={"notify_targets": ["notify.mobile"]})
    await home.elapse(100)
    assert home.commands("turn_on") == [OUTPUT]
    assert home.entity("sensor", "gen", "generator_state") == "starting"

    await home.elapse(90)
    assert home.entity("sensor", "gen", "generator_state") == "failed"
    assert home.entity_attributes("sensor", "gen", "generator_state")["alarm"] == "failed_start"
    assert home.commands("turn_off").count(OUTPUT) == 1  # the request is released
    [failed] = home.action_events("generator_failed")
    assert failed["source_id"] == "gen"
    assert failed["reason_params"] == {"alarm": "failed_start"}
    alarms = [call for call in notify if call.data["data"]["tag"].endswith("_failed_start_gen")]
    assert len(alarms) == 1
    assert "Generator" in alarms[0].data["message"]
    issue = ir.async_get(hass).async_get_issue(DOMAIN, f"{ENTRY_ID}_failed_start_gen")
    assert issue is not None
    assert issue.severity == ir.IssueSeverity.ERROR

    await home.elapse(600)  # the battery is still low, yet nothing is retried
    assert home.commands("turn_on") == [OUTPUT]
    assert home.entity("sensor", "gen", "generator_state") == "failed"
    assert len([call for call in notify if call.data["data"]["tag"].endswith("_failed_start_gen")]) == 1

    await home.coordinator.async_clear_failed_start("gen")
    await home.elapse(100)
    assert ir.async_get(hass).async_get_issue(DOMAIN, f"{ENTRY_ID}_failed_start_gen") is None
    assert home.commands("turn_on") == [OUTPUT, OUTPUT]
