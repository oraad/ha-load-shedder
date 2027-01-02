"""Pure validation of the source and input group forms: form input in, stored data out, or ``SourceInvalid``."""

from collections.abc import Callable, Collection, Mapping
from typing import TYPE_CHECKING, Any

from custom_components.load_shedder.const import (
    DEFAULT_CAP_PROFILE,
    DEFAULT_CAP_TARGET_PCT,
    DEFAULT_EVIDENCE_MAX_AGE_S,
    DEFAULT_GENERATOR_COOLDOWN_S,
    DEFAULT_GENERATOR_FAIL_START_S,
    DEFAULT_GENERATOR_FAIL_STOP_S,
    DEFAULT_GENERATOR_MIN_RUN_S,
    DEFAULT_GENERATOR_REST_S,
    DEFAULT_GENERATOR_WARMUP_S,
    DEFAULT_MIN_VOLTAGE_PCT,
)
from custom_components.load_shedder.utils.duration import duration_to_s

from .edit_rule import is_blank

if TYPE_CHECKING:
    from .limits import Limit

type IsNumeric = Callable[[str], bool | None]

BATTERY = "battery"
EXTERNAL_KINDS = ("grid", "generator")
STATUS_VALUES = ("connected", "running", "starting", "off")
HOLD_DOMAINS = ("switch", "input_boolean")
BASE = "base"
SIGN_VALUES = {"normal": 1, "inverted": -1}
GENERATOR_TIMING_DEFAULTS_S: Mapping[str, float] = {
    "warmup_s": DEFAULT_GENERATOR_WARMUP_S,
    "min_run_s": DEFAULT_GENERATOR_MIN_RUN_S,
    "cooldown_s": DEFAULT_GENERATOR_COOLDOWN_S,
    "rest_s": DEFAULT_GENERATOR_REST_S,
    "fail_start_s": DEFAULT_GENERATOR_FAIL_START_S,
    "fail_stop_s": DEFAULT_GENERATOR_FAIL_STOP_S,
}


class SourceInvalid(Exception):
    """
    A form cannot be saved; ``key`` is the translated error and ``field`` the form field it belongs to.

    ``sensor`` is the entity id of the sensor the error is about, when there is one; ``limit`` is the range an
    ``out_of_range`` error broke.
    """

    def __init__(self, key: str, field: str = BASE, sensor: str | None = None, limit: Limit | None = None) -> None:
        """Remember the error key, the field, the sensor and the limit."""
        super().__init__(key)
        self.key = key
        self.field = field
        self.sensor = sensor
        self.limit = limit


def _domain(entity_id: str) -> str:
    return entity_id.partition(".")[0]


def _clean(values: Mapping[str, Any]) -> dict[str, Any]:
    """Drop empty values (None, empty strings and lists); keep 0 and False."""
    return {key: value for key, value in values.items() if not is_blank(value)}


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


def build_mapped(section: Mapping[str, Any], role: str, field: str) -> dict[str, Any] | None:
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
    return evidence


def edit_flow(
    section: Mapping[str, Any], stored: Mapping[str, Any], default_threshold: Callable[[str], float]
) -> dict[str, Any]:
    """
    Build the flow evidence from the advanced page; the sensor itself is chosen on the sensors page.

    A flow stored without a threshold (it only measures) stays without one unless the page sets one.

    Returns:
        The stored dict.

    """
    entity_id = stored["entity_id"]
    flow: dict[str, Any] = {"entity_id": entity_id, "role": "flow"}
    if (threshold := section.get("threshold")) is not None:
        flow["threshold"] = threshold
    elif "threshold" in stored:
        flow["threshold"] = default_threshold(entity_id)
    flow["sign"] = SIGN_VALUES[section.get("sign", "normal")]
    flow["max_age_s"] = section.get("max_age_s", DEFAULT_EVIDENCE_MAX_AGE_S)
    return flow


def edit_hint(section: Mapping[str, Any], stored: Mapping[str, Any] | None) -> dict[str, Any] | None:
    """
    Build the hint evidence from the advanced page; its state map is edited on the states page.

    Returns:
        The stored dict, or None when the entity was cleared.

    """
    if not (entity_id := section.get("entity_id")):
        return None
    if stored is not None and stored.get("entity_id") == entity_id:
        return dict(stored)
    return {"entity_id": entity_id, "role": "hint"}


def build_cap(user_input: Mapping[str, Any], stored: Mapping[str, Any] | None) -> dict[str, Any] | None:
    """
    Build the breaker cap from the limit page.

    ``stored`` is the cap as it is now. With no current and no power limit the cap is removed, provided the rest of
    the page is as it was pre-filled; changing anything else without a limit is refused.

    Returns:
        The ``cap`` entry of the stored data, or None for no cap.

    Raises:
        SourceInvalid: The page sets something but no limit, or a tolerant cap lacks an allowance.

    """
    stored = stored or {}
    profile = user_input.get("profile", DEFAULT_CAP_PROFILE)
    target = user_input.get("target_pct", DEFAULT_CAP_TARGET_PCT)
    enforced = bool(user_input.get("inverter_enforced", False))
    over, duration = user_input.get("tolerant_over_pct"), user_input.get("tolerant_duration_s")
    if user_input.get("max_current_a") is None and user_input.get("max_power_w") is None:
        untouched = (
            profile == stored.get("profile", DEFAULT_CAP_PROFILE)
            and target == stored.get("target_pct", DEFAULT_CAP_TARGET_PCT)
            and enforced == bool(stored.get("inverter_enforced", False))
            and over == stored.get("tolerant_over_pct")
            and duration == stored.get("tolerant_duration_s")
            and user_input.get("inverter_limit_entity") == stored.get("inverter_limit_entity")
        )
        if not untouched:
            raise SourceInvalid("cap_required", "max_current_a")
        return None
    cap = _clean(
        {
            "max_current_a": user_input.get("max_current_a"),
            "max_power_w": user_input.get("max_power_w"),
            "target_pct": target,
            "profile": profile,
            "inverter_limit_entity": user_input.get("inverter_limit_entity"),
        }
    )
    cap["inverter_enforced"] = enforced
    if profile == "tolerant":
        if over is None or duration is None:
            raise SourceInvalid("tolerant_incomplete", "tolerant_over_pct")
        cap |= {"tolerant_over_pct": over, "tolerant_duration_s": duration}
    return cap


def check_min_v(nominal_v: float, min_v: float) -> None:
    """
    Check that the lowest voltage is not above the nominal voltage.

    Raises:
        SourceInvalid: It is.

    """
    if min_v > nominal_v:
        raise SourceInvalid("min_v_above_nominal", "voltage")


def build_voltage(
    section: Mapping[str, Any], stored: Mapping[str, Any] | None, *, nominal_v: float, min_v: float, pf: float
) -> dict[str, Any] | None:
    """
    Build the voltage settings from the advanced page; the sensors come from the sensors page and stay as stored.

    ``nominal_v``, ``min_v`` and ``pf`` are the site defaults; the entry is kept only when it adds something.

    Returns:
        The ``voltage`` entry of the stored data, or None.

    Raises:
        SourceInvalid: The lowest voltage is above the nominal voltage.

    """
    stored = stored or {}
    chosen = _clean({key: stored.get(key) for key in ("current_entity", "voltage_entity")})
    nominal = section.get("nominal_v", nominal_v)
    lowest = section.get("min_v", min_v)
    if nominal != stored.get("nominal_v", nominal_v) and lowest == stored.get("min_v", min_v):
        lowest = round(nominal * DEFAULT_MIN_VOLTAGE_PCT / 100, 1)
    check_min_v(nominal, lowest)
    values = {"nominal_v": nominal, "min_v": lowest, "pf_estimate": section.get("pf_estimate", pf)}
    if chosen or values != {"nominal_v": nominal_v, "min_v": min_v, "pf_estimate": pf}:
        return chosen | values
    return None


def check_output(entity_id: str, mode: str) -> None:
    """
    Check that a generator output can be used in its mode.

    Raises:
        SourceInvalid: Hold mode is used with an output that cannot be held.

    """
    if mode == "hold" and _domain(entity_id) not in HOLD_DOMAINS:
        raise SourceInvalid("hold_needs_switch", "output")


def build_generator(user_input: Mapping[str, Any], stored: Mapping[str, Any] | None = None) -> dict[str, Any]:
    """
    Build the generator settings.

    ``stored`` is the generator as stored before an edit: a timing it lacks that comes back at its default value is
    the form's pre-filled default, so it stays unstored.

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
        check_output(entity_id, mode)
        generator |= {"output_entity": entity_id, "output_mode": mode}
    if (evidence := build_mapped(starting, "status", "starting")) is not None:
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
    if stored is not None:
        for key, default in GENERATOR_TIMING_DEFAULTS_S.items():
            if key not in stored and generator.get(key) == default:
                del generator[key]
    return generator


_BATTERY_TUNABLES = (
    "power_sign",
    "capacity_kwh",
    "inverter_limit_w",
    "inverter_limit_entity",
    "inverter_output_entity",
)


def edit_battery(user_input: Mapping[str, Any], stored: Mapping[str, Any]) -> dict[str, Any]:
    """
    Build the battery settings from the advanced page, keeping the sensors as stored.

    Returns:
        The ``battery`` entry of the stored data.

    """
    battery = {key: value for key, value in stored.items() if key not in _BATTERY_TUNABLES}
    battery |= _clean({key: user_input.get(key) for key in _BATTERY_TUNABLES if key != "power_sign"})
    battery["power_sign"] = SIGN_VALUES[user_input.get("power_sign", "normal")]
    return battery


def validate_group(
    user_input: Mapping[str, Any],
    *,
    is_numeric: Callable[[str], bool],
    taken: Collection[str],
) -> dict[str, Any]:
    """
    Build the stored data of an input group.

    ``taken`` holds the sources already in another group. A position ``max_age_s`` is never asked for (a position
    reading does not age); one already stored is carried over as it is.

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
        evidence: dict[str, Any] = {"entity_id": entity_id, "role": "position"}
        if mapping:
            evidence["state_map"] = mapping
        if "max_age_s" in position:
            evidence["max_age_s"] = position["max_age_s"]
        data["position"] = evidence
    return data


def check_name(value: Any, field: str = "name") -> str:
    """
    Strip a name.

    Returns:
        The name without surrounding blanks.

    Raises:
        SourceInvalid: The name is missing or blank.

    """
    text = str(value).strip() if value is not None else ""
    if not text:
        raise SourceInvalid("name_required", field)
    return text


def has_evidence(data: Mapping[str, Any]) -> bool:
    """Tell whether a source can tell by itself that it is connected: a flow with a threshold, a line or a status."""
    return (data.get("flow") or {}).get("threshold") is not None or any(
        item["role"] in ("line_live", "status") for item in data.get("evidence", ())
    )


LINE_LIVE_DEFAULTS = {"on_states": ["on"], "max_age_s": DEFAULT_EVIDENCE_MAX_AGE_S}


def stores_line_rule(item: Mapping[str, Any]) -> bool:
    """Tell whether a stored line-live item already holds its rule: a threshold or on-states."""
    return item.get("threshold") is not None or bool(item.get("on_states"))


def check_source(data: Mapping[str, Any], *, grouped: bool, is_numeric: IsNumeric) -> None:
    """
    Check a stored source on its own.

    ``grouped`` tells whether an input group lists it, which stands in for evidence of its own. A sensor
    ``is_numeric`` cannot tell (None) is not checked for a threshold.

    Raises:
        SourceInvalid: The name is blank, the kind is unknown, a grid or generator has no way to tell it is
            connected, or a section holds a value the source flow would refuse.

    """
    check_name(data.get("name"))
    kind = data.get("kind")
    if kind not in (*EXTERNAL_KINDS, BATTERY, "solar"):
        raise SourceInvalid("invalid_format", BASE)
    if kind in EXTERNAL_KINDS and not grouped and not has_evidence(data):
        raise SourceInvalid("evidence_required", "sensors")
    for item in data.get("evidence", ()):
        role = item["role"]
        if role == "line_live":
            if not stores_line_rule(item) and (numeric := is_numeric(item["entity_id"])) is not None:
                build_line_live(item, lambda _entity_id, numeric=numeric: numeric)
        elif role in ("status", "hint"):
            _checked_map(item.get("state_map"), STATUS_VALUES, "invalid_state_map", role)
    if cap := data.get("cap"):
        build_cap(cap, cap)
    if generator := data.get("generator"):
        if output_entity := generator.get("output_entity"):
            check_output(output_entity, generator.get("output_mode", "hold"))
        if starting := generator.get("starting"):
            build_mapped(starting, "status", "starting")
    voltage = data.get("voltage") or {}
    if voltage.get("nominal_v") is not None and voltage.get("min_v") is not None:
        check_min_v(voltage["nominal_v"], voltage["min_v"])
    if kind == BATTERY:
        battery = data.get("battery") or {}
        if not battery.get("soc_entity") and not battery.get("voltage_entity"):
            raise SourceInvalid("battery_level_required", "sensors")
