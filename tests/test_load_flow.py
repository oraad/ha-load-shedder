"""Tests for adding a load: a short target form, a merged action form when the target needs one, and power."""

from datetime import timedelta
from types import MappingProxyType
from typing import Any

import pytest
from pytest_homeassistant.common import MockConfigEntry, async_fire_time_changed

from custom_components.load_shedder.config_flow_handler.handler import async_selector_label
from custom_components.load_shedder.config_flow_handler.load_flow import LoadSubentryFlow
from custom_components.load_shedder.config_flow_handler.schemas.load import action_form, action_schema, value_spec
from custom_components.load_shedder.config_flow_handler.validators.load import LOAD_PAGE_OF
from custom_components.load_shedder.const import DOMAIN, SUBENTRY_LOAD
from custom_components.load_shedder.data import parse_entry
from homeassistant.config_entries import ConfigEntryState, ConfigSubentry
from homeassistant.const import CONF_NAME
from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import FlowResultType, InvalidData
from homeassistant.helpers import device_registry as dr, entity_registry as er
from homeassistant.util import dt as dt_util

from .flow_helpers import (  # noqa: TID251 - shared test builders
    AC,
    HEATER,
    begin,
    create_load,
    fields_of,
    flow_site,
    load_site,
    load_sub,
    load_to_action,
    options_of,
    power_state,
    reconfigure,
    submit,
    tier_sub,
)


async def test_switch_load_takes_two_forms(hass: HomeAssistant) -> None:
    """A turn-off-only target with no device needs the target form and the power form."""
    entry = load_site()
    entry.add_to_hass(hass)
    hass.states.async_set(HEATER, "on", {"friendly_name": "Heater"})

    result = await begin(hass, entry, SUBENTRY_LOAD)
    assert result["step_id"] == "user"
    result = await submit(hass, result, {"entity_id": HEATER, "tier_id": "tier1"})
    assert result["step_id"] == "power"
    assert set(fields_of(result["data_schema"])) == {"power_entity", "rated_w"}
    assert result["description_placeholders"]["related"] == "-"
    done = await submit(hass, result, {"rated_w": 1500})

    assert done["type"] is FlowResultType.CREATE_ENTRY
    assert done["title"] == "Heater"
    assert dict(done["data"]) == {
        "name": "Heater",
        "entity_id": HEATER,
        "tier_id": "tier1",
        "order": 1,
        "action": {"kind": "turn_off"},
        "rated_w": 1500,
        "surge_factor": 1.0,
        "min_on_s": 0,
        "min_off_s": 0,
        "related_entities": [],
        "override_allowed": True,
    }
    assert parse_entry(entry).loads


async def test_load_created_and_parsed(hass: HomeAssistant, init_integration: MockConfigEntry) -> None:
    """A switch load is stored under the LoadSpec field names with the defaults, parses, and the entry reloads."""
    hass.config_entries.async_add_subentry(
        init_integration, ConfigSubentry(**{**tier_sub(), "data": MappingProxyType(tier_sub()["data"])})
    )
    hass.states.async_set(HEATER, "on")

    result = await create_load(hass, init_integration)

    assert result["type"] is FlowResultType.CREATE_ENTRY
    (subentry,) = init_integration.get_subentries_of_type(SUBENTRY_LOAD)
    assert subentry.title == "heater"
    assert subentry.data["override_allowed"] is True
    assert subentry.data["min_on_s"] == 0
    spec = parse_entry(init_integration).loads[subentry.subentry_id]
    assert spec.action.kind == "turn_off"
    assert spec.override_allowed is True
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=5))
    await hass.async_block_till_done()
    assert init_integration.state is ConfigEntryState.LOADED


async def test_load_no_tiers_aborts(hass: HomeAssistant) -> None:
    """A load needs a tier, so the flow aborts when the site has none."""
    entry = flow_site()
    entry.add_to_hass(hass)

    result = await begin(hass, entry, SUBENTRY_LOAD)

    assert result["type"] is FlowResultType.ABORT
    assert result["reason"] == "no_tiers"


async def test_single_tier_is_preselected(hass: HomeAssistant) -> None:
    """With one tier the form suggests it."""
    entry = load_site()
    entry.add_to_hass(hass)

    result = await begin(hass, entry, SUBENTRY_LOAD)

    assert fields_of(result["data_schema"])["tier_id"].description == {"suggested_value": "tier1"}


async def test_two_tiers_not_preselected(hass: HomeAssistant) -> None:
    """With several tiers the user picks."""
    entry = load_site(tier_sub("tier2", level=2, name="Essentials"))
    entry.add_to_hass(hass)

    result = await begin(hass, entry, SUBENTRY_LOAD)

    assert fields_of(result["data_schema"])["tier_id"].description is None


def _heater_device(hass: HomeAssistant) -> None:
    """Register a heater device: its switch, a power sensor, a plain sensor, a select and a second switch."""
    hardware = MockConfigEntry(domain="test", entry_id="hw")
    hardware.add_to_hass(hass)
    device = dr.async_get(hass).async_get_or_create(config_entry_id="hw", identifiers={("test", "heater")})
    registry = er.async_get(hass)
    for domain, uid, device_class in (
        ("switch", "heater", None),
        ("sensor", "heater_power", "power"),
        ("sensor", "heater_temp", None),
        ("select", "heater_mode", None),
        ("switch", "heater_outlet", None),
    ):
        registry.async_get_or_create(
            domain,
            "test",
            uid,
            suggested_object_id=uid,
            device_id=device.id,
            config_entry=hardware,
            original_device_class=device_class,
        )
    hass.states.async_set("sensor.heater_power", "5", {"friendly_name": "Heater power"})
    hass.states.async_set("sensor.heater_temp", "5", {"friendly_name": "Heater temperature"})
    hass.states.async_set("select.heater_mode", "eco", {"friendly_name": "Heater mode"})


async def test_related_entities_only_restorable_and_never_another_loads_target(hass: HomeAssistant) -> None:
    """Only entities the actuator can restore are suggested and saved, and never another load's target."""
    entry = load_site(load_sub("other", "switch.heater_outlet"))
    entry.add_to_hass(hass)
    _heater_device(hass)

    result = await load_to_action(hass, entry)

    assert result["step_id"] == "power"
    assert result["description_placeholders"]["related"] == "Heater mode"
    assert fields_of(result["data_schema"])["power_entity"].description == {"suggested_value": "sensor.heater_power"}
    await submit(hass, result, {"rated_w": 100, "power_entity": "sensor.heater_power"})
    (subentry,) = (sub for sub in entry.get_subentries_of_type(SUBENTRY_LOAD) if sub.subentry_id != "other")
    assert subentry.data["related_entities"] == ["select.heater_mode"]


async def test_related_entities_include_unused_sibling_switch(hass: HomeAssistant) -> None:
    """A sibling switch that no load manages is restorable, so it is still suggested."""
    entry = load_site()
    entry.add_to_hass(hass)
    _heater_device(hass)

    result = await load_to_action(hass, entry)

    assert result["description_placeholders"]["related"] == "Heater mode, switch.heater_outlet"


async def test_climate_action_and_value_on_one_page(hass: HomeAssistant) -> None:
    """A multi-kind target asks the kind and every kind's value on one page; defaults follow the domain."""
    entry = load_site()
    entry.add_to_hass(hass)
    hass.states.async_set(
        AC, "cool", {"hvac_modes": ["off", "cool"], "preset_modes": ["eco"], "min_temp": 16, "max_temp": 30}
    )

    result = await load_to_action(hass, entry, AC)

    assert result["step_id"] == "action"
    fields = fields_of(result["data_schema"])
    assert set(fields) == {"kind", "set_hvac_mode", "set_preset", "set_temperature"}
    for kind in ("set_hvac_mode", "set_preset", "set_temperature"):
        assert fields[kind].visible == {"field": "kind", "value": kind}
    assert options_of(result, "kind") == ["turn_off", "set_hvac_mode", "set_preset", "set_temperature"]
    result = await submit(hass, result, {"kind": "set_preset", "set_preset": "eco"})
    assert result["step_id"] == "power"
    await submit(hass, result, {"rated_w": 1200})
    (subentry,) = entry.get_subentries_of_type(SUBENTRY_LOAD)
    assert subentry.data["action"] == {"kind": "set_preset", "value": "eco"}
    assert subentry.data["surge_factor"] == 3.0
    assert subentry.data["min_off_s"] == 300


async def test_select_has_no_kind_dropdown(hass: HomeAssistant) -> None:
    """A single-kind target asks only its value, always visible."""
    entry = load_site()
    entry.add_to_hass(hass)
    hass.states.async_set("select.mode", "a", {"options": ["a", "b"]})

    result = await load_to_action(hass, entry, "select.mode")

    assert result["step_id"] == "action"
    fields = fields_of(result["data_schema"])
    assert set(fields) == {"set_option"}
    assert getattr(fields["set_option"], "visible", None) is None
    result = await submit(hass, result, {"set_option": "b"})
    await submit(hass, result, {"rated_w": 100})
    (subentry,) = entry.get_subentries_of_type(SUBENTRY_LOAD)
    assert subentry.data["action"] == {"kind": "set_option", "value": "b"}


def test_action_form() -> None:
    """A stored action is shaped like the form."""
    assert action_form(None) == {}
    assert action_form({"kind": "turn_off"}) == {"kind": "turn_off"}
    assert action_form({"kind": "set_preset", "value": "eco"}) == {"kind": "set_preset", "set_preset": "eco"}


async def test_load_add_target_without_state(hass: HomeAssistant) -> None:
    """A target that has no state yet falls back to its id, an empty option list and wide number bounds."""
    entry = load_site()
    entry.add_to_hass(hass)
    hardware = MockConfigEntry(domain="test", entry_id="hw")
    hardware.add_to_hass(hass)
    device = dr.async_get(hass).async_get_or_create(config_entry_id="hw", identifiers={("test", "new")})
    registry = er.async_get(hass)
    registry.async_get_or_create(
        "climate", "test", "new", suggested_object_id="new", device_id=device.id, config_entry=hardware
    )
    registry.async_get_or_create(
        "number", "test", "new_temp", suggested_object_id="new_temp", device_id=device.id, config_entry=hardware
    )

    result = await load_to_action(hass, entry, "climate.new")

    assert result["step_id"] == "action"
    fields = fields_of(result["data_schema"])
    schema = result["data_schema"].schema
    assert schema[fields["set_hvac_mode"]].config["options"] == []
    assert schema[fields["set_hvac_mode"]].config["custom_value"] is True
    config = schema[fields["set_temperature"]].config
    assert (config["min"], config["max"]) == (-1000000, 1000000)
    result = await submit(hass, result, {"kind": "set_hvac_mode", "set_hvac_mode": "off"})
    assert result["step_id"] == "power"
    assert result["description_placeholders"]["related"] == "number.new_temp"
    done = await submit(hass, result, {"rated_w": 900})
    assert done["title"] == "climate.new"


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
    """The shed actions offered depend on the target's domain; a turn-off-only domain goes straight to power."""
    entry = load_site()
    entry.add_to_hass(hass)

    result = await load_to_action(hass, entry, entity_id)

    if kinds == ["turn_off"]:
        assert result["step_id"] == "power"
    elif len(kinds) == 1:
        assert result["step_id"] == "action"
        assert "kind" not in fields_of(result["data_schema"])
    else:
        assert options_of(result, "kind") == kinds


async def test_load_entity_domains_and_tier_choices(hass: HomeAssistant) -> None:
    """The first form offers the supported domains and the tiers as "level · name"."""
    entry = load_site(tier_sub("tier2", level=2, name="Essentials"))
    entry.add_to_hass(hass)

    result = await begin(hass, entry, SUBENTRY_LOAD)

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
    assert options_of(result, "tier_id") == [
        {"value": "tier1", "label": "1 · Comfort"},
        {"value": "tier2", "label": "2 · Essentials"},
    ]


async def test_load_order_defaults_to_next_in_tier(hass: HomeAssistant) -> None:
    """An empty order becomes the next one in the chosen tier; a given one is kept."""
    entry = load_site(load_sub("load1", "switch.a", order=3), load_sub("load2", "switch.b", order=1, tier_id="tier2"))
    entry.add_to_hass(hass)

    result = await load_to_action(hass, entry, "switch.c")
    await submit(hass, result, {"rated_w": 100})
    result = await load_to_action(hass, entry, "switch.d", order=9)
    await submit(hass, result, {"rated_w": 100})

    orders = {sub.data["entity_id"]: sub.data["order"] for sub in entry.get_subentries_of_type(SUBENTRY_LOAD)}
    assert orders["switch.c"] == 4
    assert orders["switch.d"] == 9


async def test_load_entity_used_twice_refused(hass: HomeAssistant) -> None:
    """An entity may be managed by one load only, in this site or in any other load_shedder entry."""
    entry = load_site(load_sub("load1", HEATER))
    entry.add_to_hass(hass)
    other = MockConfigEntry(
        domain=DOMAIN,
        title="Cabin",
        data={CONF_NAME: "Cabin"},
        entry_id="site2",
        subentries_data=[tier_sub("tierx"), load_sub("loadx", "switch.cabin")],
    )
    other.add_to_hass(hass)

    result = await begin(hass, entry, SUBENTRY_LOAD)
    same = await submit(hass, result, {"entity_id": HEATER, "tier_id": "tier1"})
    elsewhere = await submit(hass, result, {"entity_id": "switch.cabin", "tier_id": "tier1"})
    free = await submit(hass, result, {"entity_id": "switch.free", "tier_id": "tier1"})

    assert same["errors"] == {"entity_id": "entity_in_use"}
    assert elsewhere["errors"] == {"entity_id": "entity_in_use"}
    assert free["step_id"] == "power"


async def test_action_value_required_on_its_field(hass: HomeAssistant) -> None:
    """Every action but turn_off needs a value, shown as an error on the kind's own field."""
    entry = load_site()
    entry.add_to_hass(hass)
    hass.states.async_set(AC, "cool", {"hvac_modes": ["off", "cool", "heat"]})
    result = await load_to_action(hass, entry, AC)

    bad = await submit(hass, result, {"kind": "set_hvac_mode"})
    good = await submit(hass, result, {"kind": "set_hvac_mode", "set_hvac_mode": "off"})

    assert bad["errors"] == {"set_hvac_mode": "value_required"}
    assert good["step_id"] == "power"


async def test_action_value_options_come_from_entity_attributes(hass: HomeAssistant) -> None:
    """Each kind's field lists the entity's own modes, presets, operations and options."""
    entry = load_site()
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
        result = await load_to_action(hass, entry, entity_id)
        assert result["step_id"] == "action"
        assert options_of(result, kind) == options, (entity_id, kind)
        has_kind = "kind" in fields_of(result["data_schema"])
        result = await submit(hass, result, {"kind": kind, kind: options[-1]} if has_kind else {kind: options[-1]})
        assert result["step_id"] == "power"


async def test_number_bounds_from_entity(hass: HomeAssistant) -> None:
    """Numeric kinds are bounded by the entity's min/max or min_temp/max_temp."""
    entry = load_site()
    entry.add_to_hass(hass)
    hass.states.async_set("input_number.limit", "10", {"min": 5, "max": 50, "step": 5})
    hass.states.async_set(AC, "cool", {"min_temp": 16, "max_temp": 30})
    hass.states.async_set("water_heater.tank", "eco", {"min_temp": 30, "max_temp": 65})

    for entity_id, kind, low, high in (
        ("input_number.limit", "set_number", 5, 50),
        (AC, "set_temperature", 16, 30),
        ("water_heater.tank", "set_water_temperature", 30, 65),
    ):
        result = await load_to_action(hass, entry, entity_id)
        schema = result["data_schema"].schema
        config = schema[next(key for key in schema if key == kind)].config
        assert (config["min"], config["max"]) == (low, high), entity_id
        submitted = {"kind": kind, kind: high} if entity_id != "input_number.limit" else {kind: high}
        done = await submit(hass, result, submitted)
        assert done["step_id"] == "power"


async def test_load_numeric_value_stored(hass: HomeAssistant) -> None:
    """A numeric action value is stored as a number."""
    entry = load_site()
    entry.add_to_hass(hass)
    hass.states.async_set(AC, "cool", {"hvac_modes": ["off"], "min_temp": 16, "max_temp": 30})

    result = await load_to_action(hass, entry, AC)
    result = await submit(hass, result, {"kind": "set_temperature", "set_temperature": 26})
    await submit(hass, result, {"rated_w": 1200})

    (subentry,) = entry.get_subentries_of_type(SUBENTRY_LOAD)
    assert subentry.data["action"] == {"kind": "set_temperature", "value": 26}
    assert parse_entry(entry).loads[subentry.subentry_id].action.value == 26


async def test_load_rated_required(hass: HomeAssistant) -> None:
    """The rated power is mandatory and must be above zero."""
    entry = load_site()
    entry.add_to_hass(hass)
    result = await load_to_action(hass, entry)

    missing = await submit(hass, result, {})
    zero = await submit(hass, result, {"rated_w": 0})

    assert missing["errors"] == {"rated_w": "rated_required"}
    assert zero["errors"] == {"rated_w": "rated_required"}


async def test_load_power_placeholders_show_live_state(hass: HomeAssistant) -> None:
    """The power step describes the target's state and its power reading."""
    entry = load_site()
    entry.add_to_hass(hass)
    hass.states.async_set(HEATER, "on")
    power_state(hass, "sensor.heater_w", "950")
    result = await load_to_action(hass, entry)

    again = await submit(hass, result, {"power_entity": "sensor.heater_w"})

    assert again["errors"] == {"rated_w": "rated_required"}
    assert again["description_placeholders"]["entity_now"] == "on"
    assert again["description_placeholders"]["power_now"] == "950 W"


# --- Edit menu ------------------------------------------------------------------------------------------------------


async def _page(hass: HomeAssistant, menu: dict[str, Any], page: str) -> dict[str, Any]:
    assert menu["type"] is FlowResultType.MENU, menu
    return await submit(hass, menu, {"next_step_id": page})


async def _edit(hass: HomeAssistant, entry: MockConfigEntry, page: str, load_id: str = "load1") -> dict[str, Any]:
    return await _page(hass, await reconfigure(hass, entry, load_id), page)


def _pump_device(hass: HomeAssistant) -> None:
    """Register a pump with a switch and a power sensor on one device."""
    hardware = MockConfigEntry(domain="test", entry_id="hw")
    hardware.add_to_hass(hass)
    device = dr.async_get(hass).async_get_or_create(config_entry_id="hw", identifiers={("test", "pump")})
    registry = er.async_get(hass)
    for domain, uid, device_class in (
        ("switch", "pump", None),
        ("sensor", "pump_power", "power"),
        ("select", "pump_mode", None),
        ("switch", "pump_outlet", None),
    ):
        registry.async_get_or_create(
            domain,
            "test",
            uid,
            suggested_object_id=uid,
            device_id=device.id,
            config_entry=hardware,
            original_device_class=device_class,
        )


def _direct_flow(hass: HomeAssistant, entry: MockConfigEntry) -> LoadSubentryFlow:
    """Build an edit flow of load1 that tests call step by step."""
    flow = LoadSubentryFlow()
    flow.hass = hass
    flow.handler = (entry.entry_id, "load")
    flow.context = {"source": "reconfigure", "subentry_id": "load1"}
    return flow


async def test_load_edit_every_error_page_is_shown(hass: HomeAssistant) -> None:
    """Every page Save can send the user back to is a form of that page; an unknown page is refused."""
    entry = load_site(load_sub("load1", AC))
    entry.add_to_hass(hass)
    flow = _direct_flow(hass, entry)
    await flow.async_step_reconfigure()

    for page in set(LOAD_PAGE_OF.values()):
        shown = dict(flow._show_page(page, {"base": "x"}))  # noqa: SLF001 - the page table is the contract
        assert shown["step_id"] == page, page
        assert shown["type"] is FlowResultType.FORM
    with pytest.raises(ValueError, match="edit_nowhere"):
        flow._show_page("edit_nowhere")  # noqa: SLF001


async def test_load_edit_menu_entries(hass: HomeAssistant) -> None:
    """The menu lists the topic pages; the action page only for a target with a choice of actions."""
    entry = load_site(load_sub("load1", HEATER), load_sub("load2", AC, order=2))
    entry.add_to_hass(hass)

    switch = await reconfigure(hass, entry, "load1")
    climate = await reconfigure(hass, entry, "load2")

    assert switch["type"] is FlowResultType.MENU
    assert switch["step_id"] == "reconfigure"
    assert switch["menu_options"] == ["edit_target", "edit_power", "edit_advanced", "save"]
    assert climate["menu_options"] == ["edit_target", "edit_action", "edit_power", "edit_advanced", "save"]


async def test_load_edit_menu_placeholders(hass: HomeAssistant) -> None:
    """The menu describes the target, tier, action, power and related entities as they are in the draft."""
    entry = load_site(
        load_sub(
            "load1",
            AC,
            action={"kind": "set_preset", "value": "eco"},
            power_entity="sensor.ac_w",
            related_entities=["sensor.t", "sensor.h"],
        )
    )
    entry.add_to_hass(hass)
    hass.states.async_set(AC, "cool", {"friendly_name": "Air conditioner"})
    hass.states.async_set("sensor.t", "21", {"friendly_name": "Temperature"})
    power_state(hass, "sensor.ac_w", "840")

    menu = await reconfigure(hass, entry, "load1")

    assert menu["description_placeholders"] == {
        "target": "Air conditioner · cool",
        "tier": "1 · Comfort",
        "action": "Set the preset: eco",
        "power_now": "840 W",
        "rated_w": "1500 W",
        "related": "Temperature, sensor.h",
    }


async def test_load_edit_unchanged_old_shape_identical(hass: HomeAssistant) -> None:
    """A load saved by the old flows, with every page visited and submitted unchanged, is stored exactly as it was."""
    entry = load_site(
        load_sub("load1", AC, action={"kind": "set_preset", "value": "eco"}, current_entity="sensor.ac_a")
    )
    entry.add_to_hass(hass)
    hass.states.async_set(AC, "cool", {"preset_modes": ["eco", "away"]})
    stored = dict(entry.subentries["load1"].data)
    assert "related_entities" not in stored
    assert "override_allowed" not in stored

    menu = await reconfigure(hass, entry, "load1")
    for page, answers in (
        ("edit_target", {"name": "Heater", "entity_id": AC, "tier_id": "tier1", "order": 1}),
        ("edit_action", {"kind": "set_preset", "set_preset": "eco"}),
        ("edit_power", {"current_entity": "sensor.ac_a", "rated_w": 1500}),
        (
            "edit_advanced",
            {"surge_factor": 1.0, "min_on_s": 0, "min_off_s": 0, "override_allowed": True, "related_entities": []},
        ),
    ):
        form = await _page(hass, menu, page)
        assert form["step_id"] == page
        menu = await submit(hass, form, answers)
        assert menu["type"] is FlowResultType.MENU
    done = await _page(hass, menu, "save")

    assert done["type"] is FlowResultType.ABORT
    assert done["reason"] == "reconfigure_successful"
    assert dict(entry.subentries["load1"].data) == stored
    assert entry.subentries["load1"].title == "Heater"


async def test_load_edit_advanced_writes_changed_absent_key(hass: HomeAssistant) -> None:
    """A key the stored load lacked is written once its value differs from the default shown for it."""
    entry = load_site(load_sub("load1", HEATER), load_sub("load2", "switch.b", order=2))
    entry.add_to_hass(hass)
    base = {"surge_factor": 1.0, "min_on_s": 0, "min_off_s": 0}

    for load_id, changes, expected in (
        ("load1", {"override_allowed": False}, {"override_allowed": False}),
        ("load2", {"related_entities": ["sensor.t"]}, {"related_entities": ["sensor.t"]}),
    ):
        form = await _edit(hass, entry, "edit_advanced", load_id)
        menu = await submit(hass, form, {**base, **changes})
        await _page(hass, menu, "save")
        data = entry.subentries[load_id].data
        for key in ("related_entities", "override_allowed"):
            assert (key in data) == (key in expected), (load_id, key)
        assert all(data[key] == value for key, value in expected.items())


async def test_load_edit_close_writes_nothing(hass: HomeAssistant) -> None:
    """Closing the dialog after an edited page stores nothing."""
    entry = load_site(load_sub("load1", HEATER))
    entry.add_to_hass(hass)
    stored = dict(entry.subentries["load1"].data)

    result = await _edit(hass, entry, "edit_target")
    menu = await submit(hass, result, {"name": "Renamed", "entity_id": HEATER, "tier_id": "tier1", "order": 1})
    assert menu["type"] is FlowResultType.MENU
    hass.config_entries.subentries.async_abort(menu["flow_id"])

    assert dict(entry.subentries["load1"].data) == stored
    assert entry.subentries["load1"].title == "Heater"


async def test_load_edit_advanced_round_trip(hass: HomeAssistant) -> None:
    """The advanced page shows the stored or default tuning and saves its five keys; the rest is kept."""
    entry = load_site(load_sub("load1", HEATER, power_entity="sensor.heater_w"))
    entry.add_to_hass(hass)
    stored = dict(entry.subentries["load1"].data)

    result = await _edit(hass, entry, "edit_advanced")
    assert result["step_id"] == "edit_advanced"
    fields = fields_of(result["data_schema"])
    assert set(fields) == {"surge_factor", "min_on_s", "min_off_s", "related_entities", "override_allowed"}
    assert fields["override_allowed"].default() is True
    menu = await submit(
        hass,
        result,
        {
            "surge_factor": 2.5,
            "min_on_s": 60,
            "min_off_s": 0,
            "related_entities": ["sensor.t"],
            "override_allowed": False,
        },
    )
    await _page(hass, menu, "save")

    assert dict(entry.subentries["load1"].data) == {
        **stored,
        "surge_factor": 2.5,
        "min_on_s": 60,
        "min_off_s": 0,
        "related_entities": ["sensor.t"],
        "override_allowed": False,
    }


async def test_load_edit_surge_below_one_refused(hass: HomeAssistant) -> None:
    """A surge factor under 1 is refused by the advanced page's own bound."""
    entry = load_site(load_sub("load1", HEATER))
    entry.add_to_hass(hass)
    result = await _edit(hass, entry, "edit_advanced")

    with pytest.raises(InvalidData):
        await submit(hass, result, {"surge_factor": 0.5})


async def test_load_edit_action_prefilled(hass: HomeAssistant) -> None:
    """The action page shows the stored kind and its value."""
    entry = load_site(load_sub("load1", AC, action={"kind": "set_preset", "value": "eco"}))
    entry.add_to_hass(hass)
    hass.states.async_set(AC, "cool", {"preset_modes": ["eco", "away"]})

    result = await _edit(hass, entry, "edit_action")

    assert result["step_id"] == "edit_action"
    fields = fields_of(result["data_schema"])
    assert fields["kind"].description == {"suggested_value": "set_preset"}
    assert fields["set_preset"].description == {"suggested_value": "eco"}
    menu = await submit(hass, result, {"kind": "set_temperature", "set_temperature": 18})
    await _page(hass, menu, "save")
    assert entry.subentries["load1"].data["action"] == {"kind": "set_temperature", "value": 18}


async def test_load_edit_pages_update_subentry(hass: HomeAssistant) -> None:
    """Each page pre-fills from the load, writes only its own keys to the draft, and Save writes them all."""
    entry = load_site(
        load_sub(
            "load1", HEATER, power_entity="sensor.heater_w", related_entities=["sensor.t"], override_allowed=False
        ),
        load_sub("load2", "switch.other", order=2),
    )
    entry.add_to_hass(hass)
    hass.states.async_set(AC, "cool", {"hvac_modes": ["off", "cool"]})

    result = await _edit(hass, entry, "edit_target")
    fields = fields_of(result["data_schema"])
    assert fields["name"].description == {"suggested_value": "Heater"}
    assert fields["entity_id"].description == {"suggested_value": HEATER}
    assert fields["tier_id"].description == {"suggested_value": "tier1"}
    assert fields["order"].description == {"suggested_value": 1}
    taken = await submit(hass, result, {"name": "Heater", "entity_id": "switch.other", "tier_id": "tier1"})
    assert taken["errors"] == {"entity_id": "entity_in_use"}
    menu = await submit(hass, taken, {"name": "AC", "entity_id": AC, "tier_id": "tier1", "order": 1})
    assert menu["menu_options"][:2] == ["edit_target", "edit_action"]  # turn_off still suits a climate
    result = await _page(hass, menu, "edit_action")
    assert result["step_id"] == "edit_action"
    assert fields_of(result["data_schema"])["kind"].description == {"suggested_value": "turn_off"}
    assert options_of(result, "kind") == ["turn_off", "set_hvac_mode", "set_preset", "set_temperature"]
    menu = await submit(hass, result, {"kind": "set_hvac_mode", "set_hvac_mode": "off"})
    assert menu["type"] is FlowResultType.MENU
    result = await _page(hass, menu, "edit_power")
    fields = fields_of(result["data_schema"])
    assert set(fields) == {"power_entity", "current_entity", "rated_w"}
    assert fields["power_entity"].description is None  # the old device's sensor is not carried over
    assert fields["rated_w"].description == {"suggested_value": 1500}
    menu = await submit(hass, result, {"rated_w": 1100, "power_entity": "sensor.heater_w"})
    result = await _page(hass, menu, "edit_advanced")
    assert fields_of(result["data_schema"])["override_allowed"].default() is False
    menu = await submit(hass, result, {"override_allowed": True})
    done = await _page(hass, menu, "save")

    assert done["type"] is FlowResultType.ABORT
    assert done["reason"] == "reconfigure_successful"
    subentry = entry.subentries["load1"]
    assert subentry.title == "AC"
    assert subentry.data["entity_id"] == AC
    assert subentry.data["action"] == {"kind": "set_hvac_mode", "value": "off"}
    assert subentry.data["rated_w"] == 1100
    assert subentry.data["power_entity"] == "sensor.heater_w"
    assert subentry.data["override_allowed"] is True
    assert subentry.data["related_entities"] == []


async def test_load_edit_power_page_removes_emptied_sensor(hass: HomeAssistant) -> None:
    """An emptied sensor field removes its key; the rated power stays required."""
    entry = load_site(load_sub("load1", HEATER, power_entity="sensor.heater_w", current_entity="sensor.heater_a"))
    entry.add_to_hass(hass)
    result = await _edit(hass, entry, "edit_power")

    refused = await submit(hass, result, {"rated_w": 0})
    menu = await submit(hass, result, {"rated_w": 900, "current_entity": "sensor.heater_a"})
    await _page(hass, menu, "save")

    assert refused["errors"] == {"rated_w": "rated_required"}
    data = entry.subentries["load1"].data
    assert "power_entity" not in data
    assert data["current_entity"] == "sensor.heater_a"
    assert data["rated_w"] == 900


async def test_load_edit_keeps_own_entity(hass: HomeAssistant) -> None:
    """A load may be saved again with the entity it already manages."""
    entry = load_site(load_sub("load1", HEATER))
    entry.add_to_hass(hass)

    result = await _edit(hass, entry, "edit_target")
    result = await submit(hass, result, {"name": "Heater", "entity_id": HEATER, "tier_id": "tier1"})

    assert result["type"] is FlowResultType.MENU


async def test_load_edit_target_change_resuggests_from_device(hass: HomeAssistant) -> None:
    """Changing the target takes power and related entities from the new device; the same target keeps its own."""
    entry = load_site(
        load_sub("load1", HEATER, power_entity="sensor.heater_w", related_entities=["sensor.t"]),
        load_sub("load2", "switch.pump_outlet"),
    )
    entry.add_to_hass(hass)
    _pump_device(hass)

    result = await _edit(hass, entry, "edit_target")
    menu = await submit(hass, result, {"name": "Pump", "entity_id": "switch.pump", "tier_id": "tier1"})
    assert menu["type"] is FlowResultType.MENU
    assert menu["description_placeholders"]["related"] == "select.pump_mode"
    page = await _page(hass, menu, "edit_power")
    assert fields_of(page["data_schema"])["power_entity"].description == {"suggested_value": "sensor.pump_power"}
    menu = await submit(hass, page, {"power_entity": "sensor.pump_power", "rated_w": 700})
    await _page(hass, menu, "save")
    data = entry.subentries["load1"].data
    assert data["entity_id"] == "switch.pump"
    assert data["power_entity"] == "sensor.pump_power"
    assert data["related_entities"] == ["select.pump_mode"]

    again = flow_site(
        tier_sub(),
        load_sub("load1", HEATER, power_entity="sensor.heater_w", related_entities=["sensor.t"]),
        entry_id="site2",
    )
    again.add_to_hass(hass)
    page = await _edit(hass, again, "edit_target")
    menu = await submit(hass, page, {"name": "Heater", "entity_id": HEATER, "tier_id": "tier1"})
    await _page(hass, menu, "save")
    kept = again.subentries["load1"].data
    assert kept["power_entity"] == "sensor.heater_w"
    assert kept["related_entities"] == ["sensor.t"]


async def test_load_edit_retarget_with_valued_action_asks_again(hass: HomeAssistant) -> None:
    """A kept action that carries a value is asked again, pre-filled, for the new entity; turn_off is not."""
    entry = load_site(load_sub("load1", AC, action={"kind": "set_preset", "value": "eco"}))
    entry.add_to_hass(hass)
    hass.states.async_set("climate.other", "cool", {"hvac_modes": ["off", "cool"], "preset_modes": ["eco", "boost"]})

    result = await _edit(hass, entry, "edit_target")
    page = await submit(hass, result, {"name": "Other", "entity_id": "climate.other", "tier_id": "tier1", "order": 1})

    assert page["step_id"] == "edit_action"
    fields = fields_of(page["data_schema"])
    assert fields["kind"].description == {"suggested_value": "set_preset"}
    assert fields["set_preset"].description == {"suggested_value": "eco"}


async def test_load_edit_retarget_with_turn_off_returns_to_menu(hass: HomeAssistant) -> None:
    """A kept turn_off has no value to confirm, so the flow goes straight back to the menu."""
    entry = load_site(
        load_sub("load1", HEATER, action={"kind": "turn_off"}), load_sub("load2", "switch.other", order=2)
    )
    entry.add_to_hass(hass)

    result = await _edit(hass, entry, "edit_target")
    menu = await submit(hass, result, {"name": "Heater", "entity_id": "switch.third", "tier_id": "tier1", "order": 1})

    assert menu["type"] is FlowResultType.MENU


async def test_load_edit_target_change_to_switch_sets_turn_off(hass: HomeAssistant) -> None:
    """A target that can only be turned off gets that action without asking; a climate preset is not kept."""
    entry = load_site(load_sub("load1", AC, action={"kind": "set_preset", "value": "eco"}))
    entry.add_to_hass(hass)

    result = await _edit(hass, entry, "edit_target")
    menu = await submit(hass, result, {"name": "Heater", "entity_id": HEATER, "tier_id": "tier1", "order": 1})

    assert menu["type"] is FlowResultType.MENU
    assert menu["menu_options"] == ["edit_target", "edit_power", "edit_advanced", "save"]
    await _page(hass, menu, "save")
    assert entry.subentries["load1"].data["action"] == {"kind": "turn_off"}
    assert entry.subentries["load1"].data["entity_id"] == HEATER


async def test_load_edit_target_change_to_select_asks_action(hass: HomeAssistant) -> None:
    """A target with another set of actions opens the action page, and Save never stores an action it cannot run."""
    entry = load_site(load_sub("load1", HEATER))
    entry.add_to_hass(hass)
    hass.states.async_set("select.mode", "a", {"options": ["a", "b"]})
    stored = dict(entry.subentries["load1"].data)

    result = await _edit(hass, entry, "edit_target")
    asked = await submit(hass, result, {"name": "Mode", "entity_id": "select.mode", "tier_id": "tier1", "order": 1})

    assert asked["step_id"] == "edit_action"
    assert set(fields_of(asked["data_schema"])) == {"set_option"}

    # The dialog offers no way back to the menu without answering, so drive a flow object to reach it.
    hass.config_entries.subentries.async_abort(asked["flow_id"])
    flow = _direct_flow(hass, entry)
    menu = dict(await flow.async_step_reconfigure())
    assert menu["type"] is FlowResultType.MENU
    await flow.async_step_edit_target({"name": "Mode", "entity_id": "select.mode", "tier_id": "tier1", "order": 1})
    refused: dict[str, Any] = dict(await flow.async_step_save())

    assert refused["type"] is FlowResultType.FORM
    assert refused["step_id"] == "edit_action"
    assert refused["errors"] == {"base": "action_required"}
    assert dict(entry.subentries["load1"].data) == stored


async def test_load_edit_save_entity_taken_meanwhile(hass: HomeAssistant) -> None:
    """Another load took the new target while the dialog was open: Save shows the target page and writes nothing."""
    entry = load_site(load_sub("load1", HEATER))
    entry.add_to_hass(hass)
    stored = dict(entry.subentries["load1"].data)

    result = await _edit(hass, entry, "edit_target")
    menu = await submit(hass, result, {"name": "Free", "entity_id": "switch.free", "tier_id": "tier1", "order": 1})
    taken = load_sub("load2", "switch.free", order=2)
    hass.config_entries.async_add_subentry(entry, ConfigSubentry(**{**taken, "data": MappingProxyType(taken["data"])}))
    refused = await _page(hass, menu, "save")

    assert refused["type"] is FlowResultType.FORM
    assert refused["step_id"] == "edit_target"
    assert refused["errors"] == {"entity_id": "entity_in_use"}
    assert dict(entry.subentries["load1"].data) == stored


async def test_load_edit_new_tier_gets_next_order(hass: HomeAssistant) -> None:
    """Moving a load to another tier without changing its order puts it last there; an edited order is kept."""
    entry = load_site(
        tier_sub("tier2", level=2, name="Essentials"),
        load_sub("load1", HEATER, order=3),
        load_sub("load2", "switch.b", order=5, tier_id="tier2"),
    )
    entry.add_to_hass(hass)

    async def move(order: int) -> None:
        result = await _edit(hass, entry, "edit_target")
        menu = await submit(hass, result, {"name": "Heater", "entity_id": HEATER, "tier_id": "tier2", "order": order})
        await _page(hass, menu, "save")

    await move(3)
    assert entry.subentries["load1"].data["order"] == 6
    assert entry.subentries["load1"].data["tier_id"] == "tier2"
    await move(6)  # same tier now: order stays
    assert entry.subentries["load1"].data["order"] == 6


async def test_async_selector_label_fallback(hass: HomeAssistant) -> None:
    """A selector option is named in the user's language; an unknown one gets the fallback, else its own key."""
    assert await async_selector_label(hass, "shed_action", "turn_off") == "Turn off"
    assert await async_selector_label(hass, "shed_action", "nope", "Fallback") == "Fallback"
    assert await async_selector_label(hass, "shed_action", "nope") == "nope"


async def test_load_edit_advanced_cleared_related_removes_key(hass: HomeAssistant) -> None:
    """Clearing a stored list of related entities removes the key; blank means not set, never an empty list."""
    entry = load_site(load_sub("load1", HEATER, related_entities=["sensor.t"]))
    entry.add_to_hass(hass)
    base = {"surge_factor": 1.0, "min_on_s": 0, "min_off_s": 0, "override_allowed": True}

    form = await _edit(hass, entry, "edit_advanced")
    menu = await submit(hass, form, {**base, "related_entities": []})
    await _page(hass, menu, "save")

    assert "related_entities" not in entry.subentries["load1"].data
    assert parse_entry(entry).loads["load1"].related_entities == ()


def test_value_spec_matches_selector() -> None:
    """The spec the server sends is the one the flow's selector is built from."""
    attributes = {"min": 0, "max": 10, "step": 0.5}
    spec = value_spec("set_number", attributes)
    config = action_schema(["set_number"], attributes, {}).schema["set_number"].config  # type: ignore[union-attr]
    assert spec == {"min": 0, "max": 10, "step": 0.5}
    assert (config["min"], config["max"], config["step"]) == (spec["min"], spec["max"], spec["step"])


@pytest.mark.parametrize(
    ("kind", "attributes", "expected"),
    [
        ("set_hvac_mode", {"hvac_modes": None}, {"options": []}),
        ("set_preset", {"preset_modes": 5}, {"options": []}),
        ("set_option", {"options": "eco"}, {"options": []}),
        ("set_hvac_mode", {"hvac_modes": ("off", "cool")}, {"options": ["off", "cool"]}),
        ("set_temperature", {"min_temp": "cold", "max_temp": True}, {"min": -1000000, "max": 1000000, "step": "any"}),
        ("set_number", {"min": None, "max": 5, "step": True}, {"min": -1000000, "max": 5, "step": "any"}),
        ("set_number", {"step": "x"}, {"min": -1000000, "max": 1000000, "step": "any"}),
    ],
)
def test_value_spec_ignores_odd_attributes(kind: str, attributes: dict[str, Any], expected: dict[str, Any]) -> None:
    """An attribute of the wrong type counts as absent."""
    assert value_spec(kind, attributes) == expected


async def test_load_edit_save_sends_an_out_of_range_tuning_back_to_its_page(hass: HomeAssistant) -> None:
    """A stored tuning value outside its limit shows the Advanced page with the error; Save does not crash."""
    entry = load_site(load_sub("load1", AC))
    entry.add_to_hass(hass)
    flow = _direct_flow(hass, entry)
    await flow.async_step_reconfigure()
    flow._draft["surge_factor"] = 25  # noqa: SLF001

    result = await flow.async_step_save()

    assert result["type"] is FlowResultType.FORM
    assert result["step_id"] == "edit_advanced"
    assert result["errors"] == {"surge_factor": "out_of_range"}
