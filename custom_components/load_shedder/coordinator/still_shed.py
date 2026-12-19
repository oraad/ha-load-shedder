"""Tell the household which loads stay shed when the integration is disabled or removed."""

from typing import TYPE_CHECKING

from custom_components.load_shedder.const import DOMAIN, LOGGER
from custom_components.load_shedder.data import parse_entry
from custom_components.load_shedder.utils.texts import async_load_texts, common_texts, render
from homeassistant.exceptions import HomeAssistantError

from .store import RuntimeData

if TYPE_CHECKING:
    from custom_components.load_shedder.data import LoadShedderConfigEntry
    from homeassistant.core import HomeAssistant


def notification_id(entry_id: str) -> str:
    """Return the id of the still-shed notification of an entry."""
    return f"{DOMAIN}_{entry_id}_still_shed"


def _load_names(entry: LoadShedderConfigEntry) -> dict[str, str]:
    try:
        return {load_id: load.name for load_id, load in parse_entry(entry).loads.items()}
    except (KeyError, ValueError, TypeError) as err:
        LOGGER.debug("Listing shed loads by id, the configuration is unreadable: %s", err)
        return {}


async def async_notify_still_shed(hass: HomeAssistant, entry: LoadShedderConfigEntry, data: RuntimeData) -> None:
    """Create a persistent notification listing each load still shed; nothing is written to any load."""
    # Without a snapshot there is no previous state to report, so such a load is left out.
    shed = [load_id for load_id in data.shed if load_id in data.snapshots]
    if not shed:
        return
    await async_load_texts(hass)
    texts = common_texts(hass)
    names = _load_names(entry)
    previous = {True: "on", False: "off", None: "unknown"}
    items = [
        render(
            texts.get(f"still_shed_item_{previous[data.snapshots[load_id].was_on]}", "{name}"),
            {"name": names.get(load_id, load_id)},
        )
        for load_id in shed
    ]
    message = "\n".join([texts.get("still_shed_intro", ""), *(f"- {item}" for item in items)])
    try:
        await hass.services.async_call(
            "persistent_notification",
            "create",
            {
                "title": render(texts.get("notify_title", "{site}"), {"site": entry.title}),
                "message": message,
                "notification_id": notification_id(entry.entry_id),
            },
            blocking=True,
        )
    except HomeAssistantError as err:
        LOGGER.warning("Could not create the notification: %s", err)


async def async_dismiss_still_shed(hass: HomeAssistant, entry_id: str) -> None:
    """Dismiss the still-shed notification of an entry that is running again."""
    if not hass.services.has_service("persistent_notification", "dismiss"):
        return
    try:
        await hass.services.async_call(
            "persistent_notification", "dismiss", {"notification_id": notification_id(entry_id)}, blocking=True
        )
    except HomeAssistantError as err:
        LOGGER.warning("Could not dismiss the notification: %s", err)
