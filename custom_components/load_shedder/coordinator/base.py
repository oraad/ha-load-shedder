"""Data coordinator for load_shedder."""

from typing import TYPE_CHECKING, Any

from custom_components.load_shedder.const import DOMAIN, LOGGER
from homeassistant.helpers.update_coordinator import DataUpdateCoordinator

if TYPE_CHECKING:
    from custom_components.load_shedder.data import LoadShedderConfigEntry
    from homeassistant.core import HomeAssistant


class LoadShedderDataUpdateCoordinator(DataUpdateCoordinator[dict[str, Any]]):
    """Hold the computed state of one site; nothing is polled from a device."""

    config_entry: LoadShedderConfigEntry

    def __init__(self, hass: HomeAssistant, config_entry: LoadShedderConfigEntry) -> None:
        """Set up the coordinator for one config entry."""
        super().__init__(
            hass,
            LOGGER,
            name=DOMAIN,
            config_entry=config_entry,
            update_interval=None,
            always_update=False,
        )

    async def _async_update_data(self) -> dict[str, Any]:
        """
        Return the current computed state.

        Returns:
            The payload entities read by key.

        """
        return {}
