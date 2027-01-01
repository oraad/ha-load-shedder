"""Tests for editing a power source: the Edit menu, each page, and Save (the only step that writes)."""

from datetime import datetime, timedelta
from typing import Any
from unittest.mock import AsyncMock, patch

import probatio
import pytest
from pytest_homeassistant.common import MockConfigEntry

from custom_components.load_shedder.config_flow_handler import live
from custom_components.load_shedder.config_flow_handler.schemas.source import advanced_current, generator_current
from custom_components.load_shedder.config_flow_handler.validators.source import SourceInvalid, build_mapped
from custom_components.load_shedder.const import DOMAIN, SUBENTRY_INPUT_GROUP, SUBENTRY_SOURCE
from custom_components.load_shedder.data import parse_entry
from homeassistant.config_entries import ConfigSubentryData
from homeassistant.const import CONF_NAME
from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import FlowResultType
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers import selector
from homeassistant.util import dt as dt_util

GRID_POWER = "sensor.grid_power"
GEN_POWER = "sensor.gen_power"
MAINS = "binary_sensor.mains"
LINE_V = "sensor.line_v"
AC_V = "sensor.ac_in_v"
STATUS = "sensor.ac_status"
HINT = "sensor.hint"
PRESENT = {"entity_id": AC_V, "role": "line_live", "threshold": 115, "max_age_s": 120}


def _sub(sid: str, kind: str, name: str | None = None, **data: Any) -> ConfigSubentryData:
    name = name or kind.title()
    return ConfigSubentryData(
        subentry_id=sid,
        subentry_type=SUBENTRY_SOURCE,
        title=name,
        unique_id=None,
        data={"kind": kind, "name": name, **data},
    )


def _group(gid: str = "group9", members: tuple[str, ...] = ("grid1", "gen1"), **data: Any) -> ConfigSubentryData:
    return ConfigSubentryData(
        subentry_id=gid,
        subentry_type=SUBENTRY_INPUT_GROUP,
        title="Input",
        unique_id=None,
        data={"name": "Input", "members": list(members), "mode": "manual", "input_present": dict(PRESENT), **data},
    )


def _site(hass: HomeAssistant, *subentries: ConfigSubentryData, **options: Any) -> MockConfigEntry:
    entry = MockConfigEntry(
        domain=DOMAIN, title="Home", data={CONF_NAME: "Home"}, subentries_data=list(subentries), options=options
    )
    entry.add_to_hass(hass)
    hass.states.async_set(GRID_POWER, "500", {"unit_of_measurement": "W", "device_class": "power"})
    hass.states.async_set(GEN_POWER, "0", {"unit_of_measurement": "W", "device_class": "power"})
    hass.states.async_set(MAINS, "on")
    hass.states.async_set(AC_V, "230", {"unit_of_measurement": "V", "device_class": "voltage"})
    hass.states.async_set(LINE_V, "229", {"unit_of_measurement": "V", "device_class": "voltage"})
    return entry


def _grid(sid: str = "grid1", **data: Any) -> ConfigSubentryData:
    base: dict[str, Any] = {
        "flow": {"entity_id": GRID_POWER, "role": "flow", "threshold": 75, "sign": -1, "max_age_s": 90},
        "evidence": [{"entity_id": MAINS, "role": "line_live", "on_states": ["on"], "max_age_s": 120}],
    }
    return _sub(sid, "grid", "Grid", **{**base, **data})


async def _open(hass: HomeAssistant, entry: MockConfigEntry, sid: str = "grid1") -> dict[str, Any]:
    return await hass.config_entries.subentries.async_init(
        (entry.entry_id, entry.subentries[sid].subentry_type),
        context={"source": "reconfigure", "subentry_id": sid},
    )


async def _next(hass: HomeAssistant, result: dict[str, Any], user_input: dict[str, Any]) -> dict[str, Any]:
    return await hass.config_entries.subentries.async_configure(result["flow_id"], user_input)


async def _page(hass: HomeAssistant, menu: dict[str, Any], page: str) -> dict[str, Any]:
    assert menu["type"] is FlowResultType.MENU, menu
    return await _next(hass, menu, {"next_step_id": page})


async def _form(hass: HomeAssistant, entry: MockConfigEntry, page: str, sid: str = "grid1") -> dict[str, Any]:
    return await _page(hass, await _open(hass, entry, sid), page)


async def _save(hass: HomeAssistant, menu: dict[str, Any], reverse: dict[str, Any] | None = None) -> dict[str, Any]:
    check = await _page(hass, menu, "save")
    assert check["step_id"] == "confirm_reconfigure", check
    return await _next(hass, check, reverse or {})


def _field(result: dict[str, Any], name: str) -> Any:
    return next(key for key in result["data_schema"].schema if key == name)


def _section_fields(result: dict[str, Any], name: str) -> dict[str, Any]:
    schema = result["data_schema"].schema
    return {str(key): key for key in schema[_field(result, name)].schema.schema}


def _section_selectors(result: dict[str, Any], name: str) -> dict[str, Any]:
    schema = result["data_schema"].schema
    return {str(key): value for key, value in schema[_field(result, name)].schema.schema.items()}


def _names(result: dict[str, Any]) -> list[str]:
    return [str(key) for key in result["data_schema"].schema]


def _stored(entry: MockConfigEntry, sid: str = "grid1") -> dict[str, Any]:
    return dict(entry.subentries[sid].data)


def _snapshot(entry: MockConfigEntry) -> dict[str, Any]:
    return {sid: (sub.subentry_type, sub.title, dict(sub.data)) for sid, sub in entry.subentries.items()}


# --- the menu and its guarantees ------------------------------------------------------------------------------------


@pytest.mark.parametrize(
    ("data", "pages"),
    [
        (_grid()["data"], ["edit_sensors", "edit_shared_input", "edit_limit", "edit_advanced", "save"]),
        (
            _sub("grid1", "generator", flow={"entity_id": GEN_POWER, "role": "flow", "threshold": 50, "sign": 1})[
                "data"
            ],
            ["edit_sensors", "edit_shared_input", "edit_limit", "edit_generator", "edit_advanced", "save"],
        ),
        (
            {"kind": "battery", "name": "Pack", "battery": {"soc_entity": "sensor.soc", "power_sign": 1}},
            [
                "edit_sensors",
                "edit_advanced",
                "save",
            ],
        ),
        ({"kind": "solar", "name": "PV", "solar_entities": [GEN_POWER]}, ["edit_sensors", "save"]),
    ],
    ids=["grid", "generator", "battery", "solar"],
)
async def test_edit_menu_entries_by_kind(hass: HomeAssistant, data: dict[str, Any], pages: list[str]) -> None:
    """The Edit menu offers the pages that apply to the kind of source, and Save last."""
    entry = _site(
        hass,
        ConfigSubentryData(
            subentry_id="grid1", subentry_type=SUBENTRY_SOURCE, title=data["name"], unique_id=None, data=data
        ),
    )

    menu = await _open(hass, entry)

    assert menu["type"] is FlowResultType.MENU
    assert menu["step_id"] == "reconfigure"
    assert menu["menu_options"] == pages


async def test_edit_unchanged_old_shapes_byte_identical(hass: HomeAssistant) -> None:
    """Old stored shapes survive an unchanged edit: a threshold-less flow, a power sensor as line-live, a numeric status."""
    hass.states.async_set("sensor.line_w", "30", {"unit_of_measurement": "W", "device_class": "power"})
    hass.states.async_set("sensor.status_n", "1", {"state_class": "measurement"})
    data = {
        "kind": "grid",
        "name": "Grid",
        "flow": {"entity_id": GRID_POWER, "role": "flow", "sign": -1, "max_age_s": 120},
        "evidence": [
            {"entity_id": "sensor.line_w", "role": "line_live", "threshold": 10, "max_age_s": 60},
            {"entity_id": "sensor.status_n", "role": "status", "state_map": {"1": "connected"}, "max_age_s": 120},
            {"entity_id": HINT, "role": "hint", "state_map": {"a": "off"}},
        ],
        "voltage": {
            "voltage_entity": LINE_V,
            "current_entity": "sensor.amps",
            "nominal_v": 230,
            "min_v": 190.0,
            "pf_estimate": 0.9,
        },
        "cap": {"max_current_a": 32, "target_pct": 80, "profile": "strict", "inverter_enforced": False},
    }
    entry = _site(
        hass,
        ConfigSubentryData(subentry_id="grid1", subentry_type=SUBENTRY_SOURCE, title="Grid", unique_id=None, data=data),
    )
    before = _stored(entry)

    form = await _form(hass, entry, "edit_sensors")
    sensors = _field(form, "sensors").description["suggested_value"]
    menu = await _next(hass, form, {CONF_NAME: "Grid", "sensors": sensors})
    done = await _save(hass, menu)

    assert done["type"] is FlowResultType.ABORT
    assert done["reason"] == "reconfigure_successful"
    assert _stored(entry) == before


async def test_edit_close_writes_nothing(hass: HomeAssistant) -> None:
    """Edits stay in the flow until Save: closing the dialog leaves the stored source untouched."""
    entry = _site(hass, _grid())
    before = _snapshot(entry)
    form = await _form(hass, entry, "edit_sensors")
    sensors = _field(form, "sensors").description["suggested_value"]
    menu = await _next(hass, form, {CONF_NAME: "Renamed", "sensors": sensors})
    assert menu["type"] is FlowResultType.MENU

    hass.config_entries.subentries.async_abort(menu["flow_id"])

    assert _snapshot(entry) == before


async def test_edit_save_updates_subentry(hass: HomeAssistant) -> None:
    """Name and sensors then Breaker limit then Save writes both, in place, and drops a link to a group that is gone."""
    entry = _site(hass, _grid(group_id="gone", cap={"max_current_a": 32, "target_pct": 80, "profile": "strict"}))

    form = await _form(hass, entry, "edit_sensors")
    assert "kind" not in _names(form)
    assert _field(form, CONF_NAME).description == {"suggested_value": "Grid"}
    assert _field(form, "sensors").description == {"suggested_value": [GRID_POWER, MAINS]}
    menu = await _next(hass, form, {CONF_NAME: "Main grid", "sensors": [GRID_POWER, MAINS]})
    limit = await _page(hass, menu, "edit_limit")
    assert _field(limit, "max_current_a").description == {"suggested_value": 32}
    menu = await _next(hass, limit, {"max_current_a": 40, "target_pct": 80})
    assert _stored(entry)["cap"]["max_current_a"] == 32  # nothing written yet
    done = await _save(hass, menu)

    assert done["reason"] == "reconfigure_successful"
    stored = entry.subentries["grid1"]
    assert stored.title == "Main grid"
    assert stored.data["name"] == "Main grid"
    assert stored.data["kind"] == "grid"
    assert "group_id" not in stored.data
    assert stored.data["cap"]["max_current_a"] == 40
    assert stored.data["flow"]["threshold"] == 75


async def test_edit_battery_not_blocked_by_one_battery_rule(hass: HomeAssistant) -> None:
    """Editing the only battery is not refused by the one-battery rule, and its stored settings survive a sensor edit."""
    bat = {
        "kind": "battery",
        "name": "Battery",
        "battery": {"soc_entity": "sensor.soc", "power_sign": 1, "capacity_kwh": 10},
    }
    entry = _site(
        hass,
        ConfigSubentryData(
            subentry_id="bat1", subentry_type=SUBENTRY_SOURCE, title="Battery", unique_id=None, data=bat
        ),
    )
    hass.states.async_set("sensor.soc", "50", {"unit_of_measurement": "%", "device_class": "battery"})
    hass.states.async_set("sensor.soc2", "60", {"unit_of_measurement": "%", "device_class": "battery"})

    form = await _form(hass, entry, "edit_sensors", "bat1")
    assert _field(form, "sensors").description == {"suggested_value": ["sensor.soc"]}
    menu = await _next(hass, form, {CONF_NAME: "Battery", "sensors": ["sensor.soc2"]})
    done = await _save(hass, menu)

    assert done["reason"] == "reconfigure_successful"
    assert _stored(entry, "bat1")["battery"] == {"soc_entity": "sensor.soc2", "power_sign": 1, "capacity_kwh": 10}


async def test_edit_sensors_validates(hass: HomeAssistant) -> None:
    """A blank name, no sensor at all and an unusable sensor are refused on the sensors page."""
    entry = _site(hass, _grid())
    hass.states.async_set("sensor.mystery", "7", {"friendly_name": "Mystery"})
    form = await _form(hass, entry, "edit_sensors")

    blank = await _next(hass, form, {CONF_NAME: "  ", "sensors": [GRID_POWER]})
    empty = await _next(hass, form, {CONF_NAME: "Grid", "sensors": []})
    unusable = await _next(hass, form, {CONF_NAME: "Grid", "sensors": [GRID_POWER, "sensor.mystery"]})

    assert blank["errors"] == {CONF_NAME: "name_required"}
    assert empty["errors"] == {"sensors": "evidence_required"}
    assert unusable["errors"] == {"sensors": "sensor_unusable"}
    assert unusable["description_placeholders"]["sensor"] == "Mystery"


async def test_edit_sensors_new_sensor_is_inferred_and_removed_one_loses_its_role(hass: HomeAssistant) -> None:
    """A newly added sensor gets inferred defaults; dropping a sensor drops its role."""
    entry = _site(hass, _grid())
    form = await _form(hass, entry, "edit_sensors")

    menu = await _next(hass, form, {CONF_NAME: "Grid", "sensors": [GRID_POWER, LINE_V]})
    await _save(hass, menu)

    data = _stored(entry)
    assert data["evidence"] == [{"entity_id": LINE_V, "role": "line_live", "threshold": 115.0, "max_age_s": 120}]
    assert data["voltage"]["voltage_entity"] == LINE_V
    assert data["flow"]["threshold"] == 75


async def test_edit_sensors_unknown_status_states_go_to_the_states_page(hass: HomeAssistant) -> None:
    """A new status sensor with states nobody recognised leads to the per-state page before the menu."""
    entry = _site(hass, _grid())
    hass.states.async_set(STATUS, "weird", {"options": ["weird", "grid"]})
    form = await _form(hass, entry, "edit_sensors")

    states = await _next(hass, form, {CONF_NAME: "Grid", "sensors": [GRID_POWER, MAINS, STATUS]})

    assert states["step_id"] == "edit_states"
    assert set(_section_fields(states, "status")) == {"weird", "grid"}


# --- breaker limit ---------------------------------------------------------------------------------------------------


async def test_edit_limit_sets_and_clears_cap(hass: HomeAssistant) -> None:
    """The cap is set from the limit page and removed again when every limit is emptied."""
    entry = _site(hass, _grid())
    form = await _form(hass, entry, "edit_limit")
    menu = await _next(hass, form, {"max_current_a": 25, "target_pct": 85})
    await _save(hass, menu)
    assert _stored(entry)["cap"] == {
        "max_current_a": 25,
        "target_pct": 85,
        "profile": "strict",
        "inverter_enforced": False,
    }

    form = await _form(hass, entry, "edit_limit")
    assert _field(form, "max_current_a").description == {"suggested_value": 25}
    menu = await _next(hass, form, {"target_pct": 85})
    await _save(hass, menu)

    assert "cap" not in _stored(entry)


async def test_edit_limit_cap_needs_a_limit(hass: HomeAssistant) -> None:
    """Setting anything but a limit, with no current or power limit, is refused."""
    entry = _site(hass, _grid())
    form = await _form(hass, entry, "edit_limit")

    bad = await _next(hass, form, {"target_pct": 70})
    enforced = await _next(hass, form, {"inverter_enforced": True})
    power = await _next(hass, form, {"max_power_w": 6000})

    assert bad["errors"] == {"max_current_a": "cap_required"}
    assert enforced["errors"] == {"max_current_a": "cap_required"}
    assert power["type"] is FlowResultType.MENU


@pytest.mark.parametrize(
    "cap",
    [
        {"profile": "tolerant"},
        {"profile": "tolerant", "tolerant_over_pct": 10},
        {"profile": "tolerant", "tolerant_duration_s": 30},
    ],
)
async def test_edit_limit_tolerant_cap_needs_both_allowances(hass: HomeAssistant, cap: dict[str, Any]) -> None:
    """A tolerant cap needs both the over-limit percentage and the duration, with no pre-filled defaults."""
    entry = _site(hass, _grid())
    form = await _form(hass, entry, "edit_limit")
    for field in ("tolerant_over_pct", "tolerant_duration_s"):
        assert _field(form, field).default is probatio.UNDEFINED

    bad = await _next(hass, form, {"max_current_a": 32, **cap})

    assert bad["errors"] == {"tolerant_over_pct": "tolerant_incomplete"}


async def test_edit_limit_inverter_limit_entity_allows_number_and_sensor(hass: HomeAssistant) -> None:
    """The inverter limit may be a number or a sensor entity."""
    entry = _site(hass, _grid())

    form = await _form(hass, entry, "edit_limit")

    assert form["data_schema"].schema[_field(form, "inverter_limit_entity")].config["domain"] == ["number", "sensor"]


async def _slow(hass: HomeAssistant, cap: dict[str, Any], times: list[datetime]) -> list[dict[str, Any]]:
    entry = _site(hass, _grid())
    form = await _form(hass, entry, "edit_limit")
    with patch.object(live, "async_recent_update_times", AsyncMock(return_value=times)):
        first = await _next(hass, form, cap)
        second = await _next(hass, first, cap) if first["type"] is FlowResultType.FORM else first
    return [first, second]


async def test_edit_limit_slow_sensor_warns_once_under_a_strict_cap(hass: HomeAssistant) -> None:
    """The limit page warns once about a slow flow sensor under a strict cap; the second submit goes on."""
    slow = [dt_util.utcnow() + timedelta(seconds=10 * index) for index in range(5)]

    first, second = await _slow(hass, {"max_current_a": 32}, slow)

    assert first["step_id"] == "edit_limit"
    assert first["errors"] == {"base": "slow_sensor"}
    assert first["description_placeholders"]["interval_s"] == "10"
    assert second["type"] is FlowResultType.MENU


async def test_edit_limit_slow_sensor_exempt_when_inverter_enforces(hass: HomeAssistant) -> None:
    """No slow-sensor warning when the inverter enforces the limit."""
    slow = [dt_util.utcnow() + timedelta(seconds=10 * index) for index in range(5)]

    first, _ = await _slow(hass, {"max_current_a": 32, "inverter_enforced": True}, slow)

    assert first["type"] is FlowResultType.MENU


@pytest.mark.parametrize("kind", ["tolerant", "fast", "unknown", "no_cap"])
async def test_edit_limit_slow_sensor_no_warning_cases(hass: HomeAssistant, kind: str) -> None:
    """No warning for a tolerant cap, a fast sensor, an unknown interval or a source without a cap."""
    now = dt_util.utcnow()
    slow = [now + timedelta(seconds=10 * index) for index in range(5)]
    fast = [now + timedelta(seconds=index) for index in range(5)]
    strict = {"max_current_a": 32}
    tolerant = {**strict, "profile": "tolerant", "tolerant_over_pct": 10, "tolerant_duration_s": 30}
    cap, times = {
        "tolerant": (tolerant, slow),
        "fast": (strict, fast),
        "unknown": (strict, []),
        "no_cap": ({}, slow),
    }[kind]

    first, _ = await _slow(hass, cap, times)

    assert first["type"] is FlowResultType.MENU


# --- generator control -----------------------------------------------------------------------------------------------


def _generator(sid: str = "gen1", **data: Any) -> ConfigSubentryData:
    base = {"evidence": [{"entity_id": MAINS, "role": "line_live", "on_states": ["on"], "max_age_s": 120}]}
    return _sub(sid, "generator", "Generator", **{**base, **data})


_GEN_EMPTY: dict[str, Any] = {
    "output": {},
    "starting": {},
    "start_conditions": {},
    "stop_conditions": {},
    "quiet_hours": {},
    "timings": {},
}


async def test_edit_generator_conditions_round_trip(hass: HomeAssistant) -> None:
    """The generator page pre-fills from stored data (durations as dicts) and saves it back unchanged."""
    generator = {
        "output_entity": "switch.gen",
        "output_mode": "hold",
        "warmup_s": 90,
        "max_run_s": 7200,
        "quiet_start": "22:00:00",
        "start_soc_below": 30,
        "household_may_start": True,
    }
    entry = _site(hass, _generator(generator=generator))

    form = await _form(hass, entry, "edit_generator", "gen1")

    assert _section_fields(form, "starting")["warmup_s"].default() == {"hours": 0, "minutes": 1, "seconds": 30}
    assert _section_fields(form, "timings")["max_run_s"].description == {
        "suggested_value": {"hours": 2, "minutes": 0, "seconds": 0}
    }
    assert _section_fields(form, "quiet_hours")["quiet_start"].description == {"suggested_value": "22:00:00"}
    assert _section_fields(form, "output")["output_entity"].description == {"suggested_value": "switch.gen"}
    values = {
        "output": {"output_entity": "switch.gen", "output_mode": "hold"},
        "starting": {"warmup_s": {"hours": 0, "minutes": 1, "seconds": 30}},
        "start_conditions": {"start_soc_below": 30},
        "stop_conditions": {},
        "quiet_hours": {"quiet_start": "22:00:00"},
        "timings": {"max_run_s": {"hours": 2, "minutes": 0, "seconds": 0}},
        "household_may_start": True,
    }
    menu = await _next(hass, form, values)
    await _save(hass, menu)

    stored = _stored(entry, "gen1")["generator"]
    assert stored["output_entity"] == "switch.gen"
    assert stored["warmup_s"] == 90
    assert stored["max_run_s"] == 7200
    assert stored["quiet_start"] == "22:00:00"
    assert stored["start_soc_below"] == 30
    assert stored["household_may_start"] is True


async def test_edit_generator_unchanged_keeps_stored_data(hass: HomeAssistant) -> None:
    """Submitting the generator page as shown adds none of the default timings the form pre-fills."""
    entry = _site(hass, _generator(generator={"household_may_start": False, "min_run_s": 600}))
    before = _snapshot(entry)
    form = await _form(hass, entry, "edit_generator", "gen1")

    menu = await _next(hass, form, {**_GEN_EMPTY, "household_may_start": False})
    await _save(hass, menu)

    assert _snapshot(entry) == before


async def test_edit_generator_default_value_typed_on_a_stored_timing_is_kept(hass: HomeAssistant) -> None:
    """A stored timing set to the default value is a choice and stays stored."""
    entry = _site(hass, _generator(generator={"household_may_start": False, "min_run_s": 600}))
    form = await _form(hass, entry, "edit_generator", "gen1")

    timings = {"min_run_s": {"hours": 0, "minutes": 30, "seconds": 0}}
    menu = await _next(hass, form, {**_GEN_EMPTY, "timings": timings, "household_may_start": False})
    await _save(hass, menu)

    assert _stored(entry, "gen1")["generator"] == {"household_may_start": False, "min_run_s": 1800}


async def test_edit_generator_hold_needs_switch(hass: HomeAssistant) -> None:
    """Hold mode needs a switch or input boolean output; a script or button must pulse."""
    entry = _site(hass, _generator())
    form = await _form(hass, entry, "edit_generator", "gen1")

    for entity in ("script.start_gen", "button.start_gen", "input_button.start_gen"):
        bad = await _next(hass, form, {**_GEN_EMPTY, "output": {"output_entity": entity, "output_mode": "hold"}})
        assert bad["errors"] == {"output": "hold_needs_switch"}, entity
    pulse = await _next(
        hass, form, {**_GEN_EMPTY, "output": {"output_entity": "script.start_gen", "output_mode": "pulse"}}
    )
    again = await _form(hass, entry, "edit_generator", "gen1")
    switch = await _next(
        hass, again, {**_GEN_EMPTY, "output": {"output_entity": "switch.start_gen", "output_mode": "hold"}}
    )

    assert pulse["type"] is FlowResultType.MENU
    assert switch["type"] is FlowResultType.MENU


async def test_edit_generator_starting_state_map_is_checked(hass: HomeAssistant) -> None:
    """The starting sensor's state map may use only the engine's four values."""
    entry = _site(hass, _generator())
    form = await _form(hass, entry, "edit_generator", "gen1")

    bad = await _next(hass, form, {**_GEN_EMPTY, "starting": {"entity_id": "sensor.st", "state_map": {"a": "bogus"}}})
    not_a_dict = await _next(hass, form, {**_GEN_EMPTY, "starting": {"entity_id": "sensor.st", "state_map": ["a"]}})

    assert bad["errors"] == {"starting": "invalid_state_map"}
    assert not_a_dict["errors"] == {"starting": "invalid_state_map"}


def test_state_maps_allow_only_the_four_values() -> None:
    """Status and hint evidence keep their state maps; any other value is refused."""
    good = build_mapped({"entity_id": "sensor.st", "state_map": {"grid": "connected"}}, "status", "status")

    assert good == {"entity_id": "sensor.st", "role": "status", "state_map": {"grid": "connected"}}
    for bad in ({"on": "bogus"}, ["a"]):
        with pytest.raises(SourceInvalid) as err:
            build_mapped({"entity_id": "sensor.st", "state_map": bad}, "hint", "hint")
        assert (err.value.key, err.value.field) == ("invalid_state_map", "hint")


async def test_edit_generator_names_the_battery_unit(hass: HomeAssistant) -> None:
    """Battery thresholds are percent for a charge sensor and volts for a voltage-only battery."""
    percent = _site(hass, _generator())
    volts = _site(hass, _generator(), _sub("bat1", "battery", "Bank", battery={"voltage_entity": "sensor.bat_v"}))

    first = await _form(hass, percent, "edit_generator", "gen1")
    second = await _form(hass, volts, "edit_generator", "gen1")

    assert first["description_placeholders"]["battery_unit"] == "%"
    assert second["description_placeholders"]["battery_unit"] == "V"


async def test_edit_generator_stop_when_source_available_lists_other_sources(hass: HomeAssistant) -> None:
    """The stop-when-available choice lists the site's other grid and generator sources by name, not the source itself."""
    entry = _site(hass, _generator(), _sub("grid1", "grid", "Mains"))
    form = await _form(hass, entry, "edit_generator", "gen1")

    options = _section_selectors(form, "stop_conditions")["stop_when_source_available"].config["options"]
    menu = await _next(hass, form, {**_GEN_EMPTY, "stop_conditions": {"stop_when_source_available": "grid1"}})
    await _save(hass, menu)

    assert options == [{"value": "grid1", "label": "Mains"}]
    assert _stored(entry, "gen1")["generator"]["stop_when_source_available"] == "grid1"


# --- advanced ---------------------------------------------------------------------------------------------------------


async def test_edit_advanced_threshold_and_voltage(hass: HomeAssistant) -> None:
    """Advanced pre-fills the flow and voltage settings, and saves a changed threshold."""
    voltage = {"current_entity": "sensor.amps", "nominal_v": 230, "min_v": 195.5, "pf_estimate": 0.85}
    entry = _site(hass, _grid(voltage=voltage))
    sensors = await _form(hass, entry, "edit_sensors")
    assert _field(sensors, "sensors").description == {"suggested_value": [GRID_POWER, MAINS, "sensor.amps"]}

    form = await _form(hass, entry, "edit_advanced")

    assert _names(form) == ["flow", "line_live", "hint", "voltage"]
    flow = _section_fields(form, "flow")
    assert flow["threshold"].description == {"suggested_value": 75}
    assert flow["sign"].default() == "inverted"
    assert flow["max_age_s"].default() == 90
    assert _section_fields(form, "voltage")["nominal_v"].default() == 230
    assert "on_states" in _section_fields(form, "line_live")
    assert "threshold" not in _section_fields(form, "line_live")
    menu = await _next(
        hass,
        form,
        {
            "flow": {"threshold": 60, "sign": "inverted"},
            "line_live": {},
            "hint": {},
            "voltage": {"nominal_v": 230, "min_v": 195.5, "pf_estimate": 0.85},
        },
    )
    await _save(hass, menu)

    assert _stored(entry)["flow"] == {
        "entity_id": GRID_POWER,
        "role": "flow",
        "threshold": 60,
        "sign": -1,
        "max_age_s": 90,
    }
    assert _stored(entry)["voltage"] == voltage | {"nominal_v": 230}


async def test_edit_advanced_line_live_numeric_needs_threshold(hass: HomeAssistant) -> None:
    """A voltage sensor as line-live evidence shows a threshold, and clearing it is refused."""
    evidence = [{"entity_id": LINE_V, "role": "line_live", "threshold": 115.0, "max_age_s": 120}]
    entry = _site(hass, _grid(evidence=evidence))
    form = await _form(hass, entry, "edit_advanced")
    assert "threshold" in _section_fields(form, "line_live")
    assert "on_states" not in _section_fields(form, "line_live")

    bad = await _next(hass, form, {"flow": {}, "line_live": {}, "hint": {}, "voltage": {}})
    good = await _next(hass, form, {"flow": {}, "line_live": {"threshold": 180}, "hint": {}, "voltage": {}})

    assert bad["errors"] == {"line_live": "threshold_required"}
    assert good["type"] is FlowResultType.MENU


async def test_edit_advanced_measure_only_flow_keeps_no_threshold(hass: HomeAssistant) -> None:
    """A flow stored without a threshold (measure-only) is not given one by an unchanged advanced page."""
    flow = {"entity_id": GRID_POWER, "role": "flow", "sign": 1, "max_age_s": 120}
    entry = _site(hass, _grid(flow=flow))
    form = await _form(hass, entry, "edit_advanced")

    menu = await _next(hass, form, {"flow": {}, "line_live": {}, "hint": {}, "voltage": {}})
    await _save(hass, menu)

    assert _stored(entry)["flow"] == flow


async def test_edit_advanced_voltage_defaults_follow_site_nominal(hass: HomeAssistant) -> None:
    """The voltage section defaults to the site's nominal voltage, 85 % of it for the minimum, and PF 0.85."""
    entry = _site(hass, _grid(), nominal_v=120)

    form = await _form(hass, entry, "edit_advanced")

    fields = _section_fields(form, "voltage")
    assert fields["nominal_v"].default() == 120
    assert fields["min_v"].default() == 102
    assert fields["pf_estimate"].default() == 0.85


async def test_edit_advanced_min_v_follows_a_changed_nominal_voltage(hass: HomeAssistant) -> None:
    """Changing the nominal voltage while leaving the minimum at its default recomputes it (85 %)."""
    entry = _site(hass, _grid())
    form = await _form(hass, entry, "edit_advanced")

    menu = await _next(
        hass, form, {"flow": {}, "line_live": {}, "hint": {}, "voltage": {"nominal_v": 120, "min_v": 195.5}}
    )
    await _save(hass, menu)

    assert _stored(entry)["voltage"]["min_v"] == 102


async def test_edit_advanced_min_v_above_nominal_refused(hass: HomeAssistant) -> None:
    """A minimum voltage above the nominal voltage is refused."""
    entry = _site(hass, _grid())
    form = await _form(hass, entry, "edit_advanced")

    bad = await _next(
        hass, form, {"flow": {}, "line_live": {}, "hint": {}, "voltage": {"nominal_v": 230, "min_v": 240}}
    )

    assert bad["errors"] == {"voltage": "min_v_above_nominal"}


async def test_edit_advanced_battery(hass: HomeAssistant) -> None:
    """The battery's advanced page is flat: direction, capacity and the inverter limits."""
    bat = {"soc_entity": "sensor.soc", "power_sign": -1, "capacity_kwh": 10}
    entry = _site(hass, _sub("bat1", "battery", "Battery", battery=bat))
    form = await _form(hass, entry, "edit_advanced", "bat1")
    assert _names(form) == [
        "power_sign",
        "capacity_kwh",
        "inverter_limit_w",
        "inverter_limit_entity",
        "inverter_output_entity",
    ]
    assert _field(form, "power_sign").default() == "inverted"

    menu = await _next(hass, form, {"power_sign": "normal", "capacity_kwh": 12, "inverter_limit_w": 5000})
    await _save(hass, menu)

    assert _stored(entry, "bat1")["battery"] == {
        "soc_entity": "sensor.soc",
        "power_sign": 1,
        "capacity_kwh": 12,
        "inverter_limit_w": 5000,
    }


async def test_flow_battery_edit_keeps_limit_sensor(hass: HomeAssistant) -> None:
    """The battery page offers the limit sensor, edits it and keeps a stored one."""
    bat = {"soc_entity": "sensor.soc", "inverter_limit_entity": "sensor.lim"}
    entry = _site(hass, _sub("bat1", "battery", "Battery", battery=bat))
    form = await _form(hass, entry, "edit_advanced", "bat1")
    assert _field(form, "inverter_limit_entity").description == {"suggested_value": "sensor.lim"}
    menu = await _next(hass, form, {"power_sign": "normal", "inverter_limit_entity": "sensor.other"})
    await _save(hass, menu)
    assert _stored(entry, "bat1")["battery"]["inverter_limit_entity"] == "sensor.other"


async def test_edit_advanced_offers_no_status_age_and_keeps_a_stored_one(hass: HomeAssistant) -> None:
    """The advanced page has no status section; a stored status age is kept as it is, and the hint is set."""
    hass.states.async_set(STATUS, "grid", {"options": ["grid", "gen"]})
    evidence = [{"entity_id": STATUS, "role": "status", "state_map": {"grid": "connected"}, "max_age_s": 30}]
    entry = _site(hass, _grid(evidence=evidence))
    form = await _form(hass, entry, "edit_advanced")
    assert _names(form) == ["flow", "hint", "voltage"]

    states = await _next(hass, form, {"flow": {}, "hint": {"entity_id": HINT}, "voltage": {}})
    assert states["step_id"] == "edit_states"
    menu = await _next(hass, states, {"status": {"grid": "connected"}})
    await _save(hass, menu)

    assert _stored(entry)["evidence"] == [
        {"entity_id": STATUS, "role": "status", "state_map": {"grid": "connected"}, "max_age_s": 30},
        {"entity_id": HINT, "role": "hint"},
    ]
    assert parse_entry(entry).sources["grid1"].evidence[0].state_map == {"grid": "connected"}


async def test_edit_states_per_state_selects(hass: HomeAssistant) -> None:
    """Each state of the status and hint sensors gets its own dropdown of the four values; nothing is a raw object."""
    hass.states.async_set(STATUS, "grid", {"options": ["grid", "gen", "off"]})
    hass.states.async_set(HINT, "x", {"options": ["x", "y"]})
    evidence = [
        {"entity_id": STATUS, "role": "status", "state_map": {"grid": "connected", "stale": "off"}, "max_age_s": 120},
        {"entity_id": HINT, "role": "hint", "state_map": {"x": "running"}},
    ]
    entry = _site(hass, _grid(evidence=evidence))
    form = await _form(hass, entry, "edit_advanced")
    states = await _next(hass, form, {"flow": {}, "hint": {"entity_id": HINT}, "voltage": {}})

    assert states["step_id"] == "edit_states"
    for name, expected in (("status", {"grid", "gen", "off", "stale"}), ("hint", {"x", "y"})):
        selectors = _section_selectors(states, name)
        assert set(selectors) == expected
        assert all(isinstance(item, selector.SelectSelector) for item in selectors.values())
        assert selectors["x" if name == "hint" else "gen"].config["options"] == [
            "connected",
            "running",
            "starting",
            "off",
        ]
    assert _section_fields(states, "status")["grid"].description == {"suggested_value": "connected"}
    menu = await _next(hass, states, {"status": {"grid": "connected", "gen": "running"}, "hint": {"y": "off"}})
    await _save(hass, menu)

    stored = _stored(entry)["evidence"]
    assert stored[0] == {
        "entity_id": STATUS,
        "role": "status",
        "state_map": {"grid": "connected", "gen": "running"},
        "max_age_s": 120,
    }
    assert stored[1] == {"entity_id": HINT, "role": "hint", "state_map": {"y": "off"}}


# --- shared input ----------------------------------------------------------------------------------------------------


def _members_site(
    hass: HomeAssistant, *, own_evidence: bool = False, members: tuple[str, ...] = ("grid1", "gen1")
) -> MockConfigEntry:
    own = (
        {"flow": {"entity_id": GEN_POWER, "role": "flow", "threshold": 50, "sign": 1, "max_age_s": 120}}
        if own_evidence
        else {}
    )
    subs = [
        _sub("grid1", "grid", "Grid", group_id="group9", **own),
        _sub("gen1", "generator", "Generator", group_id="group9", **own),
        _group(members=members),
    ]
    subs += [_sub(sid, "generator", sid, group_id="group9") for sid in members if sid not in ("grid1", "gen1")]
    return _site(hass, *subs)


async def test_edit_shared_input_options(hass: HomeAssistant) -> None:
    """The group choice offers none, the groups, and the other sources that are in no group."""
    entry = _site(
        hass,
        _sub("grid1", "grid", "Grid"),
        _sub("gen1", "generator", "Genset"),
        _sub("gen2", "generator", "Spare", group_id="g2"),
        _group("g2", ("gen2", "gen3")),
    )

    form = await _form(hass, entry, "edit_shared_input")

    options = form["data_schema"].schema[_field(form, "group")].config["options"]
    assert options == [
        {"value": "none", "label": "none"},
        {"value": "g2", "label": "Input"},
        {"value": "gen1", "label": "Genset"},
    ]
    assert _field(form, "group").default() == "none"


async def test_edit_shared_leave_two_member_group_deletes_and_restores_line_live(hass: HomeAssistant) -> None:
    """Leaving a group of two ends it and gives its input sensor back to each former member as line-live."""
    entry = _members_site(hass)
    form = await _form(hass, entry, "edit_shared_input", "gen1")
    assert _field(form, "group").default() == "group9"

    menu = await _next(hass, form, {"group": "none"})
    assert "group9" in entry.subentries  # nothing is written before Save
    done = await _save(hass, menu)

    assert done["reason"] == "reconfigure_successful"
    assert "group9" not in entry.subentries
    for sid in ("grid1", "gen1"):
        data = _stored(entry, sid)
        assert "group_id" not in data
        assert data["evidence"] == [PRESENT]
    assert parse_entry(entry).groups == {}


async def test_edit_shared_leave_shows_the_restored_line_sensor_before_save(hass: HomeAssistant) -> None:
    """The check screen lists the input sensor the source gets back, because Save writes it."""
    entry = _members_site(hass)
    hass.states.async_set(
        AC_V, "231", {"unit_of_measurement": "V", "device_class": "voltage", "friendly_name": "AC in"}
    )
    form = await _form(hass, entry, "edit_shared_input", "gen1")
    menu = await _next(hass, form, {"group": "none"})

    check = await _page(hass, menu, "save")

    assert check["step_id"] == "confirm_reconfigure"
    assert "AC in" in check["description_placeholders"]["sensors"]
    assert "231 V" in check["description_placeholders"]["sensors"]


async def test_edit_shared_leave_three_member_group_without_evidence_is_refused(hass: HomeAssistant) -> None:
    """A source that leaves a bigger group with no evidence of its own is sent to the sensors page on Save."""
    entry = _members_site(hass, members=("grid1", "gen1", "gen2"))
    before = _snapshot(entry)
    form = await _form(hass, entry, "edit_shared_input", "gen1")
    menu = await _next(hass, form, {"group": "none"})

    check = await _page(hass, menu, "save")

    assert check["step_id"] == "edit_sensors"
    assert check["errors"] == {"sensors": "evidence_required"}
    assert _snapshot(entry) == before


async def test_edit_shared_leave_three_member_group_keeps_the_group(hass: HomeAssistant) -> None:
    """A source with evidence of its own leaves a group of three; the group stays with the other two."""
    entry = _members_site(hass, own_evidence=True, members=("grid1", "gen1", "gen2"))
    form = await _form(hass, entry, "edit_shared_input", "gen1")
    menu = await _next(hass, form, {"group": "none"})

    await _save(hass, menu)

    assert entry.subentries["group9"].data["members"] == ["grid1", "gen2"]
    assert "group_id" not in _stored(entry, "gen1")
    assert _stored(entry, "grid1")["group_id"] == "group9"


async def test_edit_shared_join_existing_group(hass: HomeAssistant) -> None:
    """A source joins an existing group; its own line-live on the group's input sensor is dropped."""
    gen2 = _sub(
        "gen2",
        "generator",
        "Spare",
        flow={"entity_id": GEN_POWER, "role": "flow", "threshold": 50, "sign": 1, "max_age_s": 120},
        evidence=[dict(PRESENT)],
    )
    entry = _site(
        hass,
        _sub("grid1", "grid", "Grid", group_id="group9"),
        _sub("gen1", "generator", "Generator", group_id="group9"),
        gen2,
        _group(),
    )

    form = await _form(hass, entry, "edit_shared_input", "gen2")
    assert [option["value"] for option in form["data_schema"].schema[_field(form, "group")].config["options"]] == [
        "none",
        "group9",
    ]
    menu = await _next(hass, form, {"group": "group9"})
    await _save(hass, menu)

    assert entry.subentries["group9"].data["members"] == ["grid1", "gen1", "gen2"]
    assert _stored(entry, "gen2")["group_id"] == "group9"
    assert "evidence" not in _stored(entry, "gen2")
    assert parse_entry(entry).groups["group9"].members == ("grid1", "gen1", "gen2")


async def test_edit_shared_form_new_group_with_another_source(hass: HomeAssistant) -> None:
    """Choosing another source forms a new group around the input sensor chosen on the page."""
    entry = _site(hass, _grid(), _generator())
    form = await _form(hass, entry, "edit_shared_input", "gen1")
    assert [option["value"] for option in form["data_schema"].schema[_field(form, "group")].config["options"]] == [
        "none",
        "grid1",
    ]

    missing = await _next(hass, form, {"group": "grid1"})
    menu = await _next(hass, form, {"group": "grid1", "input_entity": AC_V})
    await _save(hass, menu)

    assert missing["errors"] == {"input_entity": "evidence_required"}
    (group,) = entry.get_subentries_of_type(SUBENTRY_INPUT_GROUP)
    assert group.title == "Grid / Generator"
    assert group.data["members"] == ["grid1", "gen1"]
    assert group.data["mode"] == "manual"
    assert group.data["input_present"] == PRESENT
    assert _stored(entry, "grid1")["group_id"] == group.subentry_id
    assert _stored(entry, "gen1")["group_id"] == group.subentry_id
    assert parse_entry(entry).groups[group.subentry_id].members == ("grid1", "gen1")


async def test_edit_shared_group_mode_and_preferred(hass: HomeAssistant) -> None:
    """For a group the source is in, the page changes the mode and the preferred source; ATS needs a preferred one."""
    entry = _members_site(hass, own_evidence=True)
    form = await _form(hass, entry, "edit_shared_input", "gen1")
    assert _field(form, "mode").default() == "manual"

    bad = await _next(hass, form, {"group": "group9", "mode": "ats"})
    menu = await _next(hass, form, {"group": "group9", "mode": "ats", "preferred": "grid1"})
    await _save(hass, menu)

    assert bad["errors"] == {"preferred": "preferred_required"}
    assert entry.subentries["group9"].data["mode"] == "ats"
    assert entry.subentries["group9"].data["preferred"] == "grid1"


async def test_edit_shared_leave_one_group_and_join_another(hass: HomeAssistant) -> None:
    """Choosing another group leaves the current one and joins the new one in a single Save."""
    entry = _site(
        hass,
        _sub("grid1", "grid", "Grid", group_id="group9"),
        _sub("gen1", "generator", "Generator", group_id="group9"),
        _group(),
        _group("other", ("gen2", "gen3")),
    )
    form = await _form(hass, entry, "edit_shared_input", "gen1")

    menu = await _next(hass, form, {"group": "other"})
    await _save(hass, menu)

    assert "group9" not in entry.subentries
    assert entry.subentries["other"].data["members"] == ["gen2", "gen3", "gen1"]
    assert _stored(entry, "gen1")["group_id"] == "other"
    assert "group_id" not in _stored(entry, "grid1")
    assert _stored(entry, "grid1")["evidence"] == [PRESENT]


async def test_edit_member_with_no_evidence_saves(hass: HomeAssistant) -> None:
    """A source in a group may have no sensor of its own; renaming it still saves."""
    entry = _members_site(hass)
    form = await _form(hass, entry, "edit_sensors", "gen1")
    assert _field(form, "sensors").description is None

    menu = await _next(hass, form, {CONF_NAME: "Genset", "sensors": []})
    done = await _save(hass, menu)

    assert done["reason"] == "reconfigure_successful"
    assert entry.subentries["gen1"].title == "Genset"
    assert _stored(entry, "gen1")["group_id"] == "group9"


async def test_edit_keeps_group_id_when_group_lists_source(hass: HomeAssistant) -> None:
    """A group that still exists and lists the source keeps its link through an edit."""
    entry = _site(hass, _grid(group_id="group9"), _group(members=("grid1", "gen1")))

    menu = await _open(hass, entry)
    await _save(hass, menu)

    assert _stored(entry)["group_id"] == "group9"


async def test_edit_drops_group_id_when_group_does_not_list_source(hass: HomeAssistant) -> None:
    """A group that exists but no longer lists the source is not carried forward."""
    entry = _site(hass, _grid(group_id="group9"), _group(members=("a", "b")))

    menu = await _open(hass, entry)
    await _save(hass, menu)

    assert "group_id" not in _stored(entry)


async def test_edit_group_write_rolls_back_on_failure(hass: HomeAssistant) -> None:
    """When a write fails during Save, the group, the other source and the edited source are all as before."""
    entry = _members_site(hass)
    before = _snapshot(entry)
    form = await _form(hass, entry, "edit_shared_input", "gen1")
    menu = await _next(hass, form, {"group": "none"})
    manager = hass.config_entries
    real_update = manager.async_update_subentry

    def update(target: Any, subentry: Any, **kwargs: Any) -> bool:
        if subentry.subentry_id == "gen1":
            raise HomeAssistantError("boom")
        return real_update(target, subentry, **kwargs)

    check = await _page(hass, menu, "save")
    with patch.object(manager, "async_update_subentry", side_effect=update), pytest.raises(HomeAssistantError):
        await _next(hass, check, {})

    assert _snapshot(entry) == before


# --- corners ----------------------------------------------------------------------------------------------------------


async def test_edit_solar_sensors(hass: HomeAssistant) -> None:
    """A solar source's sensors change and save; every one must be a power sensor."""
    entry = _site(hass, _sub("pv1", "solar", "PV", solar_entities=[GEN_POWER]))

    form = await _form(hass, entry, "edit_sensors", "pv1")
    menu = await _next(hass, form, {CONF_NAME: "PV", "sensors": [GEN_POWER, GRID_POWER]})
    await _save(hass, menu)

    assert _stored(entry, "pv1")["solar_entities"] == [GEN_POWER, GRID_POWER]


async def test_edit_sensors_keeps_changed_voltage_settings_without_a_voltage_sensor(hass: HomeAssistant) -> None:
    """Dropping the voltage sensor keeps the nominal voltage the user set."""
    voltage = {"voltage_entity": LINE_V, "nominal_v": 120, "min_v": 102.0, "pf_estimate": 0.85}
    evidence = [{"entity_id": MAINS, "role": "line_live", "on_states": ["on"], "max_age_s": 120}]
    entry = _site(hass, _grid(voltage=voltage, evidence=evidence))
    form = await _form(hass, entry, "edit_sensors")

    menu = await _next(hass, form, {CONF_NAME: "Grid", "sensors": [GRID_POWER, MAINS]})
    await _save(hass, menu)

    assert _stored(entry)["voltage"] == {"nominal_v": 120, "min_v": 102.0, "pf_estimate": 0.85}


async def test_edit_states_clear_a_map_and_fall_back_to_the_current_state(hass: HomeAssistant) -> None:
    """A sensor without options shows its current state; leaving every dropdown empty removes the map."""
    hass.states.async_set(STATUS, "grid")
    evidence = [{"entity_id": STATUS, "role": "status", "state_map": {"grid": "connected"}, "max_age_s": 120}]
    entry = _site(hass, _grid(evidence=evidence))
    form = await _form(hass, entry, "edit_advanced")
    states = await _next(hass, form, {"flow": {}, "hint": {}, "voltage": {}})
    assert set(_section_fields(states, "status")) == {"grid"}

    menu = await _next(hass, states, {"status": {}})
    await _save(hass, menu)

    assert _stored(entry)["evidence"] == [{"entity_id": STATUS, "role": "status", "max_age_s": 120}]


async def test_edit_states_skips_when_nothing_is_known_about_the_states(hass: HomeAssistant) -> None:
    """A status sensor that reports nothing yet has no state to map: the page is skipped."""
    evidence = [{"entity_id": "sensor.silent", "role": "status", "max_age_s": 120}]
    entry = _site(hass, _grid(evidence=evidence))
    form = await _form(hass, entry, "edit_advanced")

    result = await _next(hass, form, {"flow": {}, "hint": {}, "voltage": {}})

    assert result["type"] is FlowResultType.MENU


async def test_edit_save_shows_the_group_error_when_the_site_changed_meanwhile(hass: HomeAssistant) -> None:
    """A group change that became invalid before Save is shown on the shared-input page, and nothing is written."""
    entry = _site(hass, _grid(), _generator())
    form = await _form(hass, entry, "edit_shared_input", "gen1")
    menu = await _next(hass, form, {"group": "grid1", "input_entity": AC_V})
    hass.config_entries.async_update_subentry(
        entry, entry.subentries["grid1"], data={**_stored(entry), "group_id": "x"}
    )
    before = _snapshot(entry)

    result = await _page(hass, menu, "save")

    assert result["step_id"] == "edit_shared_input"
    assert result["errors"] == {"group": "member_in_other_group"}
    assert _snapshot(entry) == before


async def test_edit_save_error_after_the_check_screen(hass: HomeAssistant) -> None:
    """If the site changed between the check screen and the write, the shared-input page shows the error."""
    entry = _site(hass, _grid(), _generator())
    form = await _form(hass, entry, "edit_shared_input", "gen1")
    menu = await _next(hass, form, {"group": "grid1", "input_entity": AC_V})
    check = await _page(hass, menu, "save")
    hass.config_entries.async_update_subentry(
        entry, entry.subentries["grid1"], data={**_stored(entry), "group_id": "x"}
    )

    result = await _next(hass, check, {})

    assert result["step_id"] == "edit_shared_input"
    assert result["errors"] == {"group": "member_in_other_group"}


async def test_edit_check_screen_warns_about_a_slow_sensor_once(hass: HomeAssistant) -> None:
    """A stored strict cap on a slow flow sensor warns once on the check screen; submitting again saves."""
    cap = {"max_current_a": 32, "target_pct": 90, "profile": "strict", "inverter_enforced": False}
    entry = _site(hass, _grid(cap=cap))
    now = dt_util.utcnow()
    times = [now + timedelta(seconds=10 * index) for index in range(5)]
    menu = await _open(hass, entry)
    check = await _page(hass, menu, "save")

    with patch.object(live, "async_recent_update_times", AsyncMock(return_value=times)):
        warned = await _next(hass, check, {})
        done = await _next(hass, warned, {})

    assert warned["step_id"] == "confirm_reconfigure"
    assert warned["errors"] == {"base": "slow_sensor"}
    assert done["reason"] == "reconfigure_successful"


async def test_edit_shared_preferred_leaving_resets_the_mode(hass: HomeAssistant) -> None:
    """When the preferred source of an ATS group leaves, the group falls back to manual mode."""
    entry = _site(
        hass,
        _sub("grid1", "grid", "Grid", group_id="group9"),
        _sub(
            "gen1",
            "generator",
            "Generator",
            group_id="group9",
            flow={"entity_id": GEN_POWER, "role": "flow", "threshold": 50},
        ),
        _sub("gen2", "generator", "Spare", group_id="group9"),
        _group(members=("grid1", "gen1", "gen2"), mode="ats", preferred="gen1"),
    )
    form = await _form(hass, entry, "edit_shared_input", "gen1")
    menu = await _next(hass, form, {"group": "none"})

    await _save(hass, menu)

    assert entry.subentries["group9"].data["mode"] == "manual"
    assert "preferred" not in entry.subentries["group9"].data


async def test_edit_group_write_rolls_back_a_new_group(hass: HomeAssistant) -> None:
    """A failure after a new group was added removes it again and restores the other source."""
    entry = _site(hass, _grid(), _generator())
    before = _snapshot(entry)
    form = await _form(hass, entry, "edit_shared_input", "gen1")
    menu = await _next(hass, form, {"group": "grid1", "input_entity": AC_V})
    check = await _page(hass, menu, "save")
    manager = hass.config_entries
    real_update = manager.async_update_subentry

    def update(target: Any, subentry: Any, **kwargs: Any) -> bool:
        if subentry.subentry_id == "gen1":
            raise HomeAssistantError("boom")
        return real_update(target, subentry, **kwargs)

    with patch.object(manager, "async_update_subentry", side_effect=update), pytest.raises(HomeAssistantError):
        await _next(hass, check, {})

    assert _snapshot(entry) == before


# --- fix round 1 -------------------------------------------------------------------------------------------------------


@pytest.mark.parametrize(
    ("own", "group_input", "section"),
    [
        (
            {"entity_id": LINE_V, "role": "line_live", "threshold": 100.0, "max_age_s": 60},
            {"entity_id": MAINS, "role": "line_live", "on_states": ["on"], "max_age_s": 120},
            {"threshold": 100.0, "max_age_s": 60},
        ),
        (
            {"entity_id": MAINS, "role": "line_live", "on_states": ["on"], "max_age_s": 60},
            {"entity_id": LINE_V, "role": "line_live", "threshold": 115.0, "max_age_s": 120},
            {"max_age_s": 60},
        ),
    ],
    ids=["own-numeric-group-binary", "own-binary-group-numeric"],
)
async def test_edit_advanced_after_leaving_a_group_keeps_the_members_own_line_live(
    hass: HomeAssistant, own: dict[str, Any], group_input: dict[str, Any], section: dict[str, Any]
) -> None:
    """A member that already has a line sensor keeps it when its group ends; Advanced then saves unchanged."""
    entry = _site(
        hass,
        _sub("grid1", "grid", "Grid", group_id="group9", evidence=[dict(own)]),
        _sub("gen1", "generator", "Generator", group_id="group9"),
        _group(input_present=group_input),
    )
    form = await _form(hass, entry, "edit_shared_input", "grid1")
    await _save(hass, await _next(hass, form, {"group": "none"}))
    assert _stored(entry)["evidence"] == [own]
    assert _stored(entry, "gen1")["evidence"] == [group_input]

    advanced = await _form(hass, entry, "edit_advanced")
    menu = await _next(hass, advanced, {"line_live": section, "hint": {}, "voltage": {}})
    await _save(hass, menu)

    assert _stored(entry)["evidence"] == [own]


async def test_edit_advanced_with_two_legacy_line_live_items_changes_only_the_first(hass: HomeAssistant) -> None:
    """Old data with two line-live items: the page applies to the first one and keeps the other as stored."""
    first = {"entity_id": LINE_V, "role": "line_live", "threshold": 100.0, "max_age_s": 60}
    second = {"entity_id": MAINS, "role": "line_live", "on_states": ["on"], "max_age_s": 120}
    entry = _site(hass, _sub("grid1", "grid", "Grid", evidence=[first, second]))
    form = await _form(hass, entry, "edit_advanced")

    menu = await _next(hass, form, {"line_live": {"threshold": 90, "max_age_s": 30}, "hint": {}, "voltage": {}})
    await _save(hass, menu)

    assert _stored(entry)["evidence"] == [{**first, "threshold": 90, "max_age_s": 30}, second]


async def test_edit_advanced_error_keeps_what_was_typed(hass: HomeAssistant) -> None:
    """After an error on the advanced page the form shows the submitted values, not the stored ones."""
    evidence = [{"entity_id": LINE_V, "role": "line_live", "threshold": 115.0, "max_age_s": 120}]
    entry = _site(hass, _grid(evidence=evidence))
    form = await _form(hass, entry, "edit_advanced")

    bad = await _next(
        hass,
        form,
        {
            "flow": {"threshold": 20},
            "line_live": {"threshold": 110},
            "hint": {},
            "voltage": {"nominal_v": 230, "min_v": 240},
        },
    )
    cleared = await _next(hass, form, {"flow": {}, "line_live": {}, "hint": {}, "voltage": {}})

    assert bad["errors"] == {"voltage": "min_v_above_nominal"}
    assert _section_fields(bad, "voltage")["min_v"].default() == 240
    assert _section_fields(bad, "flow")["threshold"].description == {"suggested_value": 20}
    assert cleared["errors"] == {"line_live": "threshold_required"}
    assert _section_fields(cleared, "line_live")["threshold"].description is None


def test_one_evidence_predicate_ignores_a_hint() -> None:
    """A source with only a hint has no evidence of its own, for the add note and the save check alike."""
    from custom_components.load_shedder.config_flow_handler.source_base import has_evidence  # noqa: PLC0415

    assert not has_evidence({"evidence": [{"entity_id": HINT, "role": "hint"}]})
    assert has_evidence({"evidence": [{"entity_id": MAINS, "role": "status"}]})
    assert has_evidence({"flow": {"entity_id": GRID_POWER, "threshold": 5}})
    assert not has_evidence({"flow": {"entity_id": GRID_POWER}})


async def test_edit_sensors_of_a_member_never_take_the_groups_input_as_own_evidence(hass: HomeAssistant) -> None:
    """A group member's Name and sensors page strips the group's input sensor from the evidence it infers."""
    entry = _members_site(hass, own_evidence=True)

    form = await _form(hass, entry, "edit_sensors", "gen1")
    menu = await _next(hass, form, {CONF_NAME: "Generator", "sensors": [GEN_POWER, AC_V]})
    await _save(hass, menu)

    stored = _stored(entry, "gen1")
    assert not any(item["role"] == "line_live" for item in stored.get("evidence", ()))
    assert stored["voltage"]["voltage_entity"] == AC_V
    assert stored["group_id"] == "group9"


def _shared_pair(hass: HomeAssistant, states: list[str]) -> MockConfigEntry:
    hass.states.async_set(STATUS, states[0], {"options": states})
    shared: dict[str, Any] = {
        "flow": {"entity_id": GEN_POWER, "role": "flow", "threshold": 60, "sign": 1, "max_age_s": 120},
        "evidence": [dict(PRESENT), {"entity_id": STATUS, "role": "status", "max_age_s": 120}],
    }
    return _site(hass, _sub("grid1", "grid", "Grid", **shared), _sub("gen1", "generator", "Generator", **shared))


async def test_edit_form_group_moves_every_shared_sensor_out_of_the_members(hass: HomeAssistant) -> None:
    """Forming a group makes a shared flow threshold-less on both and a mappable shared status the position."""
    entry = _shared_pair(hass, ["grid", "generator"])

    form = await _form(hass, entry, "edit_shared_input", "gen1")
    menu = await _next(hass, form, {"group": "grid1", "input_entity": AC_V})
    await _save(hass, menu)

    (group,) = entry.get_subentries_of_type(SUBENTRY_INPUT_GROUP)
    assert group.data["input_present"] == PRESENT
    assert group.data["position"]["entity_id"] == STATUS
    assert group.data["position"]["state_map"] == {"grid": "grid1", "generator": "gen1"}
    for sid in ("grid1", "gen1"):
        stored = _stored(entry, sid)
        assert "threshold" not in stored["flow"]
        assert stored["flow"]["entity_id"] == GEN_POWER
        assert "evidence" not in stored
    assert parse_entry(entry).groups[group.subentry_id].position is not None


async def test_edit_form_group_leaves_an_unmappable_status_on_the_members(hass: HomeAssistant) -> None:
    """A shared status whose states cannot all be mapped by name stays on both sources; no position is stored."""
    entry = _shared_pair(hass, ["a", "b"])

    form = await _form(hass, entry, "edit_shared_input", "gen1")
    menu = await _next(hass, form, {"group": "grid1", "input_entity": AC_V})
    await _save(hass, menu)

    (group,) = entry.get_subentries_of_type(SUBENTRY_INPUT_GROUP)
    assert "position" not in group.data
    for sid in ("grid1", "gen1"):
        stored = _stored(entry, sid)
        assert [item["role"] for item in stored["evidence"]] == ["status"]
        assert "threshold" not in stored["flow"]


# --- the limit, generator and battery pages write only what changed ----------------------------------------------------

_OLD_CAP = {"max_current_a": 32, "target_pct": 80, "profile": "strict"}


async def test_edit_limit_unchanged_old_cap_identical(hass: HomeAssistant) -> None:
    """Saving the limit page as shown leaves a cap stored without ``inverter_enforced`` as it was."""
    entry = _site(hass, _grid(cap=dict(_OLD_CAP)))
    form = await _form(hass, entry, "edit_limit")

    menu = await _next(hass, form, {**_OLD_CAP, "inverter_enforced": False})
    await _save(hass, menu)

    assert _stored(entry)["cap"] == _OLD_CAP


async def test_edit_limit_changed_limit_writes_only_it(hass: HomeAssistant) -> None:
    """Changing the limit writes the limit and nothing the page did not change."""
    entry = _site(hass, _grid(cap=dict(_OLD_CAP)))
    form = await _form(hass, entry, "edit_limit")

    menu = await _next(hass, form, {**_OLD_CAP, "max_current_a": 40, "inverter_enforced": False})
    await _save(hass, menu)

    assert _stored(entry)["cap"] == {"max_current_a": 40, "target_pct": 80, "profile": "strict"}


async def test_edit_limit_unrepresentable_cap_keeps_todays_write(hass: HomeAssistant) -> None:
    """A tolerant cap stored with no allowance cannot be shown; the page writes its whole built cap."""
    old = {"max_current_a": 30, "target_pct": 80, "profile": "tolerant"}
    entry = _site(hass, _grid(cap=old))
    form = await _form(hass, entry, "edit_limit")

    menu = await _next(hass, form, {**old, "tolerant_over_pct": 10, "tolerant_duration_s": 60})
    await _save(hass, menu)

    assert _stored(entry)["cap"] == {
        "max_current_a": 30,
        "target_pct": 80,
        "profile": "tolerant",
        "inverter_enforced": False,
        "tolerant_over_pct": 10,
        "tolerant_duration_s": 60,
    }


async def test_edit_generator_unchanged_old_shape_identical(hass: HomeAssistant) -> None:
    """Saving the generator page as shown leaves a generator stored without ``household_may_start`` as it was."""
    old = {"output_entity": "switch.gen", "output_mode": "hold", "min_run_s": 600}
    entry = _site(hass, _generator(generator=dict(old)))
    form = await _form(hass, entry, "edit_generator", "gen1")

    menu = await _next(hass, form, generator_current({"generator": old}))
    await _save(hass, menu)

    assert _stored(entry, "gen1")["generator"] == old


async def test_edit_advanced_battery_unchanged_old_shape_identical(hass: HomeAssistant) -> None:
    """Saving the battery page as shown adds no ``power_sign``; changing the capacity writes only that."""
    old = {"soc_entity": "sensor.soc", "capacity_kwh": 10}
    entry = _site(hass, _sub("bat1", "battery", "Battery", battery=dict(old)))
    form = await _form(hass, entry, "edit_advanced", "bat1")

    menu = await _next(hass, form, {"power_sign": "normal", "capacity_kwh": 10})
    await _save(hass, menu)
    assert _stored(entry, "bat1")["battery"] == old

    form = await _form(hass, entry, "edit_advanced", "bat1")
    menu = await _next(hass, form, {"power_sign": "normal", "capacity_kwh": 12})
    await _save(hass, menu)
    assert _stored(entry, "bat1")["battery"] == {"soc_entity": "sensor.soc", "capacity_kwh": 12}


_OLD_FLOW: dict[str, Any] = {"entity_id": GRID_POWER, "role": "flow", "threshold": 5}
_OLD_LINE: dict[str, Any] = {"entity_id": MAINS, "role": "line_live", "on_states": ["on"]}


def _old_advanced(kind: str) -> ConfigSubentryData:
    return _sub(
        "grid1" if kind == "grid" else "gen1",
        kind,
        kind.title(),
        flow=dict(_OLD_FLOW),
        evidence=[dict(_OLD_LINE)],
    )


def test_advanced_current() -> None:
    """The Advanced form values of a grid or generator, by section, as the page shows them."""
    data = {"flow": dict(_OLD_FLOW), "evidence": [dict(_OLD_LINE)]}

    assert advanced_current(data, line_numeric=False, nominal_v=230) == {
        "flow": {"threshold": 5, "sign": "normal", "max_age_s": 120},
        "line_live": {"on_states": ["on"], "max_age_s": 120},
        "hint": {},
        "voltage": {"nominal_v": 230, "min_v": 195.5, "pf_estimate": 0.85},
    }
    inverted = {**data, "flow": {**_OLD_FLOW, "sign": -1, "max_age_s": 90}}
    assert advanced_current(inverted, line_numeric=False, nominal_v=230)["flow"] == {
        "threshold": 5,
        "sign": "inverted",
        "max_age_s": 90,
    }
    numeric = {"evidence": [{"entity_id": LINE_V, "role": "line_live", "threshold": 115}]}
    assert advanced_current(numeric, line_numeric=True, nominal_v=230)["line_live"] == {
        "threshold": 115,
        "max_age_s": 120,
    }


@pytest.mark.parametrize(("kind", "sid"), [("grid", "grid1"), ("generator", "gen1")])
async def test_edit_advanced_unchanged_old_shape_identical(hass: HomeAssistant, kind: str, sid: str) -> None:
    """Saving the Advanced page as shown adds no sign, no ages and no voltage to a source stored without them."""
    entry = _site(hass, _old_advanced(kind))
    stored = _stored(entry, sid)
    form = await _form(hass, entry, "edit_advanced", sid)

    menu = await _next(hass, form, advanced_current(stored, line_numeric=False, nominal_v=230))
    await _save(hass, menu)

    assert _stored(entry, sid) == stored


async def test_edit_advanced_one_change_writes_only_it(hass: HomeAssistant) -> None:
    """Changing the flow threshold writes the threshold and nothing else."""
    entry = _site(hass, _old_advanced("grid"))
    stored = _stored(entry)
    form = await _form(hass, entry, "edit_advanced")

    values = advanced_current(stored, line_numeric=False, nominal_v=230)
    menu = await _next(hass, form, {**values, "flow": {**values["flow"], "threshold": 7}})
    await _save(hass, menu)

    assert _stored(entry)["flow"] == {"entity_id": GRID_POWER, "role": "flow", "threshold": 7}
    assert _stored(entry)["evidence"] == [_OLD_LINE]
    assert "voltage" not in _stored(entry)


async def test_edit_advanced_line_age_change_writes_only_it(hass: HomeAssistant) -> None:
    """Changing the line sensor's age writes that item's age and leaves the flow as it was."""
    entry = _site(hass, _old_advanced("grid"))
    stored = _stored(entry)
    form = await _form(hass, entry, "edit_advanced")

    values = advanced_current(stored, line_numeric=False, nominal_v=230)
    menu = await _next(hass, form, {**values, "line_live": {**values["line_live"], "max_age_s": 60}})
    await _save(hass, menu)

    assert _stored(entry)["evidence"] == [
        {"entity_id": MAINS, "role": "line_live", "on_states": ["on"], "max_age_s": 60}
    ]
    assert _stored(entry)["flow"] == _OLD_FLOW


async def test_edit_advanced_unrepresentable_keeps_todays_write(hass: HomeAssistant) -> None:
    """A numeric line sensor stored with no threshold cannot be shown; the page writes its whole built item."""
    old = {"entity_id": LINE_V, "role": "line_live", "max_age_s": 60}
    entry = _site(hass, _sub("grid1", "grid", "Grid", flow=dict(_OLD_FLOW), evidence=[old]))
    form = await _form(hass, entry, "edit_advanced")

    menu = await _next(hass, form, {"flow": {}, "line_live": {"threshold": 100}, "hint": {}, "voltage": {}})
    await _save(hass, menu)

    assert _stored(entry)["evidence"] == [{**old, "threshold": 100}]


async def test_edit_advanced_sign_flipped_and_set_back_identical(hass: HomeAssistant) -> None:
    """A flow stored without ``sign`` flipped on one visit and set back on the next is stored as it was."""
    entry = _site(hass, _old_advanced("grid"))
    stored = _stored(entry)
    values = advanced_current(stored, line_numeric=False, nominal_v=230)
    form = await _form(hass, entry, "edit_advanced")
    menu = await _next(hass, form, {**values, "flow": {**values["flow"], "sign": "inverted"}})

    form = await _page(hass, menu, "edit_advanced")
    menu = await _next(hass, form, values)
    await _save(hass, menu)

    assert _stored(entry) == stored


async def test_check_screen_sign_set_back_identical(hass: HomeAssistant) -> None:
    """A flow flipped on the Advanced page and reversed back on the check screen is stored as it was."""
    entry = _site(hass, _old_advanced("grid"))
    stored = _stored(entry)
    values = advanced_current(stored, line_numeric=False, nominal_v=230)
    form = await _form(hass, entry, "edit_advanced")
    menu = await _next(hass, form, {**values, "flow": {**values["flow"], "sign": "inverted"}})

    await _save(hass, menu, {"reverse_flow": False})

    assert _stored(entry) == stored


async def test_edit_advanced_battery_sign_set_back_identical(hass: HomeAssistant) -> None:
    """A battery stored without ``power_sign`` flipped and set back, on the page or on the check screen, is unchanged."""
    old = {"soc_entity": "sensor.soc", "power_entity": GEN_POWER, "capacity_kwh": 10}
    entry = _site(hass, _sub("bat1", "battery", "Battery", battery=dict(old)))
    form = await _form(hass, entry, "edit_advanced", "bat1")
    menu = await _next(hass, form, {"power_sign": "inverted", "capacity_kwh": 10})
    form = await _page(hass, menu, "edit_advanced")
    menu = await _next(hass, form, {"power_sign": "normal", "capacity_kwh": 10})
    await _save(hass, menu)
    assert _stored(entry, "bat1")["battery"] == old

    form = await _form(hass, entry, "edit_advanced", "bat1")
    menu = await _next(hass, form, {"power_sign": "inverted", "capacity_kwh": 10})
    await _save(hass, menu, {"reverse_battery_power": False})
    assert _stored(entry, "bat1")["battery"] == old


async def test_edit_limit_changed_and_set_back_identical(hass: HomeAssistant) -> None:
    """A cap field changed on one visit and set back on the next leaves the cap as stored."""
    entry = _site(hass, _grid(cap=dict(_OLD_CAP)))
    form = await _form(hass, entry, "edit_limit")
    menu = await _next(hass, form, {**_OLD_CAP, "inverter_enforced": True})

    form = await _page(hass, menu, "edit_limit")
    menu = await _next(hass, form, {**_OLD_CAP, "inverter_enforced": False})
    await _save(hass, menu)

    assert _stored(entry)["cap"] == _OLD_CAP


async def test_edit_generator_changed_and_set_back_identical(hass: HomeAssistant) -> None:
    """``household_may_start`` switched on and back off leaves a generator stored without it as it was."""
    old = {"output_entity": "switch.gen", "output_mode": "hold", "min_run_s": 600}
    entry = _site(hass, _generator(generator=dict(old)))
    form = await _form(hass, entry, "edit_generator", "gen1")
    values = generator_current({"generator": old})
    menu = await _next(hass, form, {**values, "household_may_start": True})

    form = await _page(hass, menu, "edit_generator")
    menu = await _next(hass, form, values)
    await _save(hass, menu)

    assert _stored(entry, "gen1")["generator"] == old


async def test_edit_advanced_ages_and_voltage_set_back_identical(hass: HomeAssistant) -> None:
    """Ages and voltage changed on one visit and set back on the next leave the source as stored."""
    entry = _site(hass, _old_advanced("grid"))
    stored = _stored(entry)
    values = advanced_current(stored, line_numeric=False, nominal_v=230)
    changed = {
        "flow": {**values["flow"], "max_age_s": 60},
        "line_live": {**values["line_live"], "max_age_s": 60},
        "hint": {},
        "voltage": {**values["voltage"], "pf_estimate": 0.9},
    }
    form = await _form(hass, entry, "edit_advanced")
    menu = await _next(hass, form, changed)

    form = await _page(hass, menu, "edit_advanced")
    menu = await _next(hass, form, values)
    await _save(hass, menu)

    assert _stored(entry) == stored


_DEFAULT_VOLTAGE: dict[str, Any] = {"nominal_v": 230, "min_v": 195.5, "pf_estimate": 0.85}


@pytest.mark.parametrize("sensor", [False, True])
async def test_edit_advanced_stored_default_voltage_kept(hass: HomeAssistant, sensor: bool) -> None:
    """A voltage section stored at the defaults, as the add flow writes it, survives an unchanged Advanced Save."""
    voltage = {**({"voltage_entity": LINE_V} if sensor else {}), **_DEFAULT_VOLTAGE}
    entry = _site(
        hass, _sub("grid1", "grid", "Grid", flow=dict(_OLD_FLOW), evidence=[dict(_OLD_LINE)], voltage=voltage)
    )
    stored = _stored(entry)
    form = await _form(hass, entry, "edit_advanced")

    menu = await _next(hass, form, advanced_current(stored, line_numeric=False, nominal_v=230))
    await _save(hass, menu)

    assert _stored(entry) == stored


async def test_edit_advanced_voltage_changed_and_set_back_absent(hass: HomeAssistant) -> None:
    """A source stored without voltage settings gets none again once the nominal voltage is set back."""
    entry = _site(hass, _old_advanced("grid"))
    stored = _stored(entry)
    values = advanced_current(stored, line_numeric=False, nominal_v=230)
    form = await _form(hass, entry, "edit_advanced")
    menu = await _next(hass, form, {**values, "voltage": {**values["voltage"], "nominal_v": 240}})

    form = await _page(hass, menu, "edit_advanced")
    menu = await _next(hass, form, values)
    await _save(hass, menu)

    assert _stored(entry) == stored
