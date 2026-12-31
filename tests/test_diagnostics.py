"""Tests for the diagnostics."""

from dataclasses import replace
import json
from typing import Any

from freezegun.api import FrozenDateTimeFactory
from pytest_homeassistant.common import MockConfigEntry, async_mock_service

from custom_components.load_shedder.coordinator.engine import PlannedAction
from custom_components.load_shedder.coordinator.reasons import Reason, StatusReason
from custom_components.load_shedder.diagnostics import async_get_config_entry_diagnostics
from homeassistant.core import HomeAssistant
from homeassistant.util import dt as dt_util

from .site_builders import advance, capped_grid, gen, grid, load, setup, sub, tier  # noqa: TID251 - shared test builders

SECRETS = ("Mia's House", "notify.mobile_app_mia_phone", "Mia's heater", "Mia's tier", "user-mia")


def _entry() -> MockConfigEntry:
    return MockConfigEntry(
        domain="load_shedder",
        entry_id="01LOADSHEDDER",
        title="Mia's House",
        data={"name": "Mia's House", "monitor_only": False},
        options={"notify_targets": ["notify.mobile_app_mia_phone"]},
        subentries_data=[
            capped_grid(),
            gen(),
            sub("tier", "t1", {"name": "Mia's tier", "level": 1, "allowed_sources": ["grid"]}),
            load(name="Mia's heater"),
        ],
    )


async def _diagnostics(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> tuple[dict[str, Any], MockConfigEntry]:
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("sensor.gen_status", "off")
    hass.states.async_set("sensor.grid_w", 1200, {"unit_of_measurement": "W"})
    hass.states.async_set("switch.l1", "on")
    async_mock_service(hass, "switch", "turn_off")
    config_entry = _entry()
    coordinator = await setup(hass, config_entry)
    await coordinator.async_set_override("l1", "keep_on", 60, "user-mia")
    hass.states.async_set("sensor.grid_w", 1300, {"unit_of_measurement": "W"})
    await advance(hass, freezer, 1.5)
    return await async_get_config_entry_diagnostics(hass, config_entry), config_entry


async def test_diagnostics_is_json_serialisable(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    """Dataclasses, datetimes, deques and sets all come out as plain JSON."""
    result, _ = await _diagnostics(hass, freezer)
    assert json.loads(json.dumps(result, allow_nan=False)) == result


async def test_diagnostics_redacted(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    """Names, titles, notify targets and user ids never appear."""
    result, _ = await _diagnostics(hass, freezer)
    text = json.dumps(result)
    for secret in SECRETS:
        assert secret not in text
    assert result["entry"]["data"]["name"] == "**REDACTED**"
    assert result["entry"]["options"]["notify_targets"] == "**REDACTED**"
    assert result["config"]["loads"]["l1"]["name"] == "**REDACTED**"
    assert result["runtime"]["overrides"]["l1"]["user_id"] == "**REDACTED**"


async def test_diagnostics_content(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    """The report carries the configuration, readings, supply, tier decisions, snapshots and decisions."""
    result, _ = await _diagnostics(hass, freezer)
    assert result["entry"]["state"] == "loaded"
    assert result["config"]["tiers"][0]["allowed_sources"] == ["grid"]
    assert result["inputs"]["sensor.grid_w"] == {
        "state": "1300",
        "unit": "W",
        "last_reported": result["inputs"]["sensor.grid_w"]["last_reported"],
    }
    assert result["inputs"]["sensor.grid_w"]["last_reported"]
    assert result["snapshot"]["supply"]["state"] == "grid"
    assert result["snapshot"]["tiers"]["t1"]["allowed"] is True
    assert result["snapshot"]["loads"]["l1"]["state"] == "shed"
    assert result["snapshot"]["loads"]["l1"]["reason"]["key"] == "overload"
    assert result["snapshot"]["presences"]["grid"]["connected"] is True
    assert result["runtime"]["overrides"]["l1"]["mode"] == "keep_on"
    assert result["fights"] == []
    assert isinstance(result["snapshot"]["decisions"], list)
    assert result["coordinator"]["last_update_success"] is True
    assert result["freshness"]["sensor.grid_w"]["window_s"] == 120  # two quick reports never narrow the default
    assert "switch.l1" not in result["freshness"]


async def test_diagnostics_lists_decisions_and_snapshots(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    """A shed shows up as a decision and the load's snapshot is in the runtime data."""
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("sensor.grid_w", 1200, {"unit_of_measurement": "W"})
    hass.states.async_set("switch.l1", "on")
    async_mock_service(hass, "switch", "turn_off")
    config_entry = MockConfigEntry(
        domain="load_shedder",
        entry_id="01LOADSHEDDER",
        title="Home",
        data={"name": "Home", "monitor_only": False},
        subentries_data=[capped_grid(), tier(), load()],
    )
    await setup(hass, config_entry)
    hass.states.async_set("sensor.grid_w", 1300, {"unit_of_measurement": "W"})
    await advance(hass, freezer, 1.5)
    result = await async_get_config_entry_diagnostics(hass, config_entry)
    assert [decision["action"] for decision in result["snapshot"]["decisions"]] == ["shed"]
    assert result["runtime"]["snapshots"]["l1"]["state"] == "on"
    assert result["runtime"]["shed"] == ["l1"]


async def test_diagnostics_without_a_battery_or_a_generator(hass: HomeAssistant) -> None:
    """A minimal site reports as well."""
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("switch.l1", "on")
    config_entry = MockConfigEntry(
        domain="load_shedder",
        entry_id="01LOADSHEDDER",
        title="Home",
        data={"name": "Home"},
        subentries_data=[grid(), tier(), load()],
    )
    await setup(hass, config_entry)
    result = await async_get_config_entry_diagnostics(hass, config_entry)
    assert json.dumps(result)


async def test_diagnostics_keep_last_50_decisions(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    """The log holds 500 records; the report carries the newest 50 of them."""
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("switch.l1", "on")
    config_entry = MockConfigEntry(
        domain="load_shedder",
        entry_id="01LOADSHEDDER",
        title="Home",
        data={"name": "Home", "monitor_only": False},
        subentries_data=[capped_grid(), tier(), load()],
    )
    coordinator = await setup(hass, config_entry)
    for _ in range(80):
        action = PlannedAction("shed", "l1", StatusReason(Reason.OVERLOAD))
        coordinator.engine.apply_result(action, "applied", dt_util.utcnow())
    coordinator.async_set_updated_data(replace(coordinator.data, decisions=coordinator.engine.recent_decisions()))
    result = await async_get_config_entry_diagnostics(hass, config_entry)
    assert [record["seq"] for record in result["snapshot"]["decisions"]] == list(range(31, 81))
