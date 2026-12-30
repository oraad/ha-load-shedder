"""
Pure staging helpers for the admin configuration commands.

``patch_item`` applies a per-item set/unset patch through the shared Edit write rule, so a patch that changes nothing
leaves the stored item byte-identical. No Home Assistant import of its own and no ``hass`` argument here.
"""

from collections.abc import Iterable, Mapping
from dataclasses import replace
from typing import Any, TypeGuard

from custom_components.load_shedder.utils.group_members import left_member

from .groups import joined_member, plan_leaving_in
from .validators.edit_rule import apply_page, put_section
from .validators.site import SiteDraft, member_ids

__all__ = ["SERVER_OWNED", "PatchInvalid", "apply_memberships", "patch_item"]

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
