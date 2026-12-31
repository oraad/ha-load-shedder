"""Tests for the source inference steps the add and edit flows share, called without a flow."""

from typing import Any

from pytest_homeassistant.common import MockConfigEntry

from custom_components.load_shedder.config_flow_handler.handler import async_suggested_name
from custom_components.load_shedder.config_flow_handler.source_infer import (
    SensorAnswer,
    default_input_present,
    generator_section,
    position_question,
    sharing_candidate,
    start_shared,
)
from custom_components.load_shedder.const import DOMAIN, SUBENTRY_INPUT_GROUP, SUBENTRY_SOURCE
from homeassistant.config_entries import ConfigSubentryData
from homeassistant.const import CONF_NAME
from homeassistant.core import HomeAssistant

GRID_POWER = "sensor.grid_power"
INPUT_V = "sensor.input_voltage"


def _source(subentry_id: str, kind: str, title: str, **data: Any) -> ConfigSubentryData:
    return ConfigSubentryData(
        subentry_id=subentry_id,
        subentry_type=SUBENTRY_SOURCE,
        title=title,
        unique_id=None,
        data={"kind": kind, "name": title, **data},
    )


def _site(*subentries: ConfigSubentryData, nominal_v: float | None = None) -> MockConfigEntry:
    options = {} if nominal_v is None else {"nominal_v": nominal_v}
    return MockConfigEntry(
        domain=DOMAIN, title="Home", data={CONF_NAME: "Home"}, options=options, subentries_data=list(subentries)
    )


def _flow(entity_id: str) -> dict[str, Any]:
    return {"entity_id": entity_id, "role": "flow", "threshold": 50, "sign": 1, "max_age_s": 120}


def test_sharing_candidate_finds_grid_reading_the_same_power_sensor() -> None:
    """A new generator that reads the grid's power sensor is offered the grid to share with."""
    entry = _site(_source("grid1", "grid", "Mains", flow=_flow(GRID_POWER)))
    data = {"kind": "generator", "name": "Generator", "flow": _flow(GRID_POWER)}

    other = sharing_candidate(entry, data)

    assert other is not None
    assert other.subentry_id == "grid1"


def test_sharing_candidate_none_without_overlap() -> None:
    """Sources that read different sensors share nothing."""
    entry = _site(_source("grid1", "grid", "Mains", flow=_flow(GRID_POWER)))
    data = {"kind": "generator", "name": "Generator", "flow": _flow("sensor.generator_power")}

    assert sharing_candidate(entry, data) is None


def test_start_shared_joins_the_group_of_the_other_source() -> None:
    """Sharing with a grid that is in a group puts the new source in that group, after its members."""
    present = {"entity_id": INPUT_V, "role": "line_live", "threshold": 115, "max_age_s": 120}
    entry = _site(
        _source("grid1", "grid", "Mains", flow=_flow(GRID_POWER), group_id="g1"),
        _source("gen1", "generator", "Genset", flow=_flow("sensor.genset_power"), group_id="g1"),
        ConfigSubentryData(
            subentry_id="g1",
            subentry_type=SUBENTRY_INPUT_GROUP,
            title="Mains / Genset",
            unique_id=None,
            data={"name": "Mains / Genset", "members": ["grid1", "gen1"], "mode": "manual", "input_present": present},
        ),
    )
    answer = SensorAnswer(
        data={"kind": "generator", "name": "Generator", "flow": _flow(GRID_POWER)}, unmatched_states=(), notes=()
    )

    plan = start_shared(entry, answer, source_id="new1", other_id="grid1")

    assert plan.joined_group == "g1"
    assert plan.group_data is not None
    assert plan.group_data["members"] == ["grid1", "gen1", "new1"]
    assert plan.input_present == present


async def test_position_without_states_needs_no_answer(hass: HomeAssistant) -> None:
    """A shared status sensor that lists no states becomes the group's position without a map."""
    hass.states.async_set("sensor.ats", "grid")
    status = {"entity_id": "sensor.ats", "role": "status", "max_age_s": 120}
    entry = _site(_source("grid1", "grid", "Mains", flow=_flow(GRID_POWER), evidence=[status]))
    answer = SensorAnswer(
        data={"kind": "generator", "name": "Generator", "flow": _flow("sensor.gen_power"), "evidence": [status]},
        unmatched_states=(),
        notes=(),
    )
    plan = start_shared(entry, answer, source_id="new1", other_id="grid1")

    assert position_question(hass, entry, plan) is None
    assert plan.position == {"entity_id": "sensor.ats"}


async def test_default_input_present_numeric_sensor_gets_threshold(hass: HomeAssistant) -> None:
    """A voltage sensor is live above half the site's nominal voltage."""
    hass.states.async_set(INPUT_V, "230", {"unit_of_measurement": "V", "device_class": "voltage"})
    entry = _site(nominal_v=230)

    present = default_input_present(hass, entry, INPUT_V)

    assert present == {"entity_id": INPUT_V, "role": "line_live", "threshold": 115.0}


async def test_default_input_present_binary_sensor_gets_on_states(hass: HomeAssistant) -> None:
    """An on/off sensor is live when it is on."""
    hass.states.async_set("binary_sensor.input_live", "on")
    entry = _site(nominal_v=230)

    present = default_input_present(hass, entry, "binary_sensor.input_live")

    assert present == {"entity_id": "binary_sensor.input_live", "role": "line_live", "on_states": ["on"]}


def test_generator_section_with_output() -> None:
    """A button output is pulsed."""
    assert generator_section("button.start", True) == {
        "output_entity": "button.start",
        "output_mode": "pulse",
        "household_may_start": True,
    }


def test_generator_section_watched_only() -> None:
    """Without an output the generator is only watched."""
    assert generator_section(None, False) == {"household_may_start": False}


async def test_suggested_name_numbered_when_taken(hass: HomeAssistant) -> None:
    """A second generator is named "Generator 2"."""
    entry = _site(_source("gen1", "generator", "Generator", flow=_flow("sensor.generator_power")))

    assert await async_suggested_name(hass, entry, "generator") == "Generator 2"
