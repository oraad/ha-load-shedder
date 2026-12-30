"""
Read an exported configuration document for import.

``read_document`` never raises: a hand-edited or truncated file gives blockers, and item contents are left to
``check_site``.
"""

from collections.abc import Mapping
from dataclasses import dataclass
from typing import Any, TypeGuard

from custom_components.load_shedder.utils.admin_feed import EXPORT_FORMAT, EXPORT_VERSION

from .config_flow import LoadShedderConfigFlowHandler
from .site_save import REVISION_EXCLUDED
from .staging import KINDS
from .validators.edit_rule import changed_keys
from .validators.site import OPTIONS_ID, SiteDraft

__all__ = ["Blocker", "ImportedSite", "import_diff", "read_document", "referenced_entities"]

type Blocker = dict[str, Any]

_ENTITY_KEY = "entity_id"
_ENTITY_SUFFIX = "_entity"
_ENTITIES_SUFFIX = "_entities"


@dataclass(frozen=True, slots=True)
class ImportedSite:
    """The site an import document describes, with the subentry type and unique id of each item."""

    site: SiteDraft
    types: Mapping[str, str]
    unique_ids: Mapping[str, str | None]


def _invalid(*ids: str) -> Blocker:
    """Build an ``invalid_format`` blocker, naming the items it is about when there are any."""
    return {"code": "invalid_format", "ids": sorted(ids)} if ids else {"code": "invalid_format"}


def _unsupported_version(entry: Mapping[str, Any], document: Mapping[str, Any]) -> bool:
    """Tell whether the file's format version, or the stored-data version it was exported with, is not ours."""
    return (
        document.get("version") != EXPORT_VERSION
        or entry.get("version") != LoadShedderConfigFlowHandler.VERSION
        or entry.get("minor_version") != LoadShedderConfigFlowHandler.MINOR_VERSION
    )


def _text_keyed(value: Any) -> TypeGuard[Mapping[str, Any]]:
    """Tell whether a value is a mapping with only string keys, which later sorting and diffing rely on."""
    return isinstance(value, Mapping) and all(isinstance(key, str) for key in value)


def _read_items(raw: Any) -> tuple[dict[str, Any], dict[str, str], dict[str, str | None], list[Blocker]]:
    """
    Read the ``subentries`` list.

    Returns:
        The data, subentry types and unique ids by id, and the blockers (an empty list when the list is sound).

    """
    if not isinstance(raw, list):
        return {}, {}, {}, [_invalid()]
    data: dict[str, Any] = {}
    types: dict[str, str] = {}
    unique_ids: dict[str, str | None] = {}
    bad_ids: set[str] = set()
    first_with_unique_id: dict[str, str] = {}
    anonymous = False
    for item in raw:
        item_id = item.get("subentry_id") if isinstance(item, Mapping) else None
        if not isinstance(item_id, str) or not item_id:
            anonymous = True
            continue
        unique_id = item.get("unique_id")
        if (
            item_id == OPTIONS_ID
            or item_id in data
            or item_id in bad_ids
            or not isinstance(item.get("subentry_type"), str)
            or item["subentry_type"] not in KINDS
            or not _text_keyed(item.get("data"))
            or not (unique_id is None or isinstance(unique_id, str))
        ):
            bad_ids.add(item_id)
            continue
        if isinstance(unique_id, str) and (first := first_with_unique_id.setdefault(unique_id, item_id)) != item_id:
            bad_ids.update((first, item_id))
            continue
        data[item_id] = item["data"]
        types[item_id] = item["subentry_type"]
        unique_ids[item_id] = unique_id
    blockers = [_invalid()] if anonymous else []
    if bad_ids:
        blockers.append(_invalid(*bad_ids))
    return data, types, unique_ids, blockers


def read_document(document: Any, *, current_options: Mapping[str, Any]) -> tuple[ImportedSite | None, list[Blocker]]:
    """
    Read an exported document into a site without judging the contents of its items.

    The options are the file's, except that ``monitor_only`` is the current one (removed when the site has none).

    Returns:
        The imported site, or None with the blockers that stop the import.

    """
    if not isinstance(document, Mapping):
        return None, [_invalid()]
    if document.get("format") != EXPORT_FORMAT:
        return None, [{"code": "unsupported_format"}]
    entry = document.get("entry")
    if not isinstance(entry, Mapping):
        return None, [_invalid()]
    if _unsupported_version(entry, document):
        return None, [{"code": "unsupported_version"}]

    blockers: list[Blocker] = []
    file_options = entry.get("options")
    if not _text_keyed(file_options):
        blockers.append(_invalid())
    data, types, unique_ids, item_blockers = _read_items(document.get("subentries"))
    blockers.extend(item_blockers)
    if blockers or not isinstance(file_options, Mapping):
        return None, blockers

    options = {key: value for key, value in file_options.items() if key not in REVISION_EXCLUDED}
    for key in REVISION_EXCLUDED:
        if key in current_options:
            options[key] = current_options[key]
    fields = {
        field: {item_id: data[item_id] for item_id, kind in types.items() if KINDS[kind] == field}
        for field in KINDS.values()
    }
    site = SiteDraft(options=options, **fields)
    return ImportedSite(site=site, types=types, unique_ids=unique_ids), []


def _collect(value: Any, found: set[str]) -> None:
    """Add the entity ids under a value, at any depth."""
    if isinstance(value, Mapping):
        for key, inner in value.items():
            if isinstance(key, str) and isinstance(inner, str) and (key == _ENTITY_KEY or key.endswith(_ENTITY_SUFFIX)):
                found.add(inner)
            elif isinstance(key, str) and isinstance(inner, list | tuple) and key.endswith(_ENTITIES_SUFFIX):
                found.update(entity for entity in inner if isinstance(entity, str))
            else:
                _collect(inner, found)
    elif isinstance(value, list | tuple):
        for inner in value:
            _collect(inner, found)


def referenced_entities(site: SiteDraft) -> set[str]:
    """
    Collect every entity id a site refers to.

    A string under ``entity_id`` or a key ending in ``_entity``, and each string in a list under a key ending in
    ``_entities``, at any depth of the options and the items.

    Returns:
        The entity ids.

    """
    found: set[str] = set()
    for part in (site.options, site.sources, site.groups, site.tiers, site.loads):
        _collect(part, found)
    return found


def _title(data: Any, fallback: str) -> str:
    """Name an item by its ``name``, or by ``fallback`` when it has none."""
    name = data.get("name") if isinstance(data, Mapping) else None
    return name if isinstance(name, str) and name else fallback


def import_diff(
    stored: SiteDraft, stored_types: Mapping[str, str], titles: Mapping[str, str], imported: ImportedSite
) -> dict[str, Any]:
    """
    Describe what importing would change.

    Returns:
        ``added``, ``changed`` and ``removed`` items (id, type, title; ``changed`` also the sorted changed keys) in id
        order, and ``options``: the sorted option keys that differ, ``monitor_only`` aside.

    """
    stored_items = {
        item_id: item
        for item_type, field in KINDS.items()
        for item_id, item in getattr(stored, field).items()
        if stored_types.get(item_id) == item_type
    }
    imported_items = {
        item_id: item
        for kind, field in KINDS.items()
        for item_id, item in getattr(imported.site, field).items()
        if imported.types.get(item_id) == kind
    }
    added: list[dict[str, Any]] = []
    changed: list[dict[str, Any]] = []
    for item_id in sorted(imported_items):
        item = imported_items[item_id]
        title = _title(item, item_id)
        if item_id not in stored_items:
            added.append({"id": item_id, "type": imported.types[item_id], "title": title})
        elif keys := changed_keys(stored_items[item_id], item):
            changed.append({"id": item_id, "type": imported.types[item_id], "title": title, "keys": sorted(keys)})
    removed = [
        {"id": item_id, "type": stored_types[item_id], "title": titles.get(item_id, item_id)}
        for item_id in sorted(stored_items.keys() - imported_items.keys())
    ]
    options = sorted(changed_keys(stored.options, imported.site.options) - set(REVISION_EXCLUDED))
    return {"added": added, "changed": changed, "removed": removed, "options": options}
