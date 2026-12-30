"""
Pure staging helpers for the admin configuration commands.

``patch_item`` applies a per-item set/unset patch through the shared Edit write rule, so a patch that changes nothing
leaves the stored item byte-identical. ``stage_changes`` applies a whole change set to a stored site without writing
anything, and ``apply_memberships`` derives the input group membership writes that follow from it. No Home Assistant
import of its own and no ``hass`` argument here.
"""

from collections.abc import Collection, Iterable, Mapping
from dataclasses import replace
from typing import Any, TypeGuard

from custom_components.load_shedder.const import SUBENTRY_INPUT_GROUP, SUBENTRY_LOAD, SUBENTRY_SOURCE, SUBENTRY_TIER
from custom_components.load_shedder.utils.group_members import left_member

from .groups import joined_member, plan_leaving_in
from .validators.edit_rule import apply_page, put_section
from .validators.site import INVALID_ITEM, OPTIONS_ID, SiteDraft, SiteErrors, member_ids
from .validators.source import check_name

__all__ = ["KINDS", "SERVER_OWNED", "PatchInvalid", "apply_memberships", "patch_item", "stage_changes"]

# Subentry type -> the SiteDraft field that holds its items.
KINDS: Mapping[str, str] = {
    SUBENTRY_SOURCE: "sources",
    SUBENTRY_INPUT_GROUP: "groups",
    SUBENTRY_TIER: "tiers",
    SUBENTRY_LOAD: "loads",
}

# Keys the server writes itself; a patch never names them.
SERVER_OWNED = ("group_id",)


class PatchInvalid(ValueError):
    """A patch the server cannot apply; ``key`` is the offending patch key."""

    def __init__(self, key: str) -> None:
        """Remember the offending key."""
        super().__init__(key)
        self.key = key


def _split(key: str) -> tuple[str, str | None]:
    """Split a patch key into (key, None) or (section, key); a deeper path is invalid."""
    parts = key.split(".")
    if len(parts) > 2 or not all(parts):
        raise PatchInvalid(key)
    if len(parts) == 1:
        return parts[0], None
    return parts[0], parts[1]


def patch_item(stored: Mapping[str, Any], set_: Mapping[str, Any], unset: Iterable[str]) -> dict[str, Any]:
    """
    Apply a set/unset patch to a stored item through the Edit write rule.

    Keys are ``"key"`` or ``"section.key"``. A blank value in ``set_`` removes the key, as does ``unset``; a value equal
    to the stored one changes nothing. A section key with a mapping value replaces the whole section.

    Returns:
        The patched item as a new dict; no input is changed.

    Raises:
        PatchInvalid: a key is in both ``set_`` and ``unset``, is server-owned, is deeper than one section, lies in a
            section whose stored value is not a mapping, or a section is patched both whole and by one of its keys.

    """
    unset = tuple(unset)
    for key in (*set_, *unset):
        if key.split(".")[0] in SERVER_OWNED:
            raise PatchInvalid(key)
    for key in unset:
        if key in set_:
            raise PatchInvalid(key)

    plain: dict[str, Any] = {}
    sections: dict[str, Any] = {}
    nested: dict[str, dict[str, Any]] = {}
    for key, value in (*set_.items(), *((key, None) for key in unset)):
        name, leaf = _split(key)
        if leaf is not None:
            nested.setdefault(name, {})[leaf] = value
        elif isinstance(value, Mapping):
            sections[name] = value
        else:
            plain[name] = value

    for name, leaves in nested.items():
        if name in sections or name in plain:
            raise PatchInvalid(f"{name}.{next(iter(leaves))}")
        current = stored.get(name)
        if current is not None and not isinstance(current, Mapping):
            raise PatchInvalid(f"{name}.{next(iter(leaves))}")

    result = apply_page(stored, stored, fields=plain, shown=stored, submitted=plain)
    for name, section in sections.items():
        if section != stored.get(name):
            result = put_section(result, name, section)
    for name, leaves in nested.items():
        current = stored.get(name) or {}
        patched = apply_page(current, current, fields=leaves, shown=current, submitted=leaves)
        if patched != current:
            result = put_section(result, name, patched)
    return result


def _sound_source(source: Any) -> TypeGuard[Mapping[str, Any]]:
    """Tell whether a staged source is a mapping whose evidence the leave and join rules can read."""
    if not isinstance(source, Mapping):
        return False
    evidence = source.get("evidence")
    if evidence is None:
        return True
    return isinstance(evidence, list | tuple) and all(
        isinstance(item, Mapping) and "role" in item and "entity_id" in item for item in evidence
    )


def _sound_group(group: Any) -> bool:
    """Tell whether a group is a mapping whose input and position sensors the leave and join rules can read."""
    return (
        isinstance(group, Mapping)
        and isinstance(group.get("input_present"), Mapping)
        and isinstance(group.get("position") or {}, Mapping)
    )


def apply_memberships(stored: SiteDraft, staged: SiteDraft) -> SiteDraft:
    """
    Derive the group membership writes of a staged site from the stored one.

    Members of a removed group get the input sensor back; members that leave a group that stays lose the group link
    (and a leaving preferred source resets the group to manual); members new to a group, or in an added group, move
    their evidence on the group's sensors to the group. A group staged with fewer than two members is left alone for
    the site checks to refuse. A malformed source or group is skipped for the same reason, so nothing here raises.

    Returns:
        A new draft; no input is changed.

    """
    sources: dict[str, Any] = dict(staged.sources)
    groups: dict[str, Any] = dict(staged.groups)

    for group_id, old_group in stored.groups.items():
        if group_id in staged.groups or not _sound_group(old_group):
            continue
        for member in member_ids(old_group):
            if _sound_source(source := sources.get(member)):
                sources[member] = left_member(source, old_group, group_dissolves=True)

    for group_id, new_group in staged.groups.items():
        old_group = stored.groups.get(group_id)
        if not isinstance(new_group, Mapping) or not isinstance(old_group, Mapping):
            continue
        new = member_ids(new_group)
        leaving = [member for member in member_ids(old_group) if member not in new]
        if not leaving or len(new) < 2:
            continue
        sound = {key: value for key, value in sources.items() if _sound_source(value)}
        changed, raw = plan_leaving_in(sound, group={**new_group, "members": [*new, *leaving]}, leaving=leaving)
        if raw is None:
            continue
        sources.update(changed)
        patched = {key: value for key, value in new_group.items() if key != "preferred"}
        patched["mode"] = raw["mode"]
        if "preferred" in raw:
            patched["preferred"] = raw["preferred"]
        groups[group_id] = patched

    for group_id, new_group in staged.groups.items():
        if not _sound_group(new_group):
            continue
        old_group = stored.groups.get(group_id)
        before = set(member_ids(old_group)) if isinstance(old_group, Mapping) else set()
        for member in member_ids(new_group):
            if member not in before and _sound_source(source := sources.get(member)):
                sources[member] = joined_member(source, new_group, group_id)

    return replace(staged, sources=sources, groups=groups)


def _trim_name(item: dict[str, Any]) -> dict[str, Any]:
    """Store a non-blank string name as ``check_name`` returns it; anything else is left for the site checks."""
    name = item.get("name")
    if isinstance(name, str) and name.strip():
        item["name"] = check_name(name)
    return item


def _first_part(key: str) -> str:
    """Name the field of a patch key: its first dotted part."""
    return key.split(".", maxsplit=1)[0]


def stage_changes(
    stored: SiteDraft, changes: Mapping[str, Any], *, taken_ids: Collection[str]
) -> tuple[SiteDraft, SiteErrors]:
    """
    Apply a change set to a stored site without writing anything.

    Items apply in list order, then the options patch. A refused change becomes an error entry and is not applied; an
    id named by a second op gets ``{"base": INVALID_ITEM}``. Group membership writes follow from the result. Nothing
    here raises for malformed input.

    Returns:
        The staged draft and the errors of the changes themselves.

    """
    fields: dict[str, dict[str, Any]] = {field: dict(getattr(stored, field)) for field in KINDS.values()}
    errors: SiteErrors = {}
    used: set[str] = set()

    def kind_of(item_id: str) -> str | None:
        return next((field for field, items in fields.items() if item_id in items), None)

    for op in changes.get("items", ()):
        item_id = op["id"]
        if item_id in used:
            errors[item_id] = {"base": INVALID_ITEM}
            continue
        used.add(item_id)
        kind = op["op"]
        if kind == "add":
            if item_id == OPTIONS_ID or kind_of(item_id) is not None or item_id in taken_ids:
                errors[item_id] = {"base": INVALID_ITEM}
            elif "group_id" in op["data"]:
                errors[item_id] = {"group_id": INVALID_ITEM}
            else:
                fields[KINDS[op["type"]]][item_id] = _trim_name(dict(op["data"]))
            continue
        field = kind_of(item_id)
        if field is None:
            errors[item_id] = {"base": INVALID_ITEM}
        elif kind == "remove":
            del fields[field][item_id]
        elif not isinstance(current := fields[field][item_id], Mapping):
            errors[item_id] = {"base": INVALID_ITEM}
        else:
            try:
                patched = patch_item(current, op.get("set", {}), op.get("unset", ()))
            except PatchInvalid as err:
                errors[item_id] = {_first_part(err.key): INVALID_ITEM}
            else:
                fields[field][item_id] = _trim_name(patched) if "name" in op.get("set", {}) else patched

    options: Mapping[str, Any] = stored.options
    if patch := changes.get("options"):
        if not isinstance(options, Mapping):
            errors[OPTIONS_ID] = {"base": INVALID_ITEM}
        else:
            try:
                options = patch_item(options, patch.get("set", {}), patch.get("unset", ()))
            except PatchInvalid as err:
                errors[OPTIONS_ID] = {_first_part(err.key): INVALID_ITEM}

    staged = replace(stored, options=options, **fields)
    return apply_memberships(stored, staged), errors
