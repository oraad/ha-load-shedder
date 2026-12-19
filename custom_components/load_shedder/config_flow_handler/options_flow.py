"""Options flow of a site: monitor-only, margins, timings, notifications, house load."""

from collections.abc import Mapping
from typing import Any

from custom_components.load_shedder.const import SUBENTRY_SOURCE
from custom_components.load_shedder.data import nominal_voltage_for_country
from homeassistant import config_entries

from .schemas.options import ADVANCED_KEYS, SECTION_ADVANCED, SECTION_HOUSE_LOAD, options_schema

DURATION_FIELDS = ("override_durations_min", "pause_durations_min")


def _minutes(values: list[str]) -> list[int] | None:
    """
    Convert chosen durations to sorted, unique whole minutes.

    Returns:
        The minutes, or None when one value is not a positive whole number.

    """
    try:
        minutes = {int(value) for value in values}
    except ValueError:
        return None
    if not minutes or min(minutes) <= 0:
        return None
    return sorted(minutes)


def _voltage_only(source: Mapping[str, Any]) -> bool:
    """Whether a battery source is known by its voltage alone, so a percentage floor cannot apply."""
    battery = source.get("battery") or {}
    return bool(battery.get("voltage_entity")) and not battery.get("soc_entity")


class LoadShedderOptionsFlow(config_entries.OptionsFlow):
    """Handle the site options."""

    async def async_step_init(
        self,
        user_input: dict[str, Any] | None = None,
    ) -> config_entries.ConfigFlowResult:
        """
        Show and save the site options.

        Returns:
            The form, or the saved options.

        """
        errors: dict[str, str] = {}
        if user_input is not None:
            options, errors = self._flatten(user_input)
            if not errors:
                return self.async_create_entry(data=options)

        entry = self.config_entry
        has_battery = any(
            subentry.data.get("kind") == "battery" and not _voltage_only(subentry.data)
            for subentry in entry.get_subentries_of_type(SUBENTRY_SOURCE)
        )
        schema = options_schema(
            {**entry.options, **(user_input or {}), **(user_input or {}).get(SECTION_ADVANCED, {})},
            has_battery=has_battery,
            default_nominal_v=nominal_voltage_for_country(self.hass.config.country),
        )
        return self.async_show_form(step_id="init", data_schema=schema, errors=errors)

    @staticmethod
    def _flatten(user_input: dict[str, Any]) -> tuple[dict[str, Any], dict[str, str]]:
        """
        Turn the form input into the flat options the entry stores.

        Returns:
            The options and the form errors.

        """
        options = {key: value for key, value in user_input.items() if key not in {SECTION_HOUSE_LOAD, SECTION_ADVANCED}}
        errors: dict[str, str] = {}
        for key in DURATION_FIELDS:
            minutes = _minutes(user_input.get(key, []))
            if minutes is None:
                errors[key] = "invalid_duration"
            else:
                options[key] = minutes
        house = dict(user_input.get(SECTION_HOUSE_LOAD, {}))
        if house.get("mode") == "measured" and not house.get("entity_id"):
            errors[SECTION_HOUSE_LOAD] = "house_load_entity_required"
        options["house_load"] = {key: value for key, value in house.items() if value}
        options.update(
            {key: value for key, value in user_input.get(SECTION_ADVANCED, {}).items() if key in ADVANCED_KEYS}
        )
        return options, errors
