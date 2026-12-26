"""Schemas of the setup steps."""

import probatio

from homeassistant.const import CONF_NAME
from homeassistant.helpers import selector

CONF_FOUND = "found"
FOUND_OPTIONS = ("grid", "generator", "battery", "solar")


def user_schema(name: str | None = None) -> probatio.Schema:
    """
    Build the schema of the user step.

    Returns:
        A schema asking for the site name, pre-filled with ``name`` when given.

    """
    marker = probatio.Required(CONF_NAME, description={"suggested_value": name} if name else None)
    return probatio.Schema({marker: selector.TextSelector()})


def found_schema(proposed: list[str]) -> probatio.Schema:
    """
    Build the schema of the found step.

    Returns:
        A schema with a multi-select of the proposed source kinds, all chosen by default.

    """
    return probatio.Schema(
        {
            probatio.Optional(CONF_FOUND, default=proposed): selector.SelectSelector(
                selector.SelectSelectorConfig(
                    options=[kind for kind in FOUND_OPTIONS if kind in proposed],
                    multiple=True,
                    translation_key="found_import",
                    mode=selector.SelectSelectorMode.LIST,
                )
            ),
        }
    )
