"""Tests for sensor state reading and unit normalisation."""

import math

import pytest

from custom_components.load_shedder.utils.units import (
    amps_from_watts,
    read_current_a,
    read_percent,
    read_power_w,
    read_voltage_v,
    watts_from_amps,
)
from homeassistant.const import PERCENTAGE
from homeassistant.core import State


def _state(value: str, unit: str | None) -> State:
    attributes = {} if unit is None else {"unit_of_measurement": unit}
    return State("sensor.test", value, attributes)


def test_read_power_unit_change() -> None:
    """The same entity switching from W to kW is re-normalised, not read as 500 kW."""
    assert read_power_w(State("sensor.p", "0.5", {"unit_of_measurement": "kW"})) == 500.0
    assert read_power_w(State("sensor.p", "500", {"unit_of_measurement": "W"})) == 500.0
    assert read_power_w(State("sensor.p", "1.5", {"unit_of_measurement": "kW"})) == 1500.0


def test_read_power_kw() -> None:
    """A kW reading is converted to watts."""
    assert read_power_w(_state("1.2", "kW")) == 1200.0


def test_read_power_w() -> None:
    """A W reading is returned unchanged."""
    assert read_power_w(_state("750", "W")) == 750.0


def test_read_power_sign() -> None:
    """The sign multiplies the reading, so an inverted sensor can be corrected."""
    assert read_power_w(_state("-500", "W"), sign=-1) == 500.0


@pytest.mark.parametrize("value", ["unknown", "unavailable", "", "nan", "inf", "-inf"])
def test_read_power_invalid(value: str) -> None:
    """Non-numeric and non-finite states are missing data, never 0."""
    assert read_power_w(_state(value, "W")) is None


def test_read_power_wh_rejected() -> None:
    """An energy unit is not a power unit and is rejected."""
    assert read_power_w(_state("5", "Wh")) is None


def test_read_power_missing_unit_rejected() -> None:
    """A power reading without a unit cannot be trusted."""
    assert read_power_w(_state("500", None)) is None


def test_read_power_none_state() -> None:
    """A missing entity yields None."""
    assert read_power_w(None) is None


def test_read_current_ma() -> None:
    """A mA reading is converted to amps."""
    assert read_current_a(_state("500", "mA")) == 0.5


def test_read_current_a() -> None:
    """An A reading is returned unchanged."""
    assert read_current_a(_state("6.5", "A")) == 6.5


def test_read_current_invalid() -> None:
    """Unknown states and unsupported units are missing data."""
    assert read_current_a(_state("unknown", "A")) is None
    assert read_current_a(_state("5", "kA")) is None
    assert read_current_a(None) is None


def test_read_voltage_v() -> None:
    """A voltage reading is returned in volts."""
    assert read_voltage_v(_state("230.4", "V")) == 230.4


def test_read_voltage_invalid() -> None:
    """Non-numeric voltage and unsupported units are missing data."""
    assert read_voltage_v(_state("nan", "V")) is None
    assert read_voltage_v(_state("230", "W")) is None
    assert read_voltage_v(None) is None


def test_read_percent() -> None:
    """A percentage reading is returned as a float."""
    assert read_percent(_state("42", PERCENTAGE)) == 42.0


def test_read_percent_invalid() -> None:
    """A percentage without the percent unit, or non-numeric, is missing data."""
    assert read_percent(_state("42", "W")) is None
    assert read_percent(_state("unavailable", PERCENTAGE)) is None
    assert read_percent(None) is None


def test_amps_from_watts_conservative() -> None:
    """Amps from watts divides by volts times power factor."""
    assert math.isclose(amps_from_watts(1100, 187, 0.85), 1100 / (187 * 0.85))
    assert math.isclose(amps_from_watts(1100, 187, 0.85), 6.92, abs_tol=0.01)


def test_watts_from_amps() -> None:
    """Watts from amps assumes a power factor of 1."""
    assert watts_from_amps(5, 220) == 1100.0
