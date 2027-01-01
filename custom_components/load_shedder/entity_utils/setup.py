"""Create the entities of the site, of its grid and generator sources, of its tiers and of its loads."""

from collections.abc import Callable, Iterable
from typing import TYPE_CHECKING, Protocol

from custom_components.load_shedder.const import DOMAIN
from custom_components.load_shedder.coordinator import LoadShedderCoordinator
from custom_components.load_shedder.data import SiteConfig
from homeassistant.helpers import device_registry as dr
from homeassistant.helpers.entity import Entity

if TYPE_CHECKING:
    from custom_components.load_shedder.data import LoadShedderConfigEntry
    from homeassistant.core import HomeAssistant
    from homeassistant.helpers.entity_platform import AddConfigEntryEntitiesCallback

EXTERNAL_KINDS = ("grid", "generator")


class ScopedDescription(Protocol):
    """An entity description that says whether its entity exists for a target."""

    @property
    def exists_fn(self) -> Callable[[SiteConfig, str | None], bool]:
        """Return whether the entity exists for the site (None) or for a source or load."""
        ...


def always(_config: SiteConfig, _target_id: str | None) -> bool:
    """Say that the entity always exists."""
    return True


def register_site_device(hass: HomeAssistant, entry: LoadShedderConfigEntry) -> None:
    """Register the site device, so the devices of the sources and loads can be reached through it."""
    dr.async_get(hass).async_get_or_create(
        config_entry_id=entry.entry_id,
        identifiers={(DOMAIN, entry.entry_id)},
        name=entry.runtime_data.coordinator.site.site.name or entry.title,
        entry_type=dr.DeviceEntryType.SERVICE,
    )


def async_add_scoped[D: ScopedDescription](
    entry: LoadShedderConfigEntry,
    async_add_entities: AddConfigEntryEntitiesCallback,
    build: Callable[[LoadShedderCoordinator, D, str | None], Entity],
    site: Iterable[D],
    source: Iterable[D],
    load: Iterable[D],
    tier: Iterable[D] = (),
) -> None:
    """Add every description whose entity exists, with the entities of a subentry attached to it."""
    coordinator = entry.runtime_data.coordinator
    config = coordinator.site

    def exists(description: D, target_id: str | None) -> bool:
        return description.exists_fn(config, target_id)

    if entities := [build(coordinator, d, None) for d in site if exists(d, None)]:
        async_add_entities(entities)
    for source_id, spec in config.sources.items():
        if spec.kind in EXTERNAL_KINDS and (
            entities := [build(coordinator, d, source_id) for d in source if exists(d, source_id)]
        ):
            async_add_entities(entities, config_subentry_id=source_id)
    for load_id in config.loads:
        if entities := [build(coordinator, d, load_id) for d in load if exists(d, load_id)]:
            async_add_entities(entities, config_subentry_id=load_id)
    for tier_spec in config.tiers:
        if entities := [build(coordinator, d, tier_spec.id) for d in tier if exists(d, tier_spec.id)]:
            async_add_entities(entities, config_subentry_id=tier_spec.id)
