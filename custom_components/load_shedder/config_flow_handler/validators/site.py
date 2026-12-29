"""Pure checks of a whole staged site against its final state; no Home Assistant, no flow."""

from collections.abc import Collection, Iterable, Mapping
from dataclasses import dataclass
from typing import Any

from .load import check_load
from .source import IsNumeric, SourceInvalid, check_name, check_source, validate_group
from .tier import BATTERY, EXTERNAL_KINDS, build_tier, tier_form

OPTIONS_ID = "options"
INVALID_ITEM = "invalid_format"

type SiteErrors = dict[str, dict[str, str]]
type Items = Mapping[str, Any]


@dataclass(frozen=True, slots=True)
class SiteDraft:
    """A site as stored: the options and each kind of subentry's data by subentry id."""

    options: Mapping[str, Any]
    sources: Items
    groups: Items
    tiers: Items
    loads: Items


def _items(mapping: Mapping[str, Any]) -> Iterable[tuple[str, Mapping[str, Any]]]:
    """Yield the items that are mappings."""
    return ((key, item) for key, item in mapping.items() if isinstance(item, Mapping))


def _member_ids(group: Mapping[str, Any]) -> list[str]:
    members = group.get("members", ())
    if not isinstance(members, list | tuple):
        return []
    return [member for member in members if isinstance(member, str)]


def membership(groups: Items) -> dict[str, str]:
    """
    Map each source to the first group that lists it.

    Returns:
        Group id by source id.

    """
    result: dict[str, str] = {}
    for group_id, group in _items(groups):
        for source_id in _member_ids(group):
            result.setdefault(source_id, group_id)
    return result


def live_group_id(source_id: str, data: Mapping[str, Any], groups: Items) -> str | None:
    """
    Read the group a source is linked to, when that group still lists it.

    Returns:
        The group id, or None.

    """
    group_id = data.get("group_id")
    group = groups.get(group_id) if isinstance(group_id, str) else None
    if isinstance(group, Mapping) and source_id in _member_ids(group):
        return group_id
    return None


def taken_members(groups: Items, *, skip: str | None = None) -> set[str]:
    """
    Collect the sources that groups other than ``skip`` list.

    Returns:
        The source ids.

    """
    return {member for group_id, group in _items(groups) if group_id != skip for member in _member_ids(group)}


def existing_members(member_ids: Iterable[Any], sources: Items) -> list[str]:
    """
    Keep the ids that are grid or generator sources.

    Returns:
        The ids, in order.

    """
    return [
        member
        for member in member_ids
        if isinstance(member, str)
        and isinstance(source := sources.get(member), Mapping)
        and source.get("kind") in EXTERNAL_KINDS
    ]


def load_entities(loads: Items, *, skip: str | None = None) -> set[str]:
    """
    Collect the entities that loads other than ``skip`` manage.

    Returns:
        The entity ids.

    """
    return {
        load["entity_id"]
        for load_id, load in _items(loads)
        if load_id != skip and isinstance(load.get("entity_id"), str)
    }


def battery_ids(sources: Items) -> list[str]:
    """
    List the battery sources.

    Returns:
        Their ids, in order.

    """
    return [source_id for source_id, source in _items(sources) if source.get("kind") == BATTERY]


def voltage_only(battery: Mapping[str, Any]) -> bool:
    """Tell whether a battery reports voltage and no state of charge."""
    return bool(battery.get("voltage_entity")) and not battery.get("soc_entity")


def band_unit(battery: Mapping[str, Any]) -> str:
    """
    Name the unit of the battery band.

    Returns:
        ``%`` with a state of charge sensor, otherwise ``V``.

    """
    return "%" if battery.get("soc_entity") else "V"


def _fail(errors: SiteErrors, item_id: str, error: SourceInvalid) -> None:
    errors.setdefault(item_id, {}).setdefault(error.field, error.key)


def check_site(site: SiteDraft, *, is_numeric: IsNumeric, foreign_load_entities: Collection[str] = ()) -> SiteErrors:
    """
    Check a whole staged site against its final state.

    Returns:
        The first error key of each item that has one, by item id and field; ``{}`` when the site is valid.

    """
    errors: SiteErrors = {}
    sources = site.sources
    grouped = membership(site.groups)
    batteries = battery_ids(sources)
    battery = sources[batteries[0]] if batteries else None
    battery_data = battery.get("battery") if battery is not None else None
    unit = band_unit(battery_data if isinstance(battery_data, Mapping) else {}) if battery is not None else "%"
    choices = [*existing_members(sources, sources), *([BATTERY] if battery is not None else [])]
    has_solar = any(source.get("kind") == "solar" for _, source in _items(sources))

    for source_id, source in _items(sources):
        try:
            check_source(source, grouped=source_id in grouped)
        except SourceInvalid as error:
            _fail(errors, source_id, error)
    for source_id in batteries[1:]:
        errors.setdefault(source_id, {}).setdefault("base", "battery_exists")

    for group_id, group in _items(site.groups):
        try:
            check_name(group.get("name"))
            validate_group(
                {**group, "members": existing_members(_member_ids(group), sources)},
                is_numeric=lambda entity_id: is_numeric(entity_id) is True,
                taken=taken_members(site.groups, skip=group_id),
            )
        except SourceInvalid as error:
            _fail(errors, group_id, error)

    for tier_id, tier in _items(site.tiers):
        taken_levels = [
            other["level"]
            for other_id, other in _items(site.tiers)
            if other_id != tier_id and isinstance(other.get("level"), int) and not isinstance(other["level"], bool)
        ]
        try:
            build_tier(
                tier_form(tier),
                taken_levels=taken_levels,
                allowed_choices=choices,
                has_battery=battery is not None,
                has_solar=has_solar,
                band_unit=unit,
            )
        except SourceInvalid as error:
            _fail(errors, tier_id, error)

    for load_id, load in _items(site.loads):
        try:
            check_name(load.get("name"))
            check_load(
                load,
                tier_ids=set(site.tiers),
                used_entities=load_entities(site.loads, skip=load_id) | set(foreign_load_entities),
            )
        except SourceInvalid as error:
            _fail(errors, load_id, error)
    return errors
