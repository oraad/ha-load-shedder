"""Describe the action events of Load Shedder in the logbook."""

from collections.abc import Callable, Mapping
from typing import Any

from custom_components.load_shedder.const import DOMAIN, EVENT_ACTION
from custom_components.load_shedder.utils.texts import action_message, common_texts
from homeassistant.components.logbook import (
    LOGBOOK_ENTRY_CONTEXT_ID,
    LOGBOOK_ENTRY_ENTITY_ID,
    LOGBOOK_ENTRY_MESSAGE,
    LOGBOOK_ENTRY_NAME,
    LazyEventPartialState,
)
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import entity_registry as er


def _status_entity(hass: HomeAssistant, data: Mapping[str, Any]) -> str | None:
    """Return the entity the entry belongs to: the load's status, the tier's switch, the generator's state or the supply sensor."""
    entry_id = data["entry_id"]
    platform = "sensor"
    if (load_id := data.get("load_id")) is not None:
        unique_id = f"{entry_id}_{load_id}_status"
    elif (tier_id := data.get("tier_id")) is not None:
        platform = "switch"
        unique_id = f"{entry_id}_{tier_id}_shedding"
    elif (source_id := data.get("source_id")) is not None:
        unique_id = f"{entry_id}_{source_id}_generator_state"
    else:
        unique_id = f"{entry_id}_site_supply_state"
    return er.async_get(hass).async_get_entity_id(platform, DOMAIN, unique_id)


@callback
def async_describe_events(
    hass: HomeAssistant,
    async_describe_event: Callable[[str, str, Callable[[LazyEventPartialState], dict[str, Any]]], None],
) -> None:
    """Describe the action events."""

    @callback
    def async_describe_logbook_event(event: LazyEventPartialState) -> dict[str, Any]:
        data = event.data
        return {
            LOGBOOK_ENTRY_NAME: data.get("name"),
            LOGBOOK_ENTRY_MESSAGE: action_message(common_texts(hass), data),
            LOGBOOK_ENTRY_ENTITY_ID: _status_entity(hass, data),
            LOGBOOK_ENTRY_CONTEXT_ID: event.context_id,
        }

    async_describe_event(DOMAIN, EVENT_ACTION, async_describe_logbook_event)
