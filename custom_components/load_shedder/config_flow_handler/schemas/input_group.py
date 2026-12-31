"""Schema of the input group subentry flow."""

from collections.abc import Mapping
from typing import Any

import probatio

from custom_components.load_shedder.config_flow_handler.validators.limits import GROUP_LIMITS
from custom_components.load_shedder.const import DEFAULT_EVIDENCE_MAX_AGE_S
from homeassistant.const import CONF_NAME
from homeassistant.data_entry_flow import section
from homeassistant.helpers import selector

from .fields import choice, defaulted, entity, input_sensor, members, number_of, suggested

GROUP_MODES = ("manual", "ats")


def group_add_schema(current: Mapping[str, Any], options: list[selector.SelectOptionDict]) -> probatio.Schema:
    """
    Build the short add form of an input group: a name, the sources, the input sensor and the mode.

    Returns:
        The schema. The preferred source shows only for an automatic transfer switch.

    """
    return probatio.Schema(
        {
            suggested(CONF_NAME, current.get(CONF_NAME)): selector.TextSelector(),
            probatio.Required(
                "members", description={"suggested_value": current["members"]} if current.get("members") else None
            ): members(options, multiple=True),
            probatio.Required(
                "input_entity",
                description={"suggested_value": current["input_entity"]} if current.get("input_entity") else None,
            ): input_sensor(),
            defaulted("mode", current.get("mode"), "manual"): choice(list(GROUP_MODES), "group_mode"),
            suggested("preferred", current.get("preferred"), visible={"field": "mode", "value": "ats"}): members(
                options
            ),
        }
    )


def group_members_schema(current: Mapping[str, Any], options: list[selector.SelectOptionDict]) -> probatio.Schema:
    """
    Build the page that renames a group and changes its sources.

    Returns:
        The schema: a name (blank names it after its sources) and the sources.

    """
    return probatio.Schema(
        {
            suggested(CONF_NAME, current.get(CONF_NAME)): selector.TextSelector(),
            probatio.Required(
                "members", description={"suggested_value": current["members"]} if current.get("members") else None
            ): members(options, multiple=True),
        }
    )


def group_input_schema(current: Mapping[str, Any]) -> probatio.Schema:
    """
    Build the page for the sensor that shows power reaches the shared input.

    ``current`` is section-shaped: ``input_present`` holds the values to show.

    Returns:
        The schema.

    """
    present = current.get("input_present") or {}
    return probatio.Schema(
        {
            probatio.Required("input_present"): section(
                probatio.Schema(
                    {
                        probatio.Required(
                            "entity_id",
                            description={"suggested_value": present["entity_id"]} if present.get("entity_id") else None,
                        ): entity(["sensor", "binary_sensor"]),
                        suggested("threshold", present.get("threshold")): number_of(
                            GROUP_LIMITS["input_present.threshold"]
                        ),
                        defaulted("on_states", present.get("on_states"), ["on"]): selector.TextSelector(
                            selector.TextSelectorConfig(multiple=True)
                        ),
                        defaulted("max_age_s", present.get("max_age_s"), DEFAULT_EVIDENCE_MAX_AGE_S): number_of(
                            GROUP_LIMITS["input_present.max_age_s"]
                        ),
                    }
                ),
                {"collapsed": False},
            ),
        }
    )


def group_mode_schema(current: Mapping[str, Any], options: list[selector.SelectOptionDict]) -> probatio.Schema:
    """
    Build the page for the mode and the preferred source.

    Returns:
        The schema; the preferred source shows only for an automatic transfer switch.

    """
    return probatio.Schema(
        {
            defaulted("mode", current.get("mode"), "manual"): choice(list(GROUP_MODES), "group_mode"),
            suggested("preferred", current.get("preferred"), visible={"field": "mode", "value": "ats"}): members(
                options
            ),
        }
    )


def group_position_schema(current: Mapping[str, Any]) -> probatio.Schema:
    """
    Build the page for the sensor that shows which source the switch is on.

    Returns:
        The schema: one optional sensor; empty removes the position.

    """
    return probatio.Schema(
        {suggested("entity_id", current.get("entity_id")): entity(["sensor", "select", "binary_sensor"])}
    )
