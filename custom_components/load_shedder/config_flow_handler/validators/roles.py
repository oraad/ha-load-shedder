"""Infer what each chosen sensor is for, producing the same stored data the detailed forms produce."""

from collections.abc import Iterable, Mapping, Sequence
from dataclasses import dataclass
from typing import Any, Literal

from custom_components.load_shedder.config_flow_handler.live import SensorInfo
from custom_components.load_shedder.config_flow_handler.validators.source import STATUS_VALUES, SourceInvalid
from custom_components.load_shedder.const import (
    DEFAULT_EVIDENCE_MAX_AGE_S,
    DEFAULT_FLOW_THRESHOLD_A,
    DEFAULT_FLOW_THRESHOLD_W,
    DEFAULT_MIN_VOLTAGE_PCT,
    DEFAULT_PF_AMPS_FROM_WATTS,
)
from homeassistant.const import PERCENTAGE, UnitOfElectricCurrent, UnitOfElectricPotential, UnitOfEnergy, UnitOfPower

__all__ = [
    "STATUS_WORDS",
    "Inferred",
    "SensorClass",
    "SensorInfo",
    "SharedSplit",
    "auto_position_map",
    "classify",
    "drop_line_live",
    "drop_status",
    "entities_of",
    "infer_battery",
    "infer_external",
    "infer_solar",
    "line_live_threshold",
    "match_states",
    "position_hits",
    "restore_status",
    "source_words",
    "split_shared",
    "status_states",
]

type SensorClass = Literal["power", "current", "voltage", "binary", "enum", "percent", "energy"]

SENSORS = "sensors"
_STATUS_WORD_LISTS: Mapping[str, tuple[str, ...]] = {
    "running": ("on", "true", "running", "run", "تعمل", "يعمل", "en marche", "marche"),
    "off": ("off", "false", "stopped", "idle", "stop", "متوقف", "arrêt", "arrêté"),
    "starting": ("starting", "cranking", "warmup", "warm-up", "يبدأ", "démarrage"),
    "connected": (
        "connected",
        "grid",
        "utility",
        "mains",
        "on_grid",
        "on-grid",
        "متصل",
        "connecté",
        "réseau",
        "secteur",
    ),
}


def _normal(word: str) -> str:
    """
    Put a word in the form the word table uses.

    Returns:
        The word lower-cased and stripped, with spaces and underscores turned into dashes.

    """
    return word.casefold().strip().replace(" ", "-").replace("_", "-")


STATUS_WORDS: Mapping[str, str] = {
    _normal(word): status for status, words in _STATUS_WORD_LISTS.items() for word in words
}
_GRID_WORDS = frozenset({"grid", "utility", "mains", "on-grid", "réseau", "secteur", "شبكة", "الدولة", "دولة", "edl"})
_GENERATOR_WORDS = frozenset({"generator", "gen", "genset", "مولد", "مولّد", "générateur", "groupe-électrogène"})
_LINE_LIVE_PCT = 50
_UNREADABLE = frozenset({"unknown", "unavailable", ""})
_UNITS: tuple[tuple[SensorClass, frozenset[str]], ...] = (
    ("power", frozenset(UnitOfPower)),
    ("current", frozenset(UnitOfElectricCurrent)),
    ("voltage", frozenset(UnitOfElectricPotential)),
    ("energy", frozenset(UnitOfEnergy)),
    ("percent", frozenset({PERCENTAGE})),
)
_DEVICE_CLASSES: Mapping[str, SensorClass] = {
    "power": "power",
    "current": "current",
    "voltage": "voltage",
    "energy": "energy",
    "battery": "percent",
}
_EXTERNAL_PRIORITY: tuple[SensorClass, ...] = ("binary", "power", "current", "voltage", "enum")


@dataclass(frozen=True, slots=True)
class Inferred:
    """
    The result of inferring roles.

    ``unmatched_states`` are status states that could not be matched to a known status; ``notes`` are keys of
    things the flow tells the user about.
    """

    data: dict[str, Any]
    unmatched_states: tuple[str, ...] = ()
    notes: tuple[str, ...] = ()


def _is_word(state: str | None) -> bool:
    """
    Tell whether a state is a readable word rather than a number or a placeholder.

    Returns:
        False for a missing, unknown, unavailable, empty or numeric state.

    """
    if state is None or state in _UNREADABLE:
        return False
    try:
        float(state)
    except ValueError:
        return True
    return False


def status_states(info: SensorInfo) -> tuple[str, ...]:
    """
    List the states of a status sensor: its ``options``, or else its current state when that is a word.

    Returns:
        The states; empty when neither is known.

    """
    if info.options:
        return info.options
    if info.device_class in (None, "enum") and _is_word(info.state):
        return (str(info.state),)
    return ()


def classify(info: SensorInfo) -> SensorClass | None:
    """
    Tell what kind of sensor this is.

    Returns:
        The class, or None when the sensor cannot be used (no unit, no device class and no state that is a word).

    """
    if info.domain == "binary_sensor":
        return "binary"
    if info.domain in ("select", "input_select"):
        return "enum"
    if not info.numeric:
        return "enum" if status_states(info) else None
    for kind, units in _UNITS:
        if info.unit in units:
            return kind
    return _DEVICE_CLASSES.get(info.device_class or "")


def match_states(
    states: Iterable[str], words: Mapping[str, str] = STATUS_WORDS
) -> tuple[dict[str, str], tuple[str, ...]]:
    """
    Match the states of a status sensor to the statuses the integration knows.

    The engine compares raw states, so only a state that is exactly a status value stays out of the map.

    Returns:
        The state map, and the states that stay unmatched, in input order.

    """
    mapping: dict[str, str] = {}
    unmatched: list[str] = []
    for state in states:
        if state in STATUS_VALUES:
            continue
        if (status := words.get(_normal(state))) is None:
            unmatched.append(state)
        else:
            mapping[state] = status
    return mapping, tuple(unmatched)


def source_words(kind: str) -> frozenset[str]:
    """
    List the lower-cased words that name a source of this kind.

    Returns:
        The words for ``grid`` or ``generator``; empty for any other kind.

    """
    return {"grid": _GRID_WORDS, "generator": _GENERATOR_WORDS}.get(kind, frozenset())


def _classified(infos: Iterable[SensorInfo]) -> dict[str, SensorClass]:
    """
    Classify sensors, refusing those no role fits.

    Returns:
        The class of each entity id.

    Raises:
        SourceInvalid: A sensor cannot be classified.

    """
    classes: dict[str, SensorClass] = {}
    for info in infos:
        if (kind := classify(info)) is None:
            raise SourceInvalid("sensor_unusable", SENSORS, info.entity_id)
        classes[info.entity_id] = kind
    return classes


def _take(slots: dict[str, Any], slot: str, value: Any, entity_id: str) -> None:
    """
    Fill a role.

    Raises:
        SourceInvalid: The role is already held.

    """
    if slot in slots:
        raise SourceInvalid("role_taken", SENSORS, entity_id)
    slots[slot] = value


def line_live_threshold(nominal_v: float) -> float:
    """
    Pick the voltage above which a line counts as live.

    Returns:
        Half the nominal voltage, rounded to 0.1 V.

    """
    return round(nominal_v * _LINE_LIVE_PCT / 100, 1)


def _external_stored(stored: Mapping[str, Any], chosen: set[str]) -> dict[str, Any]:
    """
    Pick the stored entries of a grid or generator whose sensor is still chosen.

    Returns:
        The kept entries by role.

    """
    slots: dict[str, Any] = {}
    if (flow := stored.get("flow")) and flow.get("entity_id") in chosen:
        slots["flow"] = flow
    for item in stored.get("evidence") or ():
        if item.get("entity_id") in chosen:
            slots[item["role"]] = item
    voltage = stored.get("voltage") or {}
    for key, slot in (("current_entity", "current"), ("voltage_entity", "voltage")):
        if voltage.get(key) in chosen:
            slots[slot] = voltage[key]
    return slots


def _held(slots: Mapping[str, Any]) -> set[str]:
    return {value if isinstance(value, str) else value["entity_id"] for value in slots.values()}


def _external_rank(kind: SensorClass) -> int:
    return _EXTERNAL_PRIORITY.index(kind) if kind in _EXTERNAL_PRIORITY else len(_EXTERNAL_PRIORITY)


def _status_evidence(info: SensorInfo) -> tuple[dict[str, Any], tuple[str, ...]]:
    mapping, unmatched = match_states(status_states(info))
    evidence: dict[str, Any] = {"entity_id": info.entity_id, "role": "status"}
    if mapping:
        evidence["state_map"] = mapping
    evidence["max_age_s"] = DEFAULT_EVIDENCE_MAX_AGE_S
    return evidence, unmatched


def infer_external(
    infos: Sequence[SensorInfo],
    *,
    nominal_v: float,
    signs: Mapping[str, int],
    stored: Mapping[str, Any] | None = None,
    allow_empty: bool = False,
) -> Inferred:
    """
    Infer the evidence of a grid or generator from the chosen sensors.

    ``signs`` holds the flow direction found for a power sensor; ``stored`` is the source's current data, whose
    entries for sensors still chosen are kept untouched.

    Returns:
        The ``flow``, ``evidence`` and ``voltage`` entries of the stored data.

    Raises:
        SourceInvalid: A sensor is unusable, two sensors want the same role, or no evidence is left.

    """
    stored = stored or {}
    chosen = {info.entity_id for info in infos}
    slots = _external_stored(stored, chosen)
    held = _held(slots)
    new = [info for info in infos if info.entity_id not in held]
    classes = _classified(new)
    present = {kind for info in infos if (kind := classify(info)) is not None}
    unmatched: tuple[str, ...] = ()
    for info in sorted(new, key=lambda item: _external_rank(classes[item.entity_id])):
        entity_id = info.entity_id
        match classes[entity_id]:
            case "power":
                flow = {
                    "entity_id": entity_id,
                    "role": "flow",
                    "threshold": DEFAULT_FLOW_THRESHOLD_W,
                    "sign": signs.get(entity_id, 1),
                    "max_age_s": DEFAULT_EVIDENCE_MAX_AGE_S,
                }
                _take(slots, "flow", flow, entity_id)
            case "current" if "power" in present:
                _take(slots, "current", entity_id, entity_id)
            case "current":
                flow = {
                    "entity_id": entity_id,
                    "role": "flow",
                    "threshold": DEFAULT_FLOW_THRESHOLD_A,
                    "sign": signs.get(entity_id, 1),
                    "max_age_s": DEFAULT_EVIDENCE_MAX_AGE_S,
                }
                _take(slots, "flow", flow, entity_id)
            case "voltage":
                _take(slots, "voltage", entity_id, entity_id)
                if "binary" not in present and "line_live" not in slots:
                    slots["line_live"] = {
                        "entity_id": entity_id,
                        "role": "line_live",
                        "threshold": line_live_threshold(nominal_v),
                        "max_age_s": DEFAULT_EVIDENCE_MAX_AGE_S,
                    }
            case "binary":
                line_live = {
                    "entity_id": entity_id,
                    "role": "line_live",
                    "max_age_s": DEFAULT_EVIDENCE_MAX_AGE_S,
                    "on_states": ["on"],
                }
                _take(slots, "line_live", line_live, entity_id)
            case "enum":
                evidence, unmatched = _status_evidence(info)
                _take(slots, "status", evidence, entity_id)
            case _:
                raise SourceInvalid("sensor_unusable", SENSORS, entity_id)
    data: dict[str, Any] = {}
    if "flow" in slots:
        data["flow"] = slots["flow"]
    if evidence_list := [slots[role] for role in ("line_live", "status", "hint") if role in slots]:
        data["evidence"] = evidence_list
    if "current" in slots or "voltage" in slots:
        data["voltage"] = _voltage(slots, stored.get("voltage") or {}, nominal_v)
    if not allow_empty and not any(role in slots for role in ("flow", "line_live", "status")):
        raise SourceInvalid("evidence_required", SENSORS)
    return Inferred(data, unmatched)


def _voltage(slots: Mapping[str, Any], stored: Mapping[str, Any], nominal_v: float) -> dict[str, Any]:
    """
    Build the voltage settings: the chosen sensors and the defaults, or the stored values.

    Returns:
        The stored ``voltage`` dict.

    """
    nominal = stored.get("nominal_v", nominal_v)
    voltage: dict[str, Any] = {}
    if "current" in slots:
        voltage["current_entity"] = slots["current"]
    if "voltage" in slots:
        voltage["voltage_entity"] = slots["voltage"]
    return voltage | {
        "nominal_v": nominal,
        "min_v": stored.get("min_v", round(nominal * DEFAULT_MIN_VOLTAGE_PCT / 100, 1)),
        "pf_estimate": stored.get("pf_estimate", DEFAULT_PF_AMPS_FROM_WATTS),
    }


_BATTERY_SLOTS: Mapping[SensorClass, str] = {
    "percent": "soc_entity",
    "voltage": "voltage_entity",
    "power": "power_entity",
    "energy": "capacity_entity",
}


def infer_battery(
    infos: Sequence[SensorInfo],
    *,
    signs: Mapping[str, int],
    capacity_kwh: float | None = None,
    stored: Mapping[str, Any] | None = None,
) -> Inferred:
    """
    Infer the battery settings from the chosen sensors.

    Returns:
        The ``battery`` entry of the stored data; a note when the voltage sensor is dropped for the state of charge.

    Raises:
        SourceInvalid: A sensor is unusable or two want the same role, or there is no state of charge or voltage.

    """
    kept = dict((stored or {}).get("battery") or {})
    chosen = {info.entity_id for info in infos}
    battery = {key: value for key, value in kept.items() if key not in (*_BATTERY_SLOTS.values(), "power_sign")}
    held = {key: kept[key] for key in _BATTERY_SLOTS.values() if kept.get(key) in chosen}
    if "power_entity" in held:
        battery["power_sign"] = kept.get("power_sign", 1)
    new = [info for info in infos if info.entity_id not in held.values()]
    for info, kind in zip(new, _classified(new).values(), strict=True):
        if (slot := _BATTERY_SLOTS.get(kind)) is None:
            raise SourceInvalid("sensor_unusable", SENSORS, info.entity_id)
        _take(held, slot, info.entity_id, info.entity_id)
        if kind == "power":
            battery["power_sign"] = signs.get(info.entity_id, 1)
    battery |= held
    notes: tuple[str, ...] = ()
    if "soc_entity" in held and "voltage_entity" in held:
        del battery["voltage_entity"]
        notes = ("battery_voltage_dropped",)
    elif "soc_entity" not in held and "voltage_entity" not in held:
        raise SourceInvalid("battery_level_required", SENSORS)
    battery.setdefault("power_sign", 1)
    if capacity_kwh is not None:
        battery["capacity_kwh"] = capacity_kwh
    return Inferred({"battery": battery}, notes=notes)


def infer_solar(infos: Sequence[SensorInfo]) -> Inferred:
    """
    Infer the solar settings: every chosen sensor must be a power sensor.

    Returns:
        The ``solar_entities`` entry of the stored data.

    Raises:
        SourceInvalid: A sensor is not a power sensor, or none was chosen.

    """
    classes = _classified(infos)
    for info in infos:
        if classes[info.entity_id] != "power":
            raise SourceInvalid("sensor_unusable", SENSORS, info.entity_id)
    if not infos:
        raise SourceInvalid("evidence_required", SENSORS)
    return Inferred({"solar_entities": [info.entity_id for info in infos]})


@dataclass(frozen=True, slots=True)
class SharedSplit:
    """
    Two sources that share an inverter input, with what the input itself owns moved out of them.

    ``input_present`` is the evidence the group needs (a ``line_live`` dict) and ``position_entity`` the sensor that
    says which source is connected; either is None when no overlapping sensor gave one.
    """

    new_data: dict[str, Any]
    other_data: dict[str, Any]
    input_present: dict[str, Any] | None
    position_entity: str | None
    overlap: frozenset[str]


def _drop_evidence(data: Mapping[str, Any], entity_id: str, role: str) -> dict[str, Any]:
    result = dict(data)
    kept = [
        item for item in data.get("evidence") or () if not (item["role"] == role and item["entity_id"] == entity_id)
    ]
    if kept:
        result["evidence"] = kept
    else:
        result.pop("evidence", None)
    return result


def drop_line_live(data: Mapping[str, Any], entity_id: str) -> dict[str, Any]:
    """
    Remove the line-live evidence on one sensor from a stored source.

    Returns:
        A copy of the data; its ``evidence`` entry is gone when nothing is left in it.

    """
    return _drop_evidence(data, entity_id, "line_live")


def drop_status(data: Mapping[str, Any], entity_id: str) -> dict[str, Any]:
    """
    Remove the status evidence on one sensor from a stored source.

    Returns:
        A copy of the data; its ``evidence`` entry is gone when nothing is left in it.

    """
    return _drop_evidence(data, entity_id, "status")


def restore_status(data: Mapping[str, Any], original: Mapping[str, Any], entity_id: str) -> dict[str, Any]:
    """
    Put the status evidence on one sensor back into a source it was taken out of.

    Returns:
        A copy of the data with the status items ``original`` held on that sensor added to its evidence.

    """
    result = dict(data)
    items = [
        item for item in original.get("evidence") or () if item["role"] == "status" and item["entity_id"] == entity_id
    ]
    if items:
        result["evidence"] = [*result.get("evidence", ()), *items]
    return result


def auto_position_map(states: Sequence[str], kinds: Mapping[str, str]) -> dict[str, str] | None:
    """
    Map every state of a position sensor to the one member whose kind the state names.

    ``kinds`` maps each member id to its source kind.

    Returns:
        The map, or None when there are no states or a state names no member or more than one.

    """
    mapping = position_hits(states, kinds)
    if not states or len(mapping) != len(states):
        return None
    return mapping


def position_hits(states: Sequence[str], kinds: Mapping[str, str]) -> dict[str, str]:
    """
    Pick, for each state, the member whose kind the state names; states that name none or several are left out.

    Returns:
        The member id by state.

    """
    chosen: dict[str, str] = {}
    for state in states:
        words = set(state.casefold().replace("_", " ").replace("-", " ").split())
        hits = [member for member, kind in kinds.items() if words & source_words(kind)]
        if len(hits) == 1:
            chosen[state] = hits[0]
    return chosen


def _strip_shared(data: Mapping[str, Any], overlap: frozenset[str]) -> tuple[dict[str, Any], list[dict[str, Any]]]:
    """
    Take the evidence that sits on shared sensors out of a stored source.

    Returns:
        The data without it (a shared flow keeps its sensor but loses its threshold), and the removed evidence.

    """
    result = dict(data)
    removed: list[dict[str, Any]] = []
    kept: list[dict[str, Any]] = []
    for item in data.get("evidence") or ():
        if item["entity_id"] in overlap and item["role"] in ("line_live", "status"):
            removed.append(item)
        else:
            kept.append(item)
    if kept:
        result["evidence"] = kept
    else:
        result.pop("evidence", None)
    if (flow := data.get("flow")) and flow.get("entity_id") in overlap:
        result["flow"] = {key: value for key, value in flow.items() if key != "threshold"}
    return result, removed


def split_shared(new_data: Mapping[str, Any], other_data: Mapping[str, Any]) -> SharedSplit:
    """
    Move what two sources read in common out of their own evidence.

    A shared voltage or presence sensor becomes the group's input evidence, a shared status sensor its position
    sensor, and a shared power or current sensor stays on both sources as a measurement without a threshold.

    Returns:
        The two sources without the shared evidence, and what moves to the group.

    """
    overlap = entities_of(new_data) & entities_of(other_data)
    new_rest, new_removed = _strip_shared(new_data, overlap)
    other_rest, other_removed = _strip_shared(other_data, overlap)
    removed = [*new_removed, *other_removed]
    present = next((item for item in removed if item["role"] == "line_live"), None)
    position = next((item["entity_id"] for item in removed if item["role"] == "status"), None)
    return SharedSplit(new_rest, other_rest, present, position, overlap)


def entities_of(data: Mapping[str, Any]) -> frozenset[str]:
    """
    List every entity a stored source reads.

    Returns:
        The entity ids of its flow, evidence, voltage, battery, solar and generator starting sensors.

    """
    found: set[Any] = set()
    if flow := data.get("flow"):
        found.add(flow.get("entity_id"))
    found.update(item.get("entity_id") for item in data.get("evidence") or ())
    voltage = data.get("voltage") or {}
    found.update(voltage.get(key) for key in ("current_entity", "voltage_entity"))
    battery = data.get("battery") or {}
    found.update(battery.get(key) for key in _BATTERY_SLOTS.values())
    found.update(data.get("solar_entities") or ())
    found.add(((data.get("generator") or {}).get("starting") or {}).get("entity_id"))
    return frozenset(entity for entity in found if entity)
