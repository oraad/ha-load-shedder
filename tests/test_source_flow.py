"""Tests for adding a power source: menu, one pre-filled form, optional small steps, check screen."""

from datetime import timedelta
from types import MappingProxyType
from typing import Any
from unittest.mock import AsyncMock, patch

import pytest
from pytest_homeassistant.common import MockConfigEntry

from custom_components.load_shedder.config_flow_handler import live
from custom_components.load_shedder.const import DOMAIN, SUBENTRY_INPUT_GROUP, SUBENTRY_SOURCE
from custom_components.load_shedder.data import parse_entry
from homeassistant.config_entries import ConfigSubentry, ConfigSubentryData
from homeassistant.const import CONF_NAME
from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import FlowResultType
from homeassistant.exceptions import HomeAssistantError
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


async def test_text_status_sensor_is_taken_as_status(hass: HomeAssistant, init_integration: MockConfigEntry) -> None:
    """A text sensor with no list of states is a status sensor; a common word needs no status_map step."""
    hass.states.async_set("sensor.genset_mode", "Off")
    result = await _pick(hass, init_integration, "generator")

    result = await _next(hass, result, {CONF_NAME: "Genset", "sensors": ["sensor.genset_mode"]})

    assert result["step_id"] == "confirm"
    await _next(hass, result, {})
    assert _only(init_integration, "generator").data["evidence"] == [
        {"entity_id": "sensor.genset_mode", "role": "status", "state_map": {"Off": "off"}, "max_age_s": 120}
    ]


@pytest.mark.parametrize(
    ("sensors", "expected"),
    [
        (["sensor.grid_v"], {"Grid V": "line voltage (shows the line is live)"}),
        (
            ["sensor.grid_v", "binary_sensor.grid_on"],
            {"Grid on": "line presence (on/off)", "Grid V": "voltage (converts between watts and amps)"},
        ),
    ],
)
async def test_check_screen_names_each_line_role(
    hass: HomeAssistant, init_integration: MockConfigEntry, sensors: list[str], expected: dict[str, str]
) -> None:
    """A voltage sensor that shows the line is live, an on/off sensor and a voltage used for amps read differently."""
    hass.states.async_set(
        "sensor.grid_v", "230", {"unit_of_measurement": "V", "device_class": "voltage", "friendly_name": "Grid V"}
    )
    hass.states.async_set("binary_sensor.grid_on", "on", {"friendly_name": "Grid on"})
    result = await _pick(hass, init_integration, "grid")

    result = await _next(hass, result, {CONF_NAME: "Mains", "sensors": sensors})

    lines = result["description_placeholders"]["sensors"].splitlines()
    assert {line.split(" — ")[0].removeprefix("- "): line.split(" — ")[1] for line in lines} == expected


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


# --- shared inverter input ------------------------------------------------------------------------------------------

AC_V = "sensor.ac_in_v"
AC_W = "sensor.ac_in_w"
POSITION = "sensor.ac_input_source"


def _voltage(hass: HomeAssistant, entity_id: str, value: str = "230") -> None:
    hass.states.async_set(entity_id, value, {"unit_of_measurement": "V", "device_class": "voltage"})


def _grid_entry(*, data: dict[str, Any] | None = None, group: dict[str, Any] | None = None) -> MockConfigEntry:
    grid: dict[str, Any] = {
        "kind": "grid",
        "name": "Grid",
        "flow": {"entity_id": AC_W, "role": "flow", "threshold": 50, "sign": 1, "max_age_s": 120},
        "evidence": [{"entity_id": AC_V, "role": "line_live", "threshold": 115, "max_age_s": 120}],
        "voltage": {"voltage_entity": AC_V, "nominal_v": 230, "min_v": 195.5, "pf_estimate": 0.9},
        **(data or {}),
    }
    subentries = [
        ConfigSubentryData(subentry_id="grid1", subentry_type=SUBENTRY_SOURCE, title="Grid", unique_id=None, data=grid)
    ]
    if group is not None:
        subentries.append(
            ConfigSubentryData(
                subentry_id="grp1", subentry_type=SUBENTRY_INPUT_GROUP, title=group["name"], unique_id=None, data=group
            )
        )
    return MockConfigEntry(domain=DOMAIN, title="Home", data={CONF_NAME: "Home"}, subentries_data=subentries)


async def _shared_generator(
    hass: HomeAssistant, entry: MockConfigEntry, sensors: list[str], shared_with: str | None = "grid1"
) -> dict[str, Any]:
    result = await _pick(hass, entry, "generator")
    user_input: dict[str, Any] = {CONF_NAME: "Generator", "sensors": sensors}
    if shared_with:
        user_input["shared_with"] = shared_with
    return await _next(hass, result, user_input)


async def test_generator_sharing_grid_input_creates_group(hass: HomeAssistant) -> None:
    """Both sources read the same two sensors: one group owns the voltage, both keep a threshold-less flow."""
    _voltage(hass, AC_V)
    _power(hass, AC_W, "800")
    entry = _grid_entry()
    entry.add_to_hass(hass)

    result = await _shared_generator(hass, entry, [AC_V, AC_W])
    assert result["step_id"] == "confirm"
    assert "cannot tell Grid and Generator apart" in result["description_placeholders"]["notes"]
    result = await _next(hass, result, {})

    assert result["type"] is FlowResultType.ABORT
    assert result["reason"] == "source_created"
    (group,) = entry.get_subentries_of_type(SUBENTRY_INPUT_GROUP)
    generator = _only(entry, "generator")
    assert group.title == "Grid / Generator"
    assert group.data["members"] == ["grid1", generator.subentry_id]
    assert group.data["mode"] == "manual"
    assert group.data["input_present"] == {"entity_id": AC_V, "role": "line_live", "max_age_s": 120, "threshold": 115}
    assert "threshold" not in generator.data["flow"]
    assert "threshold" not in entry.subentries["grid1"].data["flow"]
    assert "evidence" not in entry.subentries["grid1"].data
    assert "evidence" not in generator.data
    assert generator.data["group_id"] == group.subentry_id
    assert entry.subentries["grid1"].data["group_id"] == group.subentry_id
    config = parse_entry(entry)
    assert config.groups[group.subentry_id].members == ("grid1", generator.subentry_id)


async def test_suggested_shared_sensor_explains_the_preselection(hass: HomeAssistant) -> None:
    """A suggested sensor another source reads is marked, and the form says why that source is pre-selected."""
    gen_v = "sensor.generator_voltage"
    _voltage(hass, gen_v)
    _power(hass, GEN_POWER, "0")
    entry = _grid_entry(
        data={
            "evidence": [{"entity_id": gen_v, "role": "line_live", "threshold": 115, "max_age_s": 120}],
            "voltage": {"voltage_entity": gen_v, "nominal_v": 230, "min_v": 195.5, "pf_estimate": 0.9},
        }
    )
    entry.add_to_hass(hass)

    result = await _pick(hass, entry, "generator")

    assert _field(result, "shared_with").description == {"suggested_value": "grid1"}
    found = result["description_placeholders"]["found"]
    (line,) = (line for line in found.splitlines() if "230 V" in line)
    assert "also used by Grid" in line
    assert "also used by" not in next(line for line in found.splitlines() if "0 W" in line)
    assert 'pre-selected under "Shares an inverter input with"' in found


async def test_shared_detected_reprompts_once(hass: HomeAssistant) -> None:
    """Overlapping sensors without the choice re-show the form once; a second submit keeps the sources apart."""
    _voltage(hass, AC_V)
    _power(hass, AC_W, "800")
    entry = _grid_entry()
    entry.add_to_hass(hass)

    result = await _shared_generator(hass, entry, [AC_V, AC_W], shared_with=None)

    assert result["step_id"] == "add_generator"
    assert result["errors"] == {"base": "shared_detected"}
    assert result["description_placeholders"]["other"] == "Grid"
    assert _field(result, "shared_with").description == {"suggested_value": "grid1"}
    result = await _next(hass, result, {CONF_NAME: "Generator", "sensors": [AC_V, AC_W]})
    assert result["step_id"] == "confirm"
    await _next(hass, result, {})

    assert not entry.get_subentries_of_type(SUBENTRY_INPUT_GROUP)
    assert "group_id" not in entry.subentries["grid1"].data
    assert "evidence" in _only(entry, "generator").data


async def test_shared_input_step_when_no_overlap(hass: HomeAssistant) -> None:
    """Choosing the grid without a common sensor asks for the input sensor, pre-filled from the grid."""
    _voltage(hass, AC_V)
    _power(hass, GEN_POWER, "500")
    entry = _grid_entry()
    entry.add_to_hass(hass)

    result = await _shared_generator(hass, entry, [GEN_POWER])

    assert result["step_id"] == "shared_input"
    assert _field(result, "entity_id").description == {"suggested_value": AC_V}
    picker = result["data_schema"].schema[_field(result, "entity_id")]
    assert picker.config["filter"] == [
        {"domain": ["sensor"], "device_class": ["voltage"]},
        {"domain": ["binary_sensor"]},
    ]
    empty = await _next(hass, result, {})
    assert empty["step_id"] == "shared_input"
    assert empty["errors"] == {"entity_id": "evidence_required"}
    result = await _next(hass, result, {"entity_id": AC_V})
    assert result["step_id"] == "confirm"
    await _next(hass, result, {})

    (group,) = entry.get_subentries_of_type(SUBENTRY_INPUT_GROUP)
    assert group.data["input_present"]["entity_id"] == AC_V
    assert group.data["input_present"]["threshold"] == 115.0
    assert "evidence" not in entry.subentries["grid1"].data
    assert _only(entry, "generator").data["flow"]["threshold"] == 50


async def test_joins_existing_group(hass: HomeAssistant) -> None:
    """A source that shares with a grouped source joins its group without a second group."""
    _voltage(hass, AC_V)
    _power(hass, AC_W, "800")
    present = {"entity_id": AC_V, "role": "line_live", "threshold": 100, "max_age_s": 120}
    group = {"name": "Input", "members": ["grid1", "gen0"], "mode": "manual", "input_present": present}
    entry = _grid_entry(data={"group_id": "grp1"}, group=group)
    entry.add_to_hass(hass)

    result = await _shared_generator(hass, entry, [AC_V, AC_W])
    assert result["step_id"] == "confirm"
    await _next(hass, result, {})

    (stored,) = entry.get_subentries_of_type(SUBENTRY_INPUT_GROUP)
    new = _only(entry, "generator")
    assert stored.subentry_id == "grp1"
    assert stored.data["members"] == ["grid1", "gen0", new.subentry_id]
    assert stored.data["input_present"] == present
    assert new.data["group_id"] == "grp1"
    assert "evidence" not in new.data


async def test_position_map_step(hass: HomeAssistant) -> None:
    """A shared status sensor becomes the group's position, its states mapped to the members."""
    _voltage(hass, AC_V)
    hass.states.async_set(POSITION, "grid", {"options": ["grid", "generator", "other"]})
    status = {"entity_id": POSITION, "role": "status", "max_age_s": 120}
    entry = _grid_entry(
        data={"evidence": [{"entity_id": AC_V, "role": "line_live", "threshold": 115, "max_age_s": 120}, status]}
    )
    entry.add_to_hass(hass)

    result = await _shared_generator(hass, entry, [AC_V, POSITION])

    assert result["step_id"] == "position_map"
    assert _field(result, "grid").description == {"suggested_value": "grid1"}
    assert _field(result, "generator").description is not None
    options = result["data_schema"].schema[_field(result, "grid")].config["options"]
    assert [option["label"] for option in options] == ["Grid", "Generator"]
    generator_id = options[1]["value"]
    result = await _next(hass, result, {"grid": "grid1", "generator": generator_id, "other": "grid1"})
    assert result["step_id"] == "confirm"
    await _next(hass, result, {})

    (group,) = entry.get_subentries_of_type(SUBENTRY_INPUT_GROUP)
    assert group.data["position"]["entity_id"] == POSITION
    assert group.data["position"]["state_map"] == {"grid": "grid1", "generator": generator_id, "other": "grid1"}
    assert parse_entry(entry).groups[group.subentry_id].position is not None


@pytest.mark.parametrize("joining", [False, True])
async def test_write_rolls_back_on_failure(hass: HomeAssistant, joining: bool) -> None:
    """A failed group write leaves no new source and the other source and group as they were."""
    _voltage(hass, AC_V)
    _power(hass, AC_W, "800")
    present = {"entity_id": AC_V, "role": "line_live", "threshold": 100, "max_age_s": 120}
    group = {"name": "Input", "members": ["grid1", "gen0"], "mode": "manual", "input_present": present}
    entry = _grid_entry(data={"group_id": "grp1"}, group=group) if joining else _grid_entry()
    entry.add_to_hass(hass)
    before = {sid: (sub.title, dict(sub.data)) for sid, sub in entry.subentries.items()}
    manager = hass.config_entries
    real_update, real_add = manager.async_update_subentry, manager.async_add_subentry

    def update(target: Any, subentry: Any, **kwargs: Any) -> bool:
        if subentry.subentry_type == SUBENTRY_INPUT_GROUP and "data" in kwargs and len(kwargs["data"]["members"]) > 2:
            raise HomeAssistantError("boom")
        return real_update(target, subentry, **kwargs)

    def add(target: Any, subentry: Any) -> None:
        if subentry.subentry_type == SUBENTRY_INPUT_GROUP:
            raise HomeAssistantError("boom")
        real_add(target, subentry)

    result = await _shared_generator(hass, entry, [AC_V, AC_W])
    with (
        patch.object(manager, "async_update_subentry", side_effect=update),
        patch.object(manager, "async_add_subentry", side_effect=add),
        pytest.raises(HomeAssistantError),
    ):
        await _next(hass, result, {})

    assert {sid: (sub.title, dict(sub.data)) for sid, sub in entry.subentries.items()} == before


# --- joining a group whose input sensor lives on the group ------------------------------------------------------------


def _grouped_entry(*, position: dict[str, Any] | None = None) -> MockConfigEntry:
    """Grid and Generator 1 in a group; the input sensor is only on the group, neither source holds it."""
    present = {"entity_id": AC_V, "role": "line_live", "threshold": 115, "max_age_s": 120}
    group: dict[str, Any] = {
        "name": "Grid / Generator 1",
        "members": ["grid1", "gen1"],
        "mode": "manual",
        "input_present": present,
    }
    if position is not None:
        group["position"] = position
    sources = {
        "grid1": ("Grid", {"kind": "grid", "flow": {"entity_id": AC_W, "role": "flow", "sign": 1, "max_age_s": 120}}),
        "gen1": (
            "Generator 1",
            {"kind": "generator", "flow": {"entity_id": GEN_POWER, "role": "flow", "threshold": 50, "sign": 1}},
        ),
    }
    subentries = [
        ConfigSubentryData(
            subentry_id=sid,
            subentry_type=SUBENTRY_SOURCE,
            title=title,
            unique_id=None,
            data={"name": title, "group_id": "grp1", **data},
        )
        for sid, (title, data) in sources.items()
    ]
    subentries.append(
        ConfigSubentryData(
            subentry_id="grp1", subentry_type=SUBENTRY_INPUT_GROUP, title=group["name"], unique_id=None, data=group
        )
    )
    return MockConfigEntry(domain=DOMAIN, title="Home", data={CONF_NAME: "Home"}, subentries_data=subentries)


async def test_join_group_does_not_keep_group_input_as_own_line_live(hass: HomeAssistant) -> None:
    """Joining a group never leaves the group's input sensor on the new source as its own line-live evidence."""
    _voltage(hass, AC_V)
    _power(hass, "sensor.gen2_power", "300")
    entry = _grouped_entry()
    entry.add_to_hass(hass)

    result = await _shared_generator(hass, entry, [AC_V, "sensor.gen2_power"], shared_with="gen1")
    assert result["step_id"] == "confirm"
    await _next(hass, result, {})

    new = next(s for s in entry.get_subentries_of_type(SUBENTRY_SOURCE) if s.data["name"] == "Generator")
    assert new.data["group_id"] == "grp1"
    assert not any(item["role"] == "line_live" for item in new.data.get("evidence", ()))
    assert new.data["flow"]["entity_id"] == "sensor.gen2_power"
    assert entry.subentries["grp1"].data["members"] == ["grid1", "gen1", new.subentry_id]
    assert parse_entry(entry).groups["grp1"].members == ("grid1", "gen1", new.subentry_id)


async def test_group_input_sensor_alone_triggers_shared_prompt(hass: HomeAssistant) -> None:
    """A sensor held only by a group is detected as shared, pre-answered with a member of that group."""
    _voltage(hass, AC_V)
    _power(hass, "sensor.gen2_power", "300")
    entry = _grouped_entry()
    entry.add_to_hass(hass)

    result = await _shared_generator(hass, entry, [AC_V, "sensor.gen2_power"], shared_with=None)

    assert result["step_id"] == "add_generator"
    assert result["errors"] == {"base": "shared_detected"}
    assert _field(result, "shared_with").description == {"suggested_value": "grid1"}


async def test_join_group_without_position_takes_shared_status_as_position(hass: HomeAssistant) -> None:
    """A status sensor the new source and a member read becomes the group's position, states mapped by the user."""
    _voltage(hass, AC_V)
    hass.states.async_set(POSITION, "grid", {"options": ["grid", "generator", "none"]})
    entry = _grouped_entry()
    status = {"entity_id": POSITION, "role": "status", "max_age_s": 120}
    entry.add_to_hass(hass)
    gen1 = entry.subentries["gen1"]
    hass.config_entries.async_update_subentry(entry, gen1, data={**gen1.data, "evidence": [status]})

    result = await _shared_generator(hass, entry, [POSITION], shared_with="gen1")

    assert result["step_id"] == "position_map"
    options = result["data_schema"].schema[_field(result, "grid")].config["options"]
    assert [option["label"] for option in options] == ["Grid", "Generator 1", "Generator"]
    new_id = options[2]["value"]
    result = await _next(hass, result, {"grid": "grid1", "generator": new_id})
    assert result["step_id"] == "confirm"
    await _next(hass, result, {})

    group = entry.subentries["grp1"].data
    assert group["position"]["entity_id"] == POSITION
    assert group["position"]["state_map"] == {"grid": "grid1", "generator": new_id}
    assert not any(item["role"] == "status" for item in entry.subentries["gen1"].data.get("evidence", ()))
    assert parse_entry(entry).groups["grp1"].position is not None


async def test_join_group_with_position_leaves_status_on_sources(hass: HomeAssistant) -> None:
    """When the group already has a position sensor, a shared status stays on the sources unchanged."""
    _voltage(hass, AC_V)
    hass.states.async_set(POSITION, "grid", {"options": ["grid", "generator"]})
    hass.states.async_set("sensor.other_pos", "grid", {"options": ["grid", "generator"]})
    entry = _grouped_entry(position={"entity_id": "sensor.other_pos", "role": "position", "max_age_s": 120})
    status = {"entity_id": POSITION, "role": "status", "max_age_s": 120}
    entry.add_to_hass(hass)
    gen1 = entry.subentries["gen1"]
    hass.config_entries.async_update_subentry(entry, gen1, data={**gen1.data, "evidence": [status]})

    result = await _shared_generator(hass, entry, [POSITION], shared_with="gen1")
    assert result["step_id"] == "confirm"
    await _next(hass, result, {})

    assert entry.subentries["grp1"].data["position"]["entity_id"] == "sensor.other_pos"
    assert any(item["role"] == "status" for item in entry.subentries["gen1"].data["evidence"])
    new = next(s for s in entry.get_subentries_of_type(SUBENTRY_SOURCE) if s.data["name"] == "Generator")
    assert any(item["role"] == "status" for item in new.data["evidence"])


async def test_join_group_checks_the_group(hass: HomeAssistant) -> None:
    """Joining runs the group validation; a failure shows the form again instead of writing."""
    _voltage(hass, AC_V)
    _power(hass, "sensor.gen2_power", "300")
    entry = _grouped_entry()
    entry.add_to_hass(hass)

    with patch(
        "custom_components.load_shedder.config_flow_handler.source_flow.validate_group",
        side_effect=__import__(
            "custom_components.load_shedder.config_flow_handler.validators.source", fromlist=["SourceInvalid"]
        ).SourceInvalid("member_in_other_group", "members"),
    ) as check:
        result = await _shared_generator(hass, entry, [AC_V, "sensor.gen2_power"], shared_with="gen1")

    assert check.called
    assert result["type"] is FlowResultType.FORM
    assert result["errors"] == {"base": "member_in_other_group"}
    assert len(entry.get_subentries_of_type(SUBENTRY_SOURCE)) == 2


async def test_position_map_states_may_be_left_empty(hass: HomeAssistant) -> None:
    """A position state that means neither source can be left empty and is then absent from the map."""
    _voltage(hass, AC_V)
    hass.states.async_set(POSITION, "grid", {"options": ["grid", "generator", "off"]})
    status = {"entity_id": POSITION, "role": "status", "max_age_s": 120}
    entry = _grid_entry(
        data={"evidence": [{"entity_id": AC_V, "role": "line_live", "threshold": 115, "max_age_s": 120}, status]}
    )
    entry.add_to_hass(hass)

    result = await _shared_generator(hass, entry, [AC_V, POSITION])
    assert result["step_id"] == "position_map"
    assert all(not isinstance(key, __import__("probatio").Required) for key in result["data_schema"].schema)
    result = await _next(hass, result, {"grid": "grid1"})
    assert result["step_id"] == "confirm"
    await _next(hass, result, {})

    (group,) = entry.get_subentries_of_type(SUBENTRY_INPUT_GROUP)
    assert group.data["position"]["state_map"] == {"grid": "grid1"}
