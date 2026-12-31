"""Switch platform for load_shedder."""

from typing import TYPE_CHECKING

from custom_components.load_shedder.entity_utils.setup import async_add_scoped

from .tier import TIER_DESCRIPTION, LoadShedderTierSwitch

if TYPE_CHECKING:
    from custom_components.load_shedder.coordinator import LoadShedderCoordinator
    from custom_components.load_shedder.data import LoadShedderConfigEntry
    from homeassistant.core import HomeAssistant
    from homeassistant.helpers.entity import Entity
    from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

    from .entity import LoadShedderSwitchEntityDescription

PARALLEL_UPDATES = 1


def _build(
    coordinator: LoadShedderCoordinator, description: LoadShedderSwitchEntityDescription, target: str | None
) -> Entity:
    return LoadShedderTierSwitch(coordinator, target or "")


async def async_setup_entry(
    hass: HomeAssistant,
    entry: LoadShedderConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """Set up the load shedding switch of each tier."""
    async_add_scoped(entry, async_add_entities, _build, (), (), (), (TIER_DESCRIPTION,))
