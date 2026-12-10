"""
Custom integration to integrate load_shedder with Home Assistant.

For more details about this integration, please refer to:
https://github.com/oraad/ha-load-shedder
"""

from typing import TYPE_CHECKING

from homeassistant.const import Platform
import homeassistant.helpers.config_validation as cv
from homeassistant.loader import async_get_loaded_integration

from .const import DOMAIN
from .coordinator import LoadShedderDataUpdateCoordinator
from .data import LoadShedderData

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant

    from .data import LoadShedderConfigEntry

PLATFORMS: list[Platform] = []

CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)


async def async_setup(hass: HomeAssistant, config: dict) -> bool:
    """
    Set up the integration; service actions are registered here once there are any.

    Returns:
        True always.

    """
    return True


async def async_setup_entry(
    hass: HomeAssistant,
    entry: LoadShedderConfigEntry,
) -> bool:
    """
    Set up a config entry and forward its platforms.

    Returns:
        True once the entry is set up.

    """
    coordinator = LoadShedderDataUpdateCoordinator(hass, entry)
    entry.runtime_data = LoadShedderData(
        integration=async_get_loaded_integration(hass, entry.domain),
        coordinator=coordinator,
    )

    await coordinator.async_config_entry_first_refresh()

    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    return True


async def async_unload_entry(
    hass: HomeAssistant,
    entry: LoadShedderConfigEntry,
) -> bool:
    """
    Unload a config entry.

    Returns:
        True when every platform unloaded.

    """
    return await hass.config_entries.async_unload_platforms(entry, PLATFORMS)
