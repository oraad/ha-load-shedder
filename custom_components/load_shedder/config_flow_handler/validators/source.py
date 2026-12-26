"""Pure validation of the source and input group forms: form input in, stored data out, or ``SourceInvalid``."""

from collections.abc import Callable, Collection, Mapping
from typing import Any

from custom_components.load_shedder.const import (
    DEFAULT_CAP_PROFILE,
    DEFAULT_CAP_TARGET_PCT,
    DEFAULT_EVIDENCE_MAX_AGE_S,
    DEFAULT_MIN_VOLTAGE_PCT,
)
from custom_components.load_shedder.utils.duration import duration_to_s

STATUS_VALUES = ("connected", "running", "starting", "off")
HOLD_DOMAINS = ("switch", "input_boolean")
BASE = "base"
SIGN_VALUES = {"normal": 1, "inverted": -1}


class SourceInvalid(Exception):
    """
    A form cannot be saved; ``key`` is the translated error and ``field`` the form field it belongs to.

    ``sensor`` is the entity id of the sensor the error is about, when there is one.
    """

    def __init__(self, key: str, field: str = BASE, sensor: str | None = None) -> None:
        """Remember the error key, the field and the sensor."""
        super().__init__(key)
        self.key = key
        self.field = field
        self.sensor = sensor


def _domain(entity_id: str) -> str:
    return entity_id.partition(".")[0]


def _clean(values: Mapping[str, Any]) -> dict[str, Any]:
    """Drop empty values (None, empty strings and lists); keep 0 and False."""
    return {key: value for key, value in values.items() if value is not None and value not in ("", [])}


def _checked_map(raw: Any, allowed: Collection[str], key: str, field: str) -> dict[str, str] | None:
    """
    Check a state map of strings against the values it may hold.

    Returns:
        The map, or None when there is none.

    Raises:
        SourceInvalid: It is not a map of strings, or holds a value outside ``allowed``.

    """
    if not raw:
        return None
    if not isinstance(raw, dict) or not all(
        isinstance(state, str) and isinstance(value, str) and value in allowed for state, value in raw.items()
    ):
        raise SourceInvalid(key, field)
    return dict(raw)


def build_flow(section: Mapping[str, Any], default_threshold: Callable[[str], float]) -> dict[str, Any] | None:
    """
    Build the flow evidence.

    Returns:
        The stored dict, or None when no entity was chosen.

    """
    if not (entity_id := section.get("entity_id")):
        return None
    threshold = section.get("threshold")
    return {
        "entity_id": entity_id,
        "role": "flow",
        "threshold": default_threshold(entity_id) if threshold is None else threshold,
        "sign": SIGN_VALUES[section.get("sign", "normal")],
        "max_age_s": section.get("max_age_s", DEFAULT_EVIDENCE_MAX_AGE_S),
    }


def build_line_live(
    section: Mapping[str, Any], is_numeric: Callable[[str], bool], field: str = "line_live"
) -> dict[str, Any] | None:
    """
    Build line-live (or input presence) evidence: a threshold for a numeric sensor, on-states otherwise.

    Returns:
        The stored dict, or None when no entity was chosen.

    Raises:
        SourceInvalid: A numeric sensor has no threshold.

    """
    if not (entity_id := section.get("entity_id")):
        return None
    evidence: dict[str, Any] = {
        "entity_id": entity_id,
        "role": "line_live",
        "max_age_s": section.get("max_age_s", DEFAULT_EVIDENCE_MAX_AGE_S),
    }
    if is_numeric(entity_id):
        if (threshold := section.get("threshold")) is None:
            raise SourceInvalid("threshold_required", field)
        evidence["threshold"] = threshold
    else:
        evidence["on_states"] = list(section.get("on_states") or ["on"])
    return evidence


def build_mapped(section: Mapping[str, Any], role: str, field: str, *, max_age: bool) -> dict[str, Any] | None:
    """
    Build status or hint evidence with its state map.

    Returns:
        The stored dict, or None when no entity was chosen.

    """
    if not (entity_id := section.get("entity_id")):
        return None
    evidence: dict[str, Any] = {"entity_id": entity_id, "role": role}
    if state_map := _checked_map(section.get("state_map"), STATUS_VALUES, "invalid_state_map", field):
        evidence["state_map"] = state_map
    if max_age:
        evidence["max_age_s"] = section.get("max_age_s", DEFAULT_EVIDENCE_MAX_AGE_S)
    return evidence


def build_external(
    user_input: Mapping[str, Any],
    *,
    default_threshold: Callable[[str], float],
    is_numeric: Callable[[str], bool],
    allow_empty: bool = False,
) -> dict[str, Any]:
    """
    Build the evidence of a grid or generator.

    ``allow_empty`` lets a member of an input group have no evidence of its own.

    Returns:
        ``flow`` and ``evidence`` entries of the stored data.

    Raises:
        SourceInvalid: A section is invalid, or no flow, line-live or status evidence was given.

    """
    flow = build_flow(user_input.get("flow") or {}, default_threshold)
    line_live = build_line_live(user_input.get("line_live") or {}, is_numeric)
    status = build_mapped(user_input.get("status") or {}, "status", "status", max_age=True)
    hint = build_mapped(user_input.get("hint") or {}, "hint", "hint", max_age=False)
    if not allow_empty and flow is None and line_live is None and status is None:
        raise SourceInvalid("evidence_required")
    data: dict[str, Any] = {}
    if flow is not None:
        data["flow"] = flow
    if evidence := [item for item in (line_live, status, hint) if item is not None]:
        data["evidence"] = evidence
    return data


def build_limits(user_input: Mapping[str, Any], *, nominal_v: float, min_v: float, pf: float) -> dict[str, Any]:
    """
    Build the cap and the voltage settings.

    ``nominal_v``, ``min_v`` and ``pf`` are the defaults; a voltage entry is stored only when it adds something.

    Returns:
        ``cap`` and ``voltage`` entries of the stored data, each only when set.

    Raises:
        SourceInvalid: The cap has no limit, or a tolerant cap lacks an allowance.

    """
    data: dict[str, Any] = {}
    cap = user_input.get("cap") or {}
    if cap.get("enabled"):
        if cap.get("max_current_a") is None and cap.get("max_power_w") is None:
            raise SourceInvalid("cap_required", "cap")
        profile = cap.get("profile", DEFAULT_CAP_PROFILE)
        stored = _clean(
            {
                "max_current_a": cap.get("max_current_a"),
                "max_power_w": cap.get("max_power_w"),
                "target_pct": cap.get("target_pct", DEFAULT_CAP_TARGET_PCT),
                "profile": profile,
                "inverter_limit_entity": cap.get("inverter_limit_entity"),
            }
        )
        stored["inverter_enforced"] = bool(cap.get("inverter_enforced", False))
        if profile == "tolerant":
            over, duration = cap.get("tolerant_over_pct"), cap.get("tolerant_duration_s")
            if over is None or duration is None:
                raise SourceInvalid("tolerant_incomplete", "cap")
            stored |= {"tolerant_over_pct": over, "tolerant_duration_s": duration}
        data["cap"] = stored
    voltage = user_input.get("voltage") or {}
    chosen = _clean({key: voltage.get(key) for key in ("current_entity", "voltage_entity")})
    nominal = voltage.get("nominal_v", nominal_v)
    lowest = voltage.get("min_v", min_v)
    if nominal != nominal_v and lowest == min_v:
        lowest = round(nominal * DEFAULT_MIN_VOLTAGE_PCT / 100, 1)
    if lowest > nominal:
        raise SourceInvalid("min_v_above_nominal", "voltage")
    values = {"nominal_v": nominal, "min_v": lowest, "pf_estimate": voltage.get("pf_estimate", pf)}
    if chosen or values != {"nominal_v": nominal_v, "min_v": min_v, "pf_estimate": pf}:
        data["voltage"] = chosen | values
    return data


def build_generator(user_input: Mapping[str, Any]) -> dict[str, Any]:
    """
    Build the generator settings.

    Returns:
        The ``generator`` entry of the stored data.

    Raises:
        SourceInvalid: Hold mode is used with an output that cannot be held, or the starting state map is invalid.

    """
    output = user_input.get("output") or {}
    starting = user_input.get("starting") or {}
    quiet = user_input.get("quiet_hours") or {}
    timings = user_input.get("timings") or {}
    generator: dict[str, Any] = {}
    if entity_id := output.get("output_entity"):
        mode = output.get("output_mode", "hold")
        if mode == "hold" and _domain(entity_id) not in HOLD_DOMAINS:
            raise SourceInvalid("hold_needs_switch", "output")
        generator |= {"output_entity": entity_id, "output_mode": mode}
    if (evidence := build_mapped(starting, "status", "starting", max_age=False)) is not None:
        generator["starting"] = evidence
    if starting.get("warmup_s") is not None:
        generator["warmup_s"] = duration_to_s(starting["warmup_s"])
    for section_name in ("start_conditions", "stop_conditions"):
        generator |= _clean(user_input.get(section_name) or {})
    generator |= _clean({key: value for key, value in quiet.items() if value is not None})
    for key, value in timings.items():
        if value is not None:
            generator[key] = duration_to_s(value)
    generator["household_may_start"] = bool(user_input.get("household_may_start", False))
    return generator


def build_battery(user_input: Mapping[str, Any]) -> dict[str, Any]:
    """
    Build the battery settings.

    Returns:
        The ``battery`` entry of the stored data.

    Raises:
        SourceInvalid: Neither or both of the state-of-charge and voltage sensors are set.

    """
    if bool(user_input.get("soc_entity")) == bool(user_input.get("voltage_entity")):
        raise SourceInvalid("battery_level_required")
    battery = _clean(user_input)
    battery["power_sign"] = SIGN_VALUES[user_input.get("power_sign", "normal")]
    return {"battery": battery}


def validate_group(
    user_input: Mapping[str, Any],
    *,
    is_numeric: Callable[[str], bool],
    taken: Collection[str],
) -> dict[str, Any]:
    """
    Build the stored data of an input group.

    ``taken`` holds the sources already in another group.

    Returns:
        The stored data of the group, without ``name``.

    Raises:
        SourceInvalid: The members, the preferred source, the input evidence or the position map is invalid.

    """
    members = list(user_input.get("members") or [])
    if len(set(members)) < 2:
        raise SourceInvalid("members_required", "members")
    if taken and set(members) & set(taken):
        raise SourceInvalid("member_in_other_group", "members")
    mode = user_input.get("mode", "manual")
    preferred = user_input.get("preferred")
    if mode == "ats" and preferred not in members:
        raise SourceInvalid("preferred_required", "preferred")
    present = build_line_live(user_input.get("input_present") or {}, is_numeric, "input_present")
    if present is None:
        raise SourceInvalid("evidence_required", "input_present")
    data: dict[str, Any] = {"members": members, "mode": mode, "input_present": present}
    if mode == "ats":
        data["preferred"] = preferred
    position = user_input.get("position") or {}
    if entity_id := position.get("entity_id"):
        mapping = _checked_map(position.get("state_map"), members, "invalid_position_map", "position")
        evidence = {
            "entity_id": entity_id,
            "role": "position",
            "max_age_s": position.get("max_age_s", DEFAULT_EVIDENCE_MAX_AGE_S),
        }
        if mapping:
            evidence["state_map"] = mapping
        data["position"] = evidence
    return data
