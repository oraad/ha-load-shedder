"""Writing input groups and the sources that belong to them, in one go and all or nothing."""

from types import MappingProxyType
from typing import Any

from custom_components.load_shedder.const import SUBENTRY_INPUT_GROUP, SUBENTRY_SOURCE
from homeassistant.config_entries import ConfigEntry, ConfigSubentry
from homeassistant.const import CONF_NAME
from homeassistant.core import HomeAssistant
from homeassistant.util.ulid import ulid_now


def link_members(
    hass: HomeAssistant, entry: ConfigEntry, group_id: str, members: list[str], previous: tuple[str, ...]
) -> None:
    """Set ``group_id`` on the members and clear it on the sources that left the group."""
    for source_id in previous:
        source = entry.subentries.get(source_id)
        if source_id not in members and source is not None and source.data.get("group_id") == group_id:
            rest = {key: value for key, value in source.data.items() if key != "group_id"}
            hass.config_entries.async_update_subentry(entry, source, data=rest)
    for source_id in members:
        source = entry.subentries.get(source_id)
        if source is not None and source.data.get("group_id") != group_id:
            hass.config_entries.async_update_subentry(entry, source, data={**source.data, "group_id": group_id})


def write_new_shared_source(
    hass: HomeAssistant,
    entry: ConfigEntry,
    *,
    source_id: str,
    source_title: str,
    source_data: dict[str, Any],
    other_id: str,
    other_data: dict[str, Any],
    group_id: str | None,
    group_data: dict[str, Any],
) -> str:
    """
    Add a source that shares an inverter input with another one, together with the group that holds the input.

    ``group_id`` is the group the source joins, or None to create one from ``group_data``. When a write fails,
    everything written so far is undone and the error is raised again.

    Returns:
        The id of the group the source ended up in.

    """
    manager = hass.config_entries
    joining = group_id is not None
    target_id = group_id or ulid_now()
    other = entry.subentries[other_id]
    other_before = dict(other.data)
    group_before = dict(entry.subentries[target_id].data) if joining else None
    added: list[str] = []
    try:
        manager.async_add_subentry(
            entry,
            ConfigSubentry(
                data=MappingProxyType({**source_data, "group_id": target_id}),
                subentry_type=SUBENTRY_SOURCE,
                title=source_title,
                unique_id=None,
                subentry_id=source_id,
            ),
        )
        added.append(source_id)
        manager.async_update_subentry(entry, other, data={**other_data, "group_id": target_id})
        if joining:
            manager.async_update_subentry(
                entry, entry.subentries[target_id], title=group_data[CONF_NAME], data=group_data
            )
        else:
            manager.async_add_subentry(
                entry,
                ConfigSubentry(
                    data=MappingProxyType(group_data),
                    subentry_type=SUBENTRY_INPUT_GROUP,
                    title=group_data[CONF_NAME],
                    unique_id=None,
                    subentry_id=target_id,
                ),
            )
            added.append(target_id)
        link_members(hass, entry, target_id, list(group_data["members"]), ())
    except Exception:
        _roll_back(hass, entry, added, other_id, other_before, target_id if joining else None, group_before)
        raise
    return target_id


def _roll_back(
    hass: HomeAssistant,
    entry: ConfigEntry,
    added: list[str],
    other_id: str,
    other_before: dict[str, Any],
    group_id: str | None,
    group_before: dict[str, Any] | None,
) -> None:
    """Remove the subentries added so far and put the other source and a joined group back as they were."""
    manager = hass.config_entries
    for subentry_id in reversed(added):
        if subentry_id in entry.subentries:
            manager.async_remove_subentry(entry, subentry_id)
    if (other := entry.subentries.get(other_id)) is not None and dict(other.data) != other_before:
        manager.async_update_subentry(entry, other, data=other_before)
    if group_id is not None and group_before is not None:
        group = entry.subentries.get(group_id)
        if group is not None and dict(group.data) != group_before:
            manager.async_update_subentry(entry, group, data=group_before)
