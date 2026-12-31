"""Write and read Energy dashboard preferences in the layout of the installed Home Assistant."""

from typing import Any, cast

from homeassistant.components.energy.data import EnergyManager, async_get_manager
from homeassistant.core import HomeAssistant

# The resource and type each source has from Energy storage version 2 (Home Assistant 2027.1) on.
V2_TYPES = {
    "grid": ("electricity", "meter"),
    "solar": ("electricity", "production"),
    "battery": ("electricity", "storage"),
    "gas": ("gas", "meter"),
}


def to_v2(source: dict[str, Any]) -> dict[str, Any]:
    """
    Return a source of before Energy storage version 2 in the later layout.

    Returns:
        The source with its resource and type, and ``rate_config`` for ``power_config``.

    """
    resource, source_type = V2_TYPES[source["type"]]
    migrated = {**source, "resource": resource, "type": source_type}
    if "power_config" in migrated:
        migrated["rate_config"] = migrated.pop("power_config")
    return migrated


async def set_energy_sources(hass: HomeAssistant, sources: list[dict[str, Any]]) -> None:
    """Store the sources in both layouts; each Home Assistant version takes the key it knows."""
    manager = await async_get_manager(hass)
    await manager.async_update(cast(Any, {"energy_sources": sources, "sources": [to_v2(source) for source in sources]}))


def first_energy_source(manager: EnergyManager) -> dict[str, Any]:
    """
    Return the first stored source, with the values Energy derived, such as ``stat_rate``.

    Returns:
        The source.

    """
    data = cast(dict[str, Any], manager.data)
    return data["sources"][0] if "sources" in data else data["energy_sources"][0]
