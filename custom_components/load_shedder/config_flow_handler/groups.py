"""Writing input groups and the sources that belong to them, in one go and all or nothing."""

from collections.abc import Callable, Collection, Mapping, Sequence
from dataclasses import dataclass, field
from types import MappingProxyType
from typing import Any

from custom_components.load_shedder.const import SUBENTRY_INPUT_GROUP, SUBENTRY_SOURCE
from homeassistant.config_entries import ConfigEntry, ConfigSubentry
from homeassistant.const import CONF_NAME
from homeassistant.core import HomeAssistant
from homeassistant.util.ulid import ulid_now

from .validators.roles import (
    auto_position_map,
    drop_line_live,
    drop_status,
    line_live_threshold,
    restore_status,
    split_shared,
)
from .validators.source import SourceInvalid, validate_group


def group_sensors(entry: ConfigEntry) -> dict[str, str]:
    """
    List the sensors the input groups of a site hold: each group's input and position sensor.

    Returns:
        The group id by entity id; the members of that group use the sensor through it.

    """
    sensors: dict[str, str] = {}
    for group in entry.get_subentries_of_type(SUBENTRY_INPUT_GROUP):
        for key in ("input_present", "position"):
            if entity_id := (group.data.get(key) or {}).get("entity_id"):
                sensors[entity_id] = group.subentry_id
    return sensors


def strip_group_sensors(data: Mapping[str, Any], group: Mapping[str, Any]) -> dict[str, Any]:
    """
    Take the evidence on a group's input and position sensors out of a member's data.

    Returns:
        A copy of the data without line-live evidence on the input sensor and status evidence on the position sensor.

    """
    result = dict(data)
    if entity_id := (group.get("input_present") or {}).get("entity_id"):
        result = drop_line_live(result, entity_id)
    if entity_id := (group.get("position") or {}).get("entity_id"):
        result = drop_status(result, entity_id)
    return result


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


@dataclass(frozen=True, slots=True)
class GroupChange:
    """
    What the Edit menu's shared-input page asks for, applied when the source is saved.

    ``leave`` takes the source out of its group; ``join`` puts it in an existing group; ``form_with`` forms a new group
    with another source around ``input_entity``; ``mode`` and ``preferred`` change the group the source ends up in.
    """

    leave: bool = False
    join: str | None = None
    form_with: str | None = None
    input_entity: str | None = None
    mode: str | None = None
    preferred: str | None = None

    @property
    def active(self) -> bool:
        """Tell whether anything has to be written besides the source itself."""
        return bool(self.leave or self.join or self.form_with or self.mode or self.preferred)


@dataclass(slots=True)
class GroupPlan:
    """
    Every write one group change makes, worked out without writing anything.

    ``source`` is the final data of the edited source; ``sources`` and ``groups`` map ids to the new data of the other
    sources and the groups that change; ``added`` maps the id of a new group to its title and data.
    """

    source: dict[str, Any]
    sources: dict[str, dict[str, Any]] = field(default_factory=dict)
    groups: dict[str, dict[str, Any]] = field(default_factory=dict)
    removed: list[str] = field(default_factory=list)
    added: dict[str, tuple[str, dict[str, Any]]] = field(default_factory=dict)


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


def joined_member(data: Mapping[str, Any], group: Mapping[str, Any], group_id: str) -> dict[str, Any]:
    """
    Work out a source that joins a group: its evidence on the group's sensors moves to the group.

    Returns:
        A copy of the data without line-live evidence on the input sensor and status evidence on the position sensor,
        with ``group_id`` set.

    """
    return {**strip_group_sensors(data, group), "group_id": group_id}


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


def plan_leaving(
    entry: ConfigEntry, *, group_id: str, group: Mapping[str, Any], leaving: Collection[str]
) -> tuple[dict[str, dict[str, Any]], dict[str, Any] | None]:
    """
    Work out members leaving a group, without writing anything.

    A leaving ``preferred`` source is removed and the mode becomes manual. A group left with fewer than two members is
    deleted and every former member, leaving or staying, gets the input sensor back as its own line-live evidence.

    Returns:
        The new data of the sources by id, and the raw data of the group after, or None when the group is deleted.

    """
    members = [member for member in group["members"] if member not in leaving]
    dissolves = len(members) < 2
    sources: dict[str, dict[str, Any]] = {}
    for source_id in (*leaving, *(members if dissolves else ())):
        source = entry.subentries.get(source_id)
        if source is not None and source.subentry_type == SUBENTRY_SOURCE:
            sources[source_id] = left_member(source.data, group, group_dissolves=dissolves)
    if dissolves:
        return sources, None
    raw = {**group, "members": members}
    if raw.get("preferred") in leaving:
        raw.pop("preferred")
        raw["mode"] = "manual"
    return sources, raw


def plan_group_change(
    entry: ConfigEntry,
    *,
    source_id: str,
    source_title: str,
    source_data: Mapping[str, Any],
    change: GroupChange,
    is_numeric: Callable[[str], bool],
    nominal_v: float,
    states_of: Callable[[str], Sequence[str]] = lambda _entity_id: (),
) -> GroupPlan:
    """
    Work out the writes that leave, join or form a group for one source.

    A group left with fewer than two members is deleted and its input sensor goes back to each former member as
    line-live evidence. The checks of ``validate_group`` apply to every group written.

    Returns:
        The plan; nothing has been written.

    Raises:
        SourceInvalid: A group would be invalid, or the other source is already in a group.

    """
    plan = GroupPlan(source=dict(source_data))
    groups = {group.subentry_id: dict(group.data) for group in entry.get_subentries_of_type(SUBENTRY_INPUT_GROUP)}
    titles = {group.subentry_id: group.title for group in entry.get_subentries_of_type(SUBENTRY_INPUT_GROUP)}

    def taken(skip: str | None) -> set[str]:
        return {member for gid, data in groups.items() if gid != skip for member in data.get("members", ())}

    def rebuild(gid: str, raw: Mapping[str, Any]) -> None:
        data = validate_group(raw, is_numeric=is_numeric, taken=taken(gid))
        groups[gid] = {CONF_NAME: raw.get(CONF_NAME, titles.get(gid, "")), **data}

    if change.leave and (gid := plan.source.get("group_id")) in groups:
        group = groups[gid]
        # The edited source's own data is the draft, not what is stored: it takes the same steps below.
        others, raw = plan_leaving(entry, group_id=gid, group=group, leaving=[source_id])
        others.pop(source_id, None)
        plan.source = left_member(plan.source, group, group_dissolves=raw is None)
        plan.sources.update(others)
        if raw is None:
            del groups[gid]
            plan.removed.append(gid)
        else:
            rebuild(gid, raw)

    target = change.join or (
        plan.source.get("group_id") if change.mode is not None or change.preferred is not None else None
    )
    if target is not None and target in groups:
        group = groups[target]
        raw = {**group, "members": list(group["members"])}
        if target == change.join:
            raw["members"] = [*raw["members"], source_id]
            plan.source = joined_member(plan.source, group, target)
        if change.mode is not None:
            raw["mode"] = change.mode
        if change.preferred is not None:
            raw["preferred"] = change.preferred
        rebuild(target, raw)
    if change.form_with is not None:
        _form_group(entry, plan, groups, change, source_id, source_title, is_numeric, nominal_v, states_of)
    plan.groups = {gid: data for gid, data in groups.items() if gid in entry.subentries and gid not in plan.removed}
    plan.groups = {gid: data for gid, data in plan.groups.items() if data != entry.subentries[gid].data}
    return plan


def _form_group(
    entry: ConfigEntry,
    plan: GroupPlan,
    groups: dict[str, dict[str, Any]],
    change: GroupChange,
    source_id: str,
    source_title: str,
    is_numeric: Callable[[str], bool],
    nominal_v: float,
    states_of: Callable[[str], Sequence[str]],
) -> None:
    """
    Plan a new group of the source and another one, around the input sensor the user chose.

    Sensors both read move out of their own evidence (spec D): a shared flow stays on both without a threshold, and a
    shared status sensor becomes the group's position when every one of its states names a member by its kind;
    otherwise it stays on both sources.

    Raises:
        SourceInvalid: The other source is in a group, no input sensor was chosen, or the group is invalid.

    """
    other_id = str(change.form_with)
    other = entry.subentries[other_id]
    other_data = plan.sources.get(other_id) or dict(other.data)
    if other_data.get("group_id") is not None:
        raise SourceInvalid("member_in_other_group", "group")
    if not (entity_id := change.input_entity):
        raise SourceInvalid("evidence_required", "input_entity")
    present: dict[str, Any] = {"entity_id": entity_id}
    if is_numeric(entity_id):
        present["threshold"] = line_live_threshold(nominal_v)
    split = split_shared(plan.source, other_data)
    source_rest, other_rest = split.new_data, split.other_data
    for rest, original in ((source_rest, plan.source), (other_rest, other_data)):
        for item in original.get("evidence") or ():
            if item["role"] == "line_live" and item["entity_id"] in split.overlap and item["entity_id"] != entity_id:
                rest["evidence"] = [*rest.get("evidence", ()), item]
    position: dict[str, Any] | None = None
    if split.position_entity is not None:
        kinds = {other_id: str(other_data.get("kind")), source_id: str(plan.source.get("kind"))}
        states = states_of(split.position_entity)
        if state_map := auto_position_map(states, kinds):
            position = {"entity_id": split.position_entity, "state_map": state_map}
        else:
            source_rest = restore_status(source_rest, plan.source, split.position_entity)
            other_rest = restore_status(other_rest, other_data, split.position_entity)
    taken: Collection[str] = {member for data in groups.values() for member in data.get("members", ())}
    raw: dict[str, Any] = {
        "members": [other_id, source_id],
        "mode": change.mode or "manual",
        "preferred": change.preferred,
        "input_present": present,
    }
    if position is not None:
        raw["position"] = position
    data = validate_group(raw, is_numeric=is_numeric, taken=taken)
    group_id = ulid_now()
    title = f"{other.title} / {source_title}"
    groups[group_id] = {CONF_NAME: title, **data}
    plan.added[group_id] = (title, groups[group_id])
    plan.source = {**drop_line_live(source_rest, entity_id), "group_id": group_id}
    plan.sources[other_id] = {**drop_line_live(other_rest, entity_id), "group_id": group_id}


def apply_group_change(
    hass: HomeAssistant, entry: ConfigEntry, *, source_id: str, source_title: str, plan: GroupPlan
) -> None:
    """
    Write a planned group change and the edited source, all or nothing.

    When a write fails, every subentry of the entry is put back as it was and the error is raised again.
    """
    apply_writes(
        hass,
        entry,
        sources={**plan.sources, source_id: plan.source},
        groups=plan.groups,
        added=plan.added,
        titles={source_id: source_title},
        removed=plan.removed,
    )


def apply_writes(
    hass: HomeAssistant,
    entry: ConfigEntry,
    *,
    sources: Mapping[str, dict[str, Any]],
    groups: Mapping[str, dict[str, Any]] | None = None,
    added: Mapping[str, tuple[str, dict[str, Any]]] | None = None,
    titles: Mapping[str, str] | None = None,
    removed: Sequence[str] = (),
) -> None:
    """
    Write new groups, changed sources and groups, and removals, all or nothing.

    ``added`` maps the id of a new group to its title and data; ``titles`` gives a source a new title; a changed group
    is titled by its ``name``. When a write fails, every subentry of the entry is put back as it was and the error is
    raised again.
    """
    manager = hass.config_entries
    before = {
        sid: (sub.subentry_type, sub.title, dict(sub.data), sub.unique_id) for sid, sub in entry.subentries.items()
    }
    try:
        for group_id, (title, data) in (added or {}).items():
            manager.async_add_subentry(
                entry,
                ConfigSubentry(
                    data=MappingProxyType(data),
                    subentry_type=SUBENTRY_INPUT_GROUP,
                    title=title,
                    unique_id=None,
                    subentry_id=group_id,
                ),
            )
        for source_id, data in sources.items():
            if titles is not None and source_id in titles:
                manager.async_update_subentry(entry, entry.subentries[source_id], title=titles[source_id], data=data)
            else:
                manager.async_update_subentry(entry, entry.subentries[source_id], data=data)
        for group_id, data in (groups or {}).items():
            manager.async_update_subentry(
                entry,
                entry.subentries[group_id],
                title=data.get(CONF_NAME, entry.subentries[group_id].title),
                data=data,
            )
        for group_id in removed:
            manager.async_remove_subentry(entry, group_id)
    except Exception:
        _restore(hass, entry, before)
        raise


def _restore(
    hass: HomeAssistant, entry: ConfigEntry, before: Mapping[str, tuple[str, str, dict[str, Any], str | None]]
) -> None:
    """Put the entry's subentries back as they were: remove new ones, re-add deleted ones, reset changed ones."""
    manager = hass.config_entries
    for subentry_id in list(entry.subentries):
        if subentry_id not in before:
            manager.async_remove_subentry(entry, subentry_id)
    for subentry_id, (subentry_type, title, data, unique_id) in before.items():
        subentry = entry.subentries.get(subentry_id)
        if subentry is None:
            manager.async_add_subentry(
                entry,
                ConfigSubentry(
                    data=MappingProxyType(data),
                    subentry_type=subentry_type,
                    title=title,
                    unique_id=unique_id,
                    subentry_id=subentry_id,
                ),
            )
        elif subentry.title != title or dict(subentry.data) != data:
            manager.async_update_subentry(entry, subentry, title=title, data=data)
