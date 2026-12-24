"""Descriptions of the sensors of a load."""

from typing import Any

from custom_components.load_shedder.coordinator import LoadShedderCoordinator
from custom_components.load_shedder.utils.texts import common_texts, reason_text
from homeassistant.components.sensor import SensorDeviceClass

from .entity import LoadShedderSensorEntityDescription

STATUS_OPTIONS = ["on", "shed", "restoring", "override", "locked_out", "unmanaged", "undetermined"]


def _status(coordinator: LoadShedderCoordinator, load_id: str | None) -> str | None:
    status = coordinator.data.loads.get(load_id or "")
    return None if status is None else status.state


def _attributes(coordinator: LoadShedderCoordinator, load_id: str | None) -> dict[str, Any]:
    status = coordinator.data.loads.get(load_id or "")
    if status is None:
        return {}
    tier = coordinator.config_entry.subentries.get(status.tier_id)
    tier_spec = next((spec for spec in coordinator.site.tiers if spec.id == status.tier_id), None)
    return {
        "reason": status.reason.key.value,
        "reason_params": status.reason.params,
        "reason_text": reason_text(common_texts(coordinator.hass), status.reason.key.value, status.reason.params),
        "eta": None if status.reason.eta is None else status.reason.eta.isoformat(),
        "override_until": None if status.override_until is None else status.override_until.isoformat(),
        "turn_on_requested": status.turn_on_requested,
        "tier": None if tier is None else tier.title,
        # Empty when the load's tier no longer exists.
        "tier_level": None if tier_spec is None else tier_spec.level,
    }


LOAD_DESCRIPTIONS: tuple[LoadShedderSensorEntityDescription, ...] = (
    LoadShedderSensorEntityDescription(
        key="status",
        translation_key="status",
        device_class=SensorDeviceClass.ENUM,
        options=STATUS_OPTIONS,
        value_fn=_status,
        attrs_fn=_attributes,
    ),
)
