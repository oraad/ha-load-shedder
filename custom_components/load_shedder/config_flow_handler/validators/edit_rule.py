"""
The Edit write rule: a page writes a key only when it shows a field for it and the submitted value differs from the shown one.

Blank (None, "", []) means not set, never 0; a key the stored item lacks stays absent when it comes back to its shown default.
"""

from collections.abc import Iterable, Mapping
import copy
from typing import Any


def is_blank(value: Any) -> bool:
    """Tell whether a submitted value means "not set": nothing, an empty text or an empty list (never 0)."""
    return value is None or value in ("", [])


def _read(values: Mapping[str, Any], key: str) -> Any:
    """Read a key, with a blank value read as None."""
    value = values.get(key)
    return None if is_blank(value) else value


def apply_page(
    stored: Mapping[str, Any],
    draft: Mapping[str, Any],
    *,
    fields: Iterable[str],
    shown: Mapping[str, Any],
    submitted: Mapping[str, Any],
    absent_defaults: Mapping[str, Any] | None = None,
) -> dict[str, Any]:
    """
    Apply one Edit page to the item as edited so far.

    ``stored`` is the item as it was before this Edit (used only for ``absent_defaults``), ``draft`` the item as edited
    so far. A key in ``fields`` is written only when its submitted value differs from the shown one, a blank value
    removing it. A key of ``absent_defaults`` that the stored item lacks is removed again when it ends at its default.

    Returns:
        A deep copy of the draft with the page applied; no input is changed.

    """
    result = copy.deepcopy(dict(draft))
    fields = tuple(fields)
    for key in fields:
        new = _read(submitted, key)
        if new == _read(shown, key):
            continue
        if new is None:
            result.pop(key, None)
        else:
            result[key] = copy.deepcopy(new)
    for key, default in (absent_defaults or {}).items():
        if key in fields and key not in stored and key in result and result[key] == default:
            del result[key]
    return result


def put_section(data: Mapping[str, Any], key: str, section: Mapping[str, Any] | None) -> dict[str, Any]:
    """
    Set a nested section, or remove it when it is empty.

    Returns:
        A deep copy of ``data`` with ``key`` set to a copy of ``section``, or without ``key`` for None or empty.

    """
    result = copy.deepcopy(dict(data))
    if section:
        result[key] = copy.deepcopy(dict(section))
    else:
        result.pop(key, None)
    return result


def changed_keys(stored: Mapping[str, Any], draft: Mapping[str, Any]) -> set[str]:
    """
    List the keys that differ between two items.

    Returns:
        The keys present in only one of them, or with unequal values.

    """
    return {
        key
        for key in stored.keys() | draft.keys()
        if key not in stored or key not in draft or stored[key] != draft[key]
    }
