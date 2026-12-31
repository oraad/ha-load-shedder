"""Scenario: a sensor's reading stays fresh by that sensor's own report rate, slow or fast."""

from custom_components.load_shedder.const import DOMAIN
from homeassistant.config_entries import ConfigSubentryData
from homeassistant.core import HomeAssistant

from ..site_builders import source  # noqa: TID251, TID252 - shared test builders
from .conftest import Scenario  # noqa: TID251 - the scenario harness

GRID_LIVE = "binary_sensor.grid_live"
GEN_V = "sensor.gen_v"
GEN_W = "sensor.gen_w"
CYCLE_S = 180
STEP_S = 36  # three harness steps of 12 s; five of them make one 180 s cycle


def _house() -> list[ConfigSubentryData]:
    """The grid is off by an on/off input; the generator's voltage and power meters report together."""
    return [
        source("grid", "grid", "Grid", evidence=[{"entity_id": GRID_LIVE, "role": "line_live"}]),
        source(
            "generator",
            "gen",
            "Generator",
            evidence=[{"entity_id": GEN_V, "role": "line_live", "threshold": 110, "max_age_s": 120}],
            flow={"entity_id": GEN_W, "role": "flow", "threshold": 50, "max_age_s": 120},
            cap={"max_current_a": 10, "max_power_w": None},
        ),
    ]


def _report(home: Scenario) -> None:
    """One report of the generator's meters, the same values each time."""
    home.sensor(GEN_V, 234, "V", live=False)
    home.sensor(GEN_W, 545, "W", live=False)


def _on_generator(home: Scenario) -> bool:
    data = home.coordinator.data
    return data.supply.state == "gen" and data.presences["gen"].connected is True


async def test_slow_reporter_keeps_supply_decided(home: Scenario) -> None:
    """Meters reporting every 180 s keep the supply on the generator once their cadence is learned."""
    home.state(GRID_LIVE, "off")
    _report(home)
    await home.start(_house())
    for _ in range(CYCLE_S // STEP_S):  # first cycle: nothing learned yet, the configured 120 s applies
        await home.elapse(STEP_S)
    for _ in range(4):
        _report(home)
        for _ in range(CYCLE_S // STEP_S):
            await home.elapse(STEP_S)
            assert _on_generator(home)


async def test_dead_fast_sensor_goes_unknown(home: Scenario) -> None:
    """Meters that reported every 12 s for an hour (window 30 s) and then stop are unknown before the configured 120 s."""
    home.state(GRID_LIVE, "off")
    home.sensor(GEN_V, 234, "V")
    home.sensor(GEN_W, 545, "W")
    await home.start(_house())
    await home.elapse(3660)
    assert _on_generator(home)
    home.drop(GEN_V)
    home.drop(GEN_W)
    await home.elapse(12)  # the last report is about 24 s old: inside the learned 30 s window
    assert _on_generator(home)
    await home.elapse(36)
    assert home.coordinator.data.supply.state == "undetermined"


async def test_restart_uses_configured_max_age(home: Scenario) -> None:
    """With one report seen, the configured 120 s decides: fresh at 96 s, stale by 132 s."""
    home.state(GRID_LIVE, "off")
    _report(home)
    await home.start(_house())
    await home.elapse(96)
    assert _on_generator(home)
    await home.elapse(36)
    assert home.coordinator.data.supply.state == "undetermined"


async def test_on_change_sensor_burst_keeps_quiet_spell(home: Scenario) -> None:
    """A meter that reports only on change keeps the configured 120 s after a burst of 25 quick reports."""
    home.state(GRID_LIVE, "off")
    _report(home)
    await home.start(_house())
    await home.elapse(300)  # quiet spell: no change, no report
    home.sensor(GEN_V, 234, "V")  # a burst: 25 reports, 12 s apart
    home.sensor(GEN_W, 545, "W")
    await home.elapse(300)
    home.drop(GEN_V)
    home.drop(GEN_W)
    await home.elapse(60)
    assert _on_generator(home)


async def test_reload_keeps_learned_cadence(hass: HomeAssistant, home: Scenario) -> None:
    """Reloading the entry (an admin Save) keeps each sensor's learned cadence."""
    home.state(GRID_LIVE, "off")
    _report(home)
    await home.start(_house())
    for _ in range(2):
        for _ in range(CYCLE_S // STEP_S):
            await home.elapse(STEP_S)
        _report(home)
    [entry] = hass.config_entries.async_entries(DOMAIN)
    learned = home.coordinator.engine.freshness()[GEN_V]["window_s"]
    assert learned is not None
    assert learned > 400  # about 2.5 times the 180 s cycle, not the configured 120 s
    assert await hass.config_entries.async_reload(entry.entry_id)
    await hass.async_block_till_done()
    assert entry.runtime_data.coordinator.engine.freshness()[GEN_V]["window_s"] == learned
