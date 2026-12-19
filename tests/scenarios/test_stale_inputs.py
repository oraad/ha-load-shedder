"""Scenario: inputs that go unavailable or report slowly never raise a limit or cause a restore."""

import pytest
from pytest_homeassistant.common import async_mock_service

from homeassistant.config_entries import ConfigSubentryData
from homeassistant.core import HomeAssistant, ServiceCall

from ..site_builders import load, source, tier_at  # noqa: TID251, TID252 - shared test builders
from .conftest import Scenario  # noqa: TID251 - the scenario harness

GRID_LIVE = "binary_sensor.grid_live"
GRID_W = "sensor.grid_w"
SLOW_STEP_S = 30


def _house(*, extras: bool = False) -> list[ConfigSubentryData]:
    """A grid with a 3000 W cap; Comfort holds its state when the supply is unknown, Extras (optional) sheds."""
    subentries = [
        source(
            "grid",
            "grid",
            "Grid",
            evidence=[{"entity_id": GRID_LIVE, "role": "line_live"}],
            flow={"entity_id": GRID_W, "role": "flow"},
            cap={"max_current_a": None, "max_power_w": 3000},
        ),
        tier_at("t2", 2, ("grid",), name="Comfort", stale_policy="hold"),
        load("washer", name="Washer", entity_id="switch.washer", tier_id="t2", rated_w=1500),
        load("dryer", name="Dryer", entity_id="switch.dryer", tier_id="t2", order=2, rated_w=1200),
    ]
    if extras:
        subentries += [
            tier_at("t1", 1, ("grid",), name="Extras", stale_policy="shed"),
            load("pool", name="Pool pump", entity_id="switch.pool", tier_id="t1", rated_w=800),
        ]
    return subentries


def _unknown_alarms(notify: list[ServiceCall]) -> list[ServiceCall]:
    return [call for call in notify if call.data["data"]["tag"].endswith("_supply_unknown")]


def _loads_on(home: Scenario) -> None:
    for entity_id in ("pool", "washer", "dryer"):
        home.state(f"switch.{entity_id}", "on")


@pytest.mark.parametrize("unreadable", ["unavailable", "unknown"])
async def test_unreadable_presence_holds_without_restoring(
    hass: HomeAssistant, home: Scenario, unreadable: str
) -> None:
    """With the supply unknown a holding tier stays as it is and nothing is restored, however long it lasts."""
    notify = async_mock_service(hass, "notify", "mobile")
    home.sensor(GRID_LIVE, "on")
    home.sensor(GRID_W, 1000, "W")
    _loads_on(home)
    await home.start(_house(), options={"notify_targets": ["notify.mobile"]})
    await home.elapse(40)
    assert home.coordinator.data.supply.state == "grid"

    home.sensor(GRID_W, 3500, "W")  # over the 2700 W target: the first load of Comfort goes
    await home.settle()
    assert home.commands("turn_off") == ["switch.washer"]

    home.sensor(GRID_W, 1000, "W")  # the load is gone, and so is the line sensor
    home.sensor(GRID_LIVE, unreadable)
    await home.elapse(20)
    assert home.coordinator.data.supply.state == "undetermined"
    assert home.commands("turn_off") == ["switch.washer"]
    assert home.status("dryer").state == "on"  # the holding tier keeps what it had
    assert home.status("washer").state == "shed"
    assert home.status("washer").reason.key == "stale_hold"

    await home.elapse(120)
    assert home.commands("turn_on") == []
    assert home.status("washer").reason.key == "stale_hold"
    assert _unknown_alarms(notify) == []  # an unknown supply is only an alarm after ten minutes

    await home.elapse(500)
    assert home.commands("turn_on") == []
    assert len(_unknown_alarms(notify)) == 1

    home.sensor(GRID_LIVE, "on")
    await home.elapse(40)  # the line has to stay live for 30 s
    assert home.coordinator.data.supply.state == "grid"
    await home.elapse(40)
    assert home.commands("turn_on") == ["switch.washer"]


async def test_unknown_supply_sheds_a_tier_with_the_shed_policy(hass: HomeAssistant, home: Scenario) -> None:
    """Extras asks to be shed when the supply cannot be known; Comfort holds, and Extras returns with the grid."""
    home.sensor(GRID_LIVE, "on")
    home.sensor(GRID_W, 1000, "W")
    _loads_on(home)
    await home.start(_house(extras=True))
    await home.elapse(40)
    assert home.commands("turn_off") == []

    home.sensor(GRID_LIVE, "unavailable")
    await home.elapse(20)
    assert home.commands("turn_off") == ["switch.pool"]
    assert home.status("pool").state == "shed"
    assert [home.status(load_id).state for load_id in ("washer", "dryer")] == ["on", "on"]
    [shed] = home.action_events("shed")
    assert shed["reason"] == "stale_shed"

    await home.elapse(60)
    assert home.commands("turn_on") == []
    home.sensor(GRID_LIVE, "on")
    await home.elapse(80)
    assert home.commands("turn_on") == ["switch.pool"]


async def _post(home: Scenario, watts: float | None = None) -> None:
    """The slow meter reports (or stays silent) and 30 s go by."""
    if watts is not None:
        home.sensor(GRID_W, watts, "W", live=False)
    await home.elapse(SLOW_STEP_S, step=SLOW_STEP_S)


def _slow_house() -> list[ConfigSubentryData]:
    """The same grid with a 3000 W cap and four loads of known power."""
    return [
        source(
            "grid",
            "grid",
            "Grid",
            evidence=[{"entity_id": "sensor.grid_status", "role": "status"}],
            flow={"entity_id": GRID_W, "role": "flow"},
            cap={"max_current_a": None, "max_power_w": 3000},
        ),
        tier_at("t1", 1, ("grid",), name="Comfort"),
        tier_at("t2", 2, ("grid",), name="Essentials"),
        load("oven", name="Oven", entity_id="switch.oven", tier_id="t1", rated_w=1500),
        load("dryer", name="Dryer", entity_id="switch.dryer", tier_id="t1", order=2, rated_w=1200),
        load("heater", name="Heater", entity_id="switch.heater", tier_id="t1", order=3, rated_w=800),
        load("lights", name="Lights", entity_id="switch.lights", tier_id="t2", rated_w=100),
    ]


async def _start_slow(home: Scenario) -> None:
    home.sensor("sensor.grid_status", "connected")
    home.sensor(GRID_W, 1500, "W", live=False)
    for entity_id in ("oven", "dryer", "heater", "lights"):
        home.state(f"switch.{entity_id}", "on")
    await home.start(_slow_house())
    await _post(home, 1500)
    await _post(home, 1500)
    assert home.commands("turn_off") == []


async def test_slow_meter_sheds_several_loads_at_once_then_waits_for_a_reading(
    hass: HomeAssistant, home: Scenario
) -> None:
    """A 30 s meter shows 4500 W against a 2700 W target: shed enough loads at once, then wait to verify."""
    await _start_slow(home)
    await _post(home, 4500)
    assert home.commands("turn_off") == ["switch.oven", "switch.dryer"]  # 1500 + 1200 W cover the 1800 W deficit
    first, second = home.command_times("turn_off")
    assert first == second

    await _post(home)  # no reading yet: the estimate still says 4500 W, but nothing is shed on a guess
    assert home.commands("turn_off") == ["switch.oven", "switch.dryer"]

    await _post(home, 2000)  # the reading confirms the two sheds were enough
    assert home.commands("turn_off") == ["switch.oven", "switch.dryer"]
    assert [home.status(load_id).state for load_id in ("heater", "lights")] == ["on", "on"]


async def test_slow_meter_sheds_more_when_the_verifying_reading_is_still_high(
    hass: HomeAssistant, home: Scenario
) -> None:
    """The reading after the shed is the proof: if it still shows an overload, the next load goes."""
    await _start_slow(home)
    await _post(home, 4500)
    assert home.commands("turn_off") == ["switch.oven", "switch.dryer"]
    await _post(home, 3200)
    assert home.commands("turn_off") == ["switch.oven", "switch.dryer", "switch.heater"]
    assert home.status("lights").state == "on"


async def test_slow_meter_restores_one_load_per_two_update_intervals(hass: HomeAssistant, home: Scenario) -> None:
    """With a 30 s meter the stagger is 60 s, and each restore waits for a reading that shows it."""
    await _start_slow(home)
    await _post(home, 4500)
    await _post(home, 2000)
    assert home.commands("turn_on") == []  # 2000 W leaves 700 W: the oven (1500 W) does not fit
    await _post(home, 300)
    restored = home.commands("turn_on")
    assert restored == ["switch.dryer"]
    await _post(home, 900)  # the dryer's draw shows up
    assert home.commands("turn_on") == restored
    await _post(home, 900)
    await _post(home, 900)
    assert home.commands("turn_on") == ["switch.dryer", "switch.oven"]
    first, second = home.command_times("turn_on")
    assert (second - first).total_seconds() >= 2 * SLOW_STEP_S
