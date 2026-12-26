"""Schemas of the tier subentry flow. ``legacy_tier_schema``'s ``current`` is form-shaped: the band is a nested dict."""

from collections.abc import Mapping
from typing import Any

import probatio

from custom_components.load_shedder.config_flow_handler.validators.tier import BAND, STALE_POLICIES, TIER_PRESETS
from homeassistant.const import CONF_NAME
from homeassistant.data_entry_flow import section
from homeassistant.helpers import selector

from .fields import choice, defaulted, entity, members, number, suggested

PERMISSION_DOMAINS = ["binary_sensor", "input_boolean", "schedule"]
BAND_MAX = {"%": 100, "V": 1000}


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
        defaulted("level", current.get("level"), level_default): number(1, 999),
        probatio.Required(
            "allowed_sources",
            description={"suggested_value": current["allowed_sources"]} if current.get("allowed_sources") else None,
        ): members(source_options, multiple=True),
    }
    if presets is not None:
        fields[defaulted("preset", current.get("preset"), "none")] = choice(presets, "tier_preset")
    return probatio.Schema(fields)


def legacy_tier_schema(
    current: Mapping[str, Any],
    *,
    source_options: list[selector.SelectOptionDict],
    level_default: int,
    band_unit: str | None,
    has_solar: bool,
) -> probatio.Schema:
    """
    Build the form of a tier.

    ``band_unit`` is "%" or "V" when the site has a battery (the band section is then shown), otherwise None.
    ``source_options`` are the grid and generator sources, plus the battery when there is one.

    Returns:
        The schema.

    """
    fields: dict[Any, Any] = {
        probatio.Required(
            CONF_NAME, description={"suggested_value": current[CONF_NAME]} if current.get(CONF_NAME) else None
        ): selector.TextSelector(),
        defaulted("level", current.get("level"), level_default): number(1, 999),
        probatio.Required(
            "allowed_sources",
            description={"suggested_value": current["allowed_sources"]} if current.get("allowed_sources") else None,
        ): members(source_options, multiple=True),
    }
    if band_unit is not None:
        band = current.get(BAND) or {}
        fields[probatio.Required(BAND)] = section(
            probatio.Schema(
                {
                    **(
                        {defaulted("preset", band.get("preset"), "none"): choice(list(TIER_PRESETS), "tier_preset")}
                        if band_unit == "%"
                        else {}
                    ),
                    suggested("shed_below", band.get("shed_below")): number(
                        0, BAND_MAX[band_unit], band_unit, step="any"
                    ),
                    suggested("restore_above", band.get("restore_above")): number(
                        0, BAND_MAX[band_unit], band_unit, step="any"
                    ),
                    defaulted("band_applies_on", band.get("band_applies_on"), ["battery"]): members(
                        source_options, multiple=True
                    ),
                }
            ),
            {"collapsed": False},
        )
    fields[suggested("permission_entity", current.get("permission_entity"))] = entity(PERMISSION_DOMAINS)
    if has_solar:
        fields[suggested("surplus_min_w", current.get("surplus_min_w"))] = number(0, 1000000, "W", step="any")
    fields[defaulted("stale_policy", current.get("stale_policy"), "hold")] = choice(
        list(STALE_POLICIES), "stale_policy"
    )
    return probatio.Schema(fields)
