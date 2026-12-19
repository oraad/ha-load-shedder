"""Descriptions of the binary sensors of a grid or generator source."""

from custom_components.load_shedder.coordinator import LoadShedderCoordinator
from homeassistant.components.binary_sensor import BinarySensorDeviceClass

from .entity import LoadShedderBinarySensorEntityDescription


def _available(coordinator: LoadShedderCoordinator, source_id: str | None) -> bool | None:
    presence = coordinator.data.presences.get(source_id or "")
    return None if presence is None else presence.available


def _connected(coordinator: LoadShedderCoordinator, source_id: str | None) -> bool | None:
    data = coordinator.data
    if (source_id or "") in data.connected:
        return data.connected[source_id or ""]
    presence = data.presences.get(source_id or "")
    return None if presence is None else presence.connected


def _starting(coordinator: LoadShedderCoordinator, source_id: str | None) -> bool | None:
    presence = coordinator.data.presences.get(source_id or "")
    return None if presence is None else presence.starting


SOURCE_DESCRIPTIONS: tuple[LoadShedderBinarySensorEntityDescription, ...] = (
    LoadShedderBinarySensorEntityDescription(
        key="available",
        translation_key="available",
        value_fn=_available,
    ),
    LoadShedderBinarySensorEntityDescription(
        key="connected",
        translation_key="connected",
        device_class=BinarySensorDeviceClass.CONNECTIVITY,
        value_fn=_connected,
    ),
    LoadShedderBinarySensorEntityDescription(
        key="starting",
        translation_key="starting",
        exists_fn=lambda config, source_id: config.sources[source_id or ""].kind == "generator",
        value_fn=_starting,
    ),
)
