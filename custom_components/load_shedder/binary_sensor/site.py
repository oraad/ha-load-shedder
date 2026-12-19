"""Descriptions of the site binary sensors."""

from homeassistant.components.binary_sensor import BinarySensorDeviceClass

from .entity import LoadShedderBinarySensorEntityDescription

SITE_DESCRIPTIONS: tuple[LoadShedderBinarySensorEntityDescription, ...] = (
    LoadShedderBinarySensorEntityDescription(
        key="overload",
        translation_key="overload",
        device_class=BinarySensorDeviceClass.PROBLEM,
        value_fn=lambda coordinator, _target: coordinator.data.overload,
    ),
)
