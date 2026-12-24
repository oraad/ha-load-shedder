"""Resolve the target or config entry of an action to the coordinator and subentry it addresses."""

from dataclasses import dataclass
from typing import TYPE_CHECKING, Literal

from custom_components.load_shedder.const import DOMAIN
from custom_components.load_shedder.utils.texts import exception_text
from homeassistant.config_entries import ConfigEntryState
from homeassistant.exceptions import ServiceValidationError
from homeassistant.helpers import config_validation as cv, device_registry as dr, entity_registry as er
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


def raise_if_refused(refused: list[tuple[Target, str]], kind: Literal["load", "generator"], total: int) -> None:
    """
    Raise the error of a call in which at least one target was refused.

    A call with a single target raises that target's own reason. A call with several names every refused target and
    why, translated into the Home Assistant language.

    Raises:
        ServiceValidationError: At least one target was refused.

    """
    if not refused:
        return
    if total == 1:
        raise ServiceValidationError(translation_domain=DOMAIN, translation_key=refused[0][1])
    names = []
    for target, result in refused:
        coordinator = target.coordinator
        site = coordinator.site
        name = site.loads[target.subentry_id].name if kind == "load" else site.sources[target.subentry_id].name
        names.append(f"{name} ({exception_text(coordinator.hass, result)})")
    raise ServiceValidationError(
        translation_domain=DOMAIN,
        translation_key="refused_targets",
        translation_placeholders={"targets": ", ".join(names)},
    )


def resolve_targets(hass: HomeAssistant, call: ServiceCall, kind: Literal["load", "generator"]) -> list[Target]:
    """
    Resolve the call's devices and entities to the loads or generators of this integration.

    Returns:
        The distinct targets, in the order they were named.

    Raises:
        ServiceValidationError: Nothing usable is targeted, or a device or entity named directly is not a load or
            generator of this integration.

    """
    selected = async_extract_referenced_entity_ids(hass, TargetSelection(call.data))
    named_devices = set(cv.ensure_list(call.data.get("device_id")))
    registry = er.async_get(hass)
    found: dict[Target, None] = {}
    for device_id in selected.referenced_devices:
        try:
            found[_resolve_device(hass, device_id, kind)] = None
        except ServiceValidationError:
            if device_id in named_devices:
                raise
    for entity_id in selected.referenced | selected.indirectly_referenced:
        entity = registry.async_get(entity_id)
        try:
            if entity is None or entity.platform != DOMAIN or entity.device_id is None:
                raise _invalid()
            found[_resolve_device(hass, entity.device_id, kind)] = None
        except ServiceValidationError:
            if entity_id in selected.referenced:
                raise
    targets = list(found)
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
