"""Turn raw entity states into debounced per-source evidence and rank it into a presence."""

from collections.abc import Mapping
from dataclasses import dataclass
from datetime import datetime
import math

from custom_components.load_shedder.const import DEFAULT_LOSS_REACT_S, DEFAULT_PRESENCE_SETTLE_S
from custom_components.load_shedder.data import EvidenceSpec
from custom_components.load_shedder.utils.status_words import status_word
from custom_components.load_shedder.utils.units import read_current_a, read_power_w, read_voltage_v
from homeassistant.const import UnitOfElectricCurrent, UnitOfElectricPotential, UnitOfPower
from homeassistant.core import State

_POWER_UNITS = frozenset(UnitOfPower)
_CURRENT_UNITS = frozenset({UnitOfElectricCurrent.AMPERE, UnitOfElectricCurrent.MILLIAMPERE})
_VOLTAGE_UNITS = frozenset(UnitOfElectricPotential)

_RANK = ("flow", "position", "line_live", "status")
_CONNECTED_STATUS = ("connected", "running")
_STATUS_VALUES = (*_CONNECTED_STATUS, "starting", "off")


def _read_numeric(spec: EvidenceSpec, state: State) -> float | None:
    """Read the state by its unit; unit-less values are plain floats, unreadable is None."""
    unit = state.attributes.get("unit_of_measurement")
    if unit in _POWER_UNITS:
        return read_power_w(state, spec.sign)
    if unit in _CURRENT_UNITS:
        current = read_current_a(state)
        return None if current is None else current * spec.sign
    if unit in _VOLTAGE_UNITS:
        return read_voltage_v(state)
    if unit is not None:
        return None
    try:
        value = float(state.state)
    except ValueError:
        return None
    return value * spec.sign if math.isfinite(value) else None


def evaluate_evidence(
    spec: EvidenceSpec, state: State | None, now: datetime, max_age_s: float | None = None
) -> bool | str | None:
    """
    Evaluate one evidence entity; missing, unreadable or (for numeric readings) stale input is None.

    Binary and state-mapped evidence is pushed on change, so it never ages out: only ``unavailable`` or
    ``unknown`` makes it unreadable. The maximum age applies to numeric readings: ``max_age_s`` when given (the
    window learned from the sensor's report rate), else the configured one. A status state its map does not list is
    read as a common status word ("Running", "on grid").
    """
    if state is None:
        return None
    if spec.role in ("position", "status"):
        if state.state in ("unknown", "unavailable", ""):
            return None
        state_map = spec.state_map
        if spec.role == "position":
            return state.state if state_map is None else state_map.get(state.state)
        if state_map is not None and state.state in state_map:
            mapped = state_map[state.state]
            return mapped if mapped in _STATUS_VALUES else None
        return state.state if state.state in _STATUS_VALUES else status_word(state.state)
    if spec.role in ("flow", "line_live") and spec.threshold is not None:
        if (now - state.last_reported).total_seconds() > (spec.max_age_s if max_age_s is None else max_age_s):
            return None
        value = _read_numeric(spec, state)
        return None if value is None else value >= spec.threshold
    if state.state in ("unknown", "unavailable", ""):
        return None
    return state.state in (spec.on_states or ("on",))


class DebouncedFlag:
    """Hold a boolean steady until the raw value has stayed changed long enough."""

    def __init__(
        self,
        on_delay_s: float = DEFAULT_PRESENCE_SETTLE_S,
        off_delay_s: float = DEFAULT_LOSS_REACT_S,
    ) -> None:
        """Set the delays for turning on and off."""
        self._on_delay_s = on_delay_s
        self._off_delay_s = off_delay_s
        self._stable: bool | None = None
        self._pending: bool | None = None
        self._since: datetime | None = None

    def update(self, raw: bool | None, now: datetime) -> bool | None:
        """Feed the raw value; return the debounced value. None passes through at once, keeping the settled value."""
        if raw is None:
            self._pending = self._since = None
            return None
        if raw == self._stable:
            self._pending = self._since = None
            return self._stable
        if raw != self._pending or self._since is None:
            self._pending = raw
            self._since = now
        delay = self._on_delay_s if raw else self._off_delay_s
        if (now - self._since).total_seconds() >= delay:
            self._stable = raw
            self._pending = self._since = None
        return self._stable


@dataclass
class Presence:
    """What the evidence says about one source."""

    available: bool | None
    connected: bool | None
    starting: bool
    evidence: str
    decided_by: str | None


def _connected_from(role: str, value: bool | str, source_id: str | None) -> bool:
    """Interpret one ranked signal as 'this source is connected'."""
    if isinstance(value, bool):
        return value
    if role == "position":
        return value == source_id
    return value in _CONNECTED_STATUS


def source_presence(signals: Mapping[str, bool | str | None], *, source_id: str | None = None) -> Presence:
    """Rank flow > position > line_live > status into a presence; hints never set ``connected``."""
    connected: bool | None = None
    evidence = "no evidence"
    decided_by: str | None = None
    for role in _RANK:
        value = signals.get(role)
        if value is None:
            continue
        connected = _connected_from(role, value, source_id)
        evidence = f"{role}: {value}"
        decided_by = role
        break
    line_live = signals.get("line_live")
    available = line_live if isinstance(line_live, bool) else connected
    status = signals.get("status")
    hint = signals.get("hint")
    if hint is not None:
        evidence += f" (hint: {hint})"
    return Presence(available, connected, status == "starting" and connected is not True, evidence, decided_by)
