"""Descriptions of the site sensors."""

from typing import Any

from custom_components.load_shedder.coordinator import LoadShedderCoordinator
from custom_components.load_shedder.entity_utils.site import (
    has_battery_runtime,
    has_cap,
    has_solar,
    supply_options,
    supply_state_type,
)
from custom_components.load_shedder.utils.supply_text import supply_source_text
from homeassistant.components.sensor import SensorDeviceClass, SensorStateClass
from homeassistant.const import UnitOfElectricCurrent, UnitOfPower, UnitOfTime

from .entity import LoadShedderSensorEntityDescription


def _supply_attributes(coordinator: LoadShedderCoordinator, _target: str | None) -> dict[str, Any]:
    supply = coordinator.data.supply
    subentries = coordinator.config_entry.subentries
    source = coordinator.site.sources.get(supply.state)
    active = source is not None and source.kind in ("grid", "generator")
    # The parsed config outlives a removed subentry until the debounced reload, so look titles up defensively.
    active_subentry = subentries.get(supply.state) if active else None
    return {
        "source": None if active_subentry is None else active_subentry.title,
        "source_id": supply.state if active else None,
        "evidence": supply.evidence,
        "candidates": sorted(supply.candidates),
        "source_names": {
            sid: subentries[sid].title
            for sid, source in coordinator.site.sources.items()
            if source.kind in ("grid", "generator") and sid in subentries
        },
    }


def _headroom_w(coordinator: LoadShedderCoordinator, _target: str | None) -> float | None:
    active = coordinator.data.active_headroom
    return None if active is None else active.room_w


def _headroom_a(coordinator: LoadShedderCoordinator, _target: str | None) -> float | None:
    active = coordinator.data.active_headroom
    return None if active is None else active.room_a


def _active_cap(coordinator: LoadShedderCoordinator, _target: str | None) -> float | None:
    active = coordinator.data.active_headroom
    return None if active is None else active.cap_w


SITE_DESCRIPTIONS: tuple[LoadShedderSensorEntityDescription, ...] = (
    LoadShedderSensorEntityDescription(
        key="supply_state",
        translation_key="supply_state",
        device_class=SensorDeviceClass.ENUM,
        options_fn=supply_options,
        value_fn=lambda coordinator, _target: supply_state_type(coordinator.site, coordinator.data.supply.state),
        attrs_fn=_supply_attributes,
    ),
    LoadShedderSensorEntityDescription(
        key="supply_source",
        translation_key="supply_source",
        value_fn=supply_source_text,
        attrs_fn=lambda coordinator, _target: {"monitor_only": coordinator.site.site.monitor_only},
    ),
    LoadShedderSensorEntityDescription(
        key="headroom_power",
        translation_key="headroom_power",
        device_class=SensorDeviceClass.POWER,
        state_class=SensorStateClass.MEASUREMENT,
        native_unit_of_measurement=UnitOfPower.WATT,
        exists_fn=lambda config, _target: has_cap(config),
        value_fn=_headroom_w,
    ),
    LoadShedderSensorEntityDescription(
        key="headroom_current",
        translation_key="headroom_current",
        device_class=SensorDeviceClass.CURRENT,
        state_class=SensorStateClass.MEASUREMENT,
        native_unit_of_measurement=UnitOfElectricCurrent.AMPERE,
        exists_fn=lambda config, _target: has_cap(config),
        value_fn=_headroom_a,
    ),
    LoadShedderSensorEntityDescription(
        key="active_cap",
        translation_key="active_cap",
        device_class=SensorDeviceClass.POWER,
        state_class=SensorStateClass.MEASUREMENT,
        native_unit_of_measurement=UnitOfPower.WATT,
        exists_fn=lambda config, _target: has_cap(config),
        value_fn=_active_cap,
    ),
    LoadShedderSensorEntityDescription(
        key="battery_runtime",
        translation_key="battery_runtime",
        device_class=SensorDeviceClass.DURATION,
        state_class=SensorStateClass.MEASUREMENT,
        native_unit_of_measurement=UnitOfTime.HOURS,
        suggested_display_precision=1,
        exists_fn=lambda config, _target: has_battery_runtime(config),
        value_fn=lambda coordinator, _target: coordinator.data.runtime_h,
    ),
    LoadShedderSensorEntityDescription(
        key="solar_surplus",
        translation_key="solar_surplus",
        device_class=SensorDeviceClass.POWER,
        state_class=SensorStateClass.MEASUREMENT,
        native_unit_of_measurement=UnitOfPower.WATT,
        exists_fn=lambda config, _target: has_solar(config),
        value_fn=lambda coordinator, _target: coordinator.data.surplus_w,
    ),
    LoadShedderSensorEntityDescription(
        key="shed_level",
        translation_key="shed_level",
        state_class=SensorStateClass.MEASUREMENT,
        value_fn=lambda coordinator, _target: coordinator.data.shed_level,
    ),
)
