"""Tests for adding a load: a short target form, a merged action form when the target needs one, and power."""

from datetime import timedelta
from types import MappingProxyType

import pytest
from pytest_homeassistant.common import MockConfigEntry, async_fire_time_changed

from custom_components.load_shedder.config_flow_handler.schemas.load import action_form
from custom_components.load_shedder.const import DOMAIN, SUBENTRY_LOAD
from custom_components.load_shedder.data import parse_entry
from homeassistant.config_entries import ConfigEntryState, ConfigSubentry
from homeassistant.const import CONF_NAME
from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import FlowResultType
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


async def test_related_entities_named_and_saved(hass: HomeAssistant) -> None:
    """The target's device siblings are named on the power form, suggested as power sensor, and saved as related."""
    entry = load_site()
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
    hass.states.async_set("sensor.heater_power", "5", {"friendly_name": "Heater power"})
    hass.states.async_set("sensor.heater_temp", "5", {"friendly_name": "Heater temperature"})

    result = await load_to_action(hass, entry)

    assert result["step_id"] == "power"
    assert result["description_placeholders"]["related"] == "Heater power, Heater temperature"
    assert fields_of(result["data_schema"])["power_entity"].description == {"suggested_value": "sensor.heater_power"}
    await submit(hass, result, {"rated_w": 100, "power_entity": "sensor.heater_power"})
    (subentry,) = entry.get_subentries_of_type(SUBENTRY_LOAD)
    assert sorted(subentry.data["related_entities"]) == ["sensor.heater_power", "sensor.heater_temp"]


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
        "sensor", "test", "new_temp", suggested_object_id="new_temp", device_id=device.id, config_entry=hardware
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
    assert result["description_placeholders"]["related"] == "sensor.new_temp"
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
