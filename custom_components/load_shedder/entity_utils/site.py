"""Values the site entities derive from the configuration and the snapshot."""

import math

from custom_components.load_shedder.coordinator import LoadShedderCoordinator
from custom_components.load_shedder.coordinator.budget import Headroom
from custom_components.load_shedder.data import SiteConfig
from custom_components.load_shedder.utils.units import watts_from_amps

SUPPLY_FIXED_OPTIONS = ("battery", "off", "unknown", "ambiguous")


def supply_options(config: SiteConfig) -> list[str]:
    """Return every supply state the site can report: its grid and generator ids and the fixed ones."""
    external = [sid for sid, source in config.sources.items() if source.kind in ("grid", "generator")]
    return [*external, *SUPPLY_FIXED_OPTIONS]


def has_cap(config: SiteConfig) -> bool:
    """Say whether any source has a breaker cap."""
    return any(source.cap is not None for source in config.sources.values())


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


def _nominal_v(config: SiteConfig, source_id: str) -> float:
    voltage = config.sources[source_id].voltage
    return config.site.nominal_v if voltage is None else voltage.nominal_v


def _room_w(config: SiteConfig, source_id: str, headroom: Headroom) -> float | None:
    if headroom.binding == "w":
        return headroom.watts
    if headroom.binding == "a" and headroom.amps is not None:
        return watts_from_amps(headroom.amps, _nominal_v(config, source_id))
    return None


def tightest(coordinator: LoadShedderCoordinator) -> tuple[str, Headroom] | None:
    """
    Pick the capped source with the least room left.

    Returns:
        The source id and its headroom, or None when no source has a known headroom.

    """
    config = coordinator.site
    known = [
        (room, sid, headroom)
        for sid, headroom in coordinator.data.headroom.items()
        if sid in config.sources and (room := _room_w(config, sid, headroom)) is not None
    ]
    if not known:
        return None
    _, source_id, headroom = min(known, key=lambda item: item[0])
    return source_id, headroom


def cap_w(config: SiteConfig, source_id: str) -> float | None:
    """Return the breaker cap of a source in watts, converting amps at the nominal voltage."""
    cap = config.sources[source_id].cap
    if cap is None:
        return None
    if cap.max_power_w is not None:
        return cap.max_power_w
    if cap.max_current_a is not None:
        return watts_from_amps(cap.max_current_a, _nominal_v(config, source_id))
    return None


def closest_option(minutes_left: float, durations: tuple[int, ...]) -> int | None:
    """Return the smallest configured duration that covers the minutes left, else the longest."""
    if not durations:
        return None
    covering = [minutes for minutes in durations if minutes >= math.ceil(minutes_left)]
    return min(covering) if covering else max(durations)
