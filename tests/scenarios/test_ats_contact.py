"""Scenario: grid and generator behind an ATS that reports its position, preferring the grid."""

import pytest
from pytest_homeassistant.common import async_mock_service

from homeassistant.config_entries import ConfigSubentryData
from homeassistant.core import HomeAssistant

from ..site_builders import group, load, source, tier_at  # noqa: TID251, TID252 - shared test builders
from .conftest import Scenario  # noqa: TID251 - the scenario harness

POSITION = "sensor.ats_position"
OUTPUT_LIVE = "binary_sensor.ats_output_live"


def _house() -> list[ConfigSubentryData]:
    """An ATS output signal and a position contact; heavy loads are for the grid only."""
    return [
        source("grid", "grid", "Grid", evidence=[{"entity_id": "binary_sensor.grid_live", "role": "line_live"}]),
        source(
            "generator", "gen", "Generator", evidence=[{"entity_id": "binary_sensor.gen_live", "role": "line_live"}]
        ),
        group(
            "ats",
            ("grid", "gen"),
            OUTPUT_LIVE,
            mode="ats",
            preferred="grid",
            position={"entity_id": POSITION, "role": "position"},
        ),
        tier_at("t1", 1, ("grid",), name="Heavy"),
        tier_at("t2", 2, ("grid", "gen"), name="Basic"),
        load("heater", name="Heater", entity_id="switch.heater", tier_id="t1", rated_w=2000),
        load("pump", name="Water pump", entity_id="switch.pump", tier_id="t2", rated_w=300),
    ]


def _states(home: Scenario, *, grid: bool = True, gen: bool = False, position: str = "grid") -> None:
    home.sensor("binary_sensor.grid_live", "on" if grid else "off")
    home.sensor("binary_sensor.gen_live", "on" if gen else "off")
    home.sensor(OUTPUT_LIVE, "on")
    home.sensor(POSITION, position)
    home.state("switch.heater", "on")
    home.state("switch.pump", "on")


async def test_generator_exercise_on_the_grid_position_changes_nothing(hass: HomeAssistant, home: Scenario) -> None:
    """The generator runs unloaded while the contact still says grid: the grid keeps supplying."""
    _states(home)
    await home.start(_house())
    await home.elapse(40)
    assert home.coordinator.data.supply.state == "grid"

    _states(home, gen=True)  # the weekly exercise starts the engine
    await home.elapse(60)
    data = home.coordinator.data
    assert data.supply.state == "grid"
    assert "decided by flow or position" in data.supply.evidence
    assert home.commands("turn_off") == []
    assert home.status("heater").state == "on"


async def test_exercise_with_load_transfer_is_seen_as_generator(hass: HomeAssistant, home: Scenario) -> None:
    """The ATS moves to the generator although the grid is live: the position decides and heavy loads are shed."""
    _states(home, gen=True)
    await home.start(_house())
    await home.elapse(40)
    assert home.coordinator.data.supply.state == "grid"

    _states(home, gen=True, position="gen")
    await home.elapse(15)
    data = home.coordinator.data
    assert data.supply.state == "gen"
    assert home.entity("sensor", None, "supply_state") == "gen"
    assert home.commands("turn_off") == ["switch.heater"]
    assert home.status("heater").reason.key == "source_not_allowed"
    assert home.status("pump").state == "on"

    _states(home, gen=True, position="grid")  # the exercise ends and the ATS returns
    await home.elapse(60)
    assert home.coordinator.data.supply.state == "grid"
    assert home.commands("turn_on") == ["switch.heater"]


async def test_without_a_readable_position_the_ats_prefers_the_grid(hass: HomeAssistant, home: Scenario) -> None:
    """When the contact is unavailable and both lines are live, the preferred source is assumed."""
    _states(home, gen=True, position="unavailable")
    await home.start(_house())
    await home.elapse(60)
    assert home.coordinator.data.supply.state == "grid"
    assert home.commands("turn_off") == []


@pytest.mark.xfail(
    strict=True,
    reason="BUG: a shared-input member's connected sensor shows its own line, not the member the group infers",
)
async def test_connected_sensors_follow_the_position(hass: HomeAssistant, home: Scenario) -> None:
    """Only the source the ATS connects reads as connected, however many lines are live."""
    _states(home, gen=True)
    await home.start(_house())
    await home.elapse(60)
    assert home.entity("binary_sensor", "grid", "connected") == "on"
    assert home.entity("binary_sensor", "gen", "available") == "on"
    assert home.entity("binary_sensor", "gen", "connected") == "off"


@pytest.mark.xfail(
    strict=True,
    reason="BUG: grid_lost is sent when the supply leaves the grid even though the grid line is live",
)
async def test_exercise_transfer_is_not_announced_as_a_grid_failure(hass: HomeAssistant, home: Scenario) -> None:
    """The grid line is live the whole time, so nobody should be told that the grid is down."""
    notify = async_mock_service(hass, "notify", "mobile")
    _states(home, gen=True)
    await home.start(_house(), options={"notify_targets": ["notify.mobile"]})
    await home.elapse(40)
    _states(home, gen=True, position="gen")
    await home.elapse(40)
    assert home.coordinator.data.supply.state == "gen"
    assert [call.data["message"] for call in notify if "grid is down" in call.data["message"]] == []
