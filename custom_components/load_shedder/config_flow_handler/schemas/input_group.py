"""Schema of the input group subentry flow."""

from collections.abc import Mapping
from typing import Any

import probatio

from custom_components.load_shedder.const import DEFAULT_EVIDENCE_MAX_AGE_S
from homeassistant.const import CONF_NAME
from homeassistant.data_entry_flow import section
from homeassistant.helpers import selector

from .fields import choice, defaulted, entity, input_sensor, members, number, state_map, suggested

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


def input_group_schema(current: Mapping[str, Any], options: list[selector.SelectOptionDict]) -> probatio.Schema:
    """
    Build the form of an input group.

    ``current`` is form-shaped (sections as nested dicts); ``options`` are the site's grid and generator sources.

    Returns:
        The schema.

    """
    present = current.get("input_present") or {}
    position = current.get("position") or {}
    present_marker = probatio.Required(
        "entity_id", description={"suggested_value": present["entity_id"]} if present.get("entity_id") else None
    )
    return probatio.Schema(
        {
            probatio.Required(
                CONF_NAME, description={"suggested_value": current[CONF_NAME]} if current.get(CONF_NAME) else None
            ): selector.TextSelector(),
            probatio.Required(
                "members",
                description={"suggested_value": current["members"]} if current.get("members") else None,
            ): members(options, multiple=True),
            probatio.Required("input_present"): section(
                probatio.Schema(
                    {
                        present_marker: entity(["sensor", "binary_sensor"]),
                        suggested("threshold", present.get("threshold")): number(0, 1000000, step="any"),
                        defaulted("on_states", present.get("on_states"), ["on"]): selector.TextSelector(
                            selector.TextSelectorConfig(multiple=True)
                        ),
                        defaulted("max_age_s", present.get("max_age_s"), DEFAULT_EVIDENCE_MAX_AGE_S): number(
                            1, 86400, "s"
                        ),
                    }
                ),
                {"collapsed": False},
            ),
            defaulted("mode", current.get("mode"), "manual"): choice(list(GROUP_MODES), "group_mode"),
            suggested("preferred", current.get("preferred")): members(options),
            probatio.Optional("position"): section(
                probatio.Schema(
                    {
                        suggested("entity_id", position.get("entity_id")): entity(
                            ["sensor", "select", "binary_sensor"]
                        ),
                        suggested("state_map", position.get("state_map")): state_map(),
                    }
                ),
                {"collapsed": True},
            ),
        }
    )
