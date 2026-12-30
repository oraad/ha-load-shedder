"""Options flow of a site: monitor-only, margins, timings, notifications, house load."""

from typing import Any

from custom_components.load_shedder.const import SUBENTRY_SOURCE
from custom_components.load_shedder.data import nominal_voltage_for_country
from homeassistant import config_entries

from .schemas.options import options_schema
from .validators.options import SECTION_ADVANCED, build_options
from .validators.site import voltage_only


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
            options, errors = build_options(user_input)
            if not errors:
                return self.async_create_entry(data=options)

        entry = self.config_entry
        has_battery = any(
            subentry.data.get("kind") == "battery" and not voltage_only(subentry.data.get("battery") or {})
            for subentry in entry.get_subentries_of_type(SUBENTRY_SOURCE)
        )
        schema = options_schema(
            {**entry.options, **(user_input or {}), **(user_input or {}).get(SECTION_ADVANCED, {})},
            has_battery=has_battery,
            default_nominal_v=nominal_voltage_for_country(self.hass.config.country),
        )
        return self.async_show_form(step_id="init", data_schema=schema, errors=errors)
