"""Tests for adding a power source: menu, one pre-filled form, optional small steps, check screen."""

from datetime import timedelta
from types import MappingProxyType
from typing import Any
from unittest.mock import AsyncMock, patch

import pytest
from pytest_homeassistant.common import MockConfigEntry

from custom_components.load_shedder.config_flow_handler import live
from custom_components.load_shedder.const import DOMAIN, SUBENTRY_SOURCE
from custom_components.load_shedder.data import parse_entry
from homeassistant.config_entries import ConfigSubentry, ConfigSubentryData
from homeassistant.const import CONF_NAME
from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import FlowResultType
from homeassistant.util import dt as dt_util

GEN_POWER = "sensor.generator_power"
GRID_POWER = "sensor.grid_power"
CAP_90 = {"max_current_a": 25, "target_pct": 90, "profile": "strict", "inverter_enforced": False}


def _power(hass: HomeAssistant, entity_id: str, value: str, name: str | None = None, unit: str = "W") -> None:
    attributes = {"unit_of_measurement": unit, "device_class": "power"}
    if name:
        attributes["friendly_name"] = name
    hass.states.async_set(entity_id, value, attributes)


async def _menu(hass: HomeAssistant, entry: MockConfigEntry) -> dict[str, Any]:
    return await hass.config_entries.subentries.async_init(
        (entry.entry_id, SUBENTRY_SOURCE), context={"source": "user"}
    )


async def _pick(hass: HomeAssistant, entry: MockConfigEntry, kind: str) -> dict[str, Any]:
    result = await _menu(hass, entry)
    return await hass.config_entries.subentries.async_configure(result["flow_id"], {"next_step_id": f"add_{kind}"})


async def _next(hass: HomeAssistant, result: dict[str, Any], user_input: dict[str, Any]) -> dict[str, Any]:
    return await hass.config_entries.subentries.async_configure(result["flow_id"], user_input)


def _only(entry: MockConfigEntry, kind: str) -> Any:
    (subentry,) = (s for s in entry.get_subentries_of_type(SUBENTRY_SOURCE) if s.data["kind"] == kind)
    return subentry


def _field(result: dict[str, Any], name: str) -> Any:
    return next(key for key in result["data_schema"].schema if key == name)


async def test_menu_lists_kinds(hass: HomeAssistant, init_integration: MockConfigEntry) -> None:
    """The first step is a menu of the four kinds."""
    result = await _menu(hass, init_integration)

    assert result["type"] is FlowResultType.MENU
    assert result["step_id"] == "user"
    assert result["menu_options"] == ["add_grid", "add_generator", "add_battery", "add_solar"]


async def test_menu_hides_battery_when_present(hass: HomeAssistant) -> None:
    """A site with a battery is not offered a second one."""
    entry = MockConfigEntry(
        domain=DOMAIN,
        title="Home",
        data={CONF_NAME: "Home"},
        subentries_data=[
            ConfigSubentryData(
                subentry_id="bat1",
                subentry_type=SUBENTRY_SOURCE,
                title="Pack",
                unique_id=None,
                data={"kind": "battery", "name": "Pack", "battery": {"soc_entity": "sensor.soc", "power_sign": 1}},
            )
        ],
    )
    entry.add_to_hass(hass)

    result = await _menu(hass, entry)

    assert result["menu_options"] == ["add_grid", "add_generator", "add_solar"]


async def test_generator_watched_only_three_interactions(
    hass: HomeAssistant, init_integration: MockConfigEntry
) -> None:
    """Menu click, one pre-filled form, the check screen: a watched generator is saved."""
    _power(hass, GEN_POWER, "500", "Generator power")

    result = await _pick(hass, init_integration, "generator")

    assert result["step_id"] == "add_generator"
    assert _field(result, "sensors").description == {"suggested_value": [GEN_POWER]}
    assert _field(result, "name").description == {"suggested_value": "Generator"}
    assert "Generator power" in result["description_placeholders"]["found"]
    assert "500 W" in result["description_placeholders"]["found"]
    result = await _next(hass, result, {CONF_NAME: "Generator", "sensors": [GEN_POWER], "breaker_a": 25})
    assert result["step_id"] == "confirm"
    result = await _next(hass, result, {})

    assert result["type"] is FlowResultType.CREATE_ENTRY
    assert dict(_only(init_integration, "generator").data) == {
        "kind": "generator",
        "name": "Generator",
        "flow": {"entity_id": GEN_POWER, "role": "flow", "threshold": 50, "sign": 1, "max_age_s": 120},
        "cap": CAP_90,
        "generator": {"household_may_start": False},
    }
    source = parse_entry(init_integration).sources[_only(init_integration, "generator").subentry_id]
    assert source.cap is not None
    assert source.cap.max_current_a == 25


async def test_nothing_found_says_so(hass: HomeAssistant, init_integration: MockConfigEntry) -> None:
    """Without suggestions the form starts empty and the description says so."""
    result = await _pick(hass, init_integration, "generator")

    assert _field(result, "sensors").description is None
    assert "pick the sensors yourself" in result["description_placeholders"]["found"]


async def test_no_breaker_means_no_cap(hass: HomeAssistant, init_integration: MockConfigEntry) -> None:
    """An empty breaker size stores no cap."""
    _power(hass, GRID_POWER, "300")
    result = await _pick(hass, init_integration, "grid")
    result = await _next(hass, result, {CONF_NAME: "Mains", "sensors": [GRID_POWER]})
    await _next(hass, result, {})

    assert "cap" not in _only(init_integration, "grid").data


@pytest.mark.parametrize(
    ("output", "mode"),
    [
        ("switch.gen_start", "hold"),
        ("input_boolean.gen_start", "hold"),
        ("button.gen_start", "pulse"),
        ("script.gen", "pulse"),
    ],
)
async def test_generator_can_start_picks_the_mode(
    hass: HomeAssistant, init_integration: MockConfigEntry, output: str, mode: str
) -> None:
    """Switches hold, everything else pulses; household may start is stored."""
    _power(hass, GEN_POWER, "500")
    result = await _pick(hass, init_integration, "generator")

    result = await _next(hass, result, {CONF_NAME: "Genset", "sensors": [GEN_POWER], "can_start": True})
    assert result["step_id"] == "generator_control"
    result = await _next(hass, result, {"output_entity": output, "household_may_start": True})
    assert result["step_id"] == "confirm"
    await _next(hass, result, {})

    assert _only(init_integration, "generator").data["generator"] == {
        "output_entity": output,
        "output_mode": mode,
        "household_may_start": True,
    }


async def test_status_map_step_for_unknown_states(hass: HomeAssistant, init_integration: MockConfigEntry) -> None:
    """States no word matches get one select each; matched and identity states stay out of the map."""
    hass.states.async_set("select.gen_state", "Gen", {"options": ["Gen", "Util", "off", "Running"]})
    result = await _pick(hass, init_integration, "generator")

    result = await _next(hass, result, {CONF_NAME: "Genset", "sensors": ["select.gen_state"]})

    assert result["step_id"] == "status_map"
    assert {str(key) for key in result["data_schema"].schema} == {"Gen", "Util"}
    result = await _next(hass, result, {"Gen": "running", "Util": "connected"})
    assert result["step_id"] == "confirm"
    await _next(hass, result, {})

    (evidence,) = _only(init_integration, "generator").data["evidence"]
    assert evidence["role"] == "status"
    assert evidence["state_map"] == {"Gen": "running", "Util": "connected", "Running": "running"}


async def test_confirm_reverse_flow_flips_sign(hass: HomeAssistant, init_integration: MockConfigEntry) -> None:
    """The check screen offers a reverse toggle for the flow sensor; saving takes it."""
    _power(hass, GRID_POWER, "-820")
    result = await _pick(hass, init_integration, "grid")
    result = await _next(hass, result, {CONF_NAME: "Mains", "sensors": [GRID_POWER]})

    assert result["step_id"] == "confirm"
    assert _field(result, "reverse_flow").default() is False
    assert "-820 W" in result["description_placeholders"]["sensors"]
    await _next(hass, result, {"reverse_flow": True})

    assert _only(init_integration, "grid").data["flow"]["sign"] == -1


async def test_confirm_slow_sensor_warns_once(hass: HomeAssistant, init_integration: MockConfigEntry) -> None:
    """A slow flow sensor under a strict cap shows the warning once on the check screen; the second submit saves."""
    _power(hass, GRID_POWER, "820")
    result = await _pick(hass, init_integration, "grid")
    result = await _next(hass, result, {CONF_NAME: "Mains", "sensors": [GRID_POWER], "breaker_a": 32})
    now = dt_util.utcnow()
    times = [now + timedelta(seconds=10 * index) for index in range(5)]

    with patch.object(live, "async_recent_update_times", AsyncMock(return_value=times)):
        warned = await _next(hass, result, {})
        assert warned["type"] is FlowResultType.FORM
        assert warned["step_id"] == "confirm"
        assert warned["errors"] == {"base": "slow_sensor"}
        assert warned["description_placeholders"]["interval_s"] == "10"
        assert warned["description_placeholders"]["warn_s"] == "5"
        accepted = await _next(hass, warned, {})

    assert accepted["type"] is FlowResultType.CREATE_ENTRY


async def test_no_slow_warning_without_a_cap(hass: HomeAssistant, init_integration: MockConfigEntry) -> None:
    """No cap, no warning."""
    _power(hass, GRID_POWER, "820")
    result = await _pick(hass, init_integration, "grid")
    result = await _next(hass, result, {CONF_NAME: "Mains", "sensors": [GRID_POWER]})
    times = [dt_util.utcnow() + timedelta(seconds=10 * index) for index in range(5)]

    with patch.object(live, "async_recent_update_times", AsyncMock(return_value=times)):
        done = await _next(hass, result, {})

    assert done["type"] is FlowResultType.CREATE_ENTRY


async def test_battery_add(hass: HomeAssistant, init_integration: MockConfigEntry) -> None:
    """A battery from a charge and a power sensor, with the power sign reversible on the check screen."""
    hass.states.async_set("sensor.soc", "64", {"unit_of_measurement": "%", "device_class": "battery"})
    _power(hass, "sensor.batt_power", "-300")
    result = await _pick(hass, init_integration, "battery")
    assert _field(result, "name").description == {"suggested_value": "Battery"}

    result = await _next(hass, result, {CONF_NAME: "Battery", "sensors": ["sensor.soc", "sensor.batt_power"]})

    assert result["step_id"] == "confirm"
    assert "64 %" in result["description_placeholders"]["sensors"]
    result = await _next(hass, result, {"reverse_battery_power": True})
    assert result["type"] is FlowResultType.CREATE_ENTRY
    battery = parse_entry(init_integration).sources[_only(init_integration, "battery").subentry_id].battery
    assert battery is not None
    assert battery.soc_entity == "sensor.soc"
    assert battery.power_entity == "sensor.batt_power"
    assert battery.power_sign == -1
    assert battery.voltage_entity is None


async def test_solar_add(hass: HomeAssistant, init_integration: MockConfigEntry) -> None:
    """Solar stores its power sensors."""
    _power(hass, "sensor.pv1", "1.2", unit="kW")
    _power(hass, "sensor.pv2", "300")
    result = await _pick(hass, init_integration, "solar")

    result = await _next(hass, result, {CONF_NAME: "Roof", "sensors": ["sensor.pv1", "sensor.pv2"]})
    assert "1.2 kW" not in result["description_placeholders"]["sensors"]
    assert "1200 W" in result["description_placeholders"]["sensors"]
    await _next(hass, result, {})

    assert _only(init_integration, "solar").data["solar_entities"] == ["sensor.pv1", "sensor.pv2"]


async def test_battery_exists_abort_race(hass: HomeAssistant, init_integration: MockConfigEntry) -> None:
    """A battery added while the menu is open aborts the battery step."""
    result = await _menu(hass, init_integration)
    hass.config_entries.async_add_subentry(
        init_integration,
        ConfigSubentry(
            data=MappingProxyType({"kind": "battery", "name": "Pack", "battery": {"soc_entity": "sensor.soc"}}),
            subentry_type=SUBENTRY_SOURCE,
            title="Pack",
            unique_id=None,
        ),
    )

    result = await _next(hass, result, {"next_step_id": "add_battery"})

    assert result["type"] is FlowResultType.ABORT
    assert result["reason"] == "battery_exists"


async def test_sensor_errors_name_the_sensor(hass: HomeAssistant, init_integration: MockConfigEntry) -> None:
    """An unusable sensor stays on the form, and the error names it by its friendly name."""
    hass.states.async_set("sensor.mystery", "5", {"friendly_name": "Mystery thing"})
    result = await _pick(hass, init_integration, "grid")

    bad = await _next(hass, result, {CONF_NAME: "Mains", "sensors": ["sensor.mystery"]})

    assert bad["step_id"] == "add_grid"
    assert bad["errors"] == {"sensors": "sensor_unusable"}
    assert bad["description_placeholders"]["sensor"] == "Mystery thing"
    clean = await _next(hass, result, {CONF_NAME: "Mains", "sensors": []})
    assert clean["errors"] == {"sensors": "evidence_required"}
    assert clean["description_placeholders"]["sensor"] == "-"


async def test_two_power_sensors_are_role_taken(hass: HomeAssistant, init_integration: MockConfigEntry) -> None:
    """Two power sensors want the same role."""
    _power(hass, "sensor.p1", "1")
    _power(hass, "sensor.p2", "2", "Second")
    result = await _pick(hass, init_integration, "grid")

    bad = await _next(hass, result, {CONF_NAME: "Mains", "sensors": ["sensor.p1", "sensor.p2"]})

    assert bad["errors"] == {"sensors": "role_taken"}
    assert bad["description_placeholders"]["sensor"] in ("sensor.p1", "Second")


async def test_name_required(hass: HomeAssistant, init_integration: MockConfigEntry) -> None:
    """A blank name stays on the form."""
    _power(hass, GRID_POWER, "1")
    result = await _pick(hass, init_integration, "grid")

    bad = await _next(hass, result, {CONF_NAME: "  ", "sensors": [GRID_POWER]})

    assert bad["errors"] == {CONF_NAME: "name_required"}


async def test_name_gets_number_when_taken(hass: HomeAssistant, init_integration: MockConfigEntry) -> None:
    """A second source of a kind is named "Generator 2"."""
    hass.config_entries.async_add_subentry(
        init_integration,
        ConfigSubentry(
            data=MappingProxyType({"kind": "generator", "name": "Generator", "flow": {}}),
            subentry_type=SUBENTRY_SOURCE,
            title="Generator",
            unique_id=None,
        ),
    )

    result = await _pick(hass, init_integration, "generator")

    assert _field(result, "name").description == {"suggested_value": "Generator 2"}
