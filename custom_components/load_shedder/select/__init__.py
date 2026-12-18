"""Select platform for load_shedder."""

from typing import TYPE_CHECKING

from custom_components.load_shedder.entity_utils.setup import async_add_scoped

from .override import OVERRIDE_DESCRIPTION, LoadShedderOverrideSelect
from .pause import PAUSE_DESCRIPTION, LoadShedderPauseSelect

if TYPE_CHECKING:
    from custom_components.load_shedder.coordinator import LoadShedderCoordinator
    from custom_components.load_shedder.data import LoadShedderConfigEntry
    from homeassistant.core import HomeAssistant
    from homeassistant.helpers.entity import Entity
    from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

    from .entity import LoadShedderSelectEntityDescription

PARALLEL_UPDATES = 1


def _build(
    coordinator: LoadShedderCoordinator, description: LoadShedderSelectEntityDescription, target: str | None
) -> Entity:
    if target is None:
        return LoadShedderPauseSelect(coordinator)
    return LoadShedderOverrideSelect(coordinator, target)


async def async_setup_entry(
    hass: HomeAssistant,
    entry: LoadShedderConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """Set up the pause select of the site and the override select of each load that allows one."""
    async_add_scoped(entry, async_add_entities, _build, (PAUSE_DESCRIPTION,), (), (OVERRIDE_DESCRIPTION,))
