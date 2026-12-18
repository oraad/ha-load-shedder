"""Button platform for load_shedder."""

from typing import TYPE_CHECKING

from custom_components.load_shedder.entity_utils.setup import async_add_scoped

from .admin import CLEAR_FAILED_START, CLEAR_LOCKOUT, LoadShedderAdminButton

if TYPE_CHECKING:
    from custom_components.load_shedder.coordinator import LoadShedderCoordinator
    from custom_components.load_shedder.data import LoadShedderConfigEntry
    from homeassistant.core import HomeAssistant
    from homeassistant.helpers.entity import Entity
    from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

    from .entity import LoadShedderButtonEntityDescription

PARALLEL_UPDATES = 1


def _build(
    coordinator: LoadShedderCoordinator, description: LoadShedderButtonEntityDescription, target: str | None
) -> Entity:
    return LoadShedderAdminButton(coordinator, description, target or "")


async def async_setup_entry(
    hass: HomeAssistant,
    entry: LoadShedderConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
) -> None:
    """Set up the admin buttons of the generators and the loads."""
    async_add_scoped(entry, async_add_entities, _build, (), (CLEAR_FAILED_START,), (CLEAR_LOCKOUT,))
