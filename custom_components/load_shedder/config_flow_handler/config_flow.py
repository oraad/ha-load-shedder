"""Config flow for load_shedder: one site, named by the user, optionally prefilled with the sources found."""

from typing import Any

from custom_components.load_shedder.const import DOMAIN
from custom_components.load_shedder.data import nominal_voltage_for_country
from homeassistant import config_entries
from homeassistant.const import CONF_NAME
from homeassistant.core import callback

from .handler import EnergyProposal, async_propose_sources
from .options_flow import LoadShedderOptionsFlow
from .schemas.config import CONF_FOUND, found_schema, user_schema
from .subentry_flow import supported_subentry_types
from .validators.source import SourceInvalid, check_name


class LoadShedderConfigFlowHandler(config_entries.ConfigFlow, domain=DOMAIN):
    """Handle the config flow for load_shedder."""

    VERSION = 1

    def __init__(self) -> None:
        """Initialise the flow."""
        self._name = ""
        self._proposal = EnergyProposal()

    @staticmethod
    @callback
    def async_get_options_flow(config_entry: config_entries.ConfigEntry) -> LoadShedderOptionsFlow:
        """
        Return the options flow of a site.

        Returns:
            The options flow.

        """
        return LoadShedderOptionsFlow()

    @classmethod
    @callback
    def async_get_supported_subentry_types(cls, config_entry: config_entries.ConfigEntry) -> dict[str, Any]:
        """
        Return the subentry flows of a site; the tier and load flows come with the next task.

        Returns:
            The source and input group flows.

        """
        return supported_subentry_types()

    async def async_step_user(
        self,
        user_input: dict[str, Any] | None = None,
    ) -> config_entries.ConfigFlowResult:
        """
        Handle a flow started by the user: ask for the site name.

        Returns:
            The form, the found step, or the created config entry.

        """
        errors: dict[str, str] = {}
        if user_input is not None:
            try:
                self._name = check_name(user_input[CONF_NAME], CONF_NAME)
            except SourceInvalid as err:
                self._name = ""
                errors[err.field] = err.key
            else:
                self._proposal = await async_propose_sources(self.hass)
                if self._proposal.sources:
                    return await self.async_step_found()
                return self._create()

        return self.async_show_form(step_id="user", data_schema=user_schema(self._name), errors=errors)

    async def async_step_found(
        self,
        user_input: dict[str, Any] | None = None,
    ) -> config_entries.ConfigFlowResult:
        """
        Offer the sources found: the Energy dashboard's and sensors named after a generator or a grid.

        Returns:
            The form, or the created config entry.

        """
        if user_input is not None:
            return self._create(user_input[CONF_FOUND])

        skipped = ", ".join(self._proposal.skipped)
        return self.async_show_form(
            step_id="found",
            data_schema=found_schema(list(self._proposal.sources)),
            description_placeholders={
                "found": "\n".join(self._proposal.readings.values()),
                "skipped": skipped or "-",
            },
        )

    def _create(self, chosen: list[str] | None = None) -> config_entries.ConfigFlowResult:
        return self.async_create_entry(
            title=self._name,
            data={CONF_NAME: self._name},
            options={"monitor_only": True, "nominal_v": nominal_voltage_for_country(self.hass.config.country)},
            subentries=[self._proposal.sources[kind] for kind in chosen or ()],
        )


__all__ = ["LoadShedderConfigFlowHandler"]
