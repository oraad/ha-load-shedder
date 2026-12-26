"""Read sensor states as finite numbers in base units. Bad or unsupported input is None, never 0."""

from collections.abc import Mapping
import math

from homeassistant.const import PERCENTAGE, UnitOfElectricCurrent, UnitOfElectricPotential, UnitOfEnergy, UnitOfPower
from homeassistant.core import State

_POWER_TO_W: Mapping[str, float] = {UnitOfPower.WATT: 1.0, UnitOfPower.KILO_WATT: 1000.0}
_CURRENT_TO_A: Mapping[str, float] = {UnitOfElectricCurrent.AMPERE: 1.0, UnitOfElectricCurrent.MILLIAMPERE: 0.001}
_VOLTAGE_TO_V: Mapping[str, float] = {
    UnitOfElectricPotential.VOLT: 1.0,
    UnitOfElectricPotential.MILLIVOLT: 0.001,
    UnitOfElectricPotential.KILOVOLT: 1000.0,
}
_PERCENT: Mapping[str, float] = {PERCENTAGE: 1.0}
_ENERGY_TO_KWH: Mapping[str, float] = {UnitOfEnergy.KILO_WATT_HOUR: 1.0, UnitOfEnergy.WATT_HOUR: 0.001}


def _finite_state(state: State | None) -> float | None:
    """Return the state as a finite float, or None for unknown, unavailable, empty, nan or inf."""
    if state is None:
        return None
    try:
        value = float(state.state)
    except ValueError:
        return None
    return value if math.isfinite(value) else None


def _read_scaled(state: State | None, factors: Mapping[str, float], sign: int = 1) -> float | None:
    """Read a finite state and scale it by its unit; units outside ``factors`` are None."""
    value = _finite_state(state)
    if state is None or value is None:
        return None
    unit = state.attributes.get("unit_of_measurement")
    if not isinstance(unit, str) or unit not in factors:
        return None
    return value * factors[unit] * sign


_ACCEPTED_UNITS: Mapping[str, Mapping[str, float]] = {
    "power": _POWER_TO_W,
    "current": _CURRENT_TO_A,
    "voltage": _VOLTAGE_TO_V,
    "percent": _PERCENT,
}


def has_unusable_unit(state: State | None, *kinds: str) -> bool:
    """
    Say whether a sensor reports a number in a unit none of the readers of ``kinds`` accepts.

    Returns:
        True for a finite reading with a missing or unsupported unit; a missing reading is a different problem.

    """
    if state is None or _finite_state(state) is None:
        return False
    unit = state.attributes.get("unit_of_measurement")
    return not any(isinstance(unit, str) and unit in _ACCEPTED_UNITS[kind] for kind in kinds)


def read_power_w(state: State | None, sign: int = 1) -> float | None:
    """Read a power sensor in watts, multiplied by ``sign`` to correct an inverted sensor."""
    return _read_scaled(state, _POWER_TO_W, sign)


def read_current_a(state: State | None) -> float | None:
    """Read a current sensor in amps."""
    return _read_scaled(state, _CURRENT_TO_A)


def read_voltage_v(state: State | None) -> float | None:
    """Read a voltage sensor in volts."""
    return _read_scaled(state, _VOLTAGE_TO_V)


def read_percent(state: State | None) -> float | None:
    """Read a percentage sensor as a number from 0 to 100 (as reported)."""
    return _read_scaled(state, _PERCENT)


def read_energy_kwh(state: State | None) -> float | None:
    """Read an energy sensor, such as a battery capacity, in kWh."""
    return _read_scaled(state, _ENERGY_TO_KWH)


def amps_from_watts(watts: float, volts: float, pf: float) -> float:
    """Estimate amps drawn for a load of ``watts`` at ``volts`` with power factor ``pf``."""
    return watts / (volts * pf)


def watts_from_amps(amps: float, volts: float) -> float:
    """Estimate watts for ``amps`` at ``volts``, assuming power factor 1."""
    return amps * volts
