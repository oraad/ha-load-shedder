"""Pure validation of the load forms: form input in, stored data out, or ``SourceInvalid``."""

from collections.abc import Callable, Collection, Mapping, Sequence
import math
from typing import Any, TypeGuard

from custom_components.load_shedder.const import (
    DEFAULT_MIN_OFF_CLIMATE_S,
    DEFAULT_MIN_OFF_WATER_HEATER_S,
    DEFAULT_SURGE_FACTOR_COMPRESSOR,
    DEFAULT_SURGE_FACTOR_RESISTIVE,
)

from .edit_rule import is_blank
from .limits import LOAD_LIMITS, WIDE, Limit, check_limits
from .source import SourceInvalid

SURGE_DOMAINS = ("climate", "humidifier")
MIN_OFF_S_BY_DOMAIN: dict[str, int] = {
    "climate": DEFAULT_MIN_OFF_CLIMATE_S,
    "water_heater": DEFAULT_MIN_OFF_WATER_HEATER_S,
}
ON_OFF_KINDS = ("turn_off",)
KINDS_BY_DOMAIN: dict[str, tuple[str, ...]] = {
    "switch": ON_OFF_KINDS,
    "input_boolean": ON_OFF_KINDS,
    "light": ON_OFF_KINDS,
    "fan": ON_OFF_KINDS,
    "humidifier": ON_OFF_KINDS,
    "climate": ("turn_off", "set_hvac_mode", "set_preset", "set_temperature"),
    "water_heater": ("turn_off", "set_operation_mode", "set_water_temperature"),
    "number": ("set_number",),
    "input_number": ("set_number",),
    "select": ("set_option",),
    "input_select": ("set_option",),
}
LOAD_DOMAINS = list(KINDS_BY_DOMAIN)
NUMERIC_KINDS = ("set_number", "set_temperature", "set_water_temperature")
TEMPERATURE_KINDS = ("set_temperature", "set_water_temperature")
LOAD_PAGE_OF: Mapping[str, str] = {
    "name": "edit_target",
    "entity_id": "edit_target",
    "tier_id": "edit_target",
    "order": "edit_target",
    "base": "edit_action",
    "action": "edit_action",
    **{kind: "edit_action" for kinds in KINDS_BY_DOMAIN.values() for kind in kinds},
    "rated_w": "edit_power",
    "surge_factor": "edit_advanced",
    "min_on_s": "edit_advanced",
    "min_off_s": "edit_advanced",
}


def _is_number(value: Any) -> TypeGuard[float]:
    return isinstance(value, int | float) and not isinstance(value, bool)


def value_limits(kind: str, attributes: Mapping[str, Any]) -> Limit:
    """
    Give the range of a numeric action's value from what the target entity reports.

    Returns:
        The limit: ``min_temp``/``max_temp`` for a temperature kind, ``min``/``max``/``step`` for the rest, and
        ``±WIDE`` and ``"any"`` where the entity reports none (or something that is not a number). The limit is
        scalar: a list is not a value.

    """
    if kind in TEMPERATURE_KINDS:
        low, high, step = attributes.get("min_temp"), attributes.get("max_temp"), None
    else:
        low, high, step = attributes.get("min"), attributes.get("max"), attributes.get("step")
    return Limit(
        low if _is_number(low) else -WIDE,
        high if _is_number(high) else WIDE,
        step if _is_number(step) and step > 0 else "any",
        scalar=True,
    )


def load_defaults(domain: str) -> dict[str, Any]:
    """
    Give the tuning defaults of a kind of load.

    Returns:
        Surge factor, minimum on and off time and the override flag; the flow fills the related entities.

    """
    return {
        "surge_factor": DEFAULT_SURGE_FACTOR_COMPRESSOR if domain in SURGE_DOMAINS else DEFAULT_SURGE_FACTOR_RESISTIVE,
        "min_on_s": 0,
        "min_off_s": MIN_OFF_S_BY_DOMAIN.get(domain, 0),
        "override_allowed": True,
    }


def value_kinds(kinds: Sequence[str]) -> list[str]:
    """
    Pick the shed action kinds that need a value.

    Returns:
        Every kind but ``turn_off``, in order.

    """
    return [kind for kind in kinds if kind != "turn_off"]


def action_kinds(entity_id: str) -> list[str]:
    """
    List the shed actions that suit an entity.

    Returns:
        The kinds for its domain; empty for a domain the integration cannot shed.

    """
    return list(KINDS_BY_DOMAIN.get(entity_id.partition(".")[0], ()))


def next_order_in(loads: Mapping[str, Mapping[str, Any]], tier_id: str, *, skip: str | None = None) -> int:
    """
    Find the next free order in a tier.

    Returns:
        The highest order among the tier's loads other than ``skip``, plus one; 1 when there are none. A load that is
        not a mapping, or has no numeric order, is skipped.

    """
    orders = [
        int(load["order"])
        for load_id, load in loads.items()
        if load_id != skip
        and isinstance(load, Mapping)
        and load.get("tier_id") == tier_id
        and _is_number(load.get("order"))
        and math.isfinite(load["order"])
    ]
    return max(orders, default=0) + 1


def build_basics(
    user_input: Mapping[str, Any],
    *,
    tier_ids: Collection[str],
    used_entities: Collection[str],
    next_order: Callable[[str], int],
    default_name: str,
) -> dict[str, Any]:
    """
    Check the first load form and build the stored name, target, tier and order.

    Returns:
        The stored fields. A blank name becomes ``default_name``; an empty order becomes the next one in the tier.

    Raises:
        SourceInvalid: The entity is managed by another load, or the tier is gone.

    """
    name = str(user_input.get("name") or "").strip() or default_name
    entity_id = user_input["entity_id"]
    if entity_id in used_entities:
        raise SourceInvalid("entity_in_use", "entity_id")
    tier_id = user_input["tier_id"]
    if tier_id not in tier_ids:
        raise SourceInvalid("tier_missing", "tier_id")
    order = user_input.get("order")
    return {
        "name": name,
        "entity_id": entity_id,
        "tier_id": tier_id,
        "order": next_order(tier_id) if order is None else int(order),
    }


def build_action(kind: str, value: Any) -> dict[str, Any]:
    """
    Build the stored shed action.

    Returns:
        ``{"kind": ...}`` for turn_off, otherwise with the value (a number for numeric kinds, text for the rest).

    Raises:
        SourceInvalid: The kind needs a value and there is none.

    """
    if kind == "turn_off":
        return {"kind": kind}
    if value is None or value == "":
        raise SourceInvalid("value_required", kind)
    return {"kind": kind, "value": value if kind in NUMERIC_KINDS else str(value)}


def build_power(user_input: Mapping[str, Any]) -> dict[str, Any]:
    """
    Check the power form and build the stored rated power and power sensors.

    Returns:
        ``rated_w`` and, when given, ``power_entity`` and ``current_entity``.

    Raises:
        SourceInvalid: The rated power is missing or not above zero.

    """
    rated = user_input.get("rated_w")
    if rated is None or rated <= 0:
        raise SourceInvalid("rated_required", "rated_w")
    data: dict[str, Any] = {"rated_w": rated}
    for key in ("power_entity", "current_entity"):
        if user_input.get(key):
            data[key] = user_input[key]
    return data


def build_tuning(user_input: Mapping[str, Any]) -> dict[str, Any]:
    """
    Build the stored timings, related entities and override flag.

    Returns:
        The stored fields; related entities as a list.

    """
    return {
        "surge_factor": user_input["surge_factor"],
        "min_on_s": user_input["min_on_s"],
        "min_off_s": user_input["min_off_s"],
        "related_entities": list(user_input.get("related_entities", ())),
        "override_allowed": user_input["override_allowed"],
    }


def check_load(
    data: Mapping[str, Any],
    *,
    tier_ids: Collection[str],
    used_entities: Collection[str],
    attributes: Mapping[str, Any] = {},
) -> None:
    """
    Check a whole load before it is saved.

    Raises:
        SourceInvalid: The entity is managed by another load, the tier is gone, the action is missing or does not
            suit the entity's domain, the action needs a value and has none, the rated power is missing, a number is
            outside its limit, or a numeric action's value is outside what the entity (``attributes``) accepts.
        KeyError: A tuning key is missing; ``check_site`` reports it as ``invalid_format``.

    """
    entity_id = data["entity_id"]
    if entity_id in used_entities:
        raise SourceInvalid("entity_in_use", "entity_id")
    if data["tier_id"] not in tier_ids:
        raise SourceInvalid("tier_missing", "tier_id")
    action = data.get("action")
    if not action or action.get("kind") not in action_kinds(entity_id):
        raise SourceInvalid("action_required", "base")
    if action["kind"] != "turn_off" and is_blank(action.get("value")):
        raise SourceInvalid("value_required", "action")
    rated = data.get("rated_w")
    if rated is None or rated <= 0:
        raise SourceInvalid("rated_required", "rated_w")
    if missing := {"surge_factor", "min_on_s", "min_off_s"} - data.keys():
        raise KeyError(sorted(missing))
    check_limits(data, LOAD_LIMITS)
    if action["kind"] in NUMERIC_KINDS:
        check_limits({"action": action["value"]}, {"action": value_limits(action["kind"], attributes)})
