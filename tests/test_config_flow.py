"""Tests for the site config flow, the options flow and the entry lifecycle."""

from typing import Any

from pytest_homeassistant.common import MockConfigEntry

from custom_components.load_shedder.const import DOMAIN, SUBENTRY_SOURCE
from homeassistant.components.energy.data import async_get_manager
from homeassistant.config_entries import ConfigEntryState, ConfigSubentryData
from homeassistant.const import CONF_NAME
from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import FlowResultType

GRID_ENTITY = "sensor.grid_power"
BATTERY_SOC = "sensor.battery_soc"
POWER = {"unit_of_measurement": "W", "device_class": "power"}
PERCENT = {"unit_of_measurement": "%", "device_class": "battery"}


async def _set_energy_sources(hass: HomeAssistant, sources: list[dict[str, Any]]) -> None:
    manager = await async_get_manager(hass)
    await manager.async_update({"energy_sources": sources})  # type: ignore[typeddict-item]


async def _start_with_name(hass: HomeAssistant, name: str = "Home") -> dict[str, Any]:
    result = await hass.config_entries.flow.async_init(DOMAIN, context={"source": "user"})
    assert result["type"] is FlowResultType.FORM
    assert result["step_id"] == "user"
    return await hass.config_entries.flow.async_configure(result["flow_id"], {CONF_NAME: name})


async def test_user_flow_creates_entry_monitor_only(hass: HomeAssistant) -> None:
    """The user step asks for a name and creates a monitor-only entry without a unique ID."""
    result = await _start_with_name(hass)
    await hass.async_block_till_done()

    assert result["type"] is FlowResultType.CREATE_ENTRY
    assert result["title"] == "Home"
    assert result["data"] == {CONF_NAME: "Home"}
    assert result["options"] == {"monitor_only": True, "nominal_v": 230}
    assert result["result"].unique_id is None
    assert not result["result"].subentries


async def test_blank_name_is_rejected(hass: HomeAssistant) -> None:
    """A blank name stays on the form with an error."""
    result = await _start_with_name(hass, "   ")

    assert result["type"] is FlowResultType.FORM
    assert result["step_id"] == "user"
    assert result["errors"] == {CONF_NAME: "name_required"}


async def test_name_is_stripped(hass: HomeAssistant) -> None:
    """The site name is stripped of surrounding spaces."""
    result = await _start_with_name(hass, "  Villa ")

    assert result["title"] == "Villa"
    assert result["data"] == {CONF_NAME: "Villa"}


async def test_multiple_sites_allowed(hass: HomeAssistant) -> None:
    """Two sites with the same name can both be created: a site has no unique ID."""
    first = await _start_with_name(hass)
    second = await _start_with_name(hass)
    await hass.async_block_till_done()

    assert first["type"] is FlowResultType.CREATE_ENTRY
    assert second["type"] is FlowResultType.CREATE_ENTRY
    assert len(hass.config_entries.async_entries(DOMAIN)) == 2


async def test_found_step_skipped_without_prefs(hass: HomeAssistant) -> None:
    """With no energy preferences the flow goes straight to the entry."""
    manager = await async_get_manager(hass)
    assert manager.data is None

    result = await _start_with_name(hass)

    assert result["type"] is FlowResultType.CREATE_ENTRY


async def test_found_step_skipped_without_usable_sources(hass: HomeAssistant) -> None:
    """Energy sources with nothing the engine can use (a gas source) skip the step."""
    await _set_energy_sources(hass, [{"type": "gas", "stat_energy_from": "sensor.gas"}])

    result = await _start_with_name(hass)

    assert result["type"] is FlowResultType.CREATE_ENTRY
    assert not result["result"].subentries


async def test_found_prefill_creates_sources(hass: HomeAssistant) -> None:
    """Grid (inverted power) and battery (state of charge) become two source subentries."""
    hass.states.async_set(GRID_ENTITY, "1500", POWER)
    hass.states.async_set(BATTERY_SOC, "80", PERCENT)
    await _set_energy_sources(
        hass,
        [
            {
                "type": "grid",
                "flow_from": [],
                "flow_to": [],
                "cost_adjustment_day": 0,
                "power_config": {"stat_rate_inverted": GRID_ENTITY},
            },
            {
                "type": "battery",
                "stat_soc": BATTERY_SOC,
                "capacity": 10.0,
            },
        ],
    )

    result = await _start_with_name(hass)
    assert result["type"] is FlowResultType.FORM
    assert result["step_id"] == "found"

    result = await hass.config_entries.flow.async_configure(result["flow_id"], {"found": ["grid", "battery"]})
    await hass.async_block_till_done()

    assert result["type"] is FlowResultType.CREATE_ENTRY
    entry = result["result"]
    sources = {subentry.data["kind"]: subentry for subentry in entry.get_subentries_of_type(SUBENTRY_SOURCE)}
    assert set(sources) == {"grid", "battery"}
    assert sources["grid"].data["flow"] == {
        "entity_id": GRID_ENTITY,
        "role": "flow",
        "threshold": 50,
        "sign": -1,
        "max_age_s": 120,
    }
    assert sources["battery"].data["battery"] == {"soc_entity": BATTERY_SOC, "power_sign": 1, "capacity_kwh": 10.0}
    assert entry.options == {"monitor_only": True, "nominal_v": 230}
    assert entry.state is ConfigEntryState.LOADED


async def test_found_prefill_import_only_chosen_kinds(hass: HomeAssistant) -> None:
    """Unchecked kinds are not imported; solar stat_rates are all collected."""
    hass.states.async_set("sensor.pv1", "100", POWER)
    hass.states.async_set("sensor.pv2", "200", POWER)
    hass.states.async_set(GRID_ENTITY, "1500", POWER)
    await _set_energy_sources(
        hass,
        [
            {"type": "solar", "stat_energy_from": "sensor.pv1_e", "stat_rate": "sensor.pv1"},
            {"type": "solar", "stat_energy_from": "sensor.pv2_e", "stat_rate": "sensor.pv2"},
            {"type": "grid", "power_config": {"stat_rate_from": GRID_ENTITY, "stat_rate_to": "sensor.export"}},
        ],
    )

    result = await _start_with_name(hass)
    result = await hass.config_entries.flow.async_configure(result["flow_id"], {"found": ["solar"]})

    subentries = result["result"].get_subentries_of_type(SUBENTRY_SOURCE)
    assert len(subentries) == 1
    assert subentries[0].data["kind"] == "solar"
    assert subentries[0].data["solar_entities"] == ["sensor.pv1", "sensor.pv2"]


async def test_found_grid_two_sensor_form_uses_from(hass: HomeAssistant) -> None:
    """The two-sensor grid form imports the consumption sensor with sign +1."""
    hass.states.async_set(GRID_ENTITY, "1500", POWER)
    await _set_energy_sources(
        hass, [{"type": "grid", "power_config": {"stat_rate_from": GRID_ENTITY, "stat_rate_to": "sensor.export"}}]
    )

    result = await _start_with_name(hass)
    result = await hass.config_entries.flow.async_configure(result["flow_id"], {"found": ["grid"]})

    (subentry,) = result["result"].get_subentries_of_type(SUBENTRY_SOURCE)
    assert subentry.data["flow"] == {
        "entity_id": GRID_ENTITY,
        "role": "flow",
        "threshold": 50,
        "sign": 1,
        "max_age_s": 120,
    }


async def test_found_statistic_ids_that_are_not_entities_are_skipped(hass: HomeAssistant) -> None:
    """External statistics and unknown entities are not imported, and the step says so."""
    hass.states.async_set(BATTERY_SOC, "80", PERCENT)
    await _set_energy_sources(
        hass,
        [
            {"type": "grid", "stat_rate": "external:grid_power"},
            {"type": "solar", "stat_energy_from": "sensor.pv_e", "stat_rate": "sensor.missing"},
            {"type": "battery", "stat_soc": BATTERY_SOC, "stat_rate": "sensor.missing_battery"},
        ],
    )

    result = await _start_with_name(hass)

    assert result["step_id"] == "found"
    skipped = result["description_placeholders"]["skipped"]
    assert "external:grid_power" in skipped
    assert "sensor.missing" in skipped
    assert "Skipped" not in skipped  # the sentence lives in translations
    result = await hass.config_entries.flow.async_configure(result["flow_id"], {"found": ["battery"]})

    (subentry,) = result["result"].get_subentries_of_type(SUBENTRY_SOURCE)
    assert subentry.data["kind"] == "battery"
    assert "power_entity" not in subentry.data["battery"]
    assert subentry.data["battery"]["soc_entity"] == BATTERY_SOC


async def test_found_step_placeholder_dash_when_nothing_skipped(hass: HomeAssistant) -> None:
    """When every id is usable the skipped placeholder is a dash."""
    hass.states.async_set(GRID_ENTITY, "1500", POWER)
    await _set_energy_sources(hass, [{"type": "grid", "stat_rate": GRID_ENTITY}])

    result = await _start_with_name(hass)

    assert result["description_placeholders"]["skipped"] == "-"
    assert "Grid" in result["description_placeholders"]["found"]


async def test_found_prefers_the_sensor_energy_inverts(hass: HomeAssistant) -> None:
    """For an inverted Energy power source, the user's own sensor is used reversed, not Energy's helper."""
    await _set_energy_sources(hass, [{"type": "grid", "power_config": {"stat_rate_inverted": GRID_ENTITY}}])
    manager = await async_get_manager(hass)
    normalised = manager.data["energy_sources"][0]["stat_rate"]  # type: ignore[index,typeddict-item]
    assert normalised != GRID_ENTITY
    hass.states.async_set(normalised, "1500", POWER)
    hass.states.async_set(GRID_ENTITY, "-1500", POWER)

    result = await _start_with_name(hass)
    result = await hass.config_entries.flow.async_configure(result["flow_id"], {"found": ["grid"]})

    (subentry,) = result["result"].get_subentries_of_type(SUBENTRY_SOURCE)
    assert subentry.data["flow"] == {
        "entity_id": GRID_ENTITY,
        "role": "flow",
        "threshold": 50,
        "sign": -1,
        "max_age_s": 120,
    }


async def test_found_uses_energy_helper_when_inverted_sensor_is_missing(hass: HomeAssistant) -> None:
    """When the inverted sensor is no entity, Energy's normalised stat_rate is used with sign 1."""
    await _set_energy_sources(hass, [{"type": "grid", "power_config": {"stat_rate_inverted": GRID_ENTITY}}])
    manager = await async_get_manager(hass)
    normalised = manager.data["energy_sources"][0]["stat_rate"]  # type: ignore[index,typeddict-item]
    hass.states.async_set(normalised, "1500", POWER)

    result = await _start_with_name(hass)
    result = await hass.config_entries.flow.async_configure(result["flow_id"], {"found": ["grid"]})

    (subentry,) = result["result"].get_subentries_of_type(SUBENTRY_SOURCE)
    assert (subentry.data["flow"]["entity_id"], subentry.data["flow"]["sign"]) == (normalised, 1)


async def test_found_battery_entity_capacity_imported(hass: HomeAssistant) -> None:
    """A battery's capacity sensor becomes capacity_entity."""
    hass.states.async_set(BATTERY_SOC, "80", PERCENT)
    hass.states.async_set("sensor.battery_capacity", "10", {"unit_of_measurement": "kWh", "device_class": "energy"})
    await _set_energy_sources(
        hass, [{"type": "battery", "stat_soc": BATTERY_SOC, "entity_capacity": "sensor.battery_capacity"}]
    )

    result = await _start_with_name(hass)
    result = await hass.config_entries.flow.async_configure(result["flow_id"], {"found": ["battery"]})

    (subentry,) = result["result"].get_subentries_of_type(SUBENTRY_SOURCE)
    assert subentry.data["battery"]["capacity_entity"] == "sensor.battery_capacity"


async def test_found_offers_generator_by_name(hass: HomeAssistant) -> None:
    """A generator is proposed from name hints, with the same data the add flow stores."""
    hass.states.async_set("sensor.generator_power", "0", {"unit_of_measurement": "W", "device_class": "power"})

    result = await _start_with_name(hass)
    assert result["step_id"] == "found"
    assert "Generator" in result["description_placeholders"]["found"]
    assert "sensor.generator_power" in result["description_placeholders"]["found"]
    result = await hass.config_entries.flow.async_configure(result["flow_id"], {"found": ["generator"]})

    (subentry,) = result["result"].get_subentries_of_type(SUBENTRY_SOURCE)
    assert subentry.title == "Generator"
    assert subentry.data == {
        "kind": "generator",
        "name": "Generator",
        "flow": {
            "entity_id": "sensor.generator_power",
            "role": "flow",
            "threshold": 50,
            "sign": 1,
            "max_age_s": 120,
        },
        "generator": {"household_may_start": False},
    }


async def test_found_drops_generator_sharing_grid_sensor(hass: HomeAssistant) -> None:
    """A generator sensor the grid proposal uses is dropped; a generator left with none is not proposed."""
    hass.states.async_set(GRID_ENTITY, "1500", {"unit_of_measurement": "W", "device_class": "power"})
    hass.states.async_set("sensor.generator_power", "0", {"unit_of_measurement": "W", "device_class": "power"})
    hass.states.async_set("sensor.generator_voltage", "230", {"unit_of_measurement": "V", "device_class": "voltage"})
    await _set_energy_sources(hass, [{"type": "grid", "stat_rate": "sensor.generator_power"}])

    result = await _start_with_name(hass)
    assert result["step_id"] == "found"
    result = await hass.config_entries.flow.async_configure(result["flow_id"], {"found": ["grid", "generator"]})

    sources = {s.data["kind"]: s.data for s in result["result"].get_subentries_of_type(SUBENTRY_SOURCE)}
    assert sources["grid"]["flow"]["entity_id"] == "sensor.generator_power"
    assert "sensor.generator_power" not in str(sources["generator"])
    assert sources["generator"]["voltage"]["voltage_entity"] == "sensor.generator_voltage"


async def test_found_generator_not_proposed_when_only_grid_sensors(hass: HomeAssistant) -> None:
    """A generator whose only sensor is the grid's is not proposed."""
    hass.states.async_set("sensor.generator_power", "0", {"unit_of_measurement": "W", "device_class": "power"})
    await _set_energy_sources(hass, [{"type": "grid", "stat_rate": "sensor.generator_power"}])

    result = await _start_with_name(hass)

    assert result["step_id"] == "found"
    schema = result["data_schema"].schema
    options = next(v for k, v in schema.items() if k == "found").config["options"]
    assert list(options) == ["grid"]


async def test_found_skipped_without_anything(hass: HomeAssistant) -> None:
    """Nothing to propose goes straight to the entry."""
    hass.states.async_set("sensor.kitchen_power", "5", {"unit_of_measurement": "W", "device_class": "power"})

    result = await _start_with_name(hass)

    assert result["type"] is FlowResultType.CREATE_ENTRY
    assert not result["result"].subentries


async def test_entry_nominal_voltage_follows_country(hass: HomeAssistant) -> None:
    """The created entry stores the country's nominal voltage."""
    hass.config.country = "US"

    result = await _start_with_name(hass)

    assert result["options"] == {"monitor_only": True, "nominal_v": 120}


def _source_subentry(kind: str) -> ConfigSubentryData:
    return ConfigSubentryData(
        subentry_type=SUBENTRY_SOURCE, title=kind, data={"kind": kind, "name": kind}, unique_id=None
    )


async def test_options_flow_battery_floor_only_with_battery(hass: HomeAssistant) -> None:
    """The battery floor is offered only when a battery source exists."""
    plain = MockConfigEntry(domain=DOMAIN, title="Plain", data={CONF_NAME: "Plain"})
    plain.add_to_hass(hass)
    with_battery = MockConfigEntry(
        domain=DOMAIN,
        title="Battery",
        data={CONF_NAME: "Battery"},
        subentries_data=[_source_subentry("battery")],
    )
    with_battery.add_to_hass(hass)

    plain_form = await hass.config_entries.options.async_init(plain.entry_id)
    battery_form = await hass.config_entries.options.async_init(with_battery.entry_id)

    assert plain_form["type"] is FlowResultType.FORM
    assert "battery_floor_pct" not in plain_form["data_schema"].schema
    assert "battery_floor_pct" in battery_form["data_schema"].schema
    assert "monitor_only" in plain_form["data_schema"].schema


async def test_options_flow_hides_the_floor_for_a_voltage_only_battery(hass: HomeAssistant) -> None:
    """A battery floor is a percentage, so a battery known only by its voltage has none."""
    entry = MockConfigEntry(
        domain=DOMAIN,
        title="Cabin",
        data={CONF_NAME: "Cabin"},
        subentries_data=[
            ConfigSubentryData(
                subentry_type=SUBENTRY_SOURCE,
                title="battery",
                data={"kind": "battery", "name": "battery", "battery": {"voltage_entity": "sensor.bat_v"}},
                unique_id=None,
            )
        ],
    )
    entry.add_to_hass(hass)

    form = await hass.config_entries.options.async_init(entry.entry_id)

    assert "battery_floor_pct" not in form["data_schema"].schema


async def test_options_flow_saves_options(hass: HomeAssistant) -> None:
    """The options flow stores flat options, flattening its sections, and the nominal voltage defaults by country."""
    hass.config.country = "US"
    entry = MockConfigEntry(
        domain=DOMAIN, title="Home", data={CONF_NAME: "Home"}, subentries_data=[_source_subentry("battery")]
    )
    entry.add_to_hass(hass)

    form = await hass.config_entries.options.async_init(entry.entry_id)
    nominal = next(key for key in form["data_schema"].schema if key == "nominal_v")
    assert nominal.default() == 120

    result = await hass.config_entries.options.async_configure(
        form["flow_id"],
        {
            "monitor_only": False,
            "margin_w": 100,
            "nominal_v": 120,
            "battery_floor_pct": 30,
            "notify_targets": ["notify.phone"],
            "override_durations_min": ["30", "90"],
            "pause_durations_min": ["60"],
            "house_load": {"mode": "measured", "entity_id": "sensor.house"},
            "advanced": {
                "restore_gap_s": 45,
                "settle_s": 6,
                "slow_sensor_warn_s": 4,
                "notify_rate_limit_s": 1800,
            },
        },
    )

    assert result["type"] is FlowResultType.CREATE_ENTRY
    assert result["data"] == {
        "monitor_only": False,
        "margin_w": 100,
        "nominal_v": 120,
        "battery_floor_pct": 30,
        "notify_targets": ["notify.phone"],
        "override_durations_min": [30, 90],
        "pause_durations_min": [60],
        "house_load": {"mode": "measured", "entity_id": "sensor.house"},
        "restore_gap_s": 45,
        "settle_s": 6,
        "slow_sensor_warn_s": 4,
        "notify_rate_limit_s": 1800,
    }


async def test_options_flow_house_load_needs_entity(hass: HomeAssistant) -> None:
    """A measured house load without an entity is rejected."""
    entry = MockConfigEntry(domain=DOMAIN, title="Home", data={CONF_NAME: "Home"})
    entry.add_to_hass(hass)
    form = await hass.config_entries.options.async_init(entry.entry_id)

    result = await hass.config_entries.options.async_configure(
        form["flow_id"],
        {
            "monitor_only": True,
            "margin_w": 0,
            "nominal_v": 230,
            "notify_targets": [],
            "override_durations_min": ["60"],
            "pause_durations_min": ["60"],
            "house_load": {"mode": "measured"},
            "advanced": {"restore_gap_s": 30, "settle_s": 5, "slow_sensor_warn_s": 5, "notify_rate_limit_s": 3600},
        },
    )

    assert result["type"] is FlowResultType.FORM
    assert result["errors"] == {"house_load": "house_load_entity_required"}


async def test_options_flow_rejects_bad_duration(hass: HomeAssistant) -> None:
    """A custom duration that is not a positive whole number of minutes is rejected."""
    entry = MockConfigEntry(domain=DOMAIN, title="Home", data={CONF_NAME: "Home"})
    entry.add_to_hass(hass)
    form = await hass.config_entries.options.async_init(entry.entry_id)

    result = await hass.config_entries.options.async_configure(
        form["flow_id"],
        {
            "monitor_only": True,
            "margin_w": 0,
            "nominal_v": 230,
            "notify_targets": [],
            "override_durations_min": ["abc"],
            "pause_durations_min": ["60"],
            "house_load": {"mode": "none"},
            "advanced": {"restore_gap_s": 30, "settle_s": 5, "slow_sensor_warn_s": 5, "notify_rate_limit_s": 3600},
        },
    )

    assert result["type"] is FlowResultType.FORM
    assert result["errors"] == {"override_durations_min": "invalid_duration"}


async def test_unparseable_entry_raises_config_entry_error(hass: HomeAssistant) -> None:
    """A stored configuration parse_entry cannot read ends setup with an error instead of a crash."""
    entry = MockConfigEntry(
        domain=DOMAIN,
        title="Home",
        data={CONF_NAME: "Home"},
        subentries_data=[
            ConfigSubentryData(subentry_type=SUBENTRY_SOURCE, title="Broken", data={"name": "no kind"}, unique_id=None)
        ],
    )
    entry.add_to_hass(hass)

    assert not await hass.config_entries.async_setup(entry.entry_id)

    assert entry.state is ConfigEntryState.SETUP_ERROR
    assert entry.reason is not None
    assert "kind" in entry.reason


async def test_setup_and_unload_entry(hass: HomeAssistant, init_integration: MockConfigEntry) -> None:
    """The entry loads, then unloads cleanly."""
    assert init_integration.state is ConfigEntryState.LOADED

    assert await hass.config_entries.async_unload(init_integration.entry_id)
    await hass.async_block_till_done()

    assert init_integration.state is ConfigEntryState.NOT_LOADED


async def test_found_titles_follow_language(hass: HomeAssistant) -> None:
    """Proposed sources are named in the user's language."""
    hass.config.language = "ar"
    hass.states.async_set("sensor.generator_power", "0", POWER)

    result = await _start_with_name(hass)
    result = await hass.config_entries.flow.async_configure(result["flow_id"], {"found": ["generator"]})

    (subentry,) = result["result"].get_subentries_of_type(SUBENTRY_SOURCE)
    assert subentry.title == "المولّد"
    assert subentry.data["name"] == "المولّد"


async def test_found_drops_status_sensor_with_unmatched_states(hass: HomeAssistant) -> None:
    """A status sensor whose states cannot be matched is left out; the other sensors still make the source."""
    hass.states.async_set("sensor.generator_power", "0", POWER)
    hass.states.async_set("sensor.generator_mode", "zzz", {"options": ["zzz", "qqq"]})

    result = await _start_with_name(hass)
    result = await hass.config_entries.flow.async_configure(result["flow_id"], {"found": ["generator"]})

    (subentry,) = result["result"].get_subentries_of_type(SUBENTRY_SOURCE)
    assert "sensor.generator_mode" not in str(subentry.data)
    assert subentry.data["flow"]["entity_id"] == "sensor.generator_power"


async def test_found_text_lists_only_sensors_the_proposal_uses(hass: HomeAssistant) -> None:
    """A status sensor with states nobody can match is dropped from the proposal and from the found text."""
    hass.states.async_set("sensor.generator_power", "0", {"unit_of_measurement": "W", "device_class": "power"})
    hass.states.async_set("sensor.generator_state", "weird", {"options": ["weird", "strange"]})

    result = await _start_with_name(hass)

    assert result["step_id"] == "found"
    assert "sensor.generator_power" in result["description_placeholders"]["found"]
    assert "generator_state" not in result["description_placeholders"]["found"]
