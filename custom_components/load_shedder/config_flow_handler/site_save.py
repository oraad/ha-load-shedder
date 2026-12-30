"""Saving a site: the revision a client edits against, and the write of a staged site."""

from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from hashlib import sha256
import json
from types import MappingProxyType
from typing import Any

from homeassistant.config_entries import ConfigEntry, ConfigSubentry
from homeassistant.core import HomeAssistant

from .groups import restore_subentries
from .staging import KINDS
from .validators.edit_rule import changed_keys
from .validators.site import SiteDraft

__all__ = [
    "REVISION_EXCLUDED",
    "EntrySnapshot",
    "SiteWrites",
    "apply_site_writes",
    "plan_site_writes",
    "restore_entry",
    "revision_of",
    "snapshot_entry",
    "title_of",
]

type SubentryRecord = tuple[str, str, dict[str, Any], str | None]
type EntrySnapshot = tuple[dict[str, Any], dict[str, SubentryRecord]]

# Removals run in this order: what depends on an item goes before the item (loads, tiers, sources, input groups).
_REMOVAL_ORDER = ("loads", "tiers", "sources", "groups")

# Options the panel's own controls write; they must not invalidate an open editor.
REVISION_EXCLUDED = ("monitor_only",)


def revision_of(entry: ConfigEntry) -> str:
    """
    Fingerprint what is stored for a site.

    Returns:
        The SHA-256 hex of the options (without ``REVISION_EXCLUDED``) and of every subentry, sorted by id.

    """
    document = {
        "options": {key: value for key, value in entry.options.items() if key not in REVISION_EXCLUDED},
        "subentries": [
            [sub.subentry_id, sub.subentry_type, sub.title, sub.unique_id, dict(sub.data)]
            for _, sub in sorted(entry.subentries.items())
        ],
    }
    canonical = json.dumps(document, sort_keys=True, separators=(",", ":"), default=str)
    return sha256(canonical.encode()).hexdigest()


@dataclass(frozen=True, slots=True)
class SiteWrites:
    """What a staged site changes in the stored one: nothing is listed for an item whose data is unchanged."""

    added: Mapping[str, SubentryRecord]
    updated: Mapping[str, tuple[str, dict[str, Any]]]
    options: dict[str, Any] | None
    removed: Sequence[str]

    @property
    def empty(self) -> bool:
        """Tell whether there is nothing to write."""
        return not (self.added or self.updated or self.removed or self.options is not None)


def title_of(item_id: str, data: Mapping[str, Any]) -> str:
    """Title a written item by its name; an item without a usable name (the site checks refuse it) by its id."""
    name = data.get("name")
    return name if isinstance(name, str) and name else item_id


def plan_site_writes(
    entry: ConfigEntry, staged: SiteDraft, *, unique_ids: Mapping[str, str | None] | None = None
) -> SiteWrites:
    """
    Work out the writes that turn the stored site into a staged one.

    An item is updated only when its data differs from the stored data, so an unchanged item keeps its title. A
    written item is titled by its ``name``. Removals are ordered loads, tiers, sources, input groups.

    Returns:
        The planned writes.

    """
    added: dict[str, SubentryRecord] = {}
    updated: dict[str, tuple[str, dict[str, Any]]] = {}
    for subentry_type, field in KINDS.items():
        for item_id, data in getattr(staged, field).items():
            stored = entry.subentries.get(item_id)
            if stored is None:
                added[item_id] = (
                    subentry_type,
                    title_of(item_id, data),
                    dict(data),
                    (unique_ids or {}).get(item_id),
                )
            elif changed_keys(stored.data, data):
                updated[item_id] = (title_of(item_id, data), dict(data))
    removed = [
        subentry_id
        for field in _REMOVAL_ORDER
        for subentry_id, subentry in entry.subentries.items()
        if KINDS.get(subentry.subentry_type) == field and subentry_id not in getattr(staged, field)
    ]
    options = dict(staged.options) if dict(staged.options) != dict(entry.options) else None
    return SiteWrites(added=added, updated=updated, options=options, removed=removed)


def snapshot_entry(entry: ConfigEntry) -> EntrySnapshot:
    """
    Copy what a write can change.

    Returns:
        The options, and each subentry's type, title, data and unique id by id.

    """
    return (
        dict(entry.options),
        {
            subentry_id: (sub.subentry_type, sub.title, dict(sub.data), sub.unique_id)
            for subentry_id, sub in entry.subentries.items()
        },
    )


def restore_entry(hass: HomeAssistant, entry: ConfigEntry, before: EntrySnapshot) -> None:
    """Put the subentries and the options back as a snapshot has them."""
    restore_subentries(hass, entry, before[1])
    if dict(entry.options) != before[0]:
        hass.config_entries.async_update_entry(entry, options=before[0])


def apply_site_writes(hass: HomeAssistant, entry: ConfigEntry, writes: SiteWrites) -> None:
    """
    Write planned changes, all or nothing.

    The order is adds, updates, options, removals: a removal comes last because nothing can undo it cheaply and the
    listener fixes members of a removed group from what is stored by then. When a write fails, everything is put back
    and the error is raised again.

    Raises:
        ValueError: an id to update or remove is not stored, or an id to add already is; nothing was written.

    """
    for subentry_id in (*writes.updated, *writes.removed):
        if subentry_id not in entry.subentries:
            msg = f"Unknown subentry {subentry_id}"
            raise ValueError(msg)
    for subentry_id in writes.added:
        if subentry_id in entry.subentries:
            msg = f"Subentry {subentry_id} exists"
            raise ValueError(msg)

    manager = hass.config_entries
    before = snapshot_entry(entry)
    try:
        for subentry_id, (subentry_type, title, data, unique_id) in writes.added.items():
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
        for subentry_id, (title, data) in writes.updated.items():
            manager.async_update_subentry(entry, entry.subentries[subentry_id], title=title, data=data)
        if writes.options is not None:
            manager.async_update_entry(entry, options=writes.options)
        for subentry_id in writes.removed:
            manager.async_remove_subentry(entry, subentry_id)
    except Exception:
        restore_entry(hass, entry, before)
        raise
