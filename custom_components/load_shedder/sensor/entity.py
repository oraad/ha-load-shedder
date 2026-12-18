"""The sensor entity of load_shedder and its description."""

from collections.abc import Callable
from dataclasses import dataclass
from typing import Any

from custom_components.load_shedder.coordinator import LoadShedderCoordinator
from custom_components.load_shedder.data import SiteConfig
from custom_components.load_shedder.entity import LoadShedderEntity
from custom_components.load_shedder.entity_utils.setup import always
from homeassistant.components.sensor import SensorEntity, SensorEntityDescription
from homeassistant.helpers.typing import StateType


@dataclass(frozen=True, kw_only=True)
class LoadShedderSensorEntityDescription(SensorEntityDescription):
    """Describe a sensor: when it exists, how to read its value and attributes from the coordinator."""

    value_fn: Callable[[LoadShedderCoordinator, str | None], StateType]
    exists_fn: Callable[[SiteConfig, str | None], bool] = always
    options_fn: Callable[[SiteConfig], list[str]] | None = None
    attrs_fn: Callable[[LoadShedderCoordinator, str | None], dict[str, Any]] | None = None


class LoadShedderSensor(SensorEntity, LoadShedderEntity):
    """A sensor of the site, of a source or of a load."""

    entity_description: LoadShedderSensorEntityDescription

    def __init__(
        self,
        coordinator: LoadShedderCoordinator,
        entity_description: LoadShedderSensorEntityDescription,
        subentry_id: str | None = None,
    ) -> None:
        """Initialize the sensor; an enum sensor may take its options from the configuration."""
        super().__init__(coordinator, entity_description, subentry_id)
        if entity_description.options_fn is not None:
            self._attr_options = entity_description.options_fn(coordinator.site)

    @property
    def native_value(self) -> StateType:
        """Return the value read from the snapshot."""
        return self.entity_description.value_fn(self.coordinator, self._subentry_id)

    @property
    def extra_state_attributes(self) -> dict[str, Any] | None:
        """Return the attributes read from the snapshot."""
        attrs_fn = self.entity_description.attrs_fn
        return None if attrs_fn is None else attrs_fn(self.coordinator, self._subentry_id)
