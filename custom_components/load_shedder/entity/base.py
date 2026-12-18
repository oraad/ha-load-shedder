"""Base entity class for load_shedder."""

from typing import TYPE_CHECKING

from custom_components.load_shedder.const import ATTRIBUTION, DOMAIN
from custom_components.load_shedder.coordinator import LoadShedderCoordinator
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers.device_registry import DeviceEntryType, DeviceInfo
from homeassistant.helpers.update_coordinator import CoordinatorEntity

if TYPE_CHECKING:
    from homeassistant.helpers.entity import EntityDescription


class LoadShedderEntity(CoordinatorEntity[LoadShedderCoordinator]):
    """
    Base entity: unique id and device of the site, or of one source or load subentry.

    Site entities belong to the site device. Source and load entities belong to the device of their
    subentry, which is reached through the site device.
    """

    _attr_attribution = ATTRIBUTION
    _attr_has_entity_name = True

    def __init__(
        self,
        coordinator: LoadShedderCoordinator,
        entity_description: EntityDescription,
        subentry_id: str | None = None,
    ) -> None:
        """Initialize the entity for the site (no subentry) or for one subentry."""
        super().__init__(coordinator)
        self.entity_description = entity_description
        self._subentry_id = subentry_id
        entry = coordinator.config_entry
        self._attr_unique_id = f"{entry.entry_id}_{subentry_id or 'site'}_{entity_description.key}"
        if subentry_id is None:
            self._attr_device_info = DeviceInfo(
                identifiers={(DOMAIN, entry.entry_id)},
                name=coordinator.site.site.name or entry.title,
                entry_type=DeviceEntryType.SERVICE,
            )
            return
        site_device = dr.async_get(coordinator.hass).async_get_device_by_identifier(
            (DOMAIN, entry.entry_id), entry.entry_id
        )
        self._attr_device_info = DeviceInfo(
            identifiers={(DOMAIN, subentry_id)},
            name=entry.subentries[subentry_id].title,
            via_device_id=None if site_device is None else site_device.id,
        )
