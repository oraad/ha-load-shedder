"""Saving a site: the revision a client edits against, and the write of a staged site."""

from hashlib import sha256
import json

from homeassistant.config_entries import ConfigEntry

__all__ = ["REVISION_EXCLUDED", "revision_of"]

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
