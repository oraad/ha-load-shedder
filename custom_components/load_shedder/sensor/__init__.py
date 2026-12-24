"""Sensor platform for load_shedder."""

from typing import TYPE_CHECKING

from custom_components.load_shedder.entity_utils.setup import async_add_scoped

from .entity import LoadShedderSensor
from .load import LOAD_DESCRIPTIONS
from .site import SITE_DESCRIPTIONS
from .source import SOURCE_DESCRIPTIONS

if TYPE_CHECKING:
    from custom_components.load_shedder.data import LoadShedderConfigEntry
    from homeassistant.core import HomeAssistant
    from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

PARALLEL_UPDATES = 0


async def async_setup_entry(
    hass: HomeAssistant,
    entry: LoadShedderConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """Set up the sensors of the site, its sources and its loads."""
    async_add_scoped(
        entry, async_add_entities, LoadShedderSensor, SITE_DESCRIPTIONS, SOURCE_DESCRIPTIONS, LOAD_DESCRIPTIONS
    )
