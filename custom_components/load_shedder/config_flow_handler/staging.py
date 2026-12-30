"""
Pure staging helpers for the admin configuration commands.

``patch_item`` applies a per-item set/unset patch through the shared Edit write rule, so a patch that changes nothing
leaves the stored item byte-identical. No Home Assistant import and no ``hass`` argument here.
"""

from collections.abc import Iterable, Mapping
import copy
from typing import Any

from .validators.edit_rule import apply_page, put_section

__all__ = ["SERVER_OWNED", "PatchInvalid", "patch_item"]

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
        if key in SERVER_OWNED:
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
    return copy.deepcopy(result)
