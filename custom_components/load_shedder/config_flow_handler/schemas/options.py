"""Schema of the site options flow."""

from collections.abc import Mapping
from typing import Any

import probatio

from custom_components.load_shedder.config_flow_handler.validators.options import (
    ADVANCED_KEYS,
    SECTION_ADVANCED,
    SECTION_HOUSE_LOAD,
)
from custom_components.load_shedder.const import (
    DEFAULT_BATTERY_FLOOR_PCT,
    DEFAULT_MARGIN_W,
    DEFAULT_NOTIFY_RATE_LIMIT_S,
    DEFAULT_RESTORE_GAP_S,
    DEFAULT_SETTLE_S,
    DEFAULT_SLOW_SENSOR_WARN_S,
)
from homeassistant.data_entry_flow import section
from homeassistant.helpers import selector

__all__ = ["ADVANCED_KEYS", "SECTION_ADVANCED", "SECTION_HOUSE_LOAD", "options_schema"]

DURATION_CHOICES = ("15", "30", "60", "120", "240")
HOUSE_LOAD_MODES = ("none", "measured", "derived", "sum_of_loads")


def _number(
    minimum: float, maximum: float, unit: str, step: float = 1, mode: selector.NumberSelectorMode | None = None
) -> selector.NumberSelector:
    return selector.NumberSelector(
        selector.NumberSelectorConfig(
            min=minimum,
            max=maximum,
            step=step,
            unit_of_measurement=unit,
            mode=mode or selector.NumberSelectorMode.BOX,
        )
    )


def _durations() -> selector.SelectSelector:
    return selector.SelectSelector(
        selector.SelectSelectorConfig(
            options=list(DURATION_CHOICES),
            multiple=True,
            custom_value=True,
            mode=selector.SelectSelectorMode.DROPDOWN,
        )
    )


def options_schema(current: Mapping[str, Any], *, has_battery: bool, default_nominal_v: float) -> probatio.Schema:
    """
    Build the options schema with the current values as defaults.

    Returns:
        The schema; the battery floor is only part of it when ``has_battery``.

    """
    house = current.get("house_load") or {}
    fields: dict[Any, Any] = {
        probatio.Optional("monitor_only", default=current.get("monitor_only", True)): selector.BooleanSelector(),
        probatio.Optional("margin_w", default=current.get("margin_w", DEFAULT_MARGIN_W)): _number(0, 100000, "W"),
        probatio.Optional("nominal_v", default=current.get("nominal_v", default_nominal_v)): _number(50, 500, "V"),
    }
    if has_battery:
        fields[
            probatio.Optional("battery_floor_pct", default=current.get("battery_floor_pct", DEFAULT_BATTERY_FLOOR_PCT))
        ] = _number(0, 100, "%", mode=selector.NumberSelectorMode.SLIDER)
    entity_marker = probatio.Optional(
        "entity_id", description={"suggested_value": house.get("entity_id")} if house.get("entity_id") else None
    )
    fields.update(
        {
            probatio.Optional(
                "notify_targets", default=list(current.get("notify_targets", ()))
            ): selector.EntitySelector(selector.EntitySelectorConfig(domain="notify", multiple=True)),
            probatio.Optional(
                "override_durations_min",
                default=[str(item) for item in current.get("override_durations_min", (60, 120))],
            ): _durations(),
            probatio.Optional(
                "pause_durations_min", default=[str(item) for item in current.get("pause_durations_min", (60, 120))]
            ): _durations(),
            probatio.Required(SECTION_HOUSE_LOAD): section(
                probatio.Schema(
                    {
                        probatio.Optional("mode", default=house.get("mode", "none")): selector.SelectSelector(
                            selector.SelectSelectorConfig(
                                options=list(HOUSE_LOAD_MODES),
                                translation_key="house_load_mode",
                                mode=selector.SelectSelectorMode.DROPDOWN,
                            )
                        ),
                        entity_marker: selector.EntitySelector(selector.EntitySelectorConfig(domain="sensor")),
                    }
                ),
                {"collapsed": False},
            ),
            probatio.Required(SECTION_ADVANCED): section(
                probatio.Schema(
                    {
                        probatio.Optional(
                            "restore_gap_s", default=current.get("restore_gap_s", DEFAULT_RESTORE_GAP_S)
                        ): _number(0, 3600, "s"),
                        probatio.Optional("settle_s", default=current.get("settle_s", DEFAULT_SETTLE_S)): _number(
                            0, 600, "s"
                        ),
                        probatio.Optional(
                            "slow_sensor_warn_s", default=current.get("slow_sensor_warn_s", DEFAULT_SLOW_SENSOR_WARN_S)
                        ): _number(1, 600, "s"),
                        probatio.Optional(
                            "notify_rate_limit_s",
                            default=current.get("notify_rate_limit_s", DEFAULT_NOTIFY_RATE_LIMIT_S),
                        ): _number(0, 86400, "s"),
                    }
                ),
                {"collapsed": True},
            ),
        }
    )
    return probatio.Schema(fields)
