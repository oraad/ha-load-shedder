"""Read the engine's numeric inputs from a state view; unreadable input is None, never 0."""

from dataclasses import dataclass
from datetime import datetime

from custom_components.load_shedder.coordinator.engine_types import StateView
from custom_components.load_shedder.data import BatterySpec, EvidenceSpec, SiteConfig, SourceSpec
from custom_components.load_shedder.utils.units import read_current_a, read_power_w
from homeassistant.core import State

_WH_PER_KWH = 1000.0


@dataclass(frozen=True, slots=True)
class Reading:
    """One flow reading with the time the sensor reported it."""

    watts: float | None
    amps: float | None
    ts: datetime


def read_flow(spec: EvidenceSpec, state: State | None) -> Reading | None:
    """Read a flow sensor in watts or amps; None when it cannot be read."""
    if state is None:
        return None
    watts = read_power_w(state, spec.sign)
    amps = read_current_a(state)
    if amps is not None:
        amps *= spec.sign
    if watts is None and amps is None:
        return None
    return Reading(watts, amps, state.last_reported)


def on_off(state: State | None) -> bool | None:
    """Read an on/off entity; anything else is None."""
    if state is None or state.state not in ("on", "off"):
        return None
    return state.state == "on"


def read_kwh(state: State | None) -> float | None:
    """Read a capacity in kWh from a kWh or Wh sensor."""
    if state is None:
        return None
    try:
        value = float(state.state)
    except ValueError:
        return None
    unit = state.attributes.get("unit_of_measurement")
    if unit == "Wh":
        return value / _WH_PER_KWH
    return value if unit in (None, "kWh") else None


def battery_source(config: SiteConfig) -> SourceSpec | None:
    """Return the battery source, if one is configured."""
    return next((s for s in config.sources.values() if s.kind == "battery" and s.battery is not None), None)


def battery_discharge_w(spec: BatterySpec | None, states: StateView) -> float | None:
    """Return the battery discharge in watts, positive when discharging."""
    if spec is None or spec.power_entity is None:
        return None
    power = read_power_w(states(spec.power_entity))
    return None if power is None else power * spec.power_sign


def battery_capacity_kwh(spec: BatterySpec | None, states: StateView) -> float | None:
    """Return the battery capacity in kWh, from the configured value or entity."""
    if spec is None:
        return None
    if spec.capacity_kwh is not None:
        return spec.capacity_kwh
    return None if spec.capacity_entity is None else read_kwh(states(spec.capacity_entity))


def solar_entities(config: SiteConfig) -> list[str]:
    """Return every configured solar power entity."""
    return [entity for source in config.sources.values() for entity in source.solar_entities]


def solar_w(config: SiteConfig, states: StateView) -> float | None:
    """Return the summed solar power; None when none is configured or one is unreadable."""
    entities = solar_entities(config)
    if not entities:
        return None
    values = [read_power_w(states(entity)) for entity in entities]
    return None if any(value is None for value in values) else sum(v for v in values if v is not None)


def oldest_report(states: list[State | None]) -> datetime | None:
    """Return the earliest ``last_reported`` among the states that exist: a sum is as fresh as its oldest term."""
    stamps = [state.last_reported for state in states if state is not None]
    return min(stamps, default=None)
