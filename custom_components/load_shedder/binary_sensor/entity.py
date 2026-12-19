"""The binary sensor entity of load_shedder and its description."""

from collections.abc import Callable
from dataclasses import dataclass

from custom_components.load_shedder.coordinator import LoadShedderCoordinator
from custom_components.load_shedder.data import SiteConfig
from custom_components.load_shedder.entity import LoadShedderEntity
from custom_components.load_shedder.entity_utils.setup import always
from homeassistant.components.binary_sensor import BinarySensorEntity, BinarySensorEntityDescription


@dataclass(frozen=True, kw_only=True)
class LoadShedderBinarySensorEntityDescription(BinarySensorEntityDescription):
    """Describe a binary sensor: when it exists and how to read it from the coordinator."""

    value_fn: Callable[[LoadShedderCoordinator, str | None], bool | None]
    exists_fn: Callable[[SiteConfig, str | None], bool] = always


class LoadShedderBinarySensor(BinarySensorEntity, LoadShedderEntity):
    """A binary sensor of the site or of a source."""

    entity_description: LoadShedderBinarySensorEntityDescription

    @property
    def is_on(self) -> bool | None:
        """Return the value read from the snapshot; unknown stays unknown."""
        return self.entity_description.value_fn(self.coordinator, self._subentry_id)
