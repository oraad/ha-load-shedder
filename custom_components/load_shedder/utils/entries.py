"""The lookup of loaded entries that the household and the admin websocket commands share."""

from typing import TYPE_CHECKING

from custom_components.load_shedder.const import DOMAIN
from homeassistant.config_entries import ConfigEntryState
from homeassistant.core import HomeAssistant

if TYPE_CHECKING:
    from custom_components.load_shedder.data import LoadShedderConfigEntry


def loaded_entries(hass: HomeAssistant, entry_id: str | None) -> list[LoadShedderConfigEntry] | None:
    """
    Return the loaded entries, or the one named; None when that one is not a loaded entry of this integration.

    A loaded entry has its runtime data.

    Returns:
        The entries, or None for an unknown entry id.

    """
    entries = [entry for entry in hass.config_entries.async_entries(DOMAIN) if entry.state is ConfigEntryState.LOADED]
    if entry_id is None:
        return entries
    named = [entry for entry in entries if entry.entry_id == entry_id]
    return named or None
