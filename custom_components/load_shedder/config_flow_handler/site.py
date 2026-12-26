"""Questions the tier and group forms ask about the sources of the site."""

from custom_components.load_shedder.const import SUBENTRY_SOURCE
from custom_components.load_shedder.data import nominal_voltage_for_country
from homeassistant.config_entries import ConfigEntry, ConfigSubentry
from homeassistant.core import HomeAssistant
from homeassistant.helpers.selector import SelectOptionDict

EXTERNAL_KINDS = ("grid", "generator")
BATTERY = "battery"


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
