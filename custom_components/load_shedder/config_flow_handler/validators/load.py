"""Pure validation of the load forms: form input in, stored data out, or ``SourceInvalid``."""

from collections.abc import Callable, Collection, Mapping
from typing import Any

from .source import SourceInvalid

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


def action_kinds(entity_id: str) -> list[str]:
    """
    List the shed actions that suit an entity.

    Returns:
        The kinds for its domain; empty for a domain the integration cannot shed.

    """
    return list(KINDS_BY_DOMAIN.get(entity_id.partition(".")[0], ()))


def build_basics(
    user_input: Mapping[str, Any],
    *,
    tier_ids: Collection[str],
    used_entities: Collection[str],
    next_order: Callable[[str], int],
) -> dict[str, Any]:
    """
    Check the first load form and build the stored name, target, tier and order.

    Returns:
        The stored fields. An empty order becomes the next one in the tier.

    Raises:
        SourceInvalid: The name is empty, the entity is managed by another load, or the tier is gone.

    """
    name = str(user_input["name"]).strip()
    if not name:
        raise SourceInvalid("name_required", "name")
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
        raise SourceInvalid("value_required", "value")
    return {"kind": kind, "value": value if kind in NUMERIC_KINDS else str(value)}


def build_power(user_input: Mapping[str, Any]) -> dict[str, Any]:
    """
    Check the power form and build the stored power data and timings.

    Returns:
        The stored fields.

    Raises:
        SourceInvalid: The rated power is missing or not above zero.

    """
    rated = user_input.get("rated_w")
    if rated is None or rated <= 0:
        raise SourceInvalid("rated_required", "rated_w")
    data: dict[str, Any] = {
        "rated_w": rated,
        "surge_factor": user_input["surge_factor"],
        "min_on_s": user_input["min_on_s"],
        "min_off_s": user_input["min_off_s"],
        "related_entities": list(user_input.get("related_entities", ())),
        "override_allowed": user_input["override_allowed"],
    }
    for key in ("power_entity", "current_entity"):
        if user_input.get(key):
            data[key] = user_input[key]
    return data
