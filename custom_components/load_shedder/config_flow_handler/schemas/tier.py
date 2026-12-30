"""Schemas of the tier subentry flow: the add form, the Edit page and the Advanced page."""

from collections.abc import Mapping
from typing import Any

import probatio

from custom_components.load_shedder.config_flow_handler.validators.limits import TIER_LIMITS, band_limit
from custom_components.load_shedder.config_flow_handler.validators.tier import STALE_POLICIES
from homeassistant.const import CONF_NAME
from homeassistant.helpers import selector

from .fields import choice, defaulted, entity, members, number_of, suggested

PERMISSION_DOMAINS = ["binary_sensor", "input_boolean", "schedule"]


def tier_schema(
    current: Mapping[str, Any],
    *,
    source_options: list[selector.SelectOptionDict],
    level_default: int,
    presets: list[str] | None,
) -> probatio.Schema:
    """
    Build the add form of a tier: name, level, allowed sources and, when the battery reports a percentage, a preset.

    ``current`` holds the submitted values when the form is shown again, or the pre-filled ones.

    Returns:
        The schema.

    """
    fields: dict[Any, Any] = {
        probatio.Required(
            CONF_NAME, description={"suggested_value": current[CONF_NAME]} if current.get(CONF_NAME) else None
        ): selector.TextSelector(),
        defaulted("level", current.get("level"), level_default): number_of(TIER_LIMITS["level"]),
        probatio.Required(
            "allowed_sources",
            description={"suggested_value": current["allowed_sources"]} if current.get("allowed_sources") else None,
        ): members(source_options, multiple=True),
    }
    if presets is not None:
        fields[defaulted("preset", current.get("preset"), "none")] = choice(presets, "tier_preset")
    return probatio.Schema(fields)


def tier_advanced_schema(
    current: Mapping[str, Any],
    *,
    source_options: list[selector.SelectOptionDict],
    band_unit: str | None,
    has_solar: bool,
) -> probatio.Schema:
    """
    Build the Advanced page of a tier: the battery band, permission, surplus gate and stale policy.

    ``band_unit`` is "%" or "V" when the site has a battery (the band fields are then shown), otherwise None.
    ``current`` is the stored tier, flat.

    Returns:
        The schema.

    """
    fields: dict[Any, Any] = {}
    if band_unit is not None:
        band = number_of(band_limit(band_unit))
        fields[suggested("shed_below", current.get("shed_below"))] = band
        fields[suggested("restore_above", current.get("restore_above"))] = band
        fields[defaulted("band_applies_on", current.get("band_applies_on"), ["battery"])] = members(
            source_options, multiple=True
        )
    fields[suggested("permission_entity", current.get("permission_entity"))] = entity(PERMISSION_DOMAINS)
    if has_solar:
        fields[suggested("surplus_min_w", current.get("surplus_min_w"))] = number_of(TIER_LIMITS["surplus_min_w"])
    fields[defaulted("stale_policy", current.get("stale_policy"), "hold")] = choice(
        list(STALE_POLICIES), "stale_policy"
    )
    return probatio.Schema(fields)
