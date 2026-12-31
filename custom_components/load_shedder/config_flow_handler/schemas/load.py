"""Schemas of the load subentry flow. ``current`` is form-shaped (the stored load, flat)."""

from collections.abc import Mapping
from typing import Any

import probatio

from custom_components.load_shedder.config_flow_handler.validators.limits import LOAD_LIMITS, Limit
from custom_components.load_shedder.config_flow_handler.validators.load import (
    LOAD_DOMAINS,
    NUMERIC_KINDS,
    value_kinds,
    value_limits,
)
from custom_components.load_shedder.const import DEFAULT_SURGE_FACTOR_RESISTIVE
from homeassistant.const import CONF_NAME
from homeassistant.helpers import selector

from .fields import choice, defaulted, entity, members, number_of, suggested

OPTION_ATTRIBUTES = {
    "set_hvac_mode": "hvac_modes",
    "set_preset": "preset_modes",
    "set_operation_mode": "operation_list",
    "set_option": "options",
}


def value_spec(kind: str, attributes: Mapping[str, Any]) -> dict[str, Any]:
    """
    Describe the input of an action's value from what the target entity reports.

    Returns:
        ``{"options": [...]}`` for a kind that picks from the entity's own options, else ``{"min", "max", "step"}``
        with ``step`` a positive number or ``"any"``.

    """
    if kind in NUMERIC_KINDS:
        limit = value_limits(kind, attributes)
        return {"min": limit.min, "max": limit.max, "step": limit.step}
    options = attributes.get(OPTION_ATTRIBUTES[kind])
    return {"options": [str(option) for option in options] if isinstance(options, list | tuple) else []}


def _value_selector(kind: str, attributes: Mapping[str, Any]) -> selector.Selector:
    """
    Build the input of an action's value from its spec.

    Returns:
        A dropdown of the entity's own options that also takes a typed value, or a number within its limits.

    """
    spec = value_spec(kind, attributes)
    if "options" not in spec:
        return number_of(Limit(spec["min"], spec["max"], spec["step"]))
    return selector.SelectSelector(
        selector.SelectSelectorConfig(
            options=spec["options"], custom_value=True, mode=selector.SelectSelectorMode.DROPDOWN
        )
    )


def target_schema(current: Mapping[str, Any], tier_options: list[selector.SelectOptionDict]) -> probatio.Schema:
    """
    Build the first form of a new load: the target, its tier, and optionally a name and an order.

    Returns:
        The schema.

    """
    return probatio.Schema(
        {
            suggested(CONF_NAME, current.get(CONF_NAME)): selector.TextSelector(),
            probatio.Required(
                "entity_id", description={"suggested_value": current["entity_id"]} if current.get("entity_id") else None
            ): entity(LOAD_DOMAINS),
            probatio.Required(
                "tier_id", description={"suggested_value": current["tier_id"]} if current.get("tier_id") else None
            ): members(tier_options),
            suggested("order", current.get("order")): number_of(LOAD_LIMITS["order"]),
        }
    )


def action_form(action: Mapping[str, Any] | None) -> dict[str, Any]:
    """
    Shape a stored shed action like the action form: the kind, and the value under the kind's own field.

    Returns:
        ``{}`` for no action, ``{"kind": "turn_off"}``, or ``{"kind": kind, kind: value}``.

    """
    if not action:
        return {}
    kind = action["kind"]
    if kind == "turn_off":
        return {"kind": kind}
    return {"kind": kind, kind: action.get("value")}


def action_schema(kinds: list[str], attributes: Mapping[str, Any], current: Mapping[str, Any]) -> probatio.Schema:
    """
    Build the form of the shed action: a kind dropdown when there is a choice, and one value field per kind.

    ``current`` is form-shaped (see ``action_form``).

    Returns:
        The schema; each value field shows only while its kind is picked, when the dropdown is shown.

    """
    show_kind = len(kinds) > 1
    fields: dict[Any, Any] = {}
    if show_kind:
        kind = current.get("kind")
        fields[probatio.Required("kind", description={"suggested_value": kind} if kind in kinds else None)] = choice(
            kinds, "shed_action"
        )
    for kind in value_kinds(kinds):
        visible = {"field": "kind", "value": kind} if show_kind else None
        fields[suggested(kind, current.get(kind), visible=visible)] = _value_selector(kind, attributes)
    return probatio.Schema(fields)


def power_schema(current: Mapping[str, Any], *, with_current: bool) -> probatio.Schema:
    """
    Build the form of a load's power sensor and rated power.

    Returns:
        The schema; the current sensor is asked only when ``with_current``.

    """
    fields: dict[Any, Any] = {suggested("power_entity", current.get("power_entity")): entity("sensor", "power")}
    if with_current:
        fields[suggested("current_entity", current.get("current_entity"))] = entity("sensor", "current")
    fields[suggested("rated_w", current.get("rated_w"))] = number_of(LOAD_LIMITS["rated_w"])
    return probatio.Schema(fields)


def tuning_schema(current: Mapping[str, Any]) -> probatio.Schema:
    """
    Build the form of a load's surge factor, timings, related entities and override flag.

    ``current`` is the stored load overlaid with the defaults of its kind of load, for display only.

    Returns:
        The schema; a field left empty falls back to what it shows.

    """
    return probatio.Schema(
        {
            defaulted("surge_factor", current.get("surge_factor"), DEFAULT_SURGE_FACTOR_RESISTIVE): number_of(
                LOAD_LIMITS["surge_factor"]
            ),
            defaulted("min_on_s", current.get("min_on_s"), 0): number_of(LOAD_LIMITS["min_on_s"]),
            defaulted("min_off_s", current.get("min_off_s"), 0): number_of(LOAD_LIMITS["min_off_s"]),
            suggested("related_entities", current.get("related_entities")): selector.EntitySelector(
                selector.EntitySelectorConfig(multiple=True)
            ),
            defaulted("override_allowed", current.get("override_allowed"), True): selector.BooleanSelector(),
        }
    )
