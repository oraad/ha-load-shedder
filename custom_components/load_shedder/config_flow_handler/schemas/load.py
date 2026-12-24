"""Schemas of the load subentry flow. ``current`` is form-shaped (the stored load, flat)."""

from collections.abc import Mapping
from typing import Any

import probatio

from custom_components.load_shedder.config_flow_handler.validators.load import LOAD_DOMAINS, NUMERIC_KINDS
from custom_components.load_shedder.const import (
    DEFAULT_MIN_OFF_CLIMATE_S,
    DEFAULT_MIN_OFF_WATER_HEATER_S,
    DEFAULT_SURGE_FACTOR_COMPRESSOR,
    DEFAULT_SURGE_FACTOR_RESISTIVE,
)
from homeassistant.const import CONF_NAME
from homeassistant.helpers import selector

from .fields import choice, defaulted, entity, members, number, suggested

SURGE_DOMAINS = ("climate", "humidifier")
MIN_OFF_S_BY_DOMAIN = {"climate": DEFAULT_MIN_OFF_CLIMATE_S, "water_heater": DEFAULT_MIN_OFF_WATER_HEATER_S}
OPTION_ATTRIBUTES = {
    "set_hvac_mode": "hvac_modes",
    "set_preset": "preset_modes",
    "set_operation_mode": "operation_list",
    "set_option": "options",
}
TEMPERATURE_KINDS = ("set_temperature", "set_water_temperature")
WIDE = 1000000


def user_schema(current: Mapping[str, Any], tier_options: list[selector.SelectOptionDict]) -> probatio.Schema:
    """
    Build the first form: the load's name, target, tier and order.

    Returns:
        The schema.

    """
    return probatio.Schema(
        {
            probatio.Required(
                CONF_NAME, description={"suggested_value": current[CONF_NAME]} if current.get(CONF_NAME) else None
            ): selector.TextSelector(),
            probatio.Required(
                "entity_id", description={"suggested_value": current["entity_id"]} if current.get("entity_id") else None
            ): entity(LOAD_DOMAINS),
            probatio.Required(
                "tier_id", description={"suggested_value": current["tier_id"]} if current.get("tier_id") else None
            ): members(tier_options),
            suggested("order", current.get("order")): number(1, 9999),
        }
    )


def action_schema(kinds: list[str], current_kind: str | None) -> probatio.Schema:
    """
    Build the form that asks which shed action to use.

    Returns:
        The schema; the stored kind is suggested when it still suits the target.

    """
    marker = probatio.Required("kind", description={"suggested_value": current_kind} if current_kind in kinds else None)
    return probatio.Schema({marker: choice(kinds, "shed_action")})


def value_schema(kind: str, attributes: Mapping[str, Any], current_value: Any) -> probatio.Schema:
    """
    Build the form that asks for the action's value, from what the target entity reports.

    Returns:
        The schema: a dropdown of the entity's own options, or a number within its limits.

    """
    if kind in NUMERIC_KINDS:
        low, high = (
            (attributes.get("min_temp"), attributes.get("max_temp"))
            if kind in TEMPERATURE_KINDS
            else (attributes.get("min"), attributes.get("max"))
        )
        step = attributes.get("step") if kind not in TEMPERATURE_KINDS else None
        value: Any = number(
            -WIDE if low is None else low,
            WIDE if high is None else high,
            step=step if isinstance(step, int | float) and step > 0 else "any",
        )
    else:
        options = [str(option) for option in attributes.get(OPTION_ATTRIBUTES[kind], ())]
        value = selector.SelectSelector(
            selector.SelectSelectorConfig(options=options, custom_value=True, mode=selector.SelectSelectorMode.DROPDOWN)
        )
    return probatio.Schema({suggested("value", current_value): value})


def power_schema(current: Mapping[str, Any], domain: str) -> probatio.Schema:
    """
    Build the form of the load's power data, timings and related entities.

    Returns:
        The schema; surge factor and minimum off time default by the kind of load.

    """
    surge = DEFAULT_SURGE_FACTOR_COMPRESSOR if domain in SURGE_DOMAINS else DEFAULT_SURGE_FACTOR_RESISTIVE
    return probatio.Schema(
        {
            suggested("power_entity", current.get("power_entity")): entity("sensor", "power"),
            suggested("current_entity", current.get("current_entity")): entity("sensor", "current"),
            suggested("rated_w", current.get("rated_w")): number(0, WIDE, "W", step="any"),
            defaulted("surge_factor", current.get("surge_factor"), surge): number(1, 20, step="any"),
            defaulted("min_on_s", current.get("min_on_s"), 0): number(0, 86400, "s"),
            defaulted("min_off_s", current.get("min_off_s"), MIN_OFF_S_BY_DOMAIN.get(domain, 0)): number(0, 86400, "s"),
            suggested("related_entities", current.get("related_entities")): selector.EntitySelector(
                selector.EntitySelectorConfig(multiple=True)
            ),
            defaulted("override_allowed", current.get("override_allowed"), True): selector.BooleanSelector(),
        }
    )
