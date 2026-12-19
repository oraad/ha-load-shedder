"""Values the site entities derive from the configuration and the snapshot."""

import math

from custom_components.load_shedder.data import SiteConfig

SUPPLY_FIXED_OPTIONS = ("battery", "off", "undetermined", "ambiguous")


def supply_options(config: SiteConfig) -> list[str]:
    """Return every supply state the site can report: its grid and generator ids and the fixed ones."""
    external = [sid for sid, source in config.sources.items() if source.kind in ("grid", "generator")]
    return [*external, *SUPPLY_FIXED_OPTIONS]


def has_cap(config: SiteConfig) -> bool:
    """Say whether any source has a breaker cap, or a battery has an inverter limit."""
    return any(
        source.cap is not None or (source.battery is not None and source.battery.inverter_limit_w is not None)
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
