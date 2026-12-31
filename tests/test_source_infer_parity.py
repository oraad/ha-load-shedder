"""The admin panel's way of adding a source stores exactly what the subentry flow stores for the same answers."""

from collections.abc import Callable
import json
from typing import Any

import pytest
from pytest_homeassistant.common import MockConfigEntry
from pytest_homeassistant.typing import WebSocketGenerator

from custom_components.load_shedder.config_flow_handler.site_save import revision_of
from custom_components.load_shedder.const import DOMAIN, SUBENTRY_INPUT_GROUP, SUBENTRY_SOURCE
from homeassistant.config_entries import ConfigSubentryData
from homeassistant.const import CONF_NAME
from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import FlowResultType

from .energy_prefs import set_energy_sources  # noqa: TID251 - shared test builders
from .site_builders import ENTRY_ID, setup  # noqa: TID251 - shared test builders

GEN_POWER = "sensor.generator_power"
GRID_POWER = "sensor.grid_power"
MAINS = "binary_sensor.mains"
AC_V = "sensor.ac_in_v"
AC_W = "sensor.ac_in_w"
POSITION = "sensor.ac_input_source"
FLOW_SITE = "flowsite"
NEW_SOURCE = "S1"
NEW_GROUP = "G1"

type Step = dict[str, Any] | Callable[[dict[str, Any]], dict[str, Any]]


def _power(hass: HomeAssistant, entity_id: str, value: str) -> None:
    hass.states.async_set(entity_id, value, {"unit_of_measurement": "W", "device_class": "power"})


def _voltage(hass: HomeAssistant, entity_id: str) -> None:
    hass.states.async_set(entity_id, "230", {"unit_of_measurement": "V", "device_class": "voltage"})


def _source(subentry_id: str, title: str, data: dict[str, Any]) -> ConfigSubentryData:
    return ConfigSubentryData(
        subentry_id=subentry_id,
        subentry_type=SUBENTRY_SOURCE,
        title=title,
        unique_id=None,
        data={"name": title, **data},
    )


def _group(subentry_id: str, data: dict[str, Any]) -> ConfigSubentryData:
    return ConfigSubentryData(
        subentry_id=subentry_id, subentry_type=SUBENTRY_INPUT_GROUP, title=data["name"], unique_id=None, data=data
    )


def _grid(**data: Any) -> list[ConfigSubentryData]:
    """The grid "Grid" (id grid1) on the inverter input: a power sensor and a voltage that shows the line is live."""
    grid: dict[str, Any] = {
        "kind": "grid",
        "flow": {"entity_id": AC_W, "role": "flow", "threshold": 50, "sign": 1, "max_age_s": 120},
        "evidence": [{"entity_id": AC_V, "role": "line_live", "threshold": 115, "max_age_s": 120}],
        "voltage": {"voltage_entity": AC_V, "nominal_v": 230, "min_v": 195.5, "pf_estimate": 0.9},
        **data,
    }
    return [_source("grid1", "Grid", grid)]


def _grouped(*, gen1_evidence: list[dict[str, Any]] | None = None) -> list[ConfigSubentryData]:
    """Grid and Generator 1 in a group whose input sensor only the group holds."""
    present = {"entity_id": AC_V, "role": "line_live", "threshold": 115, "max_age_s": 120}
    group = {"name": "Grid / Generator 1", "members": ["grid1", "gen1"], "mode": "manual", "input_present": present}
    gen1: dict[str, Any] = {
        "kind": "generator",
        "group_id": "grp1",
        "flow": {"entity_id": GEN_POWER, "role": "flow", "threshold": 50, "sign": 1},
        "generator": {"household_may_start": False},
    }
    if gen1_evidence is not None:
        gen1["evidence"] = gen1_evidence
    grid = {
        "kind": "grid",
        "group_id": "grp1",
        "flow": {"entity_id": AC_W, "role": "flow", "sign": 1, "max_age_s": 120},
    }
    return [_source("grid1", "Grid", grid), _source("gen1", "Generator 1", gen1), _group("grp1", group)]


def _site(entry_id: str, base: list[ConfigSubentryData]) -> MockConfigEntry:
    return MockConfigEntry(
        domain=DOMAIN, entry_id=entry_id, title="Home", data={CONF_NAME: "Home"}, subentries_data=list(base)
    )


def _stored(config_entry: MockConfigEntry, base_ids: set[str]) -> dict[str, Any]:
    """Every subentry by id, with the ids of the new source and the new group renamed to the panel's."""
    renames = {
        subentry_id: NEW_SOURCE if subentry.subentry_type == SUBENTRY_SOURCE else NEW_GROUP
        for subentry_id, subentry in config_entry.subentries.items()
        if subentry_id not in base_ids
    }
    text = json.dumps(
        {
            subentry_id: [subentry.subentry_type, subentry.title, dict(subentry.data)]
            for subentry_id, subentry in config_entry.subentries.items()
        },
        sort_keys=True,
    )
    for old, new in renames.items():
        text = text.replace(f'"{old}"', f'"{new}"')
    return json.loads(text)


async def _command(client: Any, command: str, **body: Any) -> dict[str, Any]:
    await client.send_json_auto_id({"type": f"load_shedder/admin/config/{command}", "entry_id": ENTRY_ID, **body})
    reply = await client.receive_json()
    assert reply["success"], reply
    return reply["result"]


async def _parity(
    hass: HomeAssistant,
    hass_ws_client: WebSocketGenerator,
    base: list[ConfigSubentryData],
    kind: str,
    steps: list[Step],
    request: dict[str, Any],
) -> tuple[dict[str, Any], dict[str, Any]]:
    """
    Add the same source through the flow on one site and through the panel commands on an identical one.

    Returns:
        The panel's suggestion and what both sites stored, by subentry id.

    """
    flow_entry = _site(FLOW_SITE, base)
    flow_entry.add_to_hass(hass)
    panel_entry = _site(ENTRY_ID, base)
    await setup(hass, panel_entry)
    client = await hass_ws_client(hass)
    suggestion = await _command(client, "suggest_source", kind=kind)

    manager = hass.config_entries.subentries
    result = await manager.async_init((FLOW_SITE, SUBENTRY_SOURCE), context={"source": "user"})
    result = await manager.async_configure(result["flow_id"], {"next_step_id": f"add_{kind}"})
    for step in steps:
        result = await manager.async_configure(result["flow_id"], step(result) if callable(step) else step)
    assert result["type"] in (FlowResultType.CREATE_ENTRY, FlowResultType.ABORT), result
    assert result.get("reason", "source_created") == "source_created"

    answer = await _command(
        client,
        "infer_source",
        kind=kind,
        source_id=NEW_SOURCE,
        group_id=NEW_GROUP,
        signs=suggestion["signs"],
        capacity_kwh=suggestion["capacity_kwh"],
        **request,
    )
    assert answer["asks"] == [], answer
    changes = {
        "items": [
            {"op": "add", "type": SUBENTRY_SOURCE, "id": NEW_SOURCE, "data": answer["data"]},
            *answer["items"],
        ]
    }
    saved = await _command(client, "save", changes=changes, base_revision=revision_of(panel_entry))
    assert saved["saved"] is True, saved

    base_ids = {item["subentry_id"] for item in base}
    stored = _stored(flow_entry, base_ids)
    assert NEW_SOURCE in stored
    assert (NEW_GROUP in stored) == any(item["op"] == "add" for item in answer["items"])
    assert _stored(panel_entry, base_ids) == stored
    return suggestion, stored


def _member_named(name: str) -> Callable[[dict[str, Any]], str]:
    """Read the id the flow gave a member from the options of its position form."""

    def pick(result: dict[str, Any]) -> str:
        key = next(iter(result["data_schema"].schema))
        options = result["data_schema"].schema[key].config["options"]
        return next(option["value"] for option in options if option["label"] == name)

    return pick


async def test_parity_watched_generator(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """A generator nobody starts, with a breaker size."""
    _power(hass, GEN_POWER, "500")
    sensors = {CONF_NAME: "Generator", "sensors": [GEN_POWER], "breaker_a": 25}

    await _parity(
        hass,
        hass_ws_client,
        [],
        "generator",
        [sensors, {}],
        {"name": "Generator", "entity_ids": [GEN_POWER], "breaker_a": 25},
    )


@pytest.mark.parametrize("output", ["switch.gen_start", "button.gen_start"])
async def test_parity_generator_with_control(
    hass: HomeAssistant, hass_ws_client: WebSocketGenerator, output: str
) -> None:
    """A generator started by a switch or a button."""
    _power(hass, GEN_POWER, "500")
    control = {"output_entity": output, "household_may_start": True}

    await _parity(
        hass,
        hass_ws_client,
        [],
        "generator",
        [{CONF_NAME: "Genset", "sensors": [GEN_POWER], "can_start": True}, control, {}],
        {"name": "Genset", "entity_ids": [GEN_POWER], "can_start": True, **control},
    )


async def test_parity_grid_from_energy_inverted(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """A grid whose power sensor the Energy dashboard reads inverted."""
    _power(hass, GRID_POWER, "-820")
    hass.states.async_set(MAINS, "on")
    await set_energy_sources(hass, [{"type": "grid", "power_config": {"stat_rate_inverted": GRID_POWER}}])
    sensors = [GRID_POWER, MAINS]

    suggestion, stored = await _parity(
        hass,
        hass_ws_client,
        [],
        "grid",
        [{CONF_NAME: "Grid", "sensors": sensors}, {}],
        {"name": "Grid", "entity_ids": sensors},
    )

    assert suggestion["signs"] == {GRID_POWER: -1}
    assert stored[NEW_SOURCE][2]["flow"]["sign"] == -1


async def test_parity_battery(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """A battery from a charge, a voltage and a power sensor."""
    hass.states.async_set("sensor.soc", "64", {"unit_of_measurement": "%", "device_class": "battery"})
    hass.states.async_set("sensor.bat_v", "52", {"unit_of_measurement": "V", "device_class": "voltage"})
    _power(hass, "sensor.batt_power", "-300")
    sensors = ["sensor.soc", "sensor.bat_v", "sensor.batt_power"]

    await _parity(
        hass,
        hass_ws_client,
        [],
        "battery",
        [{CONF_NAME: "Battery", "sensors": sensors}, {}],
        {"name": "Battery", "entity_ids": sensors},
    )


async def test_parity_solar(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """Solar from two power sensors."""
    _power(hass, "sensor.pv1", "1200")
    _power(hass, "sensor.pv2", "300")
    sensors = ["sensor.pv1", "sensor.pv2"]

    await _parity(
        hass,
        hass_ws_client,
        [],
        "solar",
        [{CONF_NAME: "Roof", "sensors": sensors}, {}],
        {"name": "Roof", "entity_ids": sensors},
    )


async def test_parity_status_answers(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """A status sensor whose unknown states are answered."""
    hass.states.async_set("select.gen_state", "Gen", {"options": ["Gen", "Util", "off", "Running"]})
    answers = {"Gen": "running", "Util": "connected"}

    await _parity(
        hass,
        hass_ws_client,
        [],
        "generator",
        [{CONF_NAME: "Genset", "sensors": ["select.gen_state"]}, answers, {}],
        {"name": "Genset", "entity_ids": ["select.gen_state"], "state_map": answers},
    )


async def test_parity_shared_power_sensor_new_group(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """A generator that reads the grid's power and voltage sensors forms a new group with it."""
    _voltage(hass, AC_V)
    _power(hass, AC_W, "800")

    await _parity(
        hass,
        hass_ws_client,
        _grid(),
        "generator",
        [{CONF_NAME: "Generator", "sensors": [AC_V, AC_W], "shared_with": "grid1"}, {}],
        {"name": "Generator", "entity_ids": [AC_V, AC_W], "shared_with": "grid1"},
    )


async def test_parity_shared_input_asked(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """A generator with no sensor in common with the grid, sharing its input through a sensor chosen for the group."""
    _voltage(hass, AC_V)
    _power(hass, GEN_POWER, "500")

    await _parity(
        hass,
        hass_ws_client,
        _grid(),
        "generator",
        [{CONF_NAME: "Generator", "sensors": [GEN_POWER], "shared_with": "grid1"}, {"entity_id": AC_V}, {}],
        {"name": "Generator", "entity_ids": [GEN_POWER], "shared_with": "grid1", "input_entity": AC_V},
    )


async def test_parity_shared_enum_position_map(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """A shared status sensor becomes the new group's position, its states mapped to the members."""
    _voltage(hass, AC_V)
    hass.states.async_set(POSITION, "grid", {"options": ["grid", "generator", "other"]})
    status = {"entity_id": POSITION, "role": "status", "max_age_s": 120}
    base = _grid(evidence=[{"entity_id": AC_V, "role": "line_live", "threshold": 115, "max_age_s": 120}, status])
    new_id = _member_named("Generator")

    def position(result: dict[str, Any]) -> dict[str, Any]:
        return {"grid": "grid1", "generator": new_id(result), "other": "grid1"}

    await _parity(
        hass,
        hass_ws_client,
        base,
        "generator",
        [{CONF_NAME: "Generator", "sensors": [AC_V, POSITION], "shared_with": "grid1"}, position, {}],
        {
            "name": "Generator",
            "entity_ids": [AC_V, POSITION],
            "shared_with": "grid1",
            "position_map": {"grid": "grid1", "generator": NEW_SOURCE, "other": "grid1"},
        },
    )


async def test_parity_join_group(hass: HomeAssistant, hass_ws_client: WebSocketGenerator) -> None:
    """A generator that shares with a grouped generator joins its group."""
    _voltage(hass, AC_V)
    _power(hass, "sensor.gen2_power", "300")
    sensors = [AC_V, "sensor.gen2_power"]

    await _parity(
        hass,
        hass_ws_client,
        _grouped(),
        "generator",
        [{CONF_NAME: "Generator", "sensors": sensors, "shared_with": "gen1"}, {}],
        {"name": "Generator", "entity_ids": sensors, "shared_with": "gen1"},
    )


async def test_parity_join_group_status_becomes_position(
    hass: HomeAssistant, hass_ws_client: WebSocketGenerator
) -> None:
    """Joining a group without a position: the status sensor shared with a member becomes the group's position."""
    _voltage(hass, AC_V)
    hass.states.async_set(POSITION, "grid", {"options": ["grid", "generator", "none"]})
    status = {"entity_id": POSITION, "role": "status", "max_age_s": 120}
    new_id = _member_named("Generator")

    def position(result: dict[str, Any]) -> dict[str, Any]:
        return {"grid": "grid1", "generator": new_id(result)}

    await _parity(
        hass,
        hass_ws_client,
        _grouped(gen1_evidence=[status]),
        "generator",
        [{CONF_NAME: "Generator", "sensors": [POSITION], "shared_with": "gen1"}, position, {}],
        {
            "name": "Generator",
            "entity_ids": [POSITION],
            "shared_with": "gen1",
            "position_map": {"grid": "grid1", "generator": NEW_SOURCE},
        },
    )
