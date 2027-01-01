"""Values the site entities derive from the configuration and the snapshot."""

import math

from custom_components.load_shedder.data import SiteConfig

SUPPLY_FIXED_OPTIONS = ("battery", "off", "undetermined", "ambiguous")
SUPPLY_SOURCE_TYPES = ("grid", "generator")


def supply_options(config: SiteConfig) -> list[str]:
    """Return every supply state the site can report: the source types it has and the fixed ones."""
    kinds = {source.kind for source in config.sources.values()}
    return [*(kind for kind in SUPPLY_SOURCE_TYPES if kind in kinds), *SUPPLY_FIXED_OPTIONS]


def supply_state_type(config: SiteConfig, state: str) -> str:
    """Return the source type for a supply state that is a source id, else the state itself."""
    source = config.sources.get(state)
    return source.kind if source is not None and source.kind in SUPPLY_SOURCE_TYPES else state


def has_cap(config: SiteConfig) -> bool:
    """Say whether any source has a breaker cap, or a battery has an inverter limit."""
    return any(
        source.cap is not None
        or (
            source.battery is not None
            and (source.battery.inverter_limit_w is not None or source.battery.inverter_limit_entity is not None)
        )
        for source in config.sources.values()
    )


def has_battery_runtime(config: SiteConfig) -> bool:
    """Say whether a battery has a capacity and the house load is measured, which the runtime needs."""
    has_capacity = any(
        source.battery is not None
        and (source.battery.capacity_kwh is not None or source.battery.capacity_entity is not None)
        for source in config.sources.values()
    )
    return has_capacity and config.site.house_load.mode != "none"


def has_solar(config: SiteConfig) -> bool:
    """Say whether any source is solar."""
    return any(source.kind == "solar" for source in config.sources.values())


def closest_option(minutes_left: float, durations: tuple[int, ...]) -> int | None:
    """Return the smallest configured duration that covers the minutes left, else the longest."""
    if not durations:
        return None
    covering = [minutes for minutes in durations if minutes >= math.ceil(minutes_left)]
    return min(covering) if covering else max(durations)
