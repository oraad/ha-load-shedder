"""
Diagnostics support for load_shedder.

https://contributors.home-assistant.io/core/integrations/diagnostics/
"""

from collections import deque
from collections.abc import Mapping
from dataclasses import asdict, is_dataclass
from datetime import date, datetime, time
from enum import Enum
import math
from typing import TYPE_CHECKING, Any

from custom_components.load_shedder.coordinator.base import referenced_entities
from homeassistant.helpers.redact import async_redact_data

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant

    from .data import LoadShedderConfigEntry

TO_REDACT: set[str] = {"name", "title", "notify_targets", "user_id", "tier"}
_DECISIONS_REPORTED = 50


def _plain(value: Any) -> Any:
    """
    Turn engine data into what JSON can hold.

    Returns:
        Dataclasses as dicts, datetimes as ISO text, sets, tuples and deques as lists, enums as their value.

    """
    if value is None or isinstance(value, (str, bool, int)):
        return value
    if isinstance(value, float):
        return value if math.isfinite(value) else None
    if isinstance(value, Enum):
        return _plain(value.value)
    if isinstance(value, (datetime, date, time)):
        return value.isoformat()
    if is_dataclass(value) and not isinstance(value, type):
        return _plain(asdict(value))
    if isinstance(value, Mapping):
        return {str(key): _plain(item) for key, item in value.items()}
    if isinstance(value, (set, frozenset)):
        return sorted((_plain(item) for item in value), key=str)
    if isinstance(value, (list, tuple, deque)):
        return [_plain(item) for item in value]
    return str(value)


async def async_get_config_entry_diagnostics(
    hass: HomeAssistant,
    entry: LoadShedderConfigEntry,
) -> dict[str, Any]:
    """
    Return diagnostics for a config entry.

    Returns:
        The redacted entry configuration, the parsed site, the readings the engine uses, the persisted runtime data
        and the latest snapshot with its last 50 decisions.

    """
    coordinator = entry.runtime_data.coordinator
    inputs: dict[str, Any] = {}
    for entity_id in sorted(referenced_entities(coordinator.site)):
        state = hass.states.get(entity_id)
        inputs[entity_id] = (
            None
            if state is None
            else {
                "state": state.state,
                "unit": state.attributes.get("unit_of_measurement"),
                "last_reported": state.last_reported.isoformat(),
            }
        )
    runtime = _plain(coordinator.runtime)
    snapshot = _plain(coordinator.data)
    runtime["decisions"] = runtime["decisions"][-_DECISIONS_REPORTED:]
    snapshot["decisions"] = snapshot["decisions"][-_DECISIONS_REPORTED:]
    return {
        "entry": {
            "version": entry.version,
            "minor_version": entry.minor_version,
            "state": entry.state.value,
            "data": async_redact_data(entry.data, TO_REDACT),
            "options": async_redact_data(entry.options, TO_REDACT),
        },
        "config": async_redact_data(_plain(coordinator.site), TO_REDACT),
        "inputs": inputs,
        "runtime": async_redact_data(runtime, TO_REDACT),
        "snapshot": async_redact_data(snapshot, TO_REDACT),
        "fights": sorted(coordinator.fights),
        "coordinator": {
            "last_update_success": coordinator.last_update_success,
            "last_exception": str(coordinator.last_exception) if coordinator.last_exception else None,
        },
    }
