"""Tests for the inverter sensor suggestions."""

from pytest_homeassistant.common import MockConfigEntry

from custom_components.load_shedder.config_flow_handler.inverter_hints import suggest_inverter_sensors
from homeassistant.core import HomeAssistant
from homeassistant.helpers import device_registry as dr, entity_registry as er

BATTERY = "sensor.battery_level"


def _power(hass: HomeAssistant, entity_id: str, value: str, name: str | None = None, unit: str = "W") -> None:
    attributes = {"unit_of_measurement": unit, "device_class": "power"}
    if name:
        attributes["friendly_name"] = name
    hass.states.async_set(entity_id, value, attributes)


def test_rated_power_on_battery_device_ranks_first(hass: HomeAssistant) -> None:
    """A maximum-output sensor on the battery's device beats one elsewhere that sorts first."""
    config_entry = MockConfigEntry(domain="test")
    config_entry.add_to_hass(hass)
    device = dr.async_get(hass).async_get_or_create(
        config_entry_id=config_entry.entry_id, identifiers={("test", "inv")}
    )
    registry = er.async_get(hass)
    registry.async_get_or_create("sensor", "test", "bat", suggested_object_id="battery_level", device_id=device.id)
    registry.async_get_or_create("sensor", "test", "rp", suggested_object_id="zz_rated_power", device_id=device.id)
    _power(hass, "sensor.aa_rated_power", "8000")
    _power(hass, "sensor.zz_rated_power", "5000")

    maximum, _output = suggest_inverter_sensors(hass, [BATTERY])

    assert maximum is not None
    assert maximum.entity_id == "sensor.zz_rated_power"
    assert maximum.value_w == 5000


def test_sensor_without_a_word_is_not_suggested(hass: HomeAssistant) -> None:
    """A power sensor whose names carry no hint word is left out."""
    _power(hass, "sensor.kitchen_power", "300")

    assert suggest_inverter_sensors(hass, []) == (None, None)


def test_battery_sensors_are_never_suggested(hass: HomeAssistant) -> None:
    """The battery's own sensors are skipped even when they carry a hint word."""
    _power(hass, "sensor.battery_rated_power", "5000")
    _power(hass, "sensor.battery_output_power", "100")

    assert suggest_inverter_sensors(hass, ["sensor.battery_rated_power", "sensor.battery_output_power"]) == (None, None)


def test_kw_sensor_reports_watts(hass: HomeAssistant) -> None:
    """A kilowatt sensor is reported in watts; a zero maximum is not offered."""
    _power(hass, "sensor.inverter_max_output", "8", unit="kW")
    _power(hass, "sensor.other_rated_power", "0")

    maximum, _output = suggest_inverter_sensors(hass, [])

    assert maximum is not None
    assert (maximum.entity_id, maximum.value_w) == ("sensor.inverter_max_output", 8000)


def test_output_differs_from_maximum(hass: HomeAssistant) -> None:
    """The output suggestion is never the maximum suggestion."""
    _power(hass, "sensor.inverter_output_power", "1200", name="Max output")
    _power(hass, "sensor.load_power", "900")

    maximum, output = suggest_inverter_sensors(hass, [])

    assert maximum is not None
    assert maximum.entity_id == "sensor.inverter_output_power"
    assert output is not None
    assert output.entity_id == "sensor.load_power"


def test_french_and_arabic_words_match(hass: HomeAssistant) -> None:
    """French and Arabic phrases in the friendly name count."""
    _power(hass, "sensor.a", "6000", name="Puissance nominale")
    _power(hass, "sensor.b", "700", name="قدرة الخرج")

    maximum, output = suggest_inverter_sensors(hass, [])

    assert maximum is not None
    assert maximum.entity_id == "sensor.a"
    assert output is not None
    assert output.entity_id == "sensor.b"
