"""Scenario: a grid-only home behind a 25 A main fuse, with a tolerant 10 % for 30 s breaker profile."""

from typing import Any

import pytest

from custom_components.load_shedder.coordinator import LoadShedderCoordinator
from homeassistant.config_entries import ConfigSubentryData
from homeassistant.core import HomeAssistant
from homeassistant.util import dt as dt_util

from ..site_builders import load, source, tier_at  # noqa: TID251, TID252 - shared test builders
from .conftest import Scenario  # noqa: TID251 - the scenario harness

MAIN_A = "sensor.main_a"
TOLERANT = {"profile": "tolerant", "tolerant_over_pct": 10, "tolerant_duration_s": 30}


def _house(**cap: Any) -> list[ConfigSubentryData]:
    """The grid has a 25 A cap measured by a clamp; the oven goes first, then the dryer."""
    return [
        source(
            "grid",
            "grid",
            "Grid",
            evidence=[{"entity_id": "sensor.grid_status", "role": "status"}],
            flow={"entity_id": MAIN_A, "role": "flow"},
            cap={"max_current_a": 25, "max_power_w": None} | cap,
        ),
        tier_at("t1", 1, ("grid",), name="Kitchen"),
        load("oven", name="Oven", entity_id="switch.oven", tier_id="t1", rated_w=1500),
        load("dryer", name="Dryer", entity_id="switch.dryer", tier_id="t1", order=2, rated_w=1200),
    ]


async def _start(home: Scenario, amps: float, **cap: Any) -> LoadShedderCoordinator:
    home.sensor("sensor.grid_status", "connected")
    home.sensor(MAIN_A, amps, "A")
    home.state("switch.oven", "on")
    home.state("switch.dryer", "on")
    return await home.start(_house(**cap))


async def test_a_short_peak_is_tolerated(hass: HomeAssistant, home: Scenario) -> None:
    """24 A is over the 22.5 A target but inside the 10 % allowance: 20 s of it sheds nothing."""
    await _start(home, 18, **TOLERANT)
    await home.elapse(20)
    home.sensor(MAIN_A, 24, "A")
    await home.elapse(20)
    assert home.commands("turn_off") == []
    home.sensor(MAIN_A, 18, "A")  # the peak ends before 30 s
    await home.elapse(30)
    home.sensor(MAIN_A, 24, "A")  # a new peak starts its own 30 s
    await home.elapse(20)
    assert home.commands("turn_off") == []
    assert [home.status(load_id).state for load_id in ("oven", "dryer")] == ["on", "on"]


async def test_a_sustained_peak_is_shed_and_restored_after_it(hass: HomeAssistant, home: Scenario) -> None:
    """24 A for longer than 30 s sheds the oven; when the load is gone it comes back after the stagger gap."""
    await _start(home, 18, **TOLERANT)
    await home.elapse(20)
    peak = dt_util.utcnow()
    home.sensor(MAIN_A, 24, "A")
    await home.elapse(24)
    assert home.commands("turn_off") == []  # about 24 s into the peak
    await home.elapse(24)
    assert home.commands("turn_off") == ["switch.oven"]  # by about 48 s: the 30 s allowance has run out
    assert 30 <= (home.command_times("turn_off")[0] - peak).total_seconds() <= 50
    assert home.status("oven").state == "shed"
    [shed] = home.action_events("shed")
    assert (shed["load_id"], shed["reason"]) == ("oven", "overload")
    assert home.status("dryer").state == "on"

    # 12 A leaves 10.5 A: about 1750 W at the minimum voltage and pf 0.85, enough for the 1500 W oven
    home.sensor(MAIN_A, 12, "A")
    await home.elapse(60)
    assert home.commands("turn_on") == ["switch.oven"]
    assert home.status("oven").state == "on"


@pytest.mark.parametrize("amps", [24.8, 26])
async def test_a_peak_beyond_the_allowance_is_shed_at_once(hass: HomeAssistant, home: Scenario, amps: float) -> None:
    """Above 24.75 A (target plus allowance) or above the 25 A cap there is no waiting."""
    await _start(home, 18, **TOLERANT)
    await home.elapse(20)
    home.sensor(MAIN_A, amps, "A")
    await home.settle()
    assert home.commands("turn_off") == ["switch.oven"]


async def test_the_strict_profile_does_not_tolerate_the_same_peak(hass: HomeAssistant, home: Scenario) -> None:
    """Without a tolerance the 24 A peak sheds as soon as it is seen."""
    await _start(home, 18)
    await home.elapse(20)
    home.sensor(MAIN_A, 24, "A")
    await home.settle()
    assert home.commands("turn_off") == ["switch.oven"]
