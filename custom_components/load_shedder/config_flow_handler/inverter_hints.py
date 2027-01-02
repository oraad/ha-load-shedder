"""Suggest the sensors that describe a battery inverter: its maximum output and its output power."""

from collections.abc import Sequence
from dataclasses import dataclass

from custom_components.load_shedder.config_flow_handler.handler import _tokens
from custom_components.load_shedder.utils.units import read_power_w
from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry as er

__all__ = ["InverterCandidate", "suggest_inverter_sensors"]

_MAXIMUM_PHRASES = (
    "rated power",
    "max output",
    "maximum output",
    "nominal power",
    "puissance nominale",
    "puissance maximale",
    "القدرة الاسمية",
    "القدرة القصوى",
)
_OUTPUT_PHRASES = (
    "output power",
    "inverter power",
    "load power",
    "puissance de sortie",
    "puissance de charge",
    "قدرة الخرج",
    "قدرة الحمل",
)


@dataclass(frozen=True)
class InverterCandidate:
    """A sensor that could describe the inverter, with its reading in watts."""

    entity_id: str
    name: str
    value_w: float


def _matched_words(texts: Sequence[str], phrases: Sequence[str]) -> int:
    """
    Count the words of every phrase found as consecutive words in any text.

    Returns:
        The number of matched words; 0 when no phrase is found.

    """
    total = 0
    for phrase in phrases:
        wanted = _tokens(phrase)
        size = len(wanted)
        for text in texts:
            words = _tokens(text)
            if any(words[start : start + size] == wanted for start in range(len(words) - size + 1)):
                total += size
                break
    return total


def suggest_inverter_sensors(
    hass: HomeAssistant, battery_entities: Sequence[str]
) -> tuple[InverterCandidate | None, InverterCandidate | None]:
    """
    Rank the power sensors that could be the inverter's maximum output and output power.

    Returns:
        The best maximum-output candidate and the best output-power candidate, each None when nothing fits.

    """
    registry = er.async_get(hass)
    battery = set(battery_entities)
    battery_devices = {
        device_id
        for entity_id in battery
        if (entry := registry.async_get(entity_id)) and (device_id := entry.device_id)
    }
    maximum: list[tuple[tuple[int, int, str], InverterCandidate]] = []
    output: list[tuple[tuple[int, int, str], InverterCandidate]] = []
    for state in hass.states.async_all("sensor"):
        if state.entity_id in battery or (value := read_power_w(state)) is None:
            continue
        texts = (state.entity_id.partition(".")[2], state.name)
        entry = registry.async_get(state.entity_id)
        elsewhere = 0 if entry and entry.device_id in battery_devices else 1
        candidate = InverterCandidate(state.entity_id, state.name, value)
        if value > 0 and (words := _matched_words(texts, _MAXIMUM_PHRASES)):
            maximum.append(((elsewhere, -words, state.entity_id), candidate))
        if words := _matched_words(texts, _OUTPUT_PHRASES):
            output.append(((elsewhere, -words, state.entity_id), candidate))
    best_max = min(maximum, key=lambda item: item[0])[1] if maximum else None
    rest = [item for item in output if item[1] != best_max]
    best_out = min(rest, key=lambda item: item[0])[1] if rest else None
    return best_max, best_out
