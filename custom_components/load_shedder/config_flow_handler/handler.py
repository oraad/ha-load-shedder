"""Logic shared by the flows: proposing sources from the Energy dashboard."""

from dataclasses import dataclass, field
from typing import Any

from custom_components.load_shedder.const import SUBENTRY_SOURCE
from homeassistant.components.energy.data import async_get_manager
from homeassistant.config_entries import ConfigSubentryData
from homeassistant.core import HomeAssistant, valid_entity_id


@dataclass
class EnergyProposal:
    """Sources the Energy dashboard suggests, and the statistic ids that could not be used."""

    sources: dict[str, ConfigSubentryData] = field(default_factory=dict)
    skipped: list[str] = field(default_factory=list)


def _usable(hass: HomeAssistant, proposal: EnergyProposal, statistic_id: str | None) -> str | None:
    """
    Return the statistic id when it is a known entity; otherwise note it as skipped.

    Returns:
        The entity id, or None.

    """
    if not statistic_id:
        return None
    if valid_entity_id(statistic_id) and hass.states.get(statistic_id) is not None:
        return statistic_id
    if statistic_id not in proposal.skipped:
        proposal.skipped.append(statistic_id)
    return None


def _power(source: dict[str, Any]) -> tuple[str, int] | None:
    """
    Read the power statistic and its sign from an Energy source.

    A ``power_config`` wins over ``stat_rate``. The two-sensor form uses its "from"
    sensor (consumption / discharge); the "to" sensor is ignored.

    Returns:
        The statistic id and the sign, or None when the source has no power statistic.

    """
    config = source.get("power_config")
    if config:
        if "stat_rate" in config:
            return config["stat_rate"], 1
        if "stat_rate_inverted" in config:
            return config["stat_rate_inverted"], -1
        if "stat_rate_from" in config:
            return config["stat_rate_from"], 1
        return None
    if "stat_rate" in source:
        return source["stat_rate"], 1
    return None


def _subentry(kind: str, title: str, data: dict[str, Any]) -> ConfigSubentryData:
    return ConfigSubentryData(
        subentry_type=SUBENTRY_SOURCE, title=title, data={"kind": kind, "name": title, **data}, unique_id=None
    )


def _grid(hass: HomeAssistant, proposal: EnergyProposal, sources: list[dict[str, Any]]) -> None:
    for source in sources:
        if source.get("type") != "grid" or (power := _power(source)) is None:
            continue
        if (entity_id := _usable(hass, proposal, power[0])) is not None:
            flow = {"entity_id": entity_id, "role": "flow", "sign": power[1]}
            proposal.sources["grid"] = _subentry("grid", "Grid", {"flow": flow})
        return


def _battery(hass: HomeAssistant, proposal: EnergyProposal, sources: list[dict[str, Any]]) -> None:
    for source in sources:
        if source.get("type") != "battery":
            continue
        power = _power(source)
        if power is None and not source.get("stat_soc"):
            continue
        power_entity = _usable(hass, proposal, power[0]) if power else None
        soc_entity = _usable(hass, proposal, source.get("stat_soc"))
        if power_entity is not None or soc_entity is not None:
            battery = {
                "soc_entity": soc_entity,
                "power_entity": power_entity,
                "power_sign": power[1] if power else 1,
                "capacity_kwh": source.get("capacity"),
            }
            proposal.sources["battery"] = _subentry("battery", "Battery", {"battery": battery})
        return


def _solar(hass: HomeAssistant, proposal: EnergyProposal, sources: list[dict[str, Any]]) -> None:
    entities = [
        entity_id
        for source in sources
        if source.get("type") == "solar" and (entity_id := _usable(hass, proposal, source.get("stat_rate"))) is not None
    ]
    if entities:
        proposal.sources["solar"] = _subentry("solar", "Solar", {"solar_entities": entities})


async def async_propose_energy_sources(hass: HomeAssistant) -> EnergyProposal:
    """
    Read the Energy dashboard preferences and propose a source per kind.

    Returns:
        The proposal; empty when the Energy dashboard is not configured.

    """
    proposal = EnergyProposal()
    manager = await async_get_manager(hass)
    if manager.data is None:
        return proposal
    sources: list[dict[str, Any]] = [dict(source) for source in manager.data["energy_sources"]]
    _grid(hass, proposal, sources)
    _battery(hass, proposal, sources)
    _solar(hass, proposal, sources)
    return proposal
