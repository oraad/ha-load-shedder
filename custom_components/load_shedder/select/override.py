"""The household override select of a load."""

from typing import TYPE_CHECKING

from custom_components.load_shedder.const import DOMAIN
from custom_components.load_shedder.coordinator import LoadShedderCoordinator
from custom_components.load_shedder.coordinator.reasons import Reason
from custom_components.load_shedder.entity import LoadShedderEntity
from custom_components.load_shedder.entity_utils.site import closest_option
from homeassistant.components.select import SelectEntity
from homeassistant.exceptions import ServiceValidationError
from homeassistant.util import dt as dt_util

from .entity import LoadShedderSelectEntityDescription

if TYPE_CHECKING:
    from custom_components.load_shedder.coordinator.overrides import OverrideMode

AUTOMATIC = "automatic"
KEEP_OFF = "keep_off"
KEEP_ON_PREFIX = "keep_on_"

OVERRIDE_DESCRIPTION = LoadShedderSelectEntityDescription(
    key="override",
    translation_key="override",
    exists_fn=lambda config, load_id: config.loads[load_id or ""].override_allowed,
)


class LoadShedderOverrideSelect(SelectEntity, LoadShedderEntity):
    """Keep a load on or off for a while, or go back to automatic."""

    entity_description: LoadShedderSelectEntityDescription

    def __init__(self, coordinator: LoadShedderCoordinator, load_id: str) -> None:
        """Offer the override durations the site configured."""
        super().__init__(coordinator, OVERRIDE_DESCRIPTION, load_id)
        self._load_id = load_id
        self._durations = coordinator.site.site.override_durations_min
        self._attr_options = [AUTOMATIC, *(f"{KEEP_ON_PREFIX}{minutes}" for minutes in self._durations), KEEP_OFF]

    @property
    def current_option(self) -> str:
        """Return the override in force, or automatic."""
        status = self.coordinator.data.loads.get(self._load_id)
        if status is None or status.reason.key not in (Reason.OVERRIDE_ON, Reason.OVERRIDE_OFF):
            return AUTOMATIC
        if status.reason.key == Reason.OVERRIDE_OFF:
            return KEEP_OFF
        if status.override_until is None:
            minutes = max(self._durations, default=None)
        else:
            minutes = closest_option((status.override_until - dt_util.utcnow()).total_seconds() / 60, self._durations)
        return AUTOMATIC if minutes is None else f"{KEEP_ON_PREFIX}{minutes}"

    async def async_select_option(self, option: str) -> None:
        """
        Grant, change or end the override for the user who picked the option.

        Raises:
            ServiceValidationError: The override is refused; the translation key names why.

        """
        if option == AUTOMATIC:
            await self.coordinator.async_clear_override(self._load_id)
            return
        mode: OverrideMode = "keep_off" if option == KEEP_OFF else "keep_on"
        minutes = None if option == KEEP_OFF else int(option.removeprefix(KEEP_ON_PREFIX))
        user_id = self._context.user_id if self._context is not None else None
        result = await self.coordinator.async_set_override(self._load_id, mode, minutes, user_id)
        if result != "granted":
            raise ServiceValidationError(translation_domain=DOMAIN, translation_key=result)
