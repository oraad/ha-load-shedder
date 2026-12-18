"""Resolve the target or config entry of an action to the coordinator and subentry it addresses."""

from dataclasses import dataclass
from typing import TYPE_CHECKING, Literal

from custom_components.load_shedder.const import DOMAIN
from homeassistant.config_entries import ConfigEntryState
from homeassistant.exceptions import ServiceValidationError
from homeassistant.helpers import device_registry as dr, entity_registry as er
from homeassistant.helpers.target import TargetSelection, async_extract_referenced_entity_ids

if TYPE_CHECKING:
    from custom_components.load_shedder.coordinator import LoadShedderCoordinator
    from custom_components.load_shedder.data import LoadShedderConfigEntry
    from homeassistant.core import HomeAssistant, ServiceCall


@dataclass(frozen=True, slots=True)
class Target:
    """One load or generator an action addresses."""

    coordinator: LoadShedderCoordinator
    subentry_id: str


def _invalid() -> ServiceValidationError:
    return ServiceValidationError(translation_domain=DOMAIN, translation_key="invalid_target")


def _entry_of(hass: HomeAssistant, subentry_id: str) -> LoadShedderConfigEntry | None:
    return next(
        (entry for entry in hass.config_entries.async_entries(DOMAIN) if subentry_id in entry.subentries),
        None,
    )


def _resolve_device(hass: HomeAssistant, device_id: str, kind: Literal["load", "generator"]) -> Target:
    device = dr.async_get(hass).async_get(device_id)
    if device is None:
        raise _invalid()
    for domain, subentry_id in device.identifiers:
        if domain != DOMAIN or (entry := _entry_of(hass, subentry_id)) is None:
            continue
        if entry.state is not ConfigEntryState.LOADED:
            raise ServiceValidationError(translation_domain=DOMAIN, translation_key="entry_not_loaded")
        coordinator = entry.runtime_data.coordinator
        if kind == "load" and subentry_id in coordinator.site.loads:
            return Target(coordinator, subentry_id)
        source = coordinator.site.sources.get(subentry_id)
        if kind == "generator" and source is not None and source.generator is not None:
            return Target(coordinator, subentry_id)
    raise _invalid()


def resolve_targets(hass: HomeAssistant, call: ServiceCall, kind: Literal["load", "generator"]) -> list[Target]:
    """
    Resolve the call's devices and entities to the loads or generators of this integration.

    Returns:
        The distinct targets, in the order they were named.

    Raises:
        ServiceValidationError: Nothing is targeted, or a target is not a load or generator of this integration.

    """
    selected = async_extract_referenced_entity_ids(hass, TargetSelection(call.data))
    device_ids = list(selected.referenced_devices)
    registry = er.async_get(hass)
    for entity_id in selected.referenced:
        entity = registry.async_get(entity_id)
        if entity is None or entity.platform != DOMAIN or entity.device_id is None:
            raise _invalid()
        device_ids.append(entity.device_id)
    targets = list(dict.fromkeys(_resolve_device(hass, device_id, kind) for device_id in dict.fromkeys(device_ids)))
    if not targets:
        raise _invalid()
    return targets


def resolve_entry(hass: HomeAssistant, entry_id: str) -> LoadShedderCoordinator:
    """
    Return the coordinator of the loaded Load Shedder entry with this id.

    Raises:
        ServiceValidationError: The entry is unknown or not loaded.

    """
    entry = hass.config_entries.async_get_entry(entry_id)
    if entry is None or entry.domain != DOMAIN:
        raise _invalid()
    if entry.state is not ConfigEntryState.LOADED:
        raise ServiceValidationError(translation_domain=DOMAIN, translation_key="entry_not_loaded")
    return entry.runtime_data.coordinator
