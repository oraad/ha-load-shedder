"""Live values and measured update intervals shown on the subentry forms."""

from collections.abc import Iterable
from dataclasses import dataclass
from datetime import datetime
from typing import Any

from custom_components.load_shedder.const import DEFAULT_FLOW_THRESHOLD_A, DEFAULT_FLOW_THRESHOLD_W
from custom_components.load_shedder.utils.interval import UpdateIntervalTracker
from custom_components.load_shedder.utils.units import (
    read_current_a,
    read_energy_kwh,
    read_percent,
    read_power_w,
    read_voltage_v,
)
from homeassistant.components.recorder import get_instance
from homeassistant.components.recorder.history import get_last_state_changes
from homeassistant.const import PERCENTAGE, UnitOfElectricCurrent, UnitOfElectricPotential, UnitOfEnergy, UnitOfPower
from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry as er

NO_VALUE = "-"
_HISTORY_STATES = 20
_UNREADABLE = ("unknown", "unavailable", "")


@dataclass(frozen=True, slots=True)
class SensorInfo:
    """What the flow knows about a chosen sensor: enough to infer its role without reading Home Assistant."""

    entity_id: str
    domain: str
    device_class: str | None
    unit: str | None
    numeric: bool
    options: tuple[str, ...]
    name: str
    state: str | None = None


def describe_entity(hass: HomeAssistant, entity_id: str) -> SensorInfo:
    """
    Collect what role inference needs to know about an entity.

    Returns:
        The entity's domain, device class, unit, numeric-ness, options, display name and current state.

    """
    state = hass.states.get(entity_id)
    attributes = {} if state is None else state.attributes
    device_class = attributes.get("device_class")
    if device_class is None and (entry := er.async_get(hass).async_get(entity_id)) is not None:
        device_class = entry.device_class or entry.original_device_class
    return SensorInfo(
        entity_id=entity_id,
        domain=entity_id.partition(".")[0],
        device_class=device_class,
        unit=attributes.get("unit_of_measurement"),
        numeric=is_numeric_entity(hass, entity_id),
        options=tuple(str(option) for option in attributes.get("options") or ()),
        name=attributes.get("friendly_name") or entity_id,
        state=None if state is None else state.state,
    )


def is_numeric_entity(hass: HomeAssistant, entity_id: str) -> bool:
    """
    Tell whether an entity reports a number (compared with a threshold) rather than a state (compared with on-states).

    Returns:
        True for a sensor that is not yet known, or that has a unit, a state class or a numeric state.

    """
    if entity_id.partition(".")[0] != "sensor":
        return False
    state = hass.states.get(entity_id)
    if state is None or state.attributes.get("unit_of_measurement") is not None:
        return True
    if state.attributes.get("state_class") is not None:
        return True
    try:
        float(state.state)
    except ValueError:
        return False
    return True


def numeric_or_unknown(hass: HomeAssistant, entity_id: str) -> bool | None:
    """
    Tell whether an entity reports a number, or None when a sensor has no state yet and so cannot be told.

    Returns:
        None for a ``sensor`` without a state, otherwise what ``is_numeric_entity`` says.

    """
    if entity_id.partition(".")[0] == "sensor" and hass.states.get(entity_id) is None:
        return None
    return is_numeric_entity(hass, entity_id)


def default_flow_threshold(hass: HomeAssistant, entity_id: str) -> float:
    """
    Pick the "this source carries load" threshold by the sensor's unit.

    Returns:
        0.2 for a current sensor, 50 otherwise.

    """
    state = hass.states.get(entity_id)
    unit = None if state is None else state.attributes.get("unit_of_measurement")
    return DEFAULT_FLOW_THRESHOLD_A if unit in frozenset(UnitOfElectricCurrent) else DEFAULT_FLOW_THRESHOLD_W


def states_of(hass: HomeAssistant, entity_id: str, mapped: Iterable[str] = ()) -> list[str]:
    """
    List the states of a sensor: its options, else its readable state, then the mapped states it no longer reports.

    Returns:
        The state names, without repeats.

    """
    names = list(describe_entity(hass, entity_id).options)
    if not names and (state := hass.states.get(entity_id)) is not None and state.state not in _UNREADABLE:
        names = [state.state]
    return list(dict.fromkeys([*names, *mapped]))


def format_number(value: float) -> str:
    """
    Format a number with at most one decimal and no trailing zeros.

    Returns:
        The text, for example "820" or "1.5"; "0" for anything that rounds to zero, never "-0".

    """
    text = f"{value:.1f}".rstrip("0").rstrip(".")
    return "0" if text == "-0" else text


def live_text(hass: HomeAssistant, entity_id: str | None, sign: int = 1) -> str:
    """
    Describe what the integration reads from a sensor, in base units with ``sign`` applied.

    Returns:
        For example "820 W", "64 %" or "10 kWh"; a dash when the sensor is missing or unreadable.

    """
    state = None if entity_id is None else hass.states.get(entity_id)
    if state is None:
        return NO_VALUE
    unit = state.attributes.get("unit_of_measurement")
    if unit is None:
        return NO_VALUE if state.state in _UNREADABLE else state.state
    if unit in frozenset(UnitOfPower):
        power = read_power_w(state, sign)
        return NO_VALUE if power is None else f"{format_number(power)} W"
    if unit in frozenset(UnitOfElectricCurrent):
        current = read_current_a(state)
        return NO_VALUE if current is None else f"{format_number(current * sign)} A"
    if unit in frozenset(UnitOfElectricPotential):
        volts = read_voltage_v(state)
        return NO_VALUE if volts is None else f"{format_number(volts)} V"
    if unit == PERCENTAGE:
        percent = read_percent(state)
        return NO_VALUE if percent is None else f"{format_number(percent)} %"
    if unit in frozenset(UnitOfEnergy):
        energy = read_energy_kwh(state)
        return NO_VALUE if energy is None else f"{format_number(energy)} kWh"
    return NO_VALUE


def summed_power_text(hass: HomeAssistant, entity_ids: Iterable[str]) -> str:
    """
    Add up the readable power sensors.

    Returns:
        For example "1500 W"; a dash when none can be read.

    """
    readings = [power for entity_id in entity_ids if (power := read_power_w(hass.states.get(entity_id))) is not None]
    return f"{format_number(sum(readings))} W" if readings else NO_VALUE


async def async_recent_update_times(hass: HomeAssistant, entity_id: str) -> list[datetime]:
    """
    Read when a sensor last changed state, from the recorder.

    Returns:
        The times, oldest first; empty when the recorder is not loaded or has no history.

    """
    if "recorder" not in hass.config.components:
        return []
    history = await get_instance(hass).async_add_executor_job(get_last_state_changes, hass, _HISTORY_STATES, entity_id)
    return sorted(state.last_updated for state in history.get(entity_id, []))


async def async_update_interval_s(hass: HomeAssistant, entity_id: str) -> float | None:
    """
    Measure how often a sensor updates.

    Returns:
        The median seconds between the last state changes, or None when unknown.

    """
    tracker = UpdateIntervalTracker()
    for timestamp in await async_recent_update_times(hass, entity_id):
        tracker.record(timestamp)
    return tracker.median_s


def is_blank(value: Any) -> bool:
    """Tell whether a submitted value means "not set": nothing, an empty text or an empty list (never 0)."""
    return value is None or value in ("", [])
