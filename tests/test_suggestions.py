"""Tests for the sensor suggestions: the Energy dashboard's choice and name hints."""

from typing import Any

from pytest_homeassistant.common import MockConfigEntry

from custom_components.load_shedder.config_flow_handler.handler import NAME_HINTS, async_suggest_sensors
from custom_components.load_shedder.const import DOMAIN, SUBENTRY_LOAD, SUBENTRY_SOURCE
from homeassistant.components.energy.data import async_get_manager
from homeassistant.config_entries import ConfigSubentryData
from homeassistant.const import CONF_NAME
from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry as er


def _sub(subentry_id: str, subentry_type: str, title: str, data: dict[str, Any]) -> ConfigSubentryData:
    return ConfigSubentryData(
        subentry_id=subentry_id, subentry_type=subentry_type, title=title, unique_id=None, data={"name": title, **data}
    )


def _site(*subentries: ConfigSubentryData, entry_id: str = "site1") -> MockConfigEntry:
    return MockConfigEntry(
        domain=DOMAIN, title="Home", data={CONF_NAME: "Home"}, subentries_data=list(subentries), entry_id=entry_id
    )


async def _set_energy_sources(hass: HomeAssistant, sources: list[dict[str, Any]]) -> None:
    manager = await async_get_manager(hass)
    await manager.async_update({"energy_sources": sources})  # type: ignore[typeddict-item]


def _power(hass: HomeAssistant, entity_id: str, name: str | None = None, state: str = "100") -> None:
    attributes: dict[str, Any] = {"unit_of_measurement": "W", "device_class": "power"}
    if name:
        attributes["friendly_name"] = name
    hass.states.async_set(entity_id, state, attributes)


async def test_generator_suggested_by_name(hass: HomeAssistant) -> None:
    """Sensors whose names say generator are suggested; others are not."""
    _power(hass, "sensor.generator_power")
    hass.states.async_set("sensor.gen_voltage", "230", {"unit_of_measurement": "V", "device_class": "voltage"})
    _power(hass, "sensor.kitchen_power")

    suggestion = await async_suggest_sensors(hass, None, "generator")

    assert suggestion.entity_ids == ("sensor.generator_power", "sensor.gen_voltage")
    assert not suggestion.shared_with


async def test_arabic_name_hint(hass: HomeAssistant) -> None:
    """A friendly name with an Arabic hint matches."""
    _power(hass, "sensor.meter_1", "مولد قدرة")
    _power(hass, "sensor.other", "عداد")

    suggestion = await async_suggest_sensors(hass, None, "generator")

    assert suggestion.entity_ids == ("sensor.meter_1",)


async def test_multi_word_hint(hass: HomeAssistant) -> None:
    """A multi-word hint matches consecutive tokens."""
    _power(hass, "sensor.x", "Groupe électrogène puissance")

    assert (await async_suggest_sensors(hass, None, "generator")).entity_ids == ("sensor.x",)
    assert "groupe-électrogène" in NAME_HINTS["generator"]


async def test_gen_token_not_substring(hass: HomeAssistant) -> None:
    """A hint inside a longer word does not match."""
    _power(hass, "sensor.oxygen_level")

    assert (await async_suggest_sensors(hass, None, "generator")).entity_ids == ()


async def test_grid_from_energy_with_sign(hass: HomeAssistant) -> None:
    """The Energy dashboard's grid sensor leads, with its sign."""
    _power(hass, "sensor.house_import")
    _power(hass, "sensor.mains_power")
    await _set_energy_sources(
        hass,
        [
            {
                "type": "grid",
                "flow_from": [],
                "flow_to": [],
                "cost_adjustment_day": 0,
                "power_config": {"stat_rate_inverted": "sensor.house_import"},
            }
        ],
    )

    suggestion = await async_suggest_sensors(hass, None, "grid")

    assert suggestion.entity_ids == ("sensor.house_import",)
    assert suggestion.signs == {"sensor.house_import": -1}


async def test_battery_and_solar_from_energy(hass: HomeAssistant) -> None:
    """Battery and solar sensors come from the Energy dashboard."""
    hass.states.async_set("sensor.soc", "50", {"unit_of_measurement": "%", "device_class": "battery"})
    _power(hass, "sensor.bat_power")
    _power(hass, "sensor.pv1")
    _power(hass, "sensor.pv2")
    await _set_energy_sources(
        hass,
        [
            {
                "type": "battery",
                "stat_energy_from": "x",
                "stat_energy_to": "y",
                "stat_soc": "sensor.soc",
                "stat_rate": "sensor.bat_power",
                "capacity": 10.0,
            },
            {"type": "solar", "stat_energy_from": "z", "stat_rate": "sensor.pv1"},
            {"type": "solar", "stat_energy_from": "w", "stat_rate": "sensor.pv2"},
        ],
    )

    battery = await async_suggest_sensors(hass, None, "battery")
    solar = await async_suggest_sensors(hass, None, "solar")

    assert battery.entity_ids == ("sensor.soc", "sensor.bat_power")
    assert battery.signs == {"sensor.bat_power": 1}
    assert battery.capacity_kwh == 10.0
    assert solar.entity_ids == ("sensor.pv1", "sensor.pv2")


async def test_one_per_class(hass: HomeAssistant) -> None:
    """Only the first sensor of each class is suggested."""
    _power(hass, "sensor.grid_a")
    _power(hass, "sensor.grid_b")
    hass.states.async_set("sensor.grid_v", "230", {"unit_of_measurement": "V"})
    hass.states.async_set("sensor.grid_v2", "230", {"unit_of_measurement": "V"})

    suggestion = await async_suggest_sensors(hass, None, "grid")

    assert suggestion.entity_ids == ("sensor.grid_a", "sensor.grid_v")


async def test_unavailable_excluded_unknown_allowed(hass: HomeAssistant) -> None:
    """An unavailable or missing sensor is skipped; an unknown one is kept."""
    _power(hass, "sensor.gen_a", state="unavailable")
    hass.states.async_set("sensor.gen_v", "unknown", {"unit_of_measurement": "V"})

    assert (await async_suggest_sensors(hass, None, "generator")).entity_ids == ("sensor.gen_v",)


async def test_excludes_loads_and_other_sites(hass: HomeAssistant) -> None:
    """Sensors loads, other sites and this site's battery and solar use are not suggested."""
    for entity_id in ("load_p", "other_site", "own_bat", "own_pv", "excluded", "free"):
        _power(hass, f"sensor.grid_{entity_id}")
        await hass.async_block_till_done()
    this = _site(
        _sub("bat", SUBENTRY_SOURCE, "Pack", {"kind": "battery", "battery": {"power_entity": "sensor.grid_own_bat"}}),
        _sub("sol", SUBENTRY_SOURCE, "Roof", {"kind": "solar", "solar_entities": ["sensor.grid_own_pv"]}),
        _sub("g2", SUBENTRY_SOURCE, "G2", {"kind": "generator", "flow": {"entity_id": "sensor.grid_excluded"}}),
        _sub("load", SUBENTRY_LOAD, "Boiler", {"entity_id": "switch.b", "power_entity": "sensor.grid_load_p"}),
        entry_id="this",
    )
    other = _site(
        _sub("o", SUBENTRY_SOURCE, "Mains", {"kind": "grid", "flow": {"entity_id": "sensor.grid_other_site"}}),
        entry_id="other",
    )
    this.add_to_hass(hass)
    other.add_to_hass(hass)

    suggestion = await async_suggest_sensors(hass, this, "grid", exclude_source="g2")

    assert suggestion.entity_ids == ("sensor.grid_free",)


async def test_first_setup_excludes_every_existing_site(hass: HomeAssistant) -> None:
    """Without a site, every existing source and load is excluded."""
    _power(hass, "sensor.grid_used")
    _power(hass, "sensor.grid_free")
    existing = _site(
        _sub("o", SUBENTRY_SOURCE, "Mains", {"kind": "grid", "flow": {"entity_id": "sensor.grid_used"}}),
    )
    existing.add_to_hass(hass)

    assert (await async_suggest_sensors(hass, None, "grid")).entity_ids == ("sensor.grid_free",)


async def test_exclude_source_leaves_its_sensors_out(hass: HomeAssistant) -> None:
    """The source being edited is neither suggested nor reported as sharing."""
    _power(hass, "sensor.grid_inverter")
    this = _site(
        _sub("g1", SUBENTRY_SOURCE, "Mains", {"kind": "grid", "flow": {"entity_id": "sensor.grid_inverter"}}),
        entry_id="this",
    )
    this.add_to_hass(hass)

    suggestion = await async_suggest_sensors(hass, this, "grid", exclude_source="g1")

    assert suggestion.entity_ids == ()
    assert not suggestion.shared_with


async def test_shared_with_lists_other_external_source(hass: HomeAssistant) -> None:
    """A sensor another grid or generator of this site reads is suggested and reported as shared."""
    _power(hass, "sensor.generator_inverter")
    this = _site(
        _sub("g1", SUBENTRY_SOURCE, "Mains", {"kind": "grid", "flow": {"entity_id": "sensor.generator_inverter"}}),
        entry_id="this",
    )
    this.add_to_hass(hass)

    suggestion = await async_suggest_sensors(hass, this, "generator")

    assert suggestion.entity_ids == ("sensor.generator_inverter",)
    assert suggestion.shared_with == {"sensor.generator_inverter": "g1"}


async def test_nothing_found_is_empty(hass: HomeAssistant) -> None:
    """With no Energy configuration and no hints the suggestion is empty."""
    _power(hass, "sensor.kitchen_power")

    suggestion = await async_suggest_sensors(hass, None, "generator")

    assert suggestion.entity_ids == ()
    assert not suggestion.signs
    assert suggestion.capacity_kwh is None


async def test_own_entities_never_suggested(hass: HomeAssistant) -> None:
    """Entities of this integration (any site) are never suggested, so they cannot pre-answer a shared input."""
    registry = er.async_get(hass)
    registry.async_get_or_create("sensor", DOMAIN, "site_gen_flow", suggested_object_id="generator_flow")
    _power(hass, "sensor.generator_flow", "Generator flow")
    _power(hass, "sensor.generator_power")
    existing = _site(
        _sub("g1", SUBENTRY_SOURCE, "Generator", {"kind": "generator", "flow": {"entity_id": "sensor.generator_flow"}}),
    )
    existing.add_to_hass(hass)

    for entry in (None, existing):
        suggestion = await async_suggest_sensors(hass, entry, "generator")

        assert suggestion.entity_ids == ("sensor.generator_power",)
        assert not suggestion.shared_with
