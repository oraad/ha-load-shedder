"""Base entity class for load_shedder."""

from typing import TYPE_CHECKING

from custom_components.load_shedder.const import ATTRIBUTION
from custom_components.load_shedder.coordinator import LoadShedderDataUpdateCoordinator
from homeassistant.helpers.update_coordinator import CoordinatorEntity

if TYPE_CHECKING:
    from homeassistant.helpers.entity import EntityDescription


class LoadShedderEntity(CoordinatorEntity[LoadShedderDataUpdateCoordinator]):
    """Base entity providing the unique ID and attribution; device info is added per platform."""

    _attr_attribution = ATTRIBUTION
    _attr_has_entity_name = True

    def __init__(
        self,
        coordinator: LoadShedderDataUpdateCoordinator,
        entity_description: EntityDescription,
    ) -> None:
        """Initialize the entity."""
        super().__init__(coordinator)
        self.entity_description = entity_description
        self._attr_unique_id = f"{coordinator.config_entry.entry_id}_{entity_description.key}"
