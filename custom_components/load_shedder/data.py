"""
Runtime data types for load_shedder.

Access pattern: entry.runtime_data.client / entry.runtime_data.coordinator
"""

from dataclasses import dataclass
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from homeassistant.config_entries import ConfigEntry
    from homeassistant.loader import Integration

    from .api import LoadShedderApiClient
    from .coordinator import LoadShedderDataUpdateCoordinator


type LoadShedderConfigEntry = ConfigEntry[LoadShedderData]


@dataclass
class LoadShedderData:
    """Runtime data stored on the config entry after a successful setup."""

    client: LoadShedderApiClient
    coordinator: LoadShedderDataUpdateCoordinator
    integration: Integration
