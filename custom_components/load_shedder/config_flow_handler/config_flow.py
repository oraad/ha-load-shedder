"""Config flow for load_shedder: one site, named by the user."""

from typing import Any

import probatio

from custom_components.load_shedder.const import DOMAIN
from homeassistant import config_entries
from homeassistant.const import CONF_NAME
from homeassistant.helpers import selector


class LoadShedderConfigFlowHandler(config_entries.ConfigFlow, domain=DOMAIN):
    """Handle the config flow for load_shedder."""

    VERSION = 1

    async def async_step_user(
        self,
        user_input: dict[str, Any] | None = None,
    ) -> config_entries.ConfigFlowResult:
        """
        Handle a flow started by the user.

        Returns:
            The form, or the created config entry.

        """
        if user_input is not None:
            return self.async_create_entry(
                title=user_input[CONF_NAME],
                data={CONF_NAME: user_input[CONF_NAME]},
            )

        return self.async_show_form(
            step_id="user",
            data_schema=probatio.Schema(
                {
                    probatio.Required(CONF_NAME): selector.TextSelector(),
                },
            ),
        )


__all__ = ["LoadShedderConfigFlowHandler"]
