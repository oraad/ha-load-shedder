"""Logic shared by the flows: proposing sources from the Energy dashboard."""

from collections.abc import Iterable, Mapping
from dataclasses import dataclass, field
from typing import Any, cast
import unicodedata

from custom_components.load_shedder.config_flow_handler.groups import group_sensors
from custom_components.load_shedder.config_flow_handler.live import SensorInfo, describe_entity, live_text
from custom_components.load_shedder.config_flow_handler.validators.roles import (
    SensorClass,
    classify,
    entities_of,
    infer_battery,
    infer_external,
    infer_solar,
    source_words,
)
from custom_components.load_shedder.config_flow_handler.validators.source import SourceInvalid
from custom_components.load_shedder.const import DOMAIN, SUBENTRY_LOAD, SUBENTRY_SOURCE
from custom_components.load_shedder.data import nominal_voltage_for_country
from custom_components.load_shedder.utils.status_words import normal_word
from homeassistant.components.energy.data import async_get_manager
from homeassistant.config_entries import ConfigEntry, ConfigSubentryData
from homeassistant.const import STATE_UNAVAILABLE
from homeassistant.core import HomeAssistant, valid_entity_id
from homeassistant.helpers import device_registry as dr, entity_registry as er, translation


@dataclass
class EnergyProposal:
    """
    Sources proposed at first setup, and the Energy statistic ids that could not be used.

    ``readings`` describes each proposed source's sensors and their live values, by kind.
    """

    sources: dict[str, ConfigSubentryData] = field(default_factory=dict)
    skipped: list[str] = field(default_factory=list)
    readings: dict[str, str] = field(default_factory=dict)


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

    A sensor Energy inverts is used itself with sign -1 rather than through Energy's inverted helper, which the
    user never chose. Otherwise Energy's own top-level ``stat_rate`` is its normalised power sensor (positive =
    import / discharge), so it is used with sign 1 when it is an entity; failing that the raw ``power_config`` is
    read. Statistic ids that are not entities are noted as skipped.

    Returns:
        The entity id and the sign, or None when nothing usable exists.

    """
    inverted = (source.get("power_config") or {}).get("stat_rate_inverted")
    if _is_entity(hass, inverted):
        return str(inverted), -1
    top: str | None = source.get("stat_rate")
    if top is not None and _is_entity(hass, top):
        return top, 1
    if (pair := _power_config_pair(source)) is not None:
        entity_id = _usable(hass, proposal, pair[0])
        return (entity_id, pair[1]) if entity_id is not None else None
    _usable(hass, proposal, top)
    return None


_V2_SOURCE_TYPES = {
    ("electricity", "meter"): "grid",
    ("electricity", "storage"): "battery",
    ("electricity", "production"): "solar",
}


def _energy_sources(preferences: Mapping[str, Any]) -> list[dict[str, Any]]:
    """
    Return the Energy sources in the layout of before Energy storage version 2.

    From Home Assistant 2027.1 the sources sit under ``sources`` with a resource and a type, and ``power_config`` is
    ``rate_config``. Sources with no counterpart here, such as a gas meter, are left out.

    Returns:
        A copy of each source, typed grid, battery or solar as before.

    """
    if "sources" not in preferences:
        return [dict(source) for source in preferences["energy_sources"]]
    sources: list[dict[str, Any]] = []
    for source in preferences["sources"]:
        kind = _V2_SOURCE_TYPES.get((source.get("resource"), source.get("type")))
        if kind is None:
            continue
        legacy = {key: value for key, value in source.items() if key not in ("resource", "rate_config")}
        legacy["type"] = kind
        if "rate_config" in source:
            legacy["power_config"] = source["rate_config"]
        sources.append(legacy)
    return sources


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
    sources = _energy_sources(cast(Mapping[str, Any], manager.data))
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
_SEARCHED_DOMAINS = frozenset({"sensor", "binary_sensor"})
_UNRELATED_BINARY = frozenset(
    {
        "problem",
        "safety",
        "tamper",
        "smoke",
        "gas",
        "moisture",
        "heat",
        "cold",
        "battery",
        "battery_charging",
        "update",
        "lock",
    }
)
_PRESENCE_BINARY = frozenset({"power", "plug", "connectivity", "running"})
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
            words.append(normal_word("".join(current)))
            current = []
    if current:
        words.append(normal_word("".join(current)))
    return words


def _hinted(texts: Iterable[str | None], hints: frozenset[str]) -> bool:
    for text in texts:
        words = _tokens(text) if text else []
        for size in range(1, _MAX_HINT_WORDS + 1):
            if any("-".join(words[start : start + size]) in hints for start in range(len(words) - size + 1)):
                return True
    return False


def _hint_rank(sensor_class: SensorClass, info: SensorInfo) -> int | None:
    """
    Rank a name-hint candidate; a lower rank wins, and entity-id order breaks a tie.

    Returns:
        None for a binary sensor whose device class says it is no presence sensor; 0 for one that is; 1 otherwise.

    """
    if sensor_class != "binary":
        return 1
    if info.device_class in _UNRELATED_BINARY:
        return None
    return 0 if info.device_class in _PRESENCE_BINARY else 1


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


def _group_entities(
    entry: ConfigEntry, kind: str, exclude_source: str | None, excluded: set[str], sharing: dict[str, set[str]]
) -> None:
    """
    Sort the input and position sensors of the site's groups: members read them through the group.

    A kind that cannot share, and a member of the group being edited, may not take them; for a new grid or generator
    they count as read by the first grid or generator source of the group.
    """
    for entity_id, group_id in group_sensors(entry).items():
        members = entry.subentries[group_id].data.get("members", ())
        member = next(
            (
                m
                for m in members
                if (source := entry.subentries.get(m)) is not None and source.data.get("kind") in _EXTERNAL_KINDS
            ),
            None,
        )
        if exclude_source in members or kind not in _EXTERNAL_KINDS or member is None:
            excluded.add(entity_id)
        else:
            sharing.setdefault(member, set()).add(entity_id)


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
    generator ones, for a grid or generator) are left out, and so are the entities of this integration itself (any
    site); sensors of this site's other grid or generator sources stay in and are reported in ``shared_with``.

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
        _group_entities(entry, kind, exclude_source, excluded, sharing)

    registry = er.async_get(hass)

    def usable(entity_id: str) -> bool:
        state = hass.states.get(entity_id)
        if state is None or state.state == STATE_UNAVAILABLE or entity_id in excluded:
            return False
        entity = registry.async_get(entity_id)
        return entity is None or entity.platform != DOMAIN

    proposal = await async_propose_energy_sources(hass)
    energy_ids, energy_signs, capacity = _energy_picks(proposal, kind)
    chosen = [entity_id for entity_id in energy_ids if usable(entity_id)]
    signs = {entity_id: sign for entity_id, sign in energy_signs.items() if entity_id in chosen}
    infos = {entity_id: describe_entity(hass, entity_id) for entity_id in chosen}
    taken = {kind_ for info in infos.values() if (kind_ := classify(info)) is not None}

    if hints := NAME_HINTS.get(kind):
        found: dict[SensorClass, tuple[int, str]] = {}
        classes = _CLASSES_BY_KIND[kind]
        for state in sorted(hass.states.async_all(), key=lambda item: item.entity_id):
            entity_id = state.entity_id
            if state.domain not in _SEARCHED_DOMAINS or entity_id in chosen or not usable(entity_id):
                continue
            info = describe_entity(hass, entity_id)
            sensor_class = classify(info)
            if sensor_class not in classes or sensor_class in taken:
                continue
            rank = _hint_rank(sensor_class, info)
            if rank is None or (sensor_class in found and found[sensor_class][0] <= rank):
                continue
            if _hinted(_name_texts(hass, info), hints):
                found[sensor_class] = (rank, entity_id)
        chosen.extend(found[sensor_class][1] for sensor_class in classes if sensor_class in found)

    shared = {
        entity_id: subentry_id
        for entity_id in chosen
        for subentry_id, entities in sharing.items()
        if entity_id in entities
    }
    return Suggestion(tuple(chosen), signs, shared, capacity)


PROPOSED_KINDS = ("grid", "generator", "battery", "solar")


async def async_selector_label(hass: HomeAssistant, selector: str, option: str, fallback: str | None = None) -> str:
    """
    Name an option of one of this integration's selectors in the user's language.

    Returns:
        For example "Turn off"; ``fallback`` when the option has no translation, else the option itself.

    """
    labels = await translation.async_get_translations(hass, hass.config.language, "selector", [DOMAIN])
    return labels.get(f"component.{DOMAIN}.selector.{selector}.options.{option}") or fallback or option


async def async_kind_label(hass: HomeAssistant, kind: str) -> str:
    """
    Name a source kind in the user's language.

    Returns:
        For example "Generator"; the title-cased kind when it has no translation.

    """
    return await async_selector_label(hass, "source_kind", kind, kind.title())


async def async_suggested_name(hass: HomeAssistant, entry: ConfigEntry, kind: str) -> str:
    """
    Name a new source after its kind in the user's language, numbered when the site has one of that name.

    Returns:
        For example "Generator" or "Generator 2".

    """
    label = await async_kind_label(hass, kind)
    titles = {subentry.title for subentry in entry.get_subentries_of_type(SUBENTRY_SOURCE)}
    name, number = label, 1
    while name in titles:
        number += 1
        name = f"{label} {number}"
    return name


def _infer_proposal(
    hass: HomeAssistant, kind: str, suggestion: Suggestion, entity_ids: list[str]
) -> dict[str, Any] | None:
    """
    Infer a source from sensors without asking, as the add flow does when nothing is changed.

    A status sensor with states that cannot be matched is dropped and the rest inferred again.

    Returns:
        The inferred data, or None when the sensors do not make a source.

    """
    ids = list(entity_ids)
    while ids:
        infos = [describe_entity(hass, entity_id) for entity_id in ids]
        try:
            if kind in _EXTERNAL_KINDS:
                inferred = infer_external(
                    infos, nominal_v=nominal_voltage_for_country(hass.config.country), signs=suggestion.signs
                )
            elif kind == "battery":
                inferred = infer_battery(infos, signs=suggestion.signs, capacity_kwh=suggestion.capacity_kwh)
            else:
                inferred = infer_solar(infos)
        except SourceInvalid:
            return None
        if not inferred.unmatched_states:
            return inferred.data
        status = {item["entity_id"] for item in inferred.data.get("evidence", ()) if item["role"] == "status"}
        if not status:
            return None
        ids = [entity_id for entity_id in ids if entity_id not in status]
    return None


def _reading(hass: HomeAssistant, name: str, suggestion: Suggestion, entity_ids: Iterable[str]) -> str:
    sensors = ", ".join(
        f"{describe_entity(hass, entity_id).name} ({live_text(hass, entity_id, suggestion.signs.get(entity_id, 1))})"
        for entity_id in entity_ids
    )
    return f"{name}: {sensors}"


async def async_propose_sources(hass: HomeAssistant) -> EnergyProposal:
    """
    Propose a source of every kind the site seems to have: the Energy dashboard's, and sensors named after them.

    Each source holds what the add flow would store for the same sensors with no further answers. A generator
    does not reuse the grid's sensors, and a kind whose sensors make no source is left out.

    Returns:
        The proposal; empty when nothing is found.

    """
    proposal = EnergyProposal(skipped=(await async_propose_energy_sources(hass)).skipped)
    grid_entities: frozenset[str] = frozenset()
    for kind in PROPOSED_KINDS:
        suggestion = await async_suggest_sensors(hass, None, kind)
        entity_ids = [entity_id for entity_id in suggestion.entity_ids if entity_id not in grid_entities]
        if (data := _infer_proposal(hass, kind, suggestion, entity_ids)) is None:
            continue
        if kind == "generator":
            data["generator"] = {"household_may_start": False}
        title = await async_kind_label(hass, kind)
        proposal.sources[kind] = _subentry(kind, title, data)
        used = entities_of(data)
        proposal.readings[kind] = _reading(hass, title, suggestion, [e for e in entity_ids if e in used])
        if kind == "grid":
            grid_entities = entities_of(data)
    return proposal
