"""Questions the tier and group forms ask about the sources of the site."""

from copy import deepcopy
from typing import Any

from custom_components.load_shedder.const import (
    DOMAIN,
    SUBENTRY_INPUT_GROUP,
    SUBENTRY_LOAD,
    SUBENTRY_SOURCE,
    SUBENTRY_TIER,
)
from custom_components.load_shedder.data import nominal_voltage_for_country
from homeassistant.config_entries import ConfigEntry, ConfigSubentry
from homeassistant.core import HomeAssistant
from homeassistant.helpers.selector import SelectOptionDict

from .validators.site import SiteDraft, load_entities
from .validators.source import BATTERY, EXTERNAL_KINDS

__all__ = [
    "BATTERY",
    "EXTERNAL_KINDS",
    "external_options",
    "other_sites_load_entities",
    "site_draft_of",
    "site_nominal_v",
    "source_of_kind",
    "subentry_data",
]


def site_nominal_v(hass: HomeAssistant, entry: ConfigEntry) -> float:
    """
    Read the nominal mains voltage of the site.

    Returns:
        The site option, or the usual voltage of the home country.

    """
    return float(entry.options.get("nominal_v", nominal_voltage_for_country(hass.config.country)))


def external_options(entry: ConfigEntry, *, exclude: str | None = None) -> list[SelectOptionDict]:
    """
    List the site's grid and generator sources.

    Returns:
        Select options by subentry id and title.

    """
    return [
        SelectOptionDict(value=subentry_id, label=subentry.title)
        for subentry_id, subentry in entry.subentries.items()
        if subentry.subentry_type == SUBENTRY_SOURCE
        and subentry.data.get("kind") in EXTERNAL_KINDS
        and subentry_id != exclude
    ]


def source_of_kind(entry: ConfigEntry, kind: str) -> ConfigSubentry | None:
    """
    Find the first source of a kind.

    Returns:
        The subentry, or None when the site has none.

    """
    return next(
        (sub for sub in entry.get_subentries_of_type(SUBENTRY_SOURCE) if sub.data.get("kind") == kind),
        None,
    )


def subentry_data(entry: ConfigEntry, subentry_type: str) -> dict[str, dict[str, Any]]:
    """
    Read the data of the subentries of one type.

    Returns:
        A shallow copy of each subentry's data, by subentry id.

    """
    return {sub.subentry_id: dict(sub.data) for sub in entry.get_subentries_of_type(subentry_type)}


def site_draft_of(entry: ConfigEntry) -> SiteDraft:
    """
    Copy the stored site of an entry.

    Returns:
        A draft holding deep copies of the options and of each subentry's data, by subentry type; changing it leaves
        the entry as it was.

    """

    def of_type(subentry_type: str) -> dict[str, dict[str, Any]]:
        return {
            subentry_id: deepcopy(dict(subentry.data))
            for subentry_id, subentry in entry.subentries.items()
            if subentry.subentry_type == subentry_type
        }

    return SiteDraft(
        options=deepcopy(dict(entry.options)),
        sources=of_type(SUBENTRY_SOURCE),
        groups=of_type(SUBENTRY_INPUT_GROUP),
        tiers=of_type(SUBENTRY_TIER),
        loads=of_type(SUBENTRY_LOAD),
    )


def other_sites_load_entities(hass: HomeAssistant, entry_id: str) -> set[str]:
    """
    Collect the entities that loads of the other Load Shedder entries manage.

    Returns:
        The entity ids.

    """
    return {
        entity_id
        for other in hass.config_entries.async_entries(DOMAIN)
        if other.entry_id != entry_id
        for entity_id in load_entities(
            {sid: sub.data for sid, sub in other.subentries.items() if sub.subentry_type == SUBENTRY_LOAD}
        )
    }
