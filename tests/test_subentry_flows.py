"""Tests for the source and input group subentry flows."""

from datetime import datetime, timedelta
from types import MappingProxyType
from typing import Any
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from pytest_homeassistant.common import MockConfigEntry, async_fire_time_changed

from custom_components.load_shedder.config_flow_handler import live
from custom_components.load_shedder.const import SUBENTRY_TIER
from homeassistant.config_entries import ConfigSubentry
from homeassistant.core import HomeAssistant
from homeassistant.util import dt as dt_util

from .flow_helpers import GRID_POWER  # noqa: TID251 - shared test builders

# --- supported types -----------------------------------------------------------------------------------------------


async def test_supported_subentry_types(config_entry: MockConfigEntry) -> None:
    """The source, input group, tier and load flows are registered."""
    from custom_components.load_shedder.config_flow_handler import LoadShedderConfigFlowHandler  # noqa: PLC0415

    types = LoadShedderConfigFlowHandler.async_get_supported_subentry_types(config_entry)

    assert set(types) == {"source", "input_group", "tier", "load"}


# --- live helpers ---------------------------------------------------------------------------------------------------


async def test_update_interval_unknown_without_recorder(hass: HomeAssistant) -> None:
    """Without the recorder the measured update interval is unknown."""
    assert await live.async_recent_update_times(hass, GRID_POWER) == []
    assert await live.async_update_interval_s(hass, GRID_POWER) is None


async def test_update_times_come_from_recorder_history(hass: HomeAssistant) -> None:
    """With the recorder loaded, the update times are the last_updated of the last state changes."""
    base = datetime(2026, 1, 1, tzinfo=dt_util.UTC)
    states = [MagicMock(last_updated=base + timedelta(seconds=3 * index)) for index in range(4)]
    instance = MagicMock()
    instance.async_add_executor_job = AsyncMock(return_value={GRID_POWER: states})
    hass.config.components.add("recorder")

    with patch.object(live, "get_instance", return_value=instance):
        assert await live.async_update_interval_s(hass, GRID_POWER) == 3
        instance.async_add_executor_job.return_value = {}
        assert await live.async_recent_update_times(hass, GRID_POWER) == []


@pytest.mark.parametrize(
    ("state", "attributes", "sign", "expected"),
    [
        ("820", {"unit_of_measurement": "W"}, 1, "820 W"),
        ("-820", {"unit_of_measurement": "W"}, -1, "820 W"),
        ("1.5", {"unit_of_measurement": "kW"}, 1, "1500 W"),
        ("1500", {"unit_of_measurement": "mA"}, 1, "1.5 A"),
        ("229.4", {"unit_of_measurement": "V"}, 1, "229.4 V"),
        ("64", {"unit_of_measurement": "%"}, 1, "64 %"),
        ("100", {"unit_of_measurement": "kWh"}, 1, "100 kWh"),
        ("2500", {"unit_of_measurement": "Wh"}, 1, "2.5 kWh"),
        ("0", {"unit_of_measurement": "W"}, -1, "0 W"),
        ("-0.02", {"unit_of_measurement": "W"}, 1, "0 W"),
        ("0", {"unit_of_measurement": "A"}, -1, "0 A"),
        ("on", {}, 1, "on"),
        ("nan", {"unit_of_measurement": "W"}, 1, "-"),
        ("unavailable", {}, 1, "-"),
        ("5", {"unit_of_measurement": "bananas"}, 1, "-"),
    ],
)
async def test_live_text(hass: HomeAssistant, state: str, attributes: dict[str, Any], sign: int, expected: str) -> None:
    """Live text interprets the sensor with the Task 3 readers; bad input is a dash, never 0."""
    hass.states.async_set("sensor.x", state, attributes)

    assert live.live_text(hass, "sensor.x", sign) == expected


async def test_live_text_missing_entity(hass: HomeAssistant) -> None:
    """An entity that does not exist reads as a dash."""
    assert live.live_text(hass, "sensor.nope") == "-"
    assert live.live_text(hass, None) == "-"


@pytest.mark.parametrize(
    ("entity_id", "state", "attributes", "expected"),
    [
        ("sensor.nope", None, {}, True),
        ("sensor.unit", "5", {"unit_of_measurement": "V"}, True),
        ("sensor.cls", "5", {"state_class": "measurement"}, True),
        ("sensor.bare_number", "5", {}, True),
        ("sensor.text", "online", {}, False),
        ("binary_sensor.mains", "on", {}, False),
    ],
)
async def test_is_numeric_entity(
    hass: HomeAssistant, entity_id: str, state: str | None, attributes: dict[str, Any], expected: bool
) -> None:
    """A sensor with a unit, a state class or a numeric state is compared with a threshold; text and binary ones are not."""
    if state is not None:
        hass.states.async_set(entity_id, state, attributes)

    assert live.is_numeric_entity(hass, entity_id) is expected


# --- tiers ----------------------------------------------------------------------------------------------------------


# --- reload --------------------------------------------------------------------------------------------------------


async def test_reload_once_for_many_subentry_changes(hass: HomeAssistant, init_integration: MockConfigEntry) -> None:
    """Several real subentry changes in a row reload the entry once, after the debounce."""
    with patch.object(hass.config_entries, "async_reload", AsyncMock(return_value=True)) as reload:
        tier = ConfigSubentry(
            data=MappingProxyType({"name": "T", "level": 1, "allowed_sources": ["grid1"]}),
            subentry_type=SUBENTRY_TIER,
            title="T",
            unique_id=None,
            subentry_id="tierA",
        )
        hass.config_entries.async_add_subentry(init_integration, tier)
        hass.config_entries.async_update_subentry(
            init_integration, tier, data={"name": "T", "level": 2, "allowed_sources": ["grid1"]}
        )
        hass.config_entries.async_update_subentry(init_integration, tier, title="T2")
        reload.assert_not_called()

        async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=5))
        await hass.async_block_till_done()

    reload.assert_awaited_once_with(init_integration.entry_id)
