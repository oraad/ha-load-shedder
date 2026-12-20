"""Descriptions of the sensors of a grid or generator source."""

from typing import Any

from custom_components.load_shedder.coordinator import LoadShedderCoordinator
from custom_components.load_shedder.data import SourceSpec
from homeassistant.components.sensor import SensorDeviceClass, SensorStateClass
from homeassistant.const import UnitOfPower

from .entity import LoadShedderSensorEntityDescription

GENERATOR_STATES = ["idle", "start_requested", "starting", "running", "cooldown", "failed"]


def _has_output(source: SourceSpec) -> bool:
    return source.generator is not None and source.generator.output_entity is not None


def _flow(coordinator: LoadShedderCoordinator, source_id: str | None) -> float | None:
    return coordinator.data.flow_w.get(source_id or "")


def _generator_state(coordinator: LoadShedderCoordinator, source_id: str | None) -> str | None:
    step = coordinator.data.generators.get(source_id or "")
    return None if step is None else step.state


def _generator_attributes(coordinator: LoadShedderCoordinator, source_id: str | None) -> dict[str, Any]:
    step = coordinator.data.generators.get(source_id or "")
    source = coordinator.site.sources.get(source_id or "")
    generator = None if source is None else source.generator
    return {
        "alarm": None if step is None else step.alarm,
        "household_may_start": generator is not None and generator.household_may_start,
    }


SOURCE_DESCRIPTIONS: tuple[LoadShedderSensorEntityDescription, ...] = (
    LoadShedderSensorEntityDescription(
        key="flow",
        translation_key="flow",
        device_class=SensorDeviceClass.POWER,
        state_class=SensorStateClass.MEASUREMENT,
        native_unit_of_measurement=UnitOfPower.WATT,
        exists_fn=lambda config, source_id: config.sources[source_id or ""].flow is not None,
        value_fn=_flow,
    ),
    LoadShedderSensorEntityDescription(
        key="generator_state",
        translation_key="generator_state",
        device_class=SensorDeviceClass.ENUM,
        options=GENERATOR_STATES,
        exists_fn=lambda config, source_id: _has_output(config.sources[source_id or ""]),
        value_fn=_generator_state,
        attrs_fn=_generator_attributes,
    ),
)
