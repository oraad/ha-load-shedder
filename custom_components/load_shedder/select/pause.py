"""The household pause select of the site."""

from typing import Any

from custom_components.load_shedder.const import DOMAIN
from custom_components.load_shedder.coordinator import LoadShedderCoordinator
from custom_components.load_shedder.coordinator.overrides import PauseLength
from custom_components.load_shedder.entity import LoadShedderEntity
from custom_components.load_shedder.entity_utils.site import closest_option
from homeassistant.components.select import SelectEntity
from homeassistant.exceptions import ServiceValidationError
from homeassistant.util import dt as dt_util

from .entity import LoadShedderSelectEntityDescription

AUTOMATIC = "automatic"
PREFIX = "pause_"
UNTIL_RESUMED = "pause_until_resumed"

PAUSE_DESCRIPTION = LoadShedderSelectEntityDescription(key="pause", translation_key="pause")


class LoadShedderPauseSelect(SelectEntity, LoadShedderEntity):
    """Pause shedding for a while, or go back to automatic."""

    entity_description: LoadShedderSelectEntityDescription

    def __init__(self, coordinator: LoadShedderCoordinator) -> None:
        """Offer the pause durations the site configured."""
        super().__init__(coordinator, PAUSE_DESCRIPTION)
        self._durations = coordinator.site.site.pause_durations_min
        self._attr_options = [AUTOMATIC, *(f"{PREFIX}{minutes}" for minutes in self._durations), UNTIL_RESUMED]

    @property
    def current_option(self) -> str:
        """Return the pause that is running, or automatic."""
        if self.coordinator.data.paused_open_ended:
            return UNTIL_RESUMED
        until = self.coordinator.data.paused_until
        if until is None:
            return AUTOMATIC
        minutes = closest_option((until - dt_util.utcnow()).total_seconds() / 60, self._durations)
        return AUTOMATIC if minutes is None else f"{PREFIX}{minutes}"

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        """Return when the pause ends, and whether it lasts until turned back on."""
        until = self.coordinator.data.paused_until
        return {
            "paused_until": None if until is None else until.isoformat(),
            "paused_open_ended": self.coordinator.data.paused_open_ended,
        }

    async def async_select_option(self, option: str) -> None:
        """
        Start or end the pause.

        Raises:
            ServiceValidationError: The battery floor refuses a pause.

        """
        user_id = self._context.user_id if self._context is not None else None
        if option == AUTOMATIC:
            await self.coordinator.async_resume(user_id=user_id)
            return
        length: PauseLength = "until_resumed" if option == UNTIL_RESUMED else int(option.removeprefix(PREFIX))
        result = await self.coordinator.async_set_pause(length, user_id=user_id)
        if result != "granted":
            raise ServiceValidationError(translation_domain=DOMAIN, translation_key=result)
