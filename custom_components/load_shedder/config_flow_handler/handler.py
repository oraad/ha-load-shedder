"""Logic shared by the flows: proposing sources from the Energy dashboard."""

from collections.abc import Iterable, Mapping
from dataclasses import dataclass, field
from typing import Any
import unicodedata

from custom_components.load_shedder.config_flow_handler.live import SensorInfo, describe_entity
from custom_components.load_shedder.config_flow_handler.validators.roles import (
    SensorClass,
    _normal,
    classify,
    entities_of,
    source_words,
)
from custom_components.load_shedder.const import DOMAIN, SUBENTRY_LOAD, SUBENTRY_SOURCE
from homeassistant.components.energy.data import async_get_manager
from homeassistant.config_entries import ConfigEntry, ConfigSubentryData
from homeassistant.const import STATE_UNAVAILABLE
from homeassistant.core import HomeAssistant, valid_entity_id
from homeassistant.helpers import device_registry as dr, entity_registry as er


@dataclass
class EnergyProposal:
    """Sources the Energy dashboard suggests, and the statistic ids that could not be used."""

    sources: dict[str, ConfigSubentryData] = field(default_factory=dict)
    skipped: list[str] = field(default_factory=list)


def _usable(hass: HomeAssistant, proposal: EnergyProposal, statistic_id: str | None) -> str | None:
    """
    Return the statistic id when it is a known entity; otherwise note it as skipped.

    Returns:
        The entity id, or None.

    """
    if not statistic_id:
        return None
    if valid_entity_id(statistic_id) and hass.states.get(statistic_id) is not None:
        return statistic_id
    if statistic_id not in proposal.skipped:
        proposal.skipped.append(statistic_id)
    return None


def _is_entity(hass: HomeAssistant, statistic_id: str | None) -> bool:
    return statistic_id is not None and valid_entity_id(statistic_id) and hass.states.get(statistic_id) is not None


def _power_config_pair(source: dict[str, Any]) -> tuple[str, int] | None:
    """
    Read the raw power statistic and its sign from an Energy ``power_config``.

    The two-sensor form uses its "from" sensor (consumption / discharge); the "to" sensor is ignored.

    Returns:
        The statistic id and the sign, or None when there is no ``power_config`` statistic.

    """
    config = source.get("power_config") or {}
    if "stat_rate" in config:
        return config["stat_rate"], 1
    if "stat_rate_inverted" in config:
        return config["stat_rate_inverted"], -1
    if "stat_rate_from" in config:
        return config["stat_rate_from"], 1
    return None


def _power(hass: HomeAssistant, proposal: EnergyProposal, source: dict[str, Any]) -> tuple[str, int] | None:
    """
    Pick the power entity of an Energy source.

    Energy's own top-level ``stat_rate`` is its normalised power sensor (positive = import /
    discharge), so it is used with sign 1 when it is an entity. Otherwise the raw ``power_config``
    is read; statistic ids that are not entities are noted as skipped.

    Returns:
        The entity id and the sign, or None when nothing usable exists.

    """
    top: str | None = source.get("stat_rate")
    if top is not None and _is_entity(hass, top):
        return top, 1
    if (pair := _power_config_pair(source)) is not None:
        entity_id = _usable(hass, proposal, pair[0])
        return (entity_id, pair[1]) if entity_id is not None else None
    _usable(hass, proposal, top)
    return None


def _subentry(kind: str, title: str, data: dict[str, Any]) -> ConfigSubentryData:
    return ConfigSubentryData(
        subentry_type=SUBENTRY_SOURCE, title=title, data={"kind": kind, "name": title, **data}, unique_id=None
    )


def _grid(hass: HomeAssistant, proposal: EnergyProposal, sources: list[dict[str, Any]]) -> None:
    for source in sources:
        if source.get("type") != "grid":
            continue
        if (power := _power(hass, proposal, source)) is not None:
            flow = {"entity_id": power[0], "role": "flow", "sign": power[1]}
            proposal.sources["grid"] = _subentry("grid", "Grid", {"flow": flow})
        return


def _battery(hass: HomeAssistant, proposal: EnergyProposal, sources: list[dict[str, Any]]) -> None:
    for source in sources:
        if source.get("type") != "battery":
            continue
        if not source.get("stat_soc") and not source.get("stat_rate") and not source.get("power_config"):
            continue
        power = _power(hass, proposal, source)
        soc_entity = _usable(hass, proposal, source.get("stat_soc"))
        if power is not None or soc_entity is not None:
            battery = {
                "soc_entity": soc_entity,
                "power_entity": power[0] if power else None,
                "power_sign": power[1] if power else 1,
                "capacity_kwh": source.get("capacity"),
                "capacity_entity": _usable(hass, proposal, source.get("entity_capacity")),
            }
            proposal.sources["battery"] = _subentry("battery", "Battery", {"battery": battery})
        return


def _solar(hass: HomeAssistant, proposal: EnergyProposal, sources: list[dict[str, Any]]) -> None:
    entities = [
        entity_id
        for source in sources
        if source.get("type") == "solar" and (entity_id := _usable(hass, proposal, source.get("stat_rate"))) is not None
    ]
    if entities:
        proposal.sources["solar"] = _subentry("solar", "Solar", {"solar_entities": entities})


async def async_propose_energy_sources(hass: HomeAssistant) -> EnergyProposal:
    """
    Read the Energy dashboard preferences and propose a source per kind.

    Returns:
        The proposal; empty when the Energy dashboard is not configured.

    """
    proposal = EnergyProposal()
    manager = await async_get_manager(hass)
    if manager.data is None:
        return proposal
    sources: list[dict[str, Any]] = [dict(source) for source in manager.data["energy_sources"]]
    _grid(hass, proposal, sources)
    _battery(hass, proposal, sources)
    _solar(hass, proposal, sources)
    return proposal


@dataclass(frozen=True, slots=True)
class Suggestion:
    """
    Sensors proposed for a source.

    ``signs`` holds the flow direction of a power sensor the Energy dashboard names; ``shared_with`` maps a sensor to
    the subentry id of this site's other grid or generator source that already reads it.
    """

    entity_ids: tuple[str, ...]
    signs: Mapping[str, int]
    shared_with: Mapping[str, str]
    capacity_kwh: float | None = None


NAME_HINTS: Mapping[str, frozenset[str]] = {
    "generator": source_words("generator"),
    "grid": source_words("grid"),
}
_CLASSES_BY_KIND: Mapping[str, tuple[SensorClass, ...]] = {
    "grid": ("power", "current", "voltage", "binary", "enum"),
    "generator": ("power", "current", "voltage", "binary", "enum"),
    "battery": ("percent", "voltage", "power", "energy"),
    "solar": ("power",),
}
_SEARCHED_DOMAINS = frozenset({"sensor", "binary_sensor", "select", "input_select"})
_EXTERNAL_KINDS = frozenset({"grid", "generator"})
_LOAD_KEYS = ("entity_id", "power_entity", "current_entity")
_MAX_HINT_WORDS = 4


def _tokens(text: str) -> list[str]:
    """
    Split a text into normalised words at anything that is not a letter, digit or combining mark.

    Returns:
        The words, in order.

    """
    words: list[str] = []
    current: list[str] = []
    for char in text:
        if char.isalnum() or unicodedata.category(char).startswith("M"):
            current.append(char)
        elif current:
            words.append(_normal("".join(current)))
            current = []
    if current:
        words.append(_normal("".join(current)))
    return words


def _hinted(texts: Iterable[str | None], hints: frozenset[str]) -> bool:
    for text in texts:
        words = _tokens(text) if text else []
        for size in range(1, _MAX_HINT_WORDS + 1):
            if any("-".join(words[start : start + size]) in hints for start in range(len(words) - size + 1)):
                return True
    return False


def _name_texts(hass: HomeAssistant, info: SensorInfo) -> list[str | None]:
    """
    Collect the texts of an entity that may name its purpose.

    Returns:
        The object part of the entity id, the friendly name and the device name.

    """
    texts: list[str | None] = [info.entity_id.partition(".")[2], info.name]
    registered = er.async_get(hass).async_get(info.entity_id)
    if registered is not None and registered.device_id is not None:
        device = dr.async_get(hass).async_get(registered.device_id)
        if device is not None:
            texts.append(device.name_by_user or device.name)
    return texts


def _used_by_loads(hass: HomeAssistant) -> set[str]:
    return {
        value
        for entry in hass.config_entries.async_entries(DOMAIN)
        for subentry in entry.get_subentries_of_type(SUBENTRY_LOAD)
        for key in _LOAD_KEYS
        if (value := subentry.data.get(key))
    }


def _source_entities(entry: ConfigEntry, subentry_ids: Iterable[str] | None = None) -> dict[str, set[str]]:
    """
    List the entities each source of a site reads.

    Returns:
        The entity ids by subentry id, for the given sources or all of them.

    """
    return {
        subentry.subentry_id: set(entities_of(subentry.data))
        for subentry in entry.get_subentries_of_type(SUBENTRY_SOURCE)
        if subentry_ids is None or subentry.subentry_id in subentry_ids
    }


def _energy_picks(proposal: EnergyProposal, kind: str) -> tuple[list[str], dict[str, int], float | None]:
    """
    Read the entities, power signs and battery capacity the Energy dashboard proposes for a kind.

    Returns:
        The entity ids, the signs, and the capacity in kWh.

    """
    if (subentry := proposal.sources.get(kind)) is None:
        return [], {}, None
    data = dict(subentry["data"])
    signs: dict[str, int] = {}
    capacity: float | None = None
    if kind == "grid":
        flow = data["flow"]
        entity_ids = [flow["entity_id"]]
        signs[flow["entity_id"]] = flow["sign"]
    elif kind == "battery":
        battery = data["battery"]
        entity_ids = [
            battery[key] for key in ("soc_entity", "power_entity", "capacity_entity") if battery.get(key) is not None
        ]
        if battery.get("power_entity"):
            signs[battery["power_entity"]] = battery["power_sign"]
        capacity = battery.get("capacity_kwh")
    else:
        entity_ids = list(data["solar_entities"])
    return entity_ids, signs, capacity


async def async_suggest_sensors(
    hass: HomeAssistant, entry: ConfigEntry | None, kind: str, *, exclude_source: str | None = None
) -> Suggestion:
    """
    Suggest the sensors of a source: the Energy dashboard's choice first, then sensors whose names say what they are.

    ``entry`` is the site the source is added to, or None at first setup. Sensors a load uses, sensors of another
    site's sources, and the entities of this site's battery and solar sources (of any source but the grid and
    generator ones, for a grid or generator) are left out; sensors of this site's other grid or generator sources stay
    in and are reported in ``shared_with``.

    Returns:
        The suggestion; empty when nothing fits.

    """
    excluded = _used_by_loads(hass)
    site_id = None if entry is None else entry.entry_id
    for other in hass.config_entries.async_entries(DOMAIN):
        if other.entry_id != site_id:
            excluded.update(entity for entities in _source_entities(other).values() for entity in entities)
    sharing: dict[str, set[str]] = {}
    if entry is not None:
        for subentry_id, entities in _source_entities(entry).items():
            subentry = entry.subentries[subentry_id]
            if subentry_id == exclude_source:
                excluded.update(entities)
            elif kind in _EXTERNAL_KINDS and subentry.data.get("kind") in _EXTERNAL_KINDS:
                sharing[subentry_id] = entities
            else:
                excluded.update(entities)

    def usable(entity_id: str) -> bool:
        state = hass.states.get(entity_id)
        return state is not None and state.state != STATE_UNAVAILABLE and entity_id not in excluded

    proposal = await async_propose_energy_sources(hass)
    energy_ids, energy_signs, capacity = _energy_picks(proposal, kind)
    chosen = [entity_id for entity_id in energy_ids if usable(entity_id)]
    signs = {entity_id: sign for entity_id, sign in energy_signs.items() if entity_id in chosen}
    infos = {entity_id: describe_entity(hass, entity_id) for entity_id in chosen}
    taken = {kind_ for info in infos.values() if (kind_ := classify(info)) is not None}

    if hints := NAME_HINTS.get(kind):
        found: dict[SensorClass, str] = {}
        classes = _CLASSES_BY_KIND[kind]
        for state in sorted(hass.states.async_all(), key=lambda item: item.entity_id):
            entity_id = state.entity_id
            if state.domain not in _SEARCHED_DOMAINS or entity_id in chosen or not usable(entity_id):
                continue
            info = describe_entity(hass, entity_id)
            sensor_class = classify(info)
            if sensor_class not in classes or sensor_class in taken or sensor_class in found:
                continue
            if _hinted(_name_texts(hass, info), hints):
                found[sensor_class] = entity_id
        chosen.extend(found[sensor_class] for sensor_class in classes if sensor_class in found)

    shared = {
        entity_id: subentry_id
        for entity_id in chosen
        for subentry_id, entities in sharing.items()
        if entity_id in entities
    }
    return Suggestion(tuple(chosen), signs, shared, capacity)
