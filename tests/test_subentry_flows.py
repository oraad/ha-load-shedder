"""Tests for the source and input group subentry flows."""

from datetime import datetime, timedelta
from types import MappingProxyType
from typing import Any
from unittest.mock import AsyncMock, MagicMock, patch

import probatio
import pytest
from pytest_homeassistant.common import MockConfigEntry, async_fire_time_changed

from custom_components.load_shedder.config_flow_handler import live
from custom_components.load_shedder.const import (
    DOMAIN,
    SUBENTRY_INPUT_GROUP,
    SUBENTRY_LOAD,
    SUBENTRY_SOURCE,
    SUBENTRY_TIER,
)
from custom_components.load_shedder.data import parse_entry
from homeassistant.config_entries import ConfigEntryState, ConfigSubentry, ConfigSubentryData
from homeassistant.const import CONF_NAME
from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import FlowResultType, InvalidData
from homeassistant.helpers import device_registry as dr, entity_registry as er
from homeassistant.util import dt as dt_util

EXTERNAL_EMPTY: dict[str, Any] = {"flow": {}, "line_live": {}, "status": {}, "hint": {}}
LIMITS_EMPTY: dict[str, Any] = {"cap": {}, "voltage": {}}
GRID_POWER = "sensor.grid_power"
MAINS = "binary_sensor.mains"


def _power_state(hass: HomeAssistant, entity_id: str, value: str, unit: str = "W", device_class: str = "power") -> None:
    hass.states.async_set(entity_id, value, {"unit_of_measurement": unit, "device_class": device_class})


async def _begin(hass: HomeAssistant, entry: MockConfigEntry, subentry_type: str = SUBENTRY_SOURCE) -> dict[str, Any]:
    return await hass.config_entries.subentries.async_init((entry.entry_id, subentry_type), context={"source": "user"})


async def _reconfigure(hass: HomeAssistant, entry: MockConfigEntry, subentry_id: str) -> dict[str, Any]:
    return await hass.config_entries.subentries.async_init(
        (entry.entry_id, entry.subentries[subentry_id].subentry_type),
        context={"source": "reconfigure", "subentry_id": subentry_id},
    )


async def _next(hass: HomeAssistant, result: dict[str, Any], user_input: dict[str, Any]) -> dict[str, Any]:
    return await hass.config_entries.subentries.async_configure(result["flow_id"], user_input)


async def _to_step(hass: HomeAssistant, entry: MockConfigEntry, name: str, kind: str, expected: str) -> dict[str, Any]:
    result = await _begin(hass, entry)
    assert result["step_id"] == "user"
    result = await _next(hass, result, {CONF_NAME: name, "kind": kind})
    assert result["type"] is FlowResultType.FORM
    assert result["step_id"] == expected, result
    return result


def _external(**sections: dict[str, Any]) -> dict[str, Any]:
    return {**EXTERNAL_EMPTY, **sections}


def _only_source(entry: MockConfigEntry, kind: str | None = None) -> Any:
    subentries = [
        subentry
        for subentry in entry.get_subentries_of_type(SUBENTRY_SOURCE)
        if kind is None or subentry.data["kind"] == kind
    ]
    assert len(subentries) == 1
    return subentries[0]


async def _create_grid(hass: HomeAssistant, entry: MockConfigEntry, name: str = "Grid") -> dict[str, Any]:
    """Create a grid source from a binary presence sensor and return the final result."""
    result = await _to_step(hass, entry, name, "grid", "external")
    result = await _next(hass, result, _external(line_live={"entity_id": MAINS}))
    assert result["step_id"] == "limits"
    result = await _next(hass, result, LIMITS_EMPTY)
    assert result["step_id"] == "confirm"
    return await _next(hass, result, {})


# --- grid / generator: external evidence ---------------------------------------------------------------------------


async def test_source_grid_binary_presence(hass: HomeAssistant, init_integration: MockConfigEntry) -> None:
    """A grid source from a binary presence sensor stores line_live evidence with the default on-state."""
    hass.states.async_set(MAINS, "on")

    result = await _create_grid(hass, init_integration)

    assert result["type"] is FlowResultType.CREATE_ENTRY
    assert result["title"] == "Grid"
    subentry = _only_source(init_integration, "grid")
    assert subentry.data["name"] == "Grid"
    assert subentry.data["evidence"] == [
        {"entity_id": MAINS, "role": "line_live", "on_states": ["on"], "max_age_s": 120}
    ]
    assert "cap" not in subentry.data
    assert "voltage" not in subentry.data
    config = parse_entry(init_integration)
    source = config.sources[subentry.subentry_id]
    assert source.kind == "grid"
    assert source.evidence[0].role == "line_live"
    assert source.evidence[0].on_states == ("on",)


async def test_source_created_entry_reloads_loaded(hass: HomeAssistant, init_integration: MockConfigEntry) -> None:
    """The entry reloads after a source is added and ends LOADED with the parsed source."""
    hass.states.async_set(MAINS, "on")
    await _create_grid(hass, init_integration)

    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=5))
    await hass.async_block_till_done()

    assert init_integration.state is ConfigEntryState.LOADED
    assert len(parse_entry(init_integration).sources) == 1


async def test_source_flow_sensor_with_sign_and_defaults(
    hass: HomeAssistant, init_integration: MockConfigEntry
) -> None:
    """A flow sensor stores its sign as an integer and defaults the threshold by unit (50 W)."""
    _power_state(hass, GRID_POWER, "-820")
    result = await _to_step(hass, init_integration, "Grid", "grid", "external")
    result = await _next(hass, result, _external(flow={"entity_id": GRID_POWER, "sign": "inverted"}))
    result = await _next(hass, result, LIMITS_EMPTY)
    await _next(hass, result, {})

    assert _only_source(init_integration, "grid").data["flow"] == {
        "entity_id": GRID_POWER,
        "role": "flow",
        "threshold": 50,
        "sign": -1,
        "max_age_s": 120,
    }


async def test_source_flow_threshold_default_for_amps(hass: HomeAssistant, init_integration: MockConfigEntry) -> None:
    """The threshold of a current sensor defaults to 0.2 A; an explicit value is kept."""
    _power_state(hass, "sensor.amps", "3", "A", "current")
    result = await _to_step(hass, init_integration, "Gen", "generator", "external")
    result = await _next(hass, result, _external(flow={"entity_id": "sensor.amps"}))
    result = await _next(hass, result, LIMITS_EMPTY)
    assert result["step_id"] == "generator"
    result = await _next(hass, result, _GENERATOR_EMPTY)
    result = await _next(hass, result, {})

    flow = _only_source(init_integration, "generator").data["flow"]
    assert flow["threshold"] == 0.2
    assert flow["sign"] == 1


async def test_source_line_live_numeric_needs_threshold(hass: HomeAssistant, init_integration: MockConfigEntry) -> None:
    """A voltage sensor as line-live evidence needs a threshold."""
    _power_state(hass, "sensor.line_v", "229", "V", "voltage")
    result = await _to_step(hass, init_integration, "Grid", "grid", "external")

    bad = await _next(hass, result, _external(line_live={"entity_id": "sensor.line_v"}))
    assert bad["type"] is FlowResultType.FORM
    assert bad["step_id"] == "external"
    assert bad["errors"] == {"line_live": "threshold_required"}

    good = await _next(hass, result, _external(line_live={"entity_id": "sensor.line_v", "threshold": 180}))
    assert good["step_id"] == "limits"


async def test_source_evidence_required(hass: HomeAssistant, init_integration: MockConfigEntry) -> None:
    """A grid or generator needs flow, line-live or status evidence; a hint alone is refused."""
    result = await _to_step(hass, init_integration, "Grid", "grid", "external")

    bad = await _next(hass, result, _external(hint={"entity_id": "sensor.hint"}))

    assert bad["errors"] == {"base": "evidence_required"}


async def test_source_status_and_hint_state_maps(hass: HomeAssistant, init_integration: MockConfigEntry) -> None:
    """Status and hint evidence keep their state maps; only the four engine values are allowed."""
    result = await _to_step(hass, init_integration, "Grid", "grid", "external")

    bad = await _next(
        hass, result, _external(status={"entity_id": "sensor.st", "state_map": {"on": "connected", "x": "bogus"}})
    )
    assert bad["errors"] == {"status": "invalid_state_map"}
    bad = await _next(hass, result, _external(status={"entity_id": "sensor.st", "state_map": ["not", "a", "dict"]}))
    assert bad["errors"] == {"status": "invalid_state_map"}
    bad = await _next(
        hass,
        result,
        _external(status={"entity_id": "sensor.st"}, hint={"entity_id": "sensor.h", "state_map": {"a": "nope"}}),
    )
    assert bad["errors"] == {"hint": "invalid_state_map"}

    good = await _next(
        hass,
        result,
        _external(
            status={"entity_id": "sensor.st", "state_map": {"grid": "connected", "gen": "off"}},
            hint={"entity_id": "sensor.h", "state_map": {"grid": "connected"}},
        ),
    )
    assert good["step_id"] == "limits"
    good = await _next(hass, good, LIMITS_EMPTY)
    await _next(hass, good, {})
    evidence = _only_source(init_integration).data["evidence"]
    assert evidence == [
        {
            "entity_id": "sensor.st",
            "role": "status",
            "state_map": {"grid": "connected", "gen": "off"},
            "max_age_s": 120,
        },
        {"entity_id": "sensor.h", "role": "hint", "state_map": {"grid": "connected"}},
    ]


# --- limits ---------------------------------------------------------------------------------------------------------


async def _to_limits(hass: HomeAssistant, entry: MockConfigEntry, kind: str = "grid") -> dict[str, Any]:
    hass.states.async_set(MAINS, "on")
    result = await _to_step(hass, entry, "Src", kind, "external")
    result = await _next(hass, result, _external(line_live={"entity_id": MAINS}))
    assert result["step_id"] == "limits"
    return result


async def test_source_cap_needs_a_limit(hass: HomeAssistant, init_integration: MockConfigEntry) -> None:
    """Turning the cap on without a current or power limit is refused."""
    result = await _to_limits(hass, init_integration)

    bad = await _next(hass, result, {"cap": {"enabled": True}, "voltage": {}})

    assert bad["errors"] == {"cap": "cap_required"}


@pytest.mark.parametrize(
    "cap",
    [
        {"profile": "tolerant"},
        {"profile": "tolerant", "tolerant_over_pct": 10},
        {"profile": "tolerant", "tolerant_duration_s": 30},
    ],
)
async def test_source_tolerant_cap_needs_both_allowances(
    hass: HomeAssistant, init_integration: MockConfigEntry, cap: dict[str, Any]
) -> None:
    """A tolerant cap needs both the over-limit percentage and the duration, with no pre-filled defaults."""
    result = await _to_limits(hass, init_integration)
    cap_key = next(key for key in result["data_schema"].schema if key == "cap")
    cap_fields = {str(key): key for key in result["data_schema"].schema[cap_key].schema.schema}
    for field in ("tolerant_over_pct", "tolerant_duration_s"):
        assert cap_fields[field].default is probatio.UNDEFINED

    bad = await _next(hass, result, {"cap": {"enabled": True, "max_current_a": 32, **cap}, "voltage": {}})

    assert bad["errors"] == {"cap": "tolerant_incomplete"}


async def test_source_generator_amps_and_watts_caps(hass: HomeAssistant, init_integration: MockConfigEntry) -> None:
    """A generator can have both an amp and a watt cap; limits, voltage and generator settings are stored."""
    _power_state(hass, "sensor.gen_amps", "5", "A", "current")
    result = await _to_step(hass, init_integration, "Genset", "generator", "external")
    result = await _next(
        hass, result, _external(flow={"entity_id": "sensor.gen_amps", "threshold": 1, "max_age_s": 60})
    )
    assert result["step_id"] == "limits"
    result = await _next(
        hass,
        result,
        {
            "cap": {
                "enabled": True,
                "max_current_a": 16,
                "max_power_w": 3500,
                "target_pct": 85,
                "profile": "tolerant",
                "tolerant_over_pct": 10,
                "tolerant_duration_s": 20,
                "inverter_enforced": True,
                "inverter_limit_entity": "number.gen_limit",
            },
            "voltage": {
                "current_entity": "sensor.gen_amps",
                "voltage_entity": "sensor.gen_volts",
                "nominal_v": 220,
                "min_v": 190,
                "pf_estimate": 0.8,
            },
        },
    )
    assert result["step_id"] == "generator"
    result = await _next(
        hass,
        result,
        {
            **_GENERATOR_EMPTY,
            "output": {"output_entity": "switch.gen_start", "output_mode": "hold"},
            "starting": {
                "entity_id": "sensor.gen_state",
                "state_map": {"cranking": "starting"},
                "warmup_s": {"seconds": 45},
            },
            "start_conditions": {"start_soc_below": 30, "start_load_above_w": 2000},
            "stop_conditions": {"stop_soc_above": 90},
            "quiet_hours": {"quiet_start": "22:00:00", "quiet_end": "07:00:00", "quiet_start_soc_below": 10},
            "timings": {"max_run_s": {"hours": 2}, "rest_s": {"minutes": 10}},
            "household_may_start": True,
        },
    )
    assert result["step_id"] == "confirm"
    result = await _next(hass, result, {})

    assert result["type"] is FlowResultType.CREATE_ENTRY
    data = _only_source(init_integration, "generator").data
    assert data["cap"] == {
        "max_current_a": 16,
        "max_power_w": 3500,
        "target_pct": 85,
        "profile": "tolerant",
        "tolerant_over_pct": 10,
        "tolerant_duration_s": 20,
        "inverter_enforced": True,
        "inverter_limit_entity": "number.gen_limit",
    }
    assert data["voltage"] == {
        "current_entity": "sensor.gen_amps",
        "voltage_entity": "sensor.gen_volts",
        "nominal_v": 220,
        "min_v": 190,
        "pf_estimate": 0.8,
    }
    generator = parse_entry(init_integration).sources[_only_source(init_integration).subentry_id].generator
    assert generator is not None
    assert generator.output_entity == "switch.gen_start"
    assert generator.output_mode == "hold"
    assert generator.starting is not None
    assert generator.starting.state_map == {"cranking": "starting"}
    assert generator.starting.role == "status"
    assert generator.warmup_s == 45
    assert generator.start_soc_below == 30
    assert generator.start_load_above_w == 2000
    assert generator.stop_soc_above == 90
    assert generator.quiet_start is not None
    assert generator.quiet_start.hour == 22
    assert generator.quiet_start_soc_below == 10
    assert generator.max_run_s == 7200
    assert generator.rest_s == 600
    assert generator.min_run_s == 1800
    assert generator.cooldown_s == 180
    assert generator.fail_start_s == 90
    assert generator.fail_stop_s == 300
    assert generator.household_may_start is True
    cap = parse_entry(init_integration).sources[_only_source(init_integration).subentry_id].cap
    assert cap is not None
    assert cap.max_current_a == 16
    assert cap.max_power_w == 3500


async def test_source_voltage_defaults_follow_site_nominal(
    hass: HomeAssistant, init_integration: MockConfigEntry
) -> None:
    """The voltage form defaults to the site's nominal voltage, 85 % of it for the minimum, and PF 0.85."""
    hass.config_entries.async_update_entry(init_integration, options={"nominal_v": 120})
    result = await _to_limits(hass, init_integration)

    voltage_key = next(key for key in result["data_schema"].schema if key == "voltage")
    fields = {str(key): key for key in result["data_schema"].schema[voltage_key].schema.schema}
    assert fields["nominal_v"].default() == 120
    assert fields["min_v"].default() == 102
    assert fields["pf_estimate"].default() == 0.85


async def test_source_slow_sensor_warning(hass: HomeAssistant, init_integration: MockConfigEntry) -> None:
    """A slow flow sensor under a strict cap shows the warning once; the second submit goes on."""
    _power_state(hass, GRID_POWER, "820")
    result = await _to_step(hass, init_integration, "Grid", "grid", "external")
    result = await _next(hass, result, _external(flow={"entity_id": GRID_POWER}))
    now = dt_util.utcnow()
    times = [now + timedelta(seconds=10 * index) for index in range(5)]
    cap = {"cap": {"enabled": True, "max_current_a": 32}, "voltage": {}}

    with patch.object(live, "async_recent_update_times", AsyncMock(return_value=times)):
        warned = await _next(hass, result, cap)
        assert warned["type"] is FlowResultType.FORM
        assert warned["step_id"] == "limits"
        assert warned["errors"] == {"base": "slow_sensor"}
        assert warned["description_placeholders"]["interval_s"] == "10"
        assert warned["description_placeholders"]["warn_s"] == "5"
        accepted = await _next(hass, warned, cap)

    assert accepted["step_id"] == "confirm"


async def test_source_slow_sensor_no_warning_cases(hass: HomeAssistant, init_integration: MockConfigEntry) -> None:
    """No warning for a tolerant cap, a fast sensor, an unknown interval or a source without a cap."""
    _power_state(hass, GRID_POWER, "820")
    now = dt_util.utcnow()
    slow = [now + timedelta(seconds=10 * index) for index in range(5)]
    fast = [now + timedelta(seconds=index) for index in range(5)]
    strict = {"cap": {"enabled": True, "max_current_a": 32}, "voltage": {}}
    tolerant = {
        "cap": {
            "enabled": True,
            "max_current_a": 32,
            "profile": "tolerant",
            "tolerant_over_pct": 10,
            "tolerant_duration_s": 30,
        },
        "voltage": {},
    }
    cases = [(slow, tolerant), (fast, strict), ([], strict), (slow, LIMITS_EMPTY)]
    for times, limits in cases:
        result = await _to_step(hass, init_integration, "Grid", "grid", "external")
        result = await _next(hass, result, _external(flow={"entity_id": GRID_POWER}))
        with patch.object(live, "async_recent_update_times", AsyncMock(return_value=times)):
            result = await _next(hass, result, limits)
        assert result["step_id"] == "confirm", (times, limits)
        hass.config_entries.subentries.async_abort(result["flow_id"])


async def test_source_live_value_placeholder(hass: HomeAssistant, init_integration: MockConfigEntry) -> None:
    """The next step shows the interpreted live reading (sign applied) and the measured update interval."""
    _power_state(hass, GRID_POWER, "-820")
    result = await _to_step(hass, init_integration, "Grid", "grid", "external")
    now = dt_util.utcnow()
    times = [now + timedelta(seconds=2 * index) for index in range(4)]

    with patch.object(live, "async_recent_update_times", AsyncMock(return_value=times)):
        result = await _next(hass, result, _external(flow={"entity_id": GRID_POWER, "sign": "inverted"}))

    assert result["step_id"] == "limits"
    placeholders = result["description_placeholders"]
    assert placeholders["flow_now"] == "820 W"
    assert placeholders["flow_interval"] == "2"
    assert placeholders["line_now"] == "-"


async def test_source_live_value_unreadable_sensor(hass: HomeAssistant, init_integration: MockConfigEntry) -> None:
    """A sensor that reads unknown, or has an unsupported unit, shows a dash instead of a number."""
    _power_state(hass, GRID_POWER, "unknown")
    hass.states.async_set("sensor.amps_odd", "5", {"unit_of_measurement": "A"})
    result = await _to_step(hass, init_integration, "Grid", "grid", "external")

    result = await _next(hass, result, _external(flow={"entity_id": GRID_POWER}))

    assert result["description_placeholders"]["flow_now"] == "-"
    assert result["description_placeholders"]["flow_interval"] == "-"


# --- generator step -------------------------------------------------------------------------------------------------

_GENERATOR_EMPTY: dict[str, Any] = {
    "output": {},
    "starting": {},
    "start_conditions": {},
    "stop_conditions": {},
    "quiet_hours": {},
    "timings": {},
}


async def _to_generator(hass: HomeAssistant, entry: MockConfigEntry) -> dict[str, Any]:
    result = await _to_limits(hass, entry, "generator")
    result = await _next(hass, result, LIMITS_EMPTY)
    assert result["step_id"] == "generator"
    return result


async def test_generator_hold_needs_switch(hass: HomeAssistant, init_integration: MockConfigEntry) -> None:
    """Hold mode needs a switch or input boolean output; a script or button must pulse."""
    result = await _to_generator(hass, init_integration)

    for entity in ("script.start_gen", "button.start_gen", "input_button.start_gen"):
        bad = await _next(
            hass, result, {**_GENERATOR_EMPTY, "output": {"output_entity": entity, "output_mode": "hold"}}
        )
        assert bad["errors"] == {"output": "hold_needs_switch"}, entity
    good = await _next(
        hass, result, {**_GENERATOR_EMPTY, "output": {"output_entity": "script.start_gen", "output_mode": "pulse"}}
    )
    assert good["step_id"] == "confirm"


async def test_generator_form_names_the_battery_unit(hass: HomeAssistant, init_integration: MockConfigEntry) -> None:
    """The battery thresholds are percent for a charge sensor and volts for a voltage-only battery."""
    result = await _to_generator(hass, init_integration)
    assert result["description_placeholders"]["battery_unit"] == "%"

    hass.config_entries.async_add_subentry(
        init_integration,
        ConfigSubentry(
            data=MappingProxyType(
                {"kind": "battery", "name": "Bank", "battery": {"voltage_entity": "sensor.bat_v", "soc_entity": None}}
            ),
            subentry_type=SUBENTRY_SOURCE,
            title="Bank",
            unique_id=None,
        ),
    )
    result = await _to_generator(hass, init_integration)
    assert result["description_placeholders"]["battery_unit"] == "V"


async def test_generator_stop_when_source_available_lists_other_sources(
    hass: HomeAssistant, init_integration: MockConfigEntry
) -> None:
    """The stop-when-available choice lists the site's other grid and generator sources by name."""
    hass.states.async_set(MAINS, "on")
    await _create_grid(hass, init_integration, "Mains")
    grid = _only_source(init_integration, "grid")
    result = await _to_generator(hass, init_integration)

    stop_key = next(key for key in result["data_schema"].schema if key == "stop_conditions")
    fields = {str(key): value for key, value in result["data_schema"].schema[stop_key].schema.schema.items()}
    options = fields["stop_when_source_available"].config["options"]
    assert options == [{"value": grid.subentry_id, "label": "Mains"}]
    result = await _next(
        hass, result, {**_GENERATOR_EMPTY, "stop_conditions": {"stop_when_source_available": grid.subentry_id}}
    )
    result = await _next(hass, result, {})
    generator = next(s for s in init_integration.get_subentries_of_type(SUBENTRY_SOURCE) if s.title == "Src")
    assert generator.data["generator"]["stop_when_source_available"] == grid.subentry_id


# --- battery and solar ----------------------------------------------------------------------------------------------


async def test_source_battery(hass: HomeAssistant, init_integration: MockConfigEntry) -> None:
    """A battery source stores its measurements, with the live readings on the confirm step."""
    hass.states.async_set("sensor.soc", "64", {"unit_of_measurement": "%", "device_class": "battery"})
    _power_state(hass, "sensor.batt_power", "-300")
    result = await _to_step(hass, init_integration, "Battery", "battery", "battery")

    result = await _next(
        hass,
        result,
        {
            "soc_entity": "sensor.soc",
            "power_entity": "sensor.batt_power",
            "power_sign": "inverted",
            "capacity_kwh": 10,
            "inverter_limit_w": 5000,
            "inverter_output_entity": "sensor.inv_out",
        },
    )

    assert result["step_id"] == "confirm"
    assert result["description_placeholders"]["soc_now"] == "64 %"
    assert result["description_placeholders"]["battery_power_now"] == "300 W"
    result = await _next(hass, result, {})
    assert result["type"] is FlowResultType.CREATE_ENTRY
    battery = parse_entry(init_integration).sources[_only_source(init_integration).subentry_id].battery
    assert battery is not None
    assert battery.soc_entity == "sensor.soc"
    assert battery.voltage_entity is None
    assert battery.power_sign == -1
    assert battery.capacity_kwh == 10
    assert battery.inverter_limit_w == 5000
    assert battery.inverter_output_entity == "sensor.inv_out"


@pytest.mark.parametrize(
    "levels",
    [{}, {"soc_entity": "sensor.soc", "voltage_entity": "sensor.volts"}],
)
async def test_source_battery_needs_exactly_one_level_sensor(
    hass: HomeAssistant, init_integration: MockConfigEntry, levels: dict[str, str]
) -> None:
    """A battery needs a state-of-charge sensor or a voltage sensor, not both and not neither."""
    result = await _to_step(hass, init_integration, "Battery", "battery", "battery")

    bad = await _next(hass, result, {"power_sign": "normal", **levels})

    assert bad["errors"] == {"base": "battery_level_required"}


async def test_source_battery_by_voltage_with_capacity_entity(
    hass: HomeAssistant, init_integration: MockConfigEntry
) -> None:
    """A battery can be read by voltage and take its capacity from a sensor."""
    result = await _to_step(hass, init_integration, "Battery", "battery", "battery")

    result = await _next(
        hass, result, {"voltage_entity": "sensor.volts", "capacity_entity": "sensor.cap", "power_sign": "normal"}
    )
    await _next(hass, result, {})

    data = _only_source(init_integration).data["battery"]
    assert data["voltage_entity"] == "sensor.volts"
    assert data["capacity_entity"] == "sensor.cap"
    assert data["power_sign"] == 1
    assert "soc_entity" not in data


async def test_source_battery_exists_aborts(hass: HomeAssistant, init_integration: MockConfigEntry) -> None:
    """Only one battery per site: choosing the battery kind a second time aborts."""
    result = await _to_step(hass, init_integration, "Battery", "battery", "battery")
    result = await _next(hass, result, {"soc_entity": "sensor.soc", "power_sign": "normal"})
    await _next(hass, result, {})

    second = await _begin(hass, init_integration)
    second = await _next(hass, second, {CONF_NAME: "Battery 2", "kind": "battery"})

    assert second["type"] is FlowResultType.ABORT
    assert second["reason"] == "battery_exists"


async def test_source_solar(hass: HomeAssistant, init_integration: MockConfigEntry) -> None:
    """A solar source stores its power sensors and shows their summed live reading."""
    _power_state(hass, "sensor.pv1", "1.2", "kW")
    _power_state(hass, "sensor.pv2", "300")
    result = await _to_step(hass, init_integration, "Solar", "solar", "solar")

    result = await _next(hass, result, {"solar_entities": ["sensor.pv1", "sensor.pv2"]})

    assert result["step_id"] == "confirm"
    assert result["description_placeholders"]["solar_now"] == "1500 W"
    result = await _next(hass, result, {})
    assert _only_source(init_integration).data["solar_entities"] == ["sensor.pv1", "sensor.pv2"]


async def test_source_name_required(hass: HomeAssistant, init_integration: MockConfigEntry) -> None:
    """A blank name stays on the first form."""
    result = await _begin(hass, init_integration)

    bad = await _next(hass, result, {CONF_NAME: "  ", "kind": "grid"})

    assert bad["step_id"] == "user"
    assert bad["errors"] == {CONF_NAME: "name_required"}


# --- reconfigure ----------------------------------------------------------------------------------------------------


def _grid_subentry(subentry_id: str = "grid1") -> ConfigSubentryData:
    return ConfigSubentryData(
        subentry_id=subentry_id,
        subentry_type=SUBENTRY_SOURCE,
        title="Grid",
        unique_id=None,
        data={
            "kind": "grid",
            "name": "Grid",
            "flow": {"entity_id": GRID_POWER, "role": "flow", "threshold": 75, "sign": -1, "max_age_s": 90},
            "evidence": [{"entity_id": MAINS, "role": "line_live", "on_states": ["on"], "max_age_s": 120}],
            "cap": {"max_current_a": 32, "target_pct": 80, "profile": "strict"},
            "group_id": "group9",
        },
    )


async def test_reconfigure_updates_subentry(hass: HomeAssistant) -> None:
    """Reconfigure shows the stored values, cannot change the kind, drops a stale group link, and saves in place."""
    entry = MockConfigEntry(domain=DOMAIN, title="Home", data={CONF_NAME: "Home"}, subentries_data=[_grid_subentry()])
    entry.add_to_hass(hass)
    _power_state(hass, GRID_POWER, "500")
    hass.states.async_set(MAINS, "on")

    result = await _reconfigure(hass, entry, "grid1")
    assert result["step_id"] == "reconfigure"
    assert "kind" not in result["data_schema"].schema
    result = await _next(hass, result, {CONF_NAME: "Main grid"})
    assert result["step_id"] == "external"
    flow_key = next(key for key in result["data_schema"].schema if key == "flow")
    flow_fields = {str(key): key for key in result["data_schema"].schema[flow_key].schema.schema}
    assert flow_fields["entity_id"].description == {"suggested_value": GRID_POWER}
    assert flow_fields["threshold"].description == {"suggested_value": 75}
    assert flow_fields["sign"].default() == "inverted"

    result = await _next(
        hass,
        result,
        _external(flow={"entity_id": GRID_POWER, "threshold": 60, "sign": "inverted"}, line_live={"entity_id": MAINS}),
    )
    assert result["step_id"] == "limits"
    cap_key = next(key for key in result["data_schema"].schema if key == "cap")
    cap_fields = {str(key): key for key in result["data_schema"].schema[cap_key].schema.schema}
    assert cap_fields["enabled"].default() is True
    assert cap_fields["max_current_a"].description == {"suggested_value": 32}
    result = await _next(hass, result, {"cap": {"enabled": True, "max_current_a": 40}, "voltage": {}})
    assert result["step_id"] == "confirm_reconfigure"
    result = await _next(hass, result, {})

    assert result["type"] is FlowResultType.ABORT
    assert result["reason"] == "reconfigure_successful"
    subentry = entry.subentries["grid1"]
    assert subentry.title == "Main grid"
    assert subentry.data["name"] == "Main grid"
    assert subentry.data["kind"] == "grid"
    assert "group_id" not in subentry.data  # the group no longer exists
    assert subentry.data["flow"]["threshold"] == 60
    assert subentry.data["cap"]["max_current_a"] == 40


async def test_reconfigure_battery_does_not_abort_on_itself(hass: HomeAssistant) -> None:
    """Reconfiguring the only battery is not blocked by the one-battery rule."""
    entry = MockConfigEntry(
        domain=DOMAIN,
        title="Home",
        data={CONF_NAME: "Home"},
        subentries_data=[
            ConfigSubentryData(
                subentry_id="bat1",
                subentry_type=SUBENTRY_SOURCE,
                title="Battery",
                unique_id=None,
                data={"kind": "battery", "name": "Battery", "battery": {"soc_entity": "sensor.soc", "power_sign": 1}},
            )
        ],
    )
    entry.add_to_hass(hass)

    result = await _reconfigure(hass, entry, "bat1")
    result = await _next(hass, result, {CONF_NAME: "Battery"})

    assert result["step_id"] == "battery"
    soc = next(key for key in result["data_schema"].schema if key == "soc_entity")
    assert soc.description == {"suggested_value": "sensor.soc"}
    result = await _next(hass, result, {"soc_entity": "sensor.soc2", "power_sign": "normal"})
    result = await _next(hass, result, {})
    assert entry.subentries["bat1"].data["battery"]["soc_entity"] == "sensor.soc2"


async def test_reconfigure_generator_prefills_sections(hass: HomeAssistant) -> None:
    """Reconfiguring a generator pre-fills its generator step from the stored data (durations as dicts)."""
    entry = MockConfigEntry(
        domain=DOMAIN,
        title="Home",
        data={CONF_NAME: "Home"},
        subentries_data=[
            ConfigSubentryData(
                subentry_id="gen1",
                subentry_type=SUBENTRY_SOURCE,
                title="Gen",
                unique_id=None,
                data={
                    "kind": "generator",
                    "name": "Gen",
                    "evidence": [{"entity_id": MAINS, "role": "line_live", "on_states": ["on"], "max_age_s": 120}],
                    "generator": {
                        "output_entity": "switch.gen",
                        "output_mode": "hold",
                        "warmup_s": 90,
                        "max_run_s": 7200,
                        "quiet_start": "22:00:00",
                    },
                },
            )
        ],
    )
    entry.add_to_hass(hass)

    result = await _reconfigure(hass, entry, "gen1")
    result = await _next(hass, result, {CONF_NAME: "Gen"})
    result = await _next(hass, result, _external(line_live={"entity_id": MAINS}))
    result = await _next(hass, result, LIMITS_EMPTY)

    assert result["step_id"] == "generator"
    schema = result["data_schema"].schema
    starting = {str(key): key for key in schema[next(k for k in schema if k == "starting")].schema.schema}
    assert starting["warmup_s"].default() == {"hours": 0, "minutes": 1, "seconds": 30}
    timings = {str(key): key for key in schema[next(k for k in schema if k == "timings")].schema.schema}
    assert timings["max_run_s"].description == {"suggested_value": {"hours": 2, "minutes": 0, "seconds": 0}}
    quiet = {str(key): key for key in schema[next(k for k in schema if k == "quiet_hours")].schema.schema}
    assert quiet["quiet_start"].description == {"suggested_value": "22:00:00"}
    output = {str(key): key for key in schema[next(k for k in schema if k == "output")].schema.schema}
    assert output["output_entity"].description == {"suggested_value": "switch.gen"}


# --- input groups ---------------------------------------------------------------------------------------------------


def _source_entry(*sources: tuple[str, str, str], extra: dict[str, Any] | None = None) -> MockConfigEntry:
    return MockConfigEntry(
        domain=DOMAIN,
        title="Home",
        data={CONF_NAME: "Home"},
        subentries_data=[
            ConfigSubentryData(
                subentry_id=sid,
                subentry_type=SUBENTRY_SOURCE,
                title=name,
                unique_id=None,
                data={"kind": kind, "name": name, **(extra or {})},
            )
            for sid, kind, name in sources
        ],
    )


GROUP_PRESENT = {"entity_id": "binary_sensor.input_live"}


async def test_input_group_requires_two_members(hass: HomeAssistant) -> None:
    """A group needs at least two member sources."""
    entry = _source_entry(("grid1", "grid", "Mains"), ("gen1", "generator", "Genset"))
    entry.add_to_hass(hass)
    result = await _begin(hass, entry, SUBENTRY_INPUT_GROUP)
    assert result["step_id"] == "user"

    bad = await _next(
        hass, result, {CONF_NAME: "Input", "members": ["grid1"], "input_present": GROUP_PRESENT, "mode": "manual"}
    )

    assert bad["type"] is FlowResultType.FORM
    assert bad["errors"] == {"members": "members_required"}


async def test_input_group_members_list_only_external_sources(hass: HomeAssistant) -> None:
    """The member choice offers grid and generator sources, not batteries or solar."""
    entry = _source_entry(
        ("grid1", "grid", "Mains"), ("gen1", "generator", "Genset"), ("bat1", "battery", "Bat"), ("pv", "solar", "PV")
    )
    entry.add_to_hass(hass)

    result = await _begin(hass, entry, SUBENTRY_INPUT_GROUP)

    members = next(key for key in result["data_schema"].schema if key == "members")
    options = result["data_schema"].schema[members].config["options"]
    assert options == [{"value": "grid1", "label": "Mains"}, {"value": "gen1", "label": "Genset"}]


async def test_input_group_created_links_members(hass: HomeAssistant) -> None:
    """Saving a group stores it, sets group_id on both members, and the entry reloads once and parses."""
    entry = _source_entry(("grid1", "grid", "Mains"), ("gen1", "generator", "Genset"))
    entry.add_to_hass(hass)
    hass.states.async_set("binary_sensor.input_live", "on")
    result = await _begin(hass, entry, SUBENTRY_INPUT_GROUP)

    result = await _next(
        hass,
        result,
        {
            CONF_NAME: "Input",
            "members": ["grid1", "gen1"],
            "input_present": GROUP_PRESENT,
            "mode": "ats",
            "preferred": "grid1",
            "position": {"entity_id": "sensor.ats_pos", "state_map": {"Utility": "grid1", "Generator": "gen1"}},
        },
    )

    assert result["type"] is FlowResultType.ABORT
    assert result["reason"] == "group_created"
    (group,) = entry.get_subentries_of_type(SUBENTRY_INPUT_GROUP)
    assert group.title == "Input"
    assert group.data["members"] == ["grid1", "gen1"]
    assert group.data["mode"] == "ats"
    assert group.data["preferred"] == "grid1"
    assert group.data["input_present"] == {
        "entity_id": "binary_sensor.input_live",
        "role": "line_live",
        "on_states": ["on"],
        "max_age_s": 120,
    }
    assert group.data["position"] == {
        "entity_id": "sensor.ats_pos",
        "role": "position",
        "state_map": {"Utility": "grid1", "Generator": "gen1"},
        "max_age_s": 120,
    }
    assert entry.subentries["grid1"].data["group_id"] == group.subentry_id
    assert entry.subentries["gen1"].data["group_id"] == group.subentry_id
    config = parse_entry(entry)
    assert config.groups[group.subentry_id].members == ("grid1", "gen1")
    assert config.groups[group.subentry_id].position is not None
    assert config.sources["grid1"].group_id == group.subentry_id


async def test_input_group_reload_loaded(hass: HomeAssistant, init_integration: MockConfigEntry) -> None:
    """Adding a group to a loaded entry reloads it to LOADED."""
    for sid, kind in (("grid1", "grid"), ("gen1", "generator")):
        hass.config_entries.async_add_subentry(
            init_integration,
            _make_subentry(sid, kind),
        )
    result = await _begin(hass, init_integration, SUBENTRY_INPUT_GROUP)
    await _next(
        hass,
        result,
        {CONF_NAME: "Input", "members": ["grid1", "gen1"], "input_present": GROUP_PRESENT, "mode": "manual"},
    )

    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=5))
    await hass.async_block_till_done()

    assert init_integration.state is ConfigEntryState.LOADED
    (group,) = parse_entry(init_integration).groups.values()
    assert group.mode == "manual"


def _make_subentry(subentry_id: str, kind: str) -> Any:
    from homeassistant.config_entries import ConfigSubentry  # noqa: PLC0415

    return ConfigSubentry(
        subentry_id=subentry_id,
        subentry_type=SUBENTRY_SOURCE,
        title=kind,
        unique_id=None,
        data=MappingProxyType(
            {
                "kind": kind,
                "name": kind,
                "evidence": [{"entity_id": MAINS, "role": "line_live", "on_states": ["on"], "max_age_s": 120}],
            }
        ),
    )


async def test_input_group_member_in_other_group(hass: HomeAssistant) -> None:
    """A source may be in only one group."""
    entry = _source_entry(
        ("grid1", "grid", "Mains"), ("gen1", "generator", "Genset"), ("gen2", "generator", "Genset 2")
    )
    entry.add_to_hass(hass)
    first = await _begin(hass, entry, SUBENTRY_INPUT_GROUP)
    await _next(
        hass,
        first,
        {CONF_NAME: "A", "members": ["grid1", "gen1"], "input_present": GROUP_PRESENT, "mode": "manual"},
    )

    second = await _begin(hass, entry, SUBENTRY_INPUT_GROUP)
    bad = await _next(
        hass,
        second,
        {CONF_NAME: "B", "members": ["gen1", "gen2"], "input_present": GROUP_PRESENT, "mode": "manual"},
    )

    assert bad["errors"] == {"members": "member_in_other_group"}


async def test_input_group_preferred_required_for_ats(hass: HomeAssistant) -> None:
    """ATS mode needs a preferred member that is one of the members."""
    entry = _source_entry(("grid1", "grid", "Mains"), ("gen1", "generator", "Genset"), ("gen2", "generator", "Spare"))
    entry.add_to_hass(hass)
    result = await _begin(hass, entry, SUBENTRY_INPUT_GROUP)
    base = {CONF_NAME: "Input", "members": ["grid1", "gen1"], "input_present": GROUP_PRESENT, "mode": "ats"}

    missing = await _next(hass, result, base)
    stranger = await _next(hass, result, {**base, "preferred": "gen2"})

    assert missing["errors"] == {"preferred": "preferred_required"}
    assert stranger["errors"] == {"preferred": "preferred_required"}


async def test_input_group_position_map_must_name_members(hass: HomeAssistant) -> None:
    """A position state must map to a member of the group."""
    entry = _source_entry(("grid1", "grid", "Mains"), ("gen1", "generator", "Genset"))
    entry.add_to_hass(hass)
    result = await _begin(hass, entry, SUBENTRY_INPUT_GROUP)
    base = {CONF_NAME: "Input", "members": ["grid1", "gen1"], "input_present": GROUP_PRESENT, "mode": "manual"}

    bad = await _next(hass, result, {**base, "position": {"entity_id": "sensor.pos", "state_map": {"a": "nobody"}}})
    bad_type = await _next(hass, result, {**base, "position": {"entity_id": "sensor.pos", "state_map": "text"}})

    assert bad["errors"] == {"position": "invalid_position_map"}
    assert bad_type["errors"] == {"position": "invalid_position_map"}


async def test_input_group_numeric_presence_needs_threshold(hass: HomeAssistant) -> None:
    """A voltage sensor as the group's input evidence needs a threshold; with one it is stored."""
    entry = _source_entry(("grid1", "grid", "Mains"), ("gen1", "generator", "Genset"))
    entry.add_to_hass(hass)
    _power_state(hass, "sensor.input_v", "230", "V", "voltage")
    result = await _begin(hass, entry, SUBENTRY_INPUT_GROUP)
    base = {CONF_NAME: "Input", "members": ["grid1", "gen1"], "mode": "manual"}

    bad = await _next(hass, result, {**base, "input_present": {"entity_id": "sensor.input_v"}})
    assert bad["errors"] == {"input_present": "threshold_required"}
    await _next(hass, result, {**base, "input_present": {"entity_id": "sensor.input_v", "threshold": 150}})

    (group,) = entry.get_subentries_of_type(SUBENTRY_INPUT_GROUP)
    assert group.data["input_present"]["threshold"] == 150
    assert "on_states" not in group.data["input_present"]


async def test_input_group_reconfigure_updates_members(hass: HomeAssistant) -> None:
    """Reconfiguring a group pre-fills it, links new members and unlinks removed ones."""
    entry = MockConfigEntry(
        domain=DOMAIN,
        title="Home",
        data={CONF_NAME: "Home"},
        subentries_data=[
            ConfigSubentryData(
                subentry_id="grid1",
                subentry_type=SUBENTRY_SOURCE,
                title="Mains",
                unique_id=None,
                data={"kind": "grid", "name": "Mains", "group_id": "grp"},
            ),
            ConfigSubentryData(
                subentry_id="gen1",
                subentry_type=SUBENTRY_SOURCE,
                title="Gen",
                unique_id=None,
                data={"kind": "generator", "name": "Gen", "group_id": "grp"},
            ),
            ConfigSubentryData(
                subentry_id="gen2",
                subentry_type=SUBENTRY_SOURCE,
                title="Gen2",
                unique_id=None,
                data={"kind": "generator", "name": "Gen2"},
            ),
            ConfigSubentryData(
                subentry_id="grp",
                subentry_type=SUBENTRY_INPUT_GROUP,
                title="Input",
                unique_id=None,
                data={
                    "name": "Input",
                    "members": ["grid1", "gen1"],
                    "mode": "manual",
                    "input_present": {
                        "entity_id": "binary_sensor.input_live",
                        "role": "line_live",
                        "on_states": ["on"],
                        "max_age_s": 120,
                    },
                },
            ),
        ],
    )
    entry.add_to_hass(hass)

    result = await _reconfigure(hass, entry, "grp")
    assert result["step_id"] == "reconfigure"
    members = next(key for key in result["data_schema"].schema if key == "members")
    assert members.description == {"suggested_value": ["grid1", "gen1"]}
    result = await _next(
        hass,
        result,
        {CONF_NAME: "Input", "members": ["grid1", "gen2"], "input_present": GROUP_PRESENT, "mode": "manual"},
    )

    assert result["type"] is FlowResultType.ABORT
    assert result["reason"] == "reconfigure_successful"
    assert entry.subentries["grp"].data["members"] == ["grid1", "gen2"]
    assert entry.subentries["grid1"].data["group_id"] == "grp"
    assert entry.subentries["gen2"].data["group_id"] == "grp"
    assert "group_id" not in entry.subentries["gen1"].data


async def test_input_group_name_required(hass: HomeAssistant) -> None:
    """A blank group name is refused."""
    entry = _source_entry(("grid1", "grid", "Mains"), ("gen1", "generator", "Genset"))
    entry.add_to_hass(hass)
    result = await _begin(hass, entry, SUBENTRY_INPUT_GROUP)

    bad = await _next(
        hass,
        result,
        {CONF_NAME: " ", "members": ["grid1", "gen1"], "input_present": GROUP_PRESENT, "mode": "manual"},
    )

    assert bad["errors"] == {CONF_NAME: "name_required"}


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


async def test_input_group_without_input_entity_is_refused() -> None:
    """The validator refuses a group whose input section has no entity (the form requires one)."""
    from custom_components.load_shedder.config_flow_handler.validators.source import SourceInvalid, validate_group  # noqa: PLC0415

    with pytest.raises(SourceInvalid) as err:
        validate_group({"members": ["a", "b"], "input_present": {}}, is_numeric=lambda _: False, taken=())

    assert (err.value.key, err.value.field) == ("evidence_required", "input_present")


async def test_reconfigure_prefills_voltage(hass: HomeAssistant) -> None:
    """Reconfigure suggests the stored voltage entities."""
    data = dict(_grid_subentry()["data"])
    data["voltage"] = {"current_entity": "sensor.amps", "nominal_v": 230, "min_v": 195.5, "pf_estimate": 0.85}
    entry = MockConfigEntry(
        domain=DOMAIN,
        title="Home",
        data={CONF_NAME: "Home"},
        subentries_data=[
            ConfigSubentryData(subentry_id="g", subentry_type=SUBENTRY_SOURCE, title="Grid", unique_id=None, data=data)
        ],
    )
    entry.add_to_hass(hass)
    _power_state(hass, GRID_POWER, "500")

    result = await _reconfigure(hass, entry, "g")
    result = await _next(hass, result, {CONF_NAME: "Grid"})
    result = await _next(hass, result, _external(flow={"entity_id": GRID_POWER}))

    voltage_key = next(key for key in result["data_schema"].schema if key == "voltage")
    fields = {str(key): key for key in result["data_schema"].schema[voltage_key].schema.schema}
    assert fields["current_entity"].description == {"suggested_value": "sensor.amps"}


# --- review round 1 --------------------------------------------------------------------------------------------------


async def _reconfigure_grid(hass: HomeAssistant, entry: MockConfigEntry) -> Any:
    _power_state(hass, GRID_POWER, "500")
    hass.states.async_set(MAINS, "on")
    result = await _reconfigure(hass, entry, "grid1")
    result = await _next(hass, result, {CONF_NAME: "Grid"})
    result = await _next(hass, result, _external(flow={"entity_id": GRID_POWER}, line_live={"entity_id": MAINS}))
    result = await _next(hass, result, {"cap": {"enabled": False}, "voltage": {}})
    assert result["step_id"] == "confirm_reconfigure"
    return await _next(hass, result, {})


async def test_reconfigure_keeps_group_id_when_group_lists_source(hass: HomeAssistant) -> None:
    """A group that still exists and lists the source keeps its link through a reconfigure."""
    group = ConfigSubentryData(
        subentry_id="group9",
        subentry_type=SUBENTRY_INPUT_GROUP,
        title="G",
        unique_id=None,
        data={"name": "G", "members": ["grid1", "gen1"], "input_present": {"entity_id": MAINS, "role": "line_live"}},
    )
    entry = MockConfigEntry(
        domain=DOMAIN, title="Home", data={CONF_NAME: "Home"}, subentries_data=[_grid_subentry(), group]
    )
    entry.add_to_hass(hass)

    await _reconfigure_grid(hass, entry)

    assert entry.subentries["grid1"].data["group_id"] == "group9"


async def test_reconfigure_drops_group_id_when_group_does_not_list_source(hass: HomeAssistant) -> None:
    """A group that exists but no longer lists the source is not carried forward."""
    group = ConfigSubentryData(
        subentry_id="group9",
        subentry_type=SUBENTRY_INPUT_GROUP,
        title="G",
        unique_id=None,
        data={"name": "G", "members": ["a", "b"], "input_present": {"entity_id": MAINS, "role": "line_live"}},
    )
    entry = MockConfigEntry(
        domain=DOMAIN, title="Home", data={CONF_NAME: "Home"}, subentries_data=[_grid_subentry(), group]
    )
    entry.add_to_hass(hass)

    await _reconfigure_grid(hass, entry)

    assert "group_id" not in entry.subentries["grid1"].data


async def test_min_v_follows_a_changed_nominal_voltage(hass: HomeAssistant, init_integration: MockConfigEntry) -> None:
    """Changing the nominal voltage while leaving the minimum at its default recomputes it (85 %)."""
    result = await _to_limits(hass, init_integration)

    result = await _next(hass, result, {"cap": {}, "voltage": {"nominal_v": 120, "min_v": 195.5}})
    await _next(hass, result, {})

    assert _only_source(init_integration).data["voltage"]["min_v"] == 102


async def test_min_v_above_nominal_refused(hass: HomeAssistant, init_integration: MockConfigEntry) -> None:
    """A minimum voltage above the nominal voltage is refused."""
    result = await _to_limits(hass, init_integration)

    bad = await _next(hass, result, {"cap": {}, "voltage": {"nominal_v": 230, "min_v": 240}})

    assert bad["errors"] == {"voltage": "min_v_above_nominal"}


async def test_slow_sensor_warning_skipped_when_inverter_enforces(
    hass: HomeAssistant, init_integration: MockConfigEntry
) -> None:
    """No slow-sensor warning when the inverter enforces the limit."""
    _power_state(hass, GRID_POWER, "820")
    result = await _to_step(hass, init_integration, "Grid", "grid", "external")
    result = await _next(hass, result, _external(flow={"entity_id": GRID_POWER}))
    times = [dt_util.utcnow() + timedelta(seconds=10 * index) for index in range(5)]

    with patch.object(live, "async_recent_update_times", AsyncMock(return_value=times)):
        result = await _next(
            hass, result, {"cap": {"enabled": True, "max_current_a": 32, "inverter_enforced": True}, "voltage": {}}
        )

    assert result["step_id"] == "confirm"


async def test_inverter_limit_entity_allows_number_and_sensor(
    hass: HomeAssistant, init_integration: MockConfigEntry
) -> None:
    """The inverter limit may be a number or a sensor entity."""
    result = await _to_limits(hass, init_integration)

    cap_key = next(key for key in result["data_schema"].schema if key == "cap")
    fields = {str(key): value for key, value in result["data_schema"].schema[cap_key].schema.schema.items()}
    assert fields["inverter_limit_entity"].config["domain"] == ["number", "sensor"]


async def test_input_group_ignores_deleted_sources(hass: HomeAssistant) -> None:
    """A member id that is no longer a source is not offered and does not count toward the two-member rule."""
    entry = _source_entry(("grid1", "grid", "Mains"), ("gen1", "generator", "Genset"))
    entry.add_to_hass(hass)
    result = await _begin(hass, entry, SUBENTRY_INPUT_GROUP)
    members = next(key for key in result["data_schema"].schema if key == "members")
    assert [option["value"] for option in result["data_schema"].schema[members].config["options"]] == ["grid1", "gen1"]

    ok = await _next(
        hass,
        result,
        {CONF_NAME: "Input", "members": ["grid1", "gen1"], "input_present": GROUP_PRESENT, "mode": "manual"},
    )
    assert ok["reason"] == "group_created"
    hass.config_entries.async_remove_subentry(entry, "gen1")
    again = await _reconfigure(hass, entry, entry.get_subentries_of_type(SUBENTRY_INPUT_GROUP)[0].subentry_id)
    defaults = next(key for key in again["data_schema"].schema if key == "members")
    assert defaults.description == {"suggested_value": ["grid1"]}
    bad = await _next(
        hass,
        again,
        {CONF_NAME: "Input", "members": ["grid1"], "input_present": GROUP_PRESENT, "mode": "manual"},
    )
    assert bad["errors"] == {"members": "members_required"}


async def test_input_group_filters_unknown_member_ids(hass: HomeAssistant) -> None:
    """Validation drops member ids that are not grid or generator sources of the site."""
    from custom_components.load_shedder.config_flow_handler.subentry_flow import InputGroupSubentryFlow  # noqa: PLC0415

    entry = _source_entry(("grid1", "grid", "Mains"), ("gen1", "generator", "Genset"))
    entry.add_to_hass(hass)

    assert InputGroupSubentryFlow._existing_members(entry, ["grid1", "gone", "gen1"]) == ["grid1", "gen1"]  # noqa: SLF001


# --- tiers ----------------------------------------------------------------------------------------------------------


def _sub(subentry_id: str, subentry_type: str, title: str, data: dict[str, Any]) -> ConfigSubentryData:
    return ConfigSubentryData(
        subentry_id=subentry_id, subentry_type=subentry_type, title=title, unique_id=None, data={"name": title, **data}
    )


def _site(
    *extra: ConfigSubentryData, battery: bool = True, solar: bool = True, soc: bool = True, entry_id: str = "site1"
) -> MockConfigEntry:
    """Build a site with a grid and a generator, optionally a battery and solar, plus ``extra`` subentries."""
    subentries = [
        _sub("grid1", SUBENTRY_SOURCE, "Mains", {"kind": "grid"}),
        _sub("gen1", SUBENTRY_SOURCE, "Genset", {"kind": "generator"}),
    ]
    if battery:
        data = {"soc_entity": "sensor.soc"} if soc else {"voltage_entity": "sensor.bat_v"}
        subentries.append(_sub("bat1", SUBENTRY_SOURCE, "Pack", {"kind": "battery", "battery": data}))
    if solar:
        subentries.append(_sub("sol1", SUBENTRY_SOURCE, "Roof", {"kind": "solar", "solar_entities": ["sensor.pv"]}))
    return MockConfigEntry(
        domain=DOMAIN, title="Home", data={CONF_NAME: "Home"}, subentries_data=[*subentries, *extra], entry_id=entry_id
    )


def _fields(schema: Any) -> dict[str, Any]:
    return {str(key): key for key in schema.schema}


def _section_fields(result: dict[str, Any], name: str) -> dict[str, Any]:
    schema = result["data_schema"].schema
    return _fields(schema[next(key for key in schema if key == name)].schema)


def _tier(subentry_id: str = "tier1", level: int = 1, name: str = "Comfort") -> ConfigSubentryData:
    return _sub(
        subentry_id,
        SUBENTRY_TIER,
        name,
        {"level": level, "allowed_sources": ["grid1", "gen1"], "stale_policy": "hold"},
    )


def _tier_input(**changes: Any) -> dict[str, Any]:
    return {
        "name": "Essentials",
        "level": 2,
        "allowed_sources": ["grid1"],
        "battery_band": {},
        "stale_policy": "hold",
        **changes,
    }


async def _submit_tier(hass: HomeAssistant, entry: MockConfigEntry, **changes: Any) -> dict[str, Any]:
    result = await _begin(hass, entry, SUBENTRY_TIER)
    assert result["step_id"] == "user"
    return await _next(hass, result, _tier_input(**changes))


async def test_tier_created_and_parsed(hass: HomeAssistant) -> None:
    """A tier with a band, permission and surplus gate is stored under the TierSpec field names and parses."""
    entry = _site()
    entry.add_to_hass(hass)

    result = await _submit_tier(
        hass,
        entry,
        name="Comfort",
        level=1,
        allowed_sources=["grid1", "battery"],
        battery_band={"shed_below": 25, "restore_above": 40, "band_applies_on": ["battery", "grid1"]},
        permission_entity="input_boolean.allow",
        surplus_min_w=300,
        stale_policy="shed",
    )

    assert result["type"] is FlowResultType.CREATE_ENTRY
    (subentry,) = entry.get_subentries_of_type(SUBENTRY_TIER)
    assert subentry.title == "Comfort"
    assert dict(subentry.data) == {
        "name": "Comfort",
        "level": 1,
        "allowed_sources": ["grid1", "battery"],
        "shed_below": 25,
        "restore_above": 40,
        "band_applies_on": ["battery", "grid1"],
        "permission_entity": "input_boolean.allow",
        "surplus_min_w": 300,
        "stale_policy": "shed",
    }
    tier = parse_entry(entry).tiers[0]
    assert tier.level == 1
    assert tier.allowed_sources == frozenset({"grid1", "battery"})
    assert (tier.shed_below, tier.restore_above) == (25, 40)
    assert tier.band_applies_on == frozenset({"battery", "grid1"})
    assert tier.stale_policy == "shed"


async def test_tier_without_band_defaults(hass: HomeAssistant) -> None:
    """A tier without a band stores no thresholds and applies the band on the battery."""
    entry = _site()
    entry.add_to_hass(hass)

    await _submit_tier(hass, entry)

    (subentry,) = entry.get_subentries_of_type(SUBENTRY_TIER)
    assert "shed_below" not in subentry.data
    assert "restore_above" not in subentry.data
    assert subentry.data["band_applies_on"] == ["battery"]
    assert parse_entry(entry).tiers[0].shed_below is None


@pytest.mark.parametrize(
    ("band", "error"),
    [
        ({"shed_below": 40, "restore_above": 25}, "band_hysteresis"),
        ({"shed_below": 40, "restore_above": 40}, "band_hysteresis"),
        ({"shed_below": 40}, "band_incomplete"),
        ({"restore_above": 40}, "band_incomplete"),
    ],
)
async def test_tier_hysteresis_validation(hass: HomeAssistant, band: dict[str, float], error: str) -> None:
    """Both thresholds or neither; restore must lie above shed."""
    entry = _site()
    entry.add_to_hass(hass)

    result = await _submit_tier(hass, entry, battery_band=band)

    assert result["type"] is FlowResultType.FORM
    assert result["errors"] == {"battery_band": error}
    assert not entry.get_subentries_of_type(SUBENTRY_TIER)


@pytest.mark.parametrize(
    ("preset", "expected"),
    [("conservative", (25, 40)), ("balanced", (35, 50)), ("aggressive", (45, 60))],
)
async def test_tier_preset_fills_thresholds(hass: HomeAssistant, preset: str, expected: tuple[int, int]) -> None:
    """A preset fills both thresholds when they are left empty."""
    entry = _site()
    entry.add_to_hass(hass)

    await _submit_tier(hass, entry, battery_band={"preset": preset})

    (subentry,) = entry.get_subentries_of_type(SUBENTRY_TIER)
    assert (subentry.data["shed_below"], subentry.data["restore_above"]) == expected


async def test_tier_preset_none_and_explicit_values_win(hass: HomeAssistant) -> None:
    """``none`` fills nothing, and typed thresholds beat a preset."""
    entry = _site()
    entry.add_to_hass(hass)

    await _submit_tier(hass, entry, level=2, battery_band={"preset": "none"})
    await _submit_tier(
        hass,
        entry,
        name="Other",
        level=3,
        battery_band={"preset": "aggressive", "shed_below": 10, "restore_above": 20},
    )

    first, second = sorted(entry.get_subentries_of_type(SUBENTRY_TIER), key=lambda sub: sub.data["level"])
    assert "shed_below" not in first.data
    assert (second.data["shed_below"], second.data["restore_above"]) == (10, 20)


async def test_tier_band_hidden_without_battery(hass: HomeAssistant) -> None:
    """Without a battery source the band section is not offered and battery is not an allowed source."""
    entry = _site(battery=False)
    entry.add_to_hass(hass)

    result = await _begin(hass, entry, SUBENTRY_TIER)

    fields = _fields(result["data_schema"])
    assert "battery_band" not in fields
    options = [option["value"] for option in _options(result, "allowed_sources")]
    assert options == ["grid1", "gen1"]
    done = await _next(
        hass, result, {"name": "Essentials", "level": 1, "allowed_sources": ["grid1"], "stale_policy": "hold"}
    )
    assert done["type"] is FlowResultType.CREATE_ENTRY
    (subentry,) = entry.get_subentries_of_type(SUBENTRY_TIER)
    assert "band_applies_on" not in subentry.data


def _options(result: dict[str, Any], name: str) -> list[Any]:
    schema = result["data_schema"].schema
    return list(schema[next(key for key in schema if key == name)].config["options"])


async def test_tier_battery_is_an_allowed_source_and_band_option(hass: HomeAssistant) -> None:
    """With a battery, ``battery`` joins the allowed sources and the band's applies-on choices."""
    entry = _site()
    entry.add_to_hass(hass)

    result = await _begin(hass, entry, SUBENTRY_TIER)

    assert [option["value"] for option in _options(result, "allowed_sources")] == ["grid1", "gen1", "battery"]
    band = _section_fields(result, "battery_band")
    assert band["band_applies_on"].default() == ["battery"]
    assert set(band) == {"preset", "shed_below", "restore_above", "band_applies_on"}


async def test_tier_surplus_gate_needs_solar(hass: HomeAssistant) -> None:
    """The surplus gate is offered only when the site has a solar source."""
    with_solar = _site()
    with_solar.add_to_hass(hass)
    without = _site(solar=False, entry_id="site2")
    without.add_to_hass(hass)

    shown = await _begin(hass, with_solar, SUBENTRY_TIER)
    hidden = await _begin(hass, without, SUBENTRY_TIER)

    assert "surplus_min_w" in _fields(shown["data_schema"])
    assert "surplus_min_w" not in _fields(hidden["data_schema"])


async def test_tier_level_unique(hass: HomeAssistant) -> None:
    """A level may be used by one tier only."""
    entry = _site(_tier("tier1", level=2))
    entry.add_to_hass(hass)

    result = await _submit_tier(hass, entry, level=2)

    assert result["errors"] == {"level": "level_in_use"}
    ok = await _submit_tier(hass, entry, level=3)
    assert ok["type"] is FlowResultType.CREATE_ENTRY


async def test_tier_level_defaults_to_next_free(hass: HomeAssistant) -> None:
    """The level defaults to one above the highest existing level (1 for the first tier)."""
    empty = _site()
    empty.add_to_hass(hass)
    used = _site(_tier("tier1", level=1), _tier("tier3", level=4, name="Late"), entry_id="site2")
    used.add_to_hass(hass)

    first = await _begin(hass, empty, SUBENTRY_TIER)
    later = await _begin(hass, used, SUBENTRY_TIER)

    assert _fields(first["data_schema"])["level"].default() == 1
    assert _fields(later["data_schema"])["level"].default() == 5


async def test_tier_allowed_sources_required(hass: HomeAssistant) -> None:
    """At least one allowed source is needed."""
    entry = _site()
    entry.add_to_hass(hass)

    result = await _submit_tier(hass, entry, allowed_sources=[])

    assert result["errors"] == {"allowed_sources": "allowed_sources_required"}


async def test_tier_name_required(hass: HomeAssistant) -> None:
    """A blank name is refused."""
    entry = _site()
    entry.add_to_hass(hass)

    result = await _submit_tier(hass, entry, name="  ")

    assert result["errors"] == {"name": "name_required"}


@pytest.mark.parametrize(("soc", "unit"), [(True, "%"), (False, "V")])
async def test_tier_band_unit_follows_battery(hass: HomeAssistant, soc: bool, unit: str) -> None:
    """The band is labelled in % for a SoC battery and in V for a voltage-only battery."""
    entry = _site(soc=soc)
    entry.add_to_hass(hass)

    result = await _begin(hass, entry, SUBENTRY_TIER)

    assert result["description_placeholders"]["band_unit"] == unit


async def test_tier_reconfigure_updates_subentry(hass: HomeAssistant) -> None:
    """Reconfigure pre-fills a tier, keeps its own level and saves in place."""
    stored = _sub(
        "tier1",
        SUBENTRY_TIER,
        "Comfort",
        {
            "level": 1,
            "allowed_sources": ["grid1", "battery"],
            "shed_below": 25,
            "restore_above": 40,
            "band_applies_on": ["battery"],
            "permission_entity": "input_boolean.allow",
            "stale_policy": "hold",
        },
    )
    entry = _site(stored, _tier("tier2", level=2, name="Essentials"))
    entry.add_to_hass(hass)

    result = await _reconfigure(hass, entry, "tier1")

    assert result["step_id"] == "reconfigure"
    fields = _fields(result["data_schema"])
    assert fields["name"].description == {"suggested_value": "Comfort"}
    assert fields["level"].default() == 1
    assert fields["allowed_sources"].description == {"suggested_value": ["grid1", "battery"]}
    assert fields["permission_entity"].description == {"suggested_value": "input_boolean.allow"}
    band = _section_fields(result, "battery_band")
    assert band["shed_below"].description == {"suggested_value": 25}
    bad = await _next(hass, result, _tier_input(name="Comfort", level=2))
    assert bad["errors"] == {"level": "level_in_use"}

    done = await _next(
        hass,
        bad,
        _tier_input(
            name="Core",
            level=1,
            allowed_sources=["grid1"],
            battery_band={"shed_below": 30, "restore_above": 45},
            stale_policy="shed",
        ),
    )

    assert done["type"] is FlowResultType.ABORT
    assert done["reason"] == "reconfigure_successful"
    subentry = entry.subentries["tier1"]
    assert subentry.title == "Core"
    assert subentry.data["name"] == "Core"
    assert subentry.data["allowed_sources"] == ["grid1"]
    assert (subentry.data["shed_below"], subentry.data["restore_above"]) == (30, 45)
    assert subentry.data["stale_policy"] == "shed"
    assert "permission_entity" not in subentry.data


# --- loads ----------------------------------------------------------------------------------------------------------

HEATER = "switch.heater"
AC = "climate.ac"


def _load(subentry_id: str = "load1", entity_id: str = HEATER, **data: Any) -> ConfigSubentryData:
    return _sub(
        subentry_id,
        SUBENTRY_LOAD,
        "Heater",
        {
            "entity_id": entity_id,
            "tier_id": "tier1",
            "order": 1,
            "action": {"kind": "turn_off"},
            "rated_w": 1500,
            "surge_factor": 1.0,
            "min_on_s": 0,
            "min_off_s": 0,
            **data,
        },
    )


def _load_site(*extra: ConfigSubentryData) -> MockConfigEntry:
    return _site(_tier(), *extra)


async def _load_to_action(
    hass: HomeAssistant, entry: MockConfigEntry, entity_id: str = HEATER, **changes: Any
) -> dict[str, Any]:
    result = await _begin(hass, entry, SUBENTRY_LOAD)
    assert result["step_id"] == "user"
    result = await _next(hass, result, {"name": "Heater", "entity_id": entity_id, "tier_id": "tier1", **changes})
    assert result["step_id"] == "action", result
    return result


async def _create_load(hass: HomeAssistant, entry: MockConfigEntry, power: dict[str, Any] | None = None) -> Any:
    result = await _load_to_action(hass, entry)
    result = await _next(hass, result, {"kind": "turn_off"})
    assert result["step_id"] == "power", result
    return await _next(hass, result, {"rated_w": 1500, **(power or {})})


async def test_load_no_tiers_aborts(hass: HomeAssistant) -> None:
    """A load needs a tier, so the flow aborts when the site has none."""
    entry = _site()
    entry.add_to_hass(hass)

    result = await _begin(hass, entry, SUBENTRY_LOAD)

    assert result["type"] is FlowResultType.ABORT
    assert result["reason"] == "no_tiers"


async def test_load_created_and_parsed(hass: HomeAssistant, init_integration: MockConfigEntry) -> None:
    """A switch load is stored under the LoadSpec field names, parses, and the entry reloads LOADED."""
    hass.config_entries.async_add_subentry(
        init_integration, ConfigSubentry(**{**_tier(), "data": MappingProxyType(_tier()["data"])})
    )
    hass.states.async_set(HEATER, "on")

    result = await _create_load(hass, init_integration, {"min_on_s": 60, "override_allowed": False})

    assert result["type"] is FlowResultType.CREATE_ENTRY
    (subentry,) = init_integration.get_subentries_of_type(SUBENTRY_LOAD)
    assert subentry.title == "Heater"
    assert dict(subentry.data) == {
        "name": "Heater",
        "entity_id": HEATER,
        "tier_id": "tier1",
        "order": 1,
        "action": {"kind": "turn_off"},
        "rated_w": 1500,
        "surge_factor": 1.0,
        "min_on_s": 60,
        "min_off_s": 0,
        "related_entities": [],
        "override_allowed": False,
    }
    spec = parse_entry(init_integration).loads[subentry.subentry_id]
    assert spec.action.kind == "turn_off"
    assert spec.override_allowed is False
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=5))
    await hass.async_block_till_done()
    assert init_integration.state is ConfigEntryState.LOADED


@pytest.mark.parametrize(
    ("entity_id", "kinds"),
    [
        ("switch.a", ["turn_off"]),
        ("input_boolean.a", ["turn_off"]),
        ("light.a", ["turn_off"]),
        ("fan.a", ["turn_off"]),
        ("humidifier.a", ["turn_off"]),
        ("climate.a", ["turn_off", "set_hvac_mode", "set_preset", "set_temperature"]),
        ("water_heater.a", ["turn_off", "set_operation_mode", "set_water_temperature"]),
        ("number.a", ["set_number"]),
        ("input_number.a", ["set_number"]),
        ("select.a", ["set_option"]),
        ("input_select.a", ["set_option"]),
    ],
)
async def test_load_action_filtered_by_domain(hass: HomeAssistant, entity_id: str, kinds: list[str]) -> None:
    """The shed actions offered depend on the target entity's domain."""
    entry = _load_site()
    entry.add_to_hass(hass)

    result = await _load_to_action(hass, entry, entity_id)

    assert _options(result, "kind") == kinds


async def test_load_entity_domains_and_tier_choices(hass: HomeAssistant) -> None:
    """The first form offers the supported domains and the tiers as "level · name"."""
    entry = _load_site(_tier("tier2", level=2, name="Essentials"))
    entry.add_to_hass(hass)

    result = await _begin(hass, entry, SUBENTRY_LOAD)

    schema = result["data_schema"].schema
    entity_key = next(key for key in schema if key == "entity_id")
    assert set(schema[entity_key].config["domain"]) == {
        "switch",
        "input_boolean",
        "light",
        "fan",
        "climate",
        "water_heater",
        "humidifier",
        "number",
        "input_number",
        "select",
        "input_select",
    }
    assert _options(result, "tier_id") == [
        {"value": "tier1", "label": "1 · Comfort"},
        {"value": "tier2", "label": "2 · Essentials"},
    ]


async def test_load_order_defaults_to_next_in_tier(hass: HomeAssistant) -> None:
    """An empty order becomes the next one in the chosen tier; a given one is kept."""
    entry = _load_site(_load("load1", "switch.a", order=3), _load("load2", "switch.b", order=1, tier_id="tier2"))
    entry.add_to_hass(hass)

    result = await _load_to_action(hass, entry, "switch.c")
    result = await _next(hass, result, {"kind": "turn_off"})
    await _next(hass, result, {"rated_w": 100})
    result = await _load_to_action(hass, entry, "switch.d", order=9)
    result = await _next(hass, result, {"kind": "turn_off"})
    await _next(hass, result, {"rated_w": 100})

    orders = {sub.data["entity_id"]: sub.data["order"] for sub in entry.get_subentries_of_type(SUBENTRY_LOAD)}
    assert orders["switch.c"] == 4
    assert orders["switch.d"] == 9


async def test_load_entity_used_twice_refused(hass: HomeAssistant) -> None:
    """An entity may be managed by one load only, in this site or in any other load_shedder entry."""
    entry = _load_site(_load("load1", HEATER))
    entry.add_to_hass(hass)
    other = MockConfigEntry(
        domain=DOMAIN,
        title="Cabin",
        data={CONF_NAME: "Cabin"},
        entry_id="site2",
        subentries_data=[_tier("tierx"), _load("loadx", "switch.cabin")],
    )
    other.add_to_hass(hass)

    result = await _begin(hass, entry, SUBENTRY_LOAD)
    same = await _next(hass, result, {"name": "Again", "entity_id": HEATER, "tier_id": "tier1"})
    elsewhere = await _next(hass, result, {"name": "Cabin", "entity_id": "switch.cabin", "tier_id": "tier1"})
    free = await _next(hass, result, {"name": "Free", "entity_id": "switch.free", "tier_id": "tier1"})

    assert same["errors"] == {"entity_id": "entity_in_use"}
    assert elsewhere["errors"] == {"entity_id": "entity_in_use"}
    assert free["step_id"] == "action"


async def test_load_name_required(hass: HomeAssistant) -> None:
    """A blank name is refused."""
    entry = _load_site()
    entry.add_to_hass(hass)

    result = await _begin(hass, entry, SUBENTRY_LOAD)
    result = await _next(hass, result, {"name": " ", "entity_id": HEATER, "tier_id": "tier1"})

    assert result["errors"] == {"name": "name_required"}


async def test_load_value_required_for_option_kinds(hass: HomeAssistant) -> None:
    """Every action but turn_off needs a value; turn_off asks for none."""
    entry = _load_site()
    entry.add_to_hass(hass)
    hass.states.async_set(AC, "cool", {"hvac_modes": ["off", "cool", "heat"]})

    result = await _load_to_action(hass, entry, AC)
    result = await _next(hass, result, {"kind": "set_hvac_mode"})
    assert result["step_id"] == "value"
    bad = await _next(hass, result, {})
    assert bad["errors"] == {"value": "value_required"}
    good = await _next(hass, result, {"value": "off"})
    assert good["step_id"] == "power"


async def test_load_value_options_come_from_entity_attributes(hass: HomeAssistant) -> None:
    """Option kinds offer the entity's own modes, presets, operations and options."""
    entry = _load_site()
    entry.add_to_hass(hass)
    hass.states.async_set(AC, "cool", {"hvac_modes": ["off", "cool"], "preset_modes": ["eco", "away"]})
    hass.states.async_set("water_heater.tank", "eco", {"operation_list": ["off", "eco", "performance"]})
    hass.states.async_set("select.mode", "a", {"options": ["a", "b"]})
    hass.states.async_set("input_select.mode", "x", {"options": ["x", "y"]})

    expected = [
        (AC, "set_hvac_mode", ["off", "cool"]),
        (AC, "set_preset", ["eco", "away"]),
        ("water_heater.tank", "set_operation_mode", ["off", "eco", "performance"]),
        ("select.mode", "set_option", ["a", "b"]),
        ("input_select.mode", "set_option", ["x", "y"]),
    ]
    for entity_id, kind, options in expected:
        result = await _load_to_action(hass, entry, entity_id)
        result = await _next(hass, result, {"kind": kind})
        assert result["step_id"] == "value"
        assert _options(result, "value") == options, (entity_id, kind)
        result = await _next(hass, result, {"value": options[-1]})
        assert result["step_id"] == "power"


async def test_load_value_number_bounds_from_entity(hass: HomeAssistant) -> None:
    """Numeric kinds are bounded by the entity's min/max or min_temp/max_temp."""
    entry = _load_site()
    entry.add_to_hass(hass)
    hass.states.async_set("input_number.limit", "10", {"min": 5, "max": 50, "step": 5})
    hass.states.async_set(AC, "cool", {"min_temp": 16, "max_temp": 30})
    hass.states.async_set("water_heater.tank", "eco", {"min_temp": 30, "max_temp": 65})

    for entity_id, kind, low, high in (
        ("input_number.limit", "set_number", 5, 50),
        (AC, "set_temperature", 16, 30),
        ("water_heater.tank", "set_water_temperature", 30, 65),
    ):
        result = await _load_to_action(hass, entry, entity_id)
        result = await _next(hass, result, {"kind": kind})
        schema = result["data_schema"].schema
        config = schema[next(key for key in schema if key == "value")].config
        assert (config["min"], config["max"]) == (low, high), entity_id
        done = await _next(hass, result, {"value": high})
        assert done["step_id"] == "power"


async def test_load_numeric_value_stored(hass: HomeAssistant) -> None:
    """A numeric action value is stored as a number and option values as text."""
    entry = _load_site()
    entry.add_to_hass(hass)
    hass.states.async_set(AC, "cool", {"hvac_modes": ["off"], "min_temp": 16, "max_temp": 30})

    result = await _load_to_action(hass, entry, AC)
    result = await _next(hass, result, {"kind": "set_temperature"})
    result = await _next(hass, result, {"value": 26})
    await _next(hass, result, {"rated_w": 1200})

    (subentry,) = entry.get_subentries_of_type(SUBENTRY_LOAD)
    assert subentry.data["action"] == {"kind": "set_temperature", "value": 26}
    assert parse_entry(entry).loads[subentry.subentry_id].action.value == 26


async def test_load_rated_required(hass: HomeAssistant) -> None:
    """The rated power is mandatory and must be above zero."""
    entry = _load_site()
    entry.add_to_hass(hass)
    result = await _load_to_action(hass, entry)
    result = await _next(hass, result, {"kind": "turn_off"})

    missing = await _next(hass, result, {})
    zero = await _next(hass, result, {"rated_w": 0})

    assert missing["errors"] == {"rated_w": "rated_required"}
    assert zero["errors"] == {"rated_w": "rated_required"}


@pytest.mark.parametrize(
    ("entity_id", "surge", "min_off"),
    [
        (AC, 3.0, 300),
        ("humidifier.a", 3.0, 0),
        ("water_heater.a", 1.0, 300),
        ("switch.a", 1.0, 0),
    ],
)
async def test_load_power_defaults_by_domain(hass: HomeAssistant, entity_id: str, surge: float, min_off: int) -> None:
    """Surge factor and minimum off time default by the kind of load."""
    entry = _load_site()
    entry.add_to_hass(hass)
    result = await _load_to_action(hass, entry, entity_id)
    result = await _next(hass, result, {"kind": "turn_off"})

    fields = _fields(result["data_schema"])

    assert fields["surge_factor"].default() == surge
    assert fields["min_on_s"].default() == 0
    assert fields["min_off_s"].default() == min_off
    assert fields["override_allowed"].default() is True


async def test_load_surge_below_one_refused(hass: HomeAssistant) -> None:
    """A surge factor under 1 is refused by the form's own bound."""
    entry = _load_site()
    entry.add_to_hass(hass)
    result = await _load_to_action(hass, entry)
    result = await _next(hass, result, {"kind": "turn_off"})

    with pytest.raises(InvalidData):
        await _next(hass, result, {"rated_w": 100, "surge_factor": 0.5})


async def test_load_related_entities_suggested_from_device(hass: HomeAssistant) -> None:
    """Entities on the target's device are suggested as related entities, without the target itself."""
    entry = _load_site()
    entry.add_to_hass(hass)
    hardware = MockConfigEntry(domain="test", entry_id="hw")
    hardware.add_to_hass(hass)
    device = dr.async_get(hass).async_get_or_create(config_entry_id="hw", identifiers={("test", "heater")})
    registry = er.async_get(hass)
    registry.async_get_or_create(
        "switch", "test", "heater", suggested_object_id="heater", device_id=device.id, config_entry=hardware
    )
    registry.async_get_or_create(
        "sensor",
        "test",
        "heater_power",
        suggested_object_id="heater_power",
        device_id=device.id,
        config_entry=hardware,
        original_device_class="power",
    )
    registry.async_get_or_create(
        "sensor", "test", "heater_temp", suggested_object_id="heater_temp", device_id=device.id, config_entry=hardware
    )
    result = await _load_to_action(hass, entry)
    result = await _next(hass, result, {"kind": "turn_off"})

    fields = _fields(result["data_schema"])

    assert sorted(fields["related_entities"].description["suggested_value"]) == [
        "sensor.heater_power",
        "sensor.heater_temp",
    ]
    assert fields["power_entity"].description == {"suggested_value": "sensor.heater_power"}


async def test_load_power_placeholders_show_live_state(hass: HomeAssistant) -> None:
    """The power step describes the target's state and its power reading."""
    entry = _load_site()
    entry.add_to_hass(hass)
    hass.states.async_set(HEATER, "on")
    _power_state(hass, "sensor.heater_w", "950")
    result = await _load_to_action(hass, entry)
    result = await _next(hass, result, {"kind": "turn_off"})

    again = await _next(hass, result, {"power_entity": "sensor.heater_w"})

    assert again["errors"] == {"rated_w": "rated_required"}
    assert again["description_placeholders"]["entity_now"] == "on"
    assert again["description_placeholders"]["power_now"] == "950 W"


async def test_load_reconfigure_updates_subentry(hass: HomeAssistant) -> None:
    """Reconfigure pre-fills every step, lets the entity change, and keeps its own entity valid."""
    entry = _load_site(
        _load("load1", HEATER, power_entity="sensor.heater_w", related_entities=["sensor.t"], override_allowed=False),
        _load("load2", "switch.other", order=2),
    )
    entry.add_to_hass(hass)
    hass.states.async_set(AC, "cool", {"hvac_modes": ["off", "cool"]})

    result = await _reconfigure(hass, entry, "load1")
    assert result["step_id"] == "reconfigure"
    fields = _fields(result["data_schema"])
    assert fields["name"].description == {"suggested_value": "Heater"}
    assert fields["entity_id"].description == {"suggested_value": HEATER}
    assert fields["tier_id"].description == {"suggested_value": "tier1"}
    assert fields["order"].description == {"suggested_value": 1}

    taken = await _next(hass, result, {"name": "Heater", "entity_id": "switch.other", "tier_id": "tier1"})
    assert taken["errors"] == {"entity_id": "entity_in_use"}
    result = await _next(hass, taken, {"name": "AC", "entity_id": AC, "tier_id": "tier1", "order": 1})
    assert result["step_id"] == "action"
    assert _options(result, "kind") == ["turn_off", "set_hvac_mode", "set_preset", "set_temperature"]
    result = await _next(hass, result, {"kind": "set_hvac_mode"})
    assert result["step_id"] == "value"
    result = await _next(hass, result, {"value": "off"})
    assert result["step_id"] == "power"
    fields = _fields(result["data_schema"])
    assert fields["power_entity"].description is None  # the old device's sensors are not carried over
    assert fields["related_entities"].description is None
    assert fields["rated_w"].description == {"suggested_value": 1500}
    assert fields["override_allowed"].default() is False
    done = await _next(hass, result, {"rated_w": 1100, "power_entity": "sensor.heater_w", "override_allowed": True})

    assert done["type"] is FlowResultType.ABORT
    assert done["reason"] == "reconfigure_successful"
    subentry = entry.subentries["load1"]
    assert subentry.title == "AC"
    assert subentry.data["entity_id"] == AC
    assert subentry.data["action"] == {"kind": "set_hvac_mode", "value": "off"}
    assert subentry.data["rated_w"] == 1100
    assert subentry.data["override_allowed"] is True


async def test_load_reconfigure_keeps_own_entity(hass: HomeAssistant) -> None:
    """A load may be saved again with the entity it already manages."""
    entry = _load_site(_load("load1", HEATER))
    entry.add_to_hass(hass)

    result = await _reconfigure(hass, entry, "load1")
    result = await _next(hass, result, {"name": "Heater", "entity_id": HEATER, "tier_id": "tier1"})

    assert result["step_id"] == "action"


async def test_tier_and_load_validators_are_pure() -> None:
    """The validators raise an error key and field without Home Assistant."""
    from custom_components.load_shedder.config_flow_handler.validators.load import build_basics  # noqa: PLC0415
    from custom_components.load_shedder.config_flow_handler.validators.source import SourceInvalid  # noqa: PLC0415

    with pytest.raises(SourceInvalid) as err:
        build_basics(
            {"name": "x", "entity_id": HEATER, "tier_id": "gone"},
            tier_ids={"tier1"},
            used_entities=set(),
            next_order=lambda _tier_id: 1,
        )

    assert (err.value.key, err.value.field) == ("tier_missing", "tier_id")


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


# --- review round 1 ------------------------------------------------------------------------------------------------


def test_level_help_says_one_is_shed_first() -> None:
    """Level 1 is shed first (spec §5); the help text of both tier steps must say so."""
    import json  # noqa: PLC0415
    from pathlib import Path  # noqa: PLC0415

    path = Path(__file__).parents[1] / "custom_components" / DOMAIN / "translations" / "en.json"
    steps = json.loads(path.read_text())["config_subentries"]["tier"]["step"]

    for step in steps.values():
        assert "1 is shed first" in step["data_description"]["level"]
        assert "shed last" not in step["description"]
        assert "shed last" not in step["data_description"]["level"]


async def test_tier_preset_hidden_for_voltage_battery(hass: HomeAssistant) -> None:
    """A voltage-only battery gets no % preset field."""
    entry = _site(soc=False)
    entry.add_to_hass(hass)
    entry2 = _site(entry_id="site2")
    entry2.add_to_hass(hass)

    volts = await _begin(hass, entry, SUBENTRY_TIER)
    percent = await _begin(hass, entry2, SUBENTRY_TIER)

    assert "preset" not in _section_fields(volts, "battery_band")
    assert "preset" in _section_fields(percent, "battery_band")


async def test_tier_preset_refused_for_voltage_band() -> None:
    """The validator refuses a % preset when the band is in volts, and still takes typed volts."""
    from custom_components.load_shedder.config_flow_handler.validators.source import SourceInvalid  # noqa: PLC0415
    from custom_components.load_shedder.config_flow_handler.validators.tier import build_tier  # noqa: PLC0415

    def build(band: dict[str, Any]) -> dict[str, Any]:
        return build_tier(
            {"name": "T", "level": 1, "allowed_sources": ["battery"], "battery_band": band},
            taken_levels=[],
            allowed_choices={"battery"},
            has_battery=True,
            has_solar=False,
            band_unit="V",
        )

    with pytest.raises(SourceInvalid) as err:
        build({"preset": "balanced"})
    assert (err.value.key, err.value.field) == ("preset_needs_percent", "battery_band")
    assert build({"preset": "none", "shed_below": 48, "restore_above": 51})["shed_below"] == 48


async def test_tier_aborts_without_any_source(hass: HomeAssistant) -> None:
    """A site with no grid, generator or battery cannot have a tier."""
    entry = _site(battery=False, solar=True)
    entry.add_to_hass(hass)
    bare = MockConfigEntry(
        domain=DOMAIN,
        title="Bare",
        data={CONF_NAME: "Bare"},
        entry_id="bare",
        subentries_data=[_sub("sol1", SUBENTRY_SOURCE, "Roof", {"kind": "solar", "solar_entities": ["sensor.pv"]})],
    )
    bare.add_to_hass(hass)

    result = await _begin(hass, bare, SUBENTRY_TIER)

    assert result["type"] is FlowResultType.ABORT
    assert result["reason"] == "no_sources"
    assert (await _begin(hass, entry, SUBENTRY_TIER))["type"] is FlowResultType.FORM


async def test_load_reconfigure_resuggests_from_new_entity_device(hass: HomeAssistant) -> None:
    """Changing the target re-suggests power and related entities from the new device; the same target keeps its own."""
    entry = _load_site(
        _load("load1", HEATER, power_entity="sensor.heater_w", related_entities=["sensor.t"]),
    )
    entry.add_to_hass(hass)
    hardware = MockConfigEntry(domain="test", entry_id="hw")
    hardware.add_to_hass(hass)
    device = dr.async_get(hass).async_get_or_create(config_entry_id="hw", identifiers={("test", "pump")})
    registry = er.async_get(hass)
    for domain, uid, device_class in (("switch", "pump", None), ("sensor", "pump_power", "power")):
        registry.async_get_or_create(
            domain,
            "test",
            uid,
            suggested_object_id=uid,
            device_id=device.id,
            config_entry=hardware,
            original_device_class=device_class,
        )

    result = await _reconfigure(hass, entry, "load1")
    result = await _next(hass, result, {"name": "Pump", "entity_id": "switch.pump", "tier_id": "tier1"})
    result = await _next(hass, result, {"kind": "turn_off"})
    fields = _fields(result["data_schema"])
    assert fields["power_entity"].description == {"suggested_value": "sensor.pump_power"}
    assert fields["related_entities"].description == {"suggested_value": ["sensor.pump_power"]}

    again = await _reconfigure(hass, entry, "load1")
    again = await _next(hass, again, {"name": "Heater", "entity_id": HEATER, "tier_id": "tier1"})
    again = await _next(hass, again, {"kind": "turn_off"})
    kept = _fields(again["data_schema"])
    assert kept["power_entity"].description == {"suggested_value": "sensor.heater_w"}
    assert kept["related_entities"].description == {"suggested_value": ["sensor.t"]}


async def test_load_reconfigure_new_tier_gets_next_order(hass: HomeAssistant) -> None:
    """Moving a load to another tier without changing its order puts it last there; an edited order is kept."""
    entry = _load_site(
        _tier("tier2", level=2, name="Essentials"),
        _load("load1", HEATER, order=3),
        _load("load2", "switch.b", order=5, tier_id="tier2"),
    )
    entry.add_to_hass(hass)

    async def move(order: int) -> None:
        result = await _reconfigure(hass, entry, "load1")
        result = await _next(hass, result, {"name": "Heater", "entity_id": HEATER, "tier_id": "tier2", "order": order})
        result = await _next(hass, result, {"kind": "turn_off"})
        await _next(hass, result, {"rated_w": 100})

    await move(3)
    assert entry.subentries["load1"].data["order"] == 6
    assert entry.subentries["load1"].data["tier_id"] == "tier2"
    await move(6)  # same tier now: order stays
    assert entry.subentries["load1"].data["order"] == 6
