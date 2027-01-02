"""Pure checks of a whole staged site against its final state; no Home Assistant, no flow."""

from collections.abc import Callable, Collection, Iterable, Mapping
from dataclasses import dataclass
from typing import Any

from .limits import GROUP_LIMITS, SOURCE_BAND_KEYS, SOURCE_LIMITS, TIER_LIMITS, band_limit, check_limits, limit_payload
from .load import check_load
from .options import check_options
from .source import (
    BATTERY,
    EXTERNAL_KINDS,
    IsNumeric,
    SourceInvalid,
    check_name,
    check_source,
    stores_line_rule,
    validate_group,
)
from .tier import build_tier, tier_form

OPTIONS_ID = "options"
INVALID_ITEM = "invalid_format"

type SiteErrors = dict[str, dict[str, str]]
type ErrorLimits = dict[str, dict[str, dict[str, float | str]]]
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


def member_ids(group: Mapping[str, Any]) -> list[str]:
    """
    Read the source ids a group lists, ignoring anything that is not a list of strings.

    Returns:
        The member ids, in order.

    """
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
        for source_id in member_ids(group):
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
    if isinstance(group, Mapping) and source_id in member_ids(group):
        return group_id
    return None


def taken_members(groups: Items, *, skip: str | None = None) -> set[str]:
    """
    Collect the sources that groups other than ``skip`` list.

    Returns:
        The source ids.

    """
    return {member for group_id, group in _items(groups) if group_id != skip for member in member_ids(group)}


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


_MALFORMED = (KeyError, TypeError, ValueError, AttributeError, OverflowError)


def _strings(value: Any) -> bool:
    return isinstance(value, list | tuple) and all(isinstance(item, str) for item in value)


def _is_malformed(item: Any, *, strings: str | None = None, mappings: str | None = None) -> bool:
    """
    Tell whether an item has a shape no check could read.

    Returns:
        True for a non-mapping, a name that is not a string, a ``strings`` field that is present and not a list of
        strings, or a ``mappings`` field that is present and not a list of mappings.

    """
    if not isinstance(item, Mapping):
        return True
    if item.get("name") is not None and not isinstance(item["name"], str):
        return True
    if strings is not None and strings in item and not _strings(item[strings]):
        return True
    return (
        mappings is not None
        and mappings in item
        and not (
            isinstance(item[mappings], list | tuple) and all(isinstance(entry, Mapping) for entry in item[mappings])
        )
    )


def _check(
    errors: SiteErrors, item_id: str, check: Callable[[], object], error_limits: ErrorLimits | None = None
) -> None:
    """Run one item's check and record the first error it raises; an item the check cannot read is malformed."""
    try:
        check()
    except SourceInvalid as error:
        fields = errors.setdefault(item_id, {})
        if error.field not in fields:
            fields[error.field] = error.key
            if error_limits is not None and error.limit is not None:
                error_limits.setdefault(item_id, {})[error.field] = limit_payload(error.limit)
    except _MALFORMED:
        errors[item_id] = {"base": INVALID_ITEM}


_POWER_UNITS = frozenset({"W", "kW", "MW"})


def _check_limit_sensor(source: Mapping[str, Any], attributes_of: Callable[[str], Mapping[str, Any]]) -> None:
    """
    Check the battery's inverter limit sensor reports power; a sensor that does not exist yet is left to the repair.

    Raises:
        SourceInvalid: ``not_power_sensor`` on ``battery.inverter_limit_entity``.

    """
    battery = source.get("battery")
    entity_id = battery.get("inverter_limit_entity") if isinstance(battery, Mapping) else None
    if not isinstance(entity_id, str) or not entity_id:
        return
    attributes = attributes_of(entity_id)
    if attributes and attributes.get("unit_of_measurement") not in _POWER_UNITS:
        raise SourceInvalid("not_power_sensor", "battery.inverter_limit_entity")


def _check_options(errors: SiteErrors, options: Mapping[str, Any], error_limits: ErrorLimits | None) -> None:
    """Record the options' errors under ``OPTIONS_ID``; options that cannot be read are an invalid item."""
    limits: dict[str, dict[str, float | str]] = {}
    try:
        found = check_options(options, limits)
    except _MALFORMED:
        errors[OPTIONS_ID] = {"base": INVALID_ITEM}
        return
    if found:
        errors[OPTIONS_ID] = found
        if error_limits is not None and limits:
            error_limits[OPTIONS_ID] = limits


def limits_of_errors(errors: SiteErrors, limits: ErrorLimits) -> ErrorLimits:
    """
    Keep the limits whose error is still ``out_of_range``.

    Returns:
        A new mapping; an item whose error was replaced, or a field with another code, has no entry.

    """
    kept: ErrorLimits = {}
    for item_id, fields in limits.items():
        for field, limit in fields.items():
            if errors.get(item_id, {}).get(field) == "out_of_range":
                kept.setdefault(item_id, {})[field] = limit
    return kept


def _shaped(items: Items, errors: SiteErrors, **fields: str) -> Iterable[tuple[str, Mapping[str, Any]]]:
    """Yield the items that can be read; the others get ``INVALID_ITEM`` in ``errors``."""
    for item_id, item in items.items():
        if _is_malformed(item, **fields):
            errors[item_id] = {"base": INVALID_ITEM}
        else:
            yield item_id, item


def check_site(
    site: SiteDraft,
    *,
    is_numeric: IsNumeric,
    foreign_load_entities: Collection[str] = (),
    attributes_of: Callable[[str], Mapping[str, Any]] = lambda _entity_id: {},
    error_limits: ErrorLimits | None = None,
) -> SiteErrors:
    """
    Check a whole staged site against its final state.

    An item that cannot be read at all gets ``{"base": INVALID_ITEM}`` and no other error. ``attributes_of`` gives the
    attributes of a load's target entity, which bound a numeric action's value. ``error_limits``, when given, is filled
    in place with the limit each recorded ``out_of_range`` error broke, by item id and field.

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

    band_limits = {key: band_limit(unit) for key in ("shed_below", "restore_above")} if battery is not None else {}

    _check_options(errors, site.options, error_limits)
    for source_id, source in _shaped(sources, errors, mappings="evidence"):
        _check(
            errors,
            source_id,
            lambda s=source, i=source_id: (
                check_source(s, grouped=i in grouped, is_numeric=is_numeric),
                check_limits(s, SOURCE_LIMITS),
                check_limits(s, {key: band_limit(unit) for key in SOURCE_BAND_KEYS}),
                _check_limit_sensor(s, attributes_of),
            ),
            error_limits,
        )
    for source_id in batteries[1:]:
        if errors.get(source_id, {}).get("base") != INVALID_ITEM:
            errors.setdefault(source_id, {}).setdefault("base", "battery_exists")

    for group_id, group in _shaped(site.groups, errors, strings="members"):
        _check(
            errors,
            group_id,
            lambda g=group, i=group_id: (
                check_name(g.get("name")),
                validate_group(
                    {**g, "members": existing_members(member_ids(g), sources)},
                    is_numeric=lambda entity_id, g=g: (
                        not stores_line_rule(g.get("input_present") or {}) and is_numeric(entity_id) is True
                    ),
                    taken=taken_members(site.groups, skip=i),
                ),
                check_limits(g, GROUP_LIMITS),
            ),
            error_limits,
        )

    for tier_id, tier in _shaped(site.tiers, errors, strings="allowed_sources"):
        taken_levels = [
            other["level"]
            for other_id, other in _items(site.tiers)
            if other_id != tier_id and isinstance(other.get("level"), int) and not isinstance(other["level"], bool)
        ]
        _check(
            errors,
            tier_id,
            lambda t=tier, levels=taken_levels: (
                check_name(t.get("name")),
                build_tier(
                    tier_form(t),
                    taken_levels=levels,
                    allowed_choices=choices,
                    has_battery=battery is not None,
                    has_solar=has_solar,
                    band_unit=unit,
                ),
                check_limits(t, TIER_LIMITS),
                check_limits(t, band_limits),
            ),
            error_limits,
        )

    for load_id, load in _shaped(site.loads, errors):
        _check(
            errors,
            load_id,
            lambda v=load, i=load_id: (
                check_name(v.get("name")),
                check_load(
                    v,
                    tier_ids=set(site.tiers),
                    used_entities=load_entities(site.loads, skip=i) | set(foreign_load_entities),
                    attributes=attributes_of(v["entity_id"]),
                ),
            ),
            error_limits,
        )
    return errors
