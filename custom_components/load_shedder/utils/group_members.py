"""The one rule for a source that is no longer in an input group, and the fix for a group deleted from outside."""

from collections.abc import Mapping
from typing import Any

from custom_components.load_shedder.const import LOGGER, SUBENTRY_SOURCE
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant


def with_line_live(data: Mapping[str, Any], present: Mapping[str, Any]) -> dict[str, Any]:
    """
    Give a source the input sensor of a group that ends back as its own line-live evidence.

    A source that already has a line-live sensor keeps it: its own sensor is the more specific one.

    Returns:
        A copy of the data without its group link, with the evidence first.

    """
    rest = {key: value for key, value in data.items() if key != "group_id"}
    if any(item["role"] == "line_live" for item in rest.get("evidence", ())):
        return rest
    rest["evidence"] = [dict(present), *rest.get("evidence", ())]
    return rest


def left_member(data: Mapping[str, Any], group: Mapping[str, Any], *, group_dissolves: bool) -> dict[str, Any]:
    """
    Work out a source that is no longer in a group: the one leave rule, for stored and draft data alike.

    Returns:
        A copy of the data without its group link; when the group dissolves, with the group's input sensor given back
        as its own line-live evidence.

    """
    if group_dissolves:
        return with_line_live(data, group["input_present"])
    return {key: value for key, value in data.items() if key != "group_id"}


def give_back_group_sensors(hass: HomeAssistant, entry: ConfigEntry, gone: Mapping[str, Mapping[str, Any]]) -> None:
    """
    Give the former members of deleted groups their input sensor back, as when a group dissolves.

    Home Assistant's own subentry delete removes a group without the leave rule. Only sources that still point at a
    deleted group are written, so a group the integration dissolved itself (members already written) and a member
    deleted together with its group are both left alone.

    ``gone`` maps the id of each deleted group to its last stored data.
    """
    for group_id, group in gone.items():
        for subentry in list(entry.subentries.values()):
            if subentry.subentry_type != SUBENTRY_SOURCE or subentry.data.get("group_id") != group_id:
                continue
            LOGGER.debug("Group %s was deleted: giving %s its input sensor back", group_id, subentry.title)
            hass.config_entries.async_update_subentry(
                entry, subentry, data=left_member(subentry.data, group, group_dissolves=True)
            )
