"""The whole-site checker: a staged site is checked against its final state, and the cross-item rules."""

from collections.abc import Mapping
from copy import deepcopy
import math
from typing import Any

import pytest
from pytest_homeassistant.common import MockConfigEntry

from custom_components.load_shedder.config_flow_handler.live import numeric_or_unknown
from custom_components.load_shedder.config_flow_handler.site import other_sites_load_entities, site_draft_of
from custom_components.load_shedder.config_flow_handler.validators.limits import OPTION_LIMITS, limit_payload
from custom_components.load_shedder.config_flow_handler.validators.load import next_order_in
from custom_components.load_shedder.config_flow_handler.validators.options import build_options, check_options, minutes
from custom_components.load_shedder.config_flow_handler.validators.site import (
    SiteDraft,
    _check,
    band_unit,
    battery_ids,
    check_site,
    existing_members,
    limits_of_errors,
    live_group_id,
    load_entities,
    membership,
    taken_members,
    voltage_only,
)
from custom_components.load_shedder.config_flow_handler.validators.source import (
    SourceInvalid,
    check_min_v,
    check_name,
    check_output,
)
from custom_components.load_shedder.const import DOMAIN
from custom_components.load_shedder.data import parse_entry
from homeassistant.config_entries import ConfigSubentryData
from homeassistant.core import HomeAssistant


def _numeric(entity_id: str) -> bool | None:
    return entity_id.startswith("sensor.")


def _load(entity: str, tier: str, rated: int, action: dict[str, Any], surge: float = 1.0) -> dict[str, Any]:
    return {
        "name": entity,
        "entity_id": entity,
        "tier_id": tier,
        "order": 1,
        "action": action,
        "rated_w": rated,
        "surge_factor": surge,
        "min_on_s": 0,
        "min_off_s": 0,
    }


def _base() -> SiteDraft:
    return SiteDraft(
        options={},
        sources={
            "grid1": {
                "kind": "grid",
                "name": "Grid",
                "flow": {"entity_id": "sensor.grid_w", "role": "flow", "threshold": 5},
            },
            "gen1": {
                "kind": "generator",
                "name": "Gen",
                "evidence": [{"entity_id": "binary_sensor.gen_live", "role": "line_live", "on_states": ["on"]}],
            },
            "bat1": {"kind": "battery", "name": "Battery", "battery": {"soc_entity": "sensor.soc"}},
        },
        groups={},
        tiers={
            "t1": {"name": "T1", "level": 1, "allowed_sources": ["grid1", "gen1"]},
            "t2": {
                "name": "T2",
                "level": 2,
                "allowed_sources": ["grid1", "battery"],
                "shed_below": 35,
                "restore_above": 50,
            },
        },
        loads={
            "l1": _load("switch.a", "t1", 500, {"kind": "turn_off"}),
            "l2": _load("climate.b", "t2", 1500, {"kind": "set_preset", "value": "eco"}),
        },
    )


def _with(site: SiteDraft | None = None, **changes: Mapping[str, Any]) -> SiteDraft:
    base = site or _base()
    fields = {
        "options": base.options,
        "sources": base.sources,
        "groups": base.groups,
        "tiers": base.tiers,
        "loads": base.loads,
    }
    return SiteDraft(**{**fields, **deepcopy(changes)})


def _without(mapping: Mapping[str, Any], *ids: str) -> dict[str, Any]:
    return {key: value for key, value in mapping.items() if key not in ids}


def _group(members: list[str], **extra: Any) -> dict[str, Any]:
    return {
        "name": "G",
        "members": members,
        "mode": "manual",
        "input_present": {"entity_id": "binary_sensor.in", "role": "line_live"},
    } | extra


def test_valid_site_has_no_errors() -> None:
    """The base site is valid."""
    assert check_site(_base(), is_numeric=_numeric) == {}


def test_tier_removed_with_its_loads_is_fine() -> None:
    """A tier removed together with its loads leaves nothing dangling."""
    site = _base()
    staged = _with(site, tiers=_without(site.tiers, "t2"), loads=_without(site.loads, "l2"))
    assert check_site(staged, is_numeric=_numeric) == {}


def test_tier_removed_without_its_loads() -> None:
    """A load on a removed tier is flagged."""
    site = _base()
    staged = _with(site, tiers=_without(site.tiers, "t2"))
    assert check_site(staged, is_numeric=_numeric) == {"l2": {"tier_id": "tier_missing"}}


def test_level_swap_is_fine() -> None:
    """Two tiers that swap levels are valid as a whole."""
    site = _base()
    tiers = {"t1": {**site.tiers["t1"], "level": 2}, "t2": {**site.tiers["t2"], "level": 1}}
    assert check_site(_with(site, tiers=tiers), is_numeric=_numeric) == {}


def test_level_used_twice_flags_both() -> None:
    """Both tiers that share a level are flagged."""
    site = _base()
    tiers = {**site.tiers, "t2": {**site.tiers["t2"], "level": 1}}
    assert check_site(_with(site, tiers=tiers), is_numeric=_numeric) == {
        "t1": {"level": "level_in_use"},
        "t2": {"level": "level_in_use"},
    }


def test_load_entity_twice_flags_both() -> None:
    """Both loads that manage one entity are flagged."""
    site = _base()
    loads = {**site.loads, "l2": _load("switch.a", "t2", 1500, {"kind": "turn_off"})}
    assert check_site(_with(site, loads=loads), is_numeric=_numeric) == {
        "l1": {"entity_id": "entity_in_use"},
        "l2": {"entity_id": "entity_in_use"},
    }


def test_load_entity_of_another_site() -> None:
    """A load whose entity another site manages is flagged."""
    result = check_site(_base(), is_numeric=_numeric, foreign_load_entities={"switch.a"})
    assert result == {"l1": {"entity_id": "entity_in_use"}}


def test_tier_with_only_removed_sources() -> None:
    """A tier whose allowed sources are all gone is flagged; ghosts beside live ids are tolerated."""
    site = _base()
    only = {**site.tiers, "t1": {**site.tiers["t1"], "allowed_sources": ["gone"]}}
    assert check_site(_with(site, tiers=only), is_numeric=_numeric) == {
        "t1": {"allowed_sources": "allowed_sources_required"}
    }
    ghost = {**site.tiers, "t1": {**site.tiers["t1"], "allowed_sources": ["grid1", "gone"]}}
    assert check_site(_with(site, tiers=ghost), is_numeric=_numeric) == {}


def test_group_needs_two_existing_members() -> None:
    """A group left with one existing member is flagged."""
    groups = {"g1": _group(["grid1", "gone"])}
    assert check_site(_with(groups=groups), is_numeric=_numeric) == {"g1": {"members": "members_required"}}


def test_member_in_two_groups_flags_both() -> None:
    """Both groups that list one source are flagged."""
    groups = {"g1": _group(["grid1", "gen1"]), "g2": _group(["grid1", "gen1"])}
    assert check_site(_with(groups=groups), is_numeric=_numeric) == {
        "g1": {"members": "member_in_other_group"},
        "g2": {"members": "member_in_other_group"},
    }


def test_preferred_must_be_an_existing_member() -> None:
    """An ATS group needs a preferred source that is a member."""
    groups = {"g1": _group(["grid1", "gen1"], mode="ats", preferred="gone")}
    assert check_site(_with(groups=groups), is_numeric=_numeric) == {"g1": {"preferred": "preferred_required"}}


def test_source_moves_between_groups() -> None:
    """A source that leaves one group for another is valid as a whole."""
    site = _base()
    plain = {"kind": "generator", "name": "G"}
    sources = {**site.sources, "gen2": plain, "gen3": plain}
    groups = {"g1": _group(["grid1", "gen1"]), "g2": _group(["gen2", "gen3"])}
    assert check_site(_with(site, sources=sources, groups=groups), is_numeric=_numeric) == {}


def test_ungrouped_source_needs_evidence() -> None:
    """A grid or generator that no group lists needs evidence of its own."""
    site = _base()
    bare = {**site.sources, "gen1": {"kind": "generator", "name": "Gen"}}
    assert check_site(_with(site, sources=bare), is_numeric=_numeric) == {"gen1": {"sensors": "evidence_required"}}
    grouped = _with(site, sources=bare, groups={"g1": _group(["grid1", "gen1"])})
    assert check_site(grouped, is_numeric=_numeric) == {}
    linked = {**bare, "gen1": {**bare["gen1"], "group_id": "g1"}}
    stale = _with(site, sources=linked, groups={"g1": _group(["grid1", "gen2"])})
    assert check_site(stale, is_numeric=_numeric)["gen1"] == {"sensors": "evidence_required"}


def test_second_battery_refused() -> None:
    """Every battery after the first is flagged."""
    site = _base()
    sources = {**site.sources, "bat2": deepcopy(site.sources["bat1"])}
    assert check_site(_with(site, sources=sources), is_numeric=_numeric) == {"bat2": {"base": "battery_exists"}}


def test_band_errors_reach_the_tier() -> None:
    """The tier's own band rules run on the final state."""
    site = _base()
    tiers = {**site.tiers, "t2": {**site.tiers["t2"], "shed_below": 50, "restore_above": 35}}
    assert check_site(_with(site, tiers=tiers), is_numeric=_numeric) == {"t2": {"restore_above": "band_hysteresis"}}


def test_blank_names_refused() -> None:
    """A blank name is refused on sources, tiers, loads and groups."""
    site = _base()
    sources = {**site.sources, "grid1": {**site.sources["grid1"], "name": " "}}
    tiers = {**site.tiers, "t1": {**site.tiers["t1"], "name": " "}}
    loads = {**site.loads, "l1": {**site.loads["l1"], "name": " "}}
    groups = {"g1": _group(["grid1", "gen1"], name="")}
    staged = _with(site, sources=sources, tiers=tiers, loads=loads, groups=groups)
    assert check_site(staged, is_numeric=_numeric) == {
        "grid1": {"name": "name_required"},
        "t1": {"name": "name_required"},
        "l1": {"name": "name_required"},
        "g1": {"name": "name_required"},
    }


def test_unknown_input_sensor_not_flagged() -> None:
    """A group input sensor without a state raises no threshold error."""
    groups = {"g1": _group(["grid1", "gen1"], input_present={"entity_id": "sensor.in_v", "role": "line_live"})}
    assert check_site(_with(groups=groups), is_numeric=lambda _entity: None) == {}


def test_membership_first_group_wins() -> None:
    """A source listed twice belongs to the first group."""
    groups = {"g1": {"members": ["a", "b"]}, "g2": {"members": ["b", "c"]}}
    assert membership(groups) == {"a": "g1", "b": "g1", "c": "g2"}


def test_live_group_id() -> None:
    """The group id counts only while that group lists the source."""
    groups = {"g1": {"members": ["a"]}}
    assert live_group_id("a", {"group_id": "g1"}, groups) == "g1"
    assert live_group_id("b", {"group_id": "g1"}, groups) is None
    assert live_group_id("a", {"group_id": "gone"}, groups) is None
    assert live_group_id("a", {}, groups) is None


def test_taken_members_and_load_entities() -> None:
    """Both aggregates can skip one item."""
    assert taken_members({"g1": {"members": ["a"]}, "g2": {"members": ["b"]}}, skip="g1") == {"b"}
    loads = {"l1": {"entity_id": "switch.a"}, "l2": {"entity_id": "switch.b"}}
    assert load_entities(loads, skip="l1") == {"switch.b"}


def test_existing_members() -> None:
    """Only grid and generator sources count as members."""
    sources = {"g": {"kind": "grid"}, "n": {"kind": "generator"}, "b": {"kind": "battery"}}
    assert existing_members(["n", "gone", "b", "g"], sources) == ["n", "g"]


def test_battery_ids() -> None:
    """Battery ids come in order."""
    sources = {"x": {"kind": "battery"}, "g": {"kind": "grid"}, "y": {"kind": "battery"}}
    assert battery_ids(sources) == ["x", "y"]


def test_band_unit_and_voltage_only() -> None:
    """The battery's unit follows which sensor it has."""
    assert (band_unit({"soc_entity": "s"}), voltage_only({"soc_entity": "s"})) == ("%", False)
    assert (band_unit({"voltage_entity": "v"}), voltage_only({"voltage_entity": "v"})) == ("V", True)
    both = {"soc_entity": "s", "voltage_entity": "v"}
    assert (band_unit(both), voltage_only(both)) == ("%", False)
    assert (band_unit({}), voltage_only({})) == ("V", False)


def test_aggregates_skip_malformed_items() -> None:
    """A malformed item changes no neighbour's result."""
    groups: dict[str, Any] = {"g1": None, "g2": {"members": "ab"}, "g3": {"members": ["a", 5]}}
    assert membership(groups) == {"a": "g3"}
    assert taken_members(groups) == {"a"}
    assert load_entities({"l1": None, "l2": {"entity_id": 5}, "l3": {"entity_id": "switch.c"}}) == {"switch.c"}
    assert battery_ids({"x": None, "y": {"kind": "battery"}}) == ["y"]


def test_check_name() -> None:
    """A name is stripped; blank is refused with the field."""
    assert check_name(" Pump ") == "Pump"
    for blank in (None, "", " "):
        with pytest.raises(SourceInvalid) as caught:
            check_name(blank)
        assert (caught.value.key, caught.value.field) == ("name_required", "name")
    with pytest.raises(SourceInvalid) as caught:
        check_name("", "site")
    assert caught.value.field == "site"


def _subentry(kind: str, sid: str, data: Mapping[str, Any]) -> ConfigSubentryData:
    return ConfigSubentryData(data=dict(data), subentry_id=sid, subentry_type=kind, title=sid, unique_id=None)


def test_membership_agrees_with_parse_entry() -> None:
    """The pure membership gives what the parser gives."""
    sources = {sid: {"kind": "grid", "name": sid} for sid in "abc"}
    groups = {
        "g1": {"name": "g1", "members": ["a", "b"], "input_present": {"entity_id": "sensor.i", "role": "line_live"}},
        "g2": {"name": "g2", "members": ["b", "c"], "input_present": {"entity_id": "sensor.i", "role": "line_live"}},
    }
    entry = MockConfigEntry(
        domain=DOMAIN,
        subentries_data=[
            *(_subentry("source", sid, data) for sid, data in sources.items()),
            *(_subentry("input_group", gid, data) for gid, data in groups.items()),
        ],
    )
    parsed = {sid: s.group_id for sid, s in parse_entry(entry).sources.items() if s.group_id}
    assert parsed == membership(groups)


def _entry_with(load_entity: str, **kwargs: Any) -> MockConfigEntry:
    return MockConfigEntry(
        domain=DOMAIN,
        subentries_data=[_subentry("load", "l1", _load(load_entity, "t1", 500, {"kind": "turn_off"}))],
        **kwargs,
    )


async def test_site_draft_of_entry(hass: HomeAssistant) -> None:
    """The draft holds deep copies of the entry's options and subentry data, by type."""
    site = _base()
    entry = MockConfigEntry(
        domain=DOMAIN,
        options={"margin_w": 100},
        subentries_data=[
            _subentry("source", "grid1", site.sources["grid1"]),
            _subentry("input_group", "g1", _group(["grid1", "gen1"])),
            _subentry("tier", "t1", site.tiers["t1"]),
            _subentry("load", "l1", site.loads["l1"]),
        ],
    )
    entry.add_to_hass(hass)
    draft = site_draft_of(entry)
    assert draft.options == {"margin_w": 100}
    assert draft.sources == {"grid1": site.sources["grid1"]}
    assert draft.groups == {"g1": _group(["grid1", "gen1"])}
    assert draft.tiers == {"t1": site.tiers["t1"]}
    assert draft.loads == {"l1": site.loads["l1"]}
    draft.sources["grid1"]["flow"]["threshold"] = 99
    draft.loads["l1"]["action"]["kind"] = "x"
    assert entry.subentries["grid1"].data["flow"]["threshold"] == 5
    assert entry.subentries["l1"].data["action"]["kind"] == "turn_off"


async def test_other_sites_load_entities(hass: HomeAssistant) -> None:
    """The loads of every other entry count, not this one's."""
    first = _entry_with("switch.a")
    second = _entry_with("switch.b")
    first.add_to_hass(hass)
    second.add_to_hass(hass)
    assert other_sites_load_entities(hass, first.entry_id) == {"switch.b"}


@pytest.mark.parametrize(
    ("source_id", "change", "expected"),
    [
        (
            "grid1",
            {"evidence": [{"entity_id": "sensor.in_v", "role": "line_live"}]},
            {"grid1": {"line_live": "threshold_required"}},
        ),
        (
            "grid1",
            {"evidence": [{"entity_id": "sensor.st", "role": "status", "state_map": {"a": "bogus"}}]},
            {"grid1": {"status": "invalid_state_map"}},
        ),
        (
            "grid1",
            {"cap": {"profile": "tolerant", "max_current_a": 30}},
            {"grid1": {"tolerant_over_pct": "tolerant_incomplete"}},
        ),
        (
            "gen1",
            {"generator": {"output_entity": "script.go", "output_mode": "hold"}},
            {"gen1": {"output": "hold_needs_switch"}},
        ),
        (
            "grid1",
            {"voltage": {"nominal_v": 230, "min_v": 240}},
            {"grid1": {"voltage": "min_v_above_nominal"}},
        ),
        ("bat1", {"battery": {}}, {"bat1": {"sensors": "battery_level_required"}}),
    ],
)
def test_source_item_checks(source_id: str, change: dict[str, Any], expected: dict[str, dict[str, str]]) -> None:
    """A stored source is checked the way the source flow builds it."""
    site = _base()
    source = site.sources[source_id] | change
    staged = _with(site, sources={**site.sources, source_id: source})
    assert check_site(staged, is_numeric=_numeric) == expected


def test_unknown_line_sensor_not_flagged() -> None:
    """A line sensor with no state yet raises no threshold error."""
    site = _base()
    grid = site.sources["grid1"] | {"evidence": [{"entity_id": "sensor.in_v", "role": "line_live"}]}
    staged = _with(site, sources={**site.sources, "grid1": grid})
    assert check_site(staged, is_numeric=lambda e: None if e == "sensor.in_v" else e.startswith("sensor.")) == {}


def test_malformed_items_are_reported_not_raised() -> None:
    """A malformed item gets invalid_format and changes no other item's result."""
    site = _with(_base(), groups={"g1": _group(["grid1", "gen1"])})
    loads = {**site.loads, "l1": _without(site.loads["l1"], "tier_id"), "l2": None}
    tiers = {**site.tiers, "t1": site.tiers["t1"] | {"level": "x"}}
    sources = {
        **site.sources,
        "grid1": site.sources["grid1"] | {"kind": "wind"},
        "gen1": _without(site.sources["gen1"], "evidence"),
    }
    staged = _with(site, sources=sources, tiers=tiers, loads=loads, groups={"g1": _group("grid1")})
    assert check_site(staged, is_numeric=_numeric) == {
        "l1": {"base": "invalid_format"},
        "t1": {"base": "invalid_format"},
        "grid1": {"base": "invalid_format"},
        "g1": {"base": "invalid_format"},
        "l2": {"base": "invalid_format"},
        "gen1": {"sensors": "evidence_required"},
    }


@pytest.mark.parametrize(
    ("kind", "change"),
    [
        ("loads", {"name": 5}),
        ("tiers", {"allowed_sources": "grid1"}),
        ("sources", {"evidence": {"entity_id": "x"}}),
        ("sources", {"name": 5}),
    ],
)
def test_wrong_typed_fields_are_malformed(kind: str, change: dict[str, Any]) -> None:
    """A non-string name or a field of the wrong container type makes the item malformed."""
    site = _base()
    items = getattr(site, kind)
    item_id = next(iter(items))
    staged = _with(site, **{kind: {**items, item_id: items[item_id] | change}})
    assert check_site(staged, is_numeric=_numeric) == {item_id: {"base": "invalid_format"}}


async def test_old_shapes_pass(hass: HomeAssistant) -> None:
    """Items stored by earlier versions, and sensors without a state, check clean."""
    site = _base()
    grid = site.sources["grid1"] | {"cap": {"max_current_a": 30}}
    entry = MockConfigEntry(
        domain=DOMAIN,
        subentries_data=[
            _subentry("source", "grid1", grid),
            _subentry("source", "gen1", site.sources["gen1"]),
            _subentry("source", "bat1", site.sources["bat1"]),
            _subentry("input_group", "g1", _group(["grid1", "gen1"])),
            _subentry("tier", "t1", site.tiers["t1"]),
            _subentry("tier", "t2", site.tiers["t2"]),
            _subentry("load", "l1", site.loads["l1"]),
            _subentry("load", "l2", site.loads["l2"]),
        ],
    )
    entry.add_to_hass(hass)
    assert check_site(site_draft_of(entry), is_numeric=lambda e: numeric_or_unknown(hass, e)) == {}


async def test_numeric_or_unknown(hass: HomeAssistant) -> None:
    """A sensor without a state is unknown; others are numeric by unit, state class or state."""
    assert numeric_or_unknown(hass, "sensor.none") is None
    assert numeric_or_unknown(hass, "binary_sensor.none") is False
    hass.states.async_set("sensor.v", "230", {"unit_of_measurement": "V"})
    assert numeric_or_unknown(hass, "sensor.v") is True
    hass.states.async_set("sensor.text", "grid")
    assert numeric_or_unknown(hass, "sensor.text") is False


def test_check_output_and_min_v() -> None:
    """The output and the lowest voltage have their own checks."""
    with pytest.raises(SourceInvalid) as hold:
        check_output("script.go", "hold")
    assert (hold.value.key, hold.value.field) == ("hold_needs_switch", "output")
    check_output("switch.go", "hold")
    check_output("script.go", "pulse")
    with pytest.raises(SourceInvalid) as low:
        check_min_v(230, 240)
    assert (low.value.key, low.value.field) == ("min_v_above_nominal", "voltage")
    check_min_v(230, 230)


@pytest.mark.parametrize(
    ("item", "numeric", "expected"),
    [
        ({"on_states": ["on"]}, True, {}),
        ({"threshold": 5}, False, {}),
        ({}, True, {"grid1": {"line_live": "threshold_required"}}),
        ({}, None, {}),
        ({}, False, {}),
    ],
)
def test_stored_line_sensor_is_judged_by_what_it_stores(
    item: dict[str, Any], numeric: bool | None, expected: dict[str, dict[str, str]]
) -> None:
    """Live state decides only for a line sensor that stores neither a threshold nor on-states."""
    site = _base()
    grid = site.sources["grid1"] | {"evidence": [{"entity_id": "sensor.in_v", "role": "line_live"} | item]}
    staged = _with(site, sources={**site.sources, "grid1": grid})
    assert check_site(staged, is_numeric=lambda e: numeric if e == "sensor.in_v" else False) == expected


async def test_flow_written_old_shapes_pass(hass: HomeAssistant) -> None:
    """Every optional key the flows added later may be missing; the whole site still checks clean."""
    entry = MockConfigEntry(
        domain=DOMAIN,
        subentries_data=[
            _subentry(
                "source",
                "grid1",
                {
                    "kind": "grid",
                    "name": "Grid",
                    "flow": {"entity_id": "sensor.grid_w", "role": "flow", "threshold": 5},
                    "evidence": [{"entity_id": "binary_sensor.live", "role": "line_live", "on_states": ["on"]}],
                    "cap": {"max_current_a": 30, "profile": "strict", "target_pct": 95},
                },
            ),
            _subentry(
                "source",
                "gen1",
                {
                    "kind": "generator",
                    "name": "Gen",
                    "evidence": [{"entity_id": "sensor.gen_live", "role": "line_live", "threshold": 3}],
                    "generator": {"output_entity": "switch.gen", "output_mode": "hold"},
                },
            ),
            _subentry("source", "bat1", {"kind": "battery", "name": "Bat", "battery": {"soc_entity": "sensor.soc"}}),
            _subentry(
                "input_group",
                "g1",
                {
                    "name": "G",
                    "members": ["grid1", "gen1"],
                    "input_present": {"entity_id": "binary_sensor.in", "role": "line_live"},
                },
            ),
            _subentry("tier", "t1", {"name": "T1", "level": 1, "allowed_sources": ["grid1", "gen1"]}),
            _subentry(
                "tier",
                "t2",
                {
                    "name": "T2",
                    "level": 2,
                    "allowed_sources": ["grid1", "battery"],
                    "shed_below": 35,
                    "restore_above": 50,
                },
            ),
            _subentry("load", "l1", _load("switch.a", "t1", 500, {"kind": "turn_off"})),
        ],
    )
    entry.add_to_hass(hass)
    assert check_site(site_draft_of(entry), is_numeric=lambda e: numeric_or_unknown(hass, e)) == {}


def test_minutes_accepts_whole_numbers_only() -> None:
    """Whole minutes pass as numbers or text; fractions do not, so the select never builds `keep_on_1.5`."""
    assert minutes([60, "90"]) == [60, 90]
    assert minutes([60, 1.5]) is None
    assert minutes(["1.5"]) is None


@pytest.mark.parametrize(
    ("options", "expected"),
    [
        ({}, {}),
        ({"pause_durations_min": [15, 30]}, {}),
        ({"pause_durations_min": []}, {"pause_durations_min": "invalid_duration"}),
        ({"pause_durations_min": [0]}, {"pause_durations_min": "invalid_duration"}),
        ({"override_durations_min": [60, 1.5]}, {"override_durations_min": "invalid_duration"}),
        ({"override_durations_min": [60, "1.5"]}, {"override_durations_min": "invalid_duration"}),
        ({"house_load": {"mode": "measured"}}, {"house_load": "house_load_entity_required"}),
    ],
)
def test_check_options(options: dict[str, Any], expected: dict[str, str]) -> None:
    """The stored options are checked for durations and the measured house load's entity."""
    assert check_options(options) == expected


def test_build_options() -> None:
    """The options form input is flattened into the stored options, with its form errors."""
    form = {
        "monitor_only": False,
        "margin_w": 100,
        "override_durations_min": ["30", "60"],
        "pause_durations_min": ["15"],
        "house_load": {"mode": "measured", "entity_id": "sensor.house"},
        "advanced": {"settle_s": 20, "other": 1},
    }
    assert build_options(form) == (
        {
            "monitor_only": False,
            "margin_w": 100,
            "override_durations_min": [30, 60],
            "pause_durations_min": [15],
            "house_load": {"mode": "measured", "entity_id": "sensor.house"},
            "settle_s": 20,
        },
        {},
    )
    bad = {
        "override_durations_min": ["x"],
        "pause_durations_min": ["15"],
        "house_load": {"mode": "measured"},
    }
    assert build_options(bad)[1] == {
        "override_durations_min": "invalid_duration",
        "house_load": "house_load_entity_required",
    }


def test_site_options_errors_under_options_id() -> None:
    """The options are one item of the site; a malformed one is an invalid item."""
    assert check_site(_with(options={"pause_durations_min": [0]}), is_numeric=_numeric) == {
        "options": {"pause_durations_min": "invalid_duration"}
    }
    assert check_site(_with(options={"house_load": "x"}), is_numeric=_numeric) == {
        "options": {"base": "invalid_format"}
    }


def _group_site(present: dict[str, Any]) -> SiteDraft:
    return _with(
        groups={
            "g1": _group(["grid1", "gen1"], input_present={"entity_id": "sensor.in", "role": "line_live"} | present)
        }
    )


def test_group_with_stored_on_states_passes_whatever_the_sensor_reads() -> None:
    """A group that stores on-states is not judged by the live state of its input sensor."""
    staged = _group_site({"role": "line_live", "on_states": ["on"]})
    assert check_site(staged, is_numeric=_numeric) == {}


def test_group_with_no_stored_rule_follows_the_live_state() -> None:
    """Without a stored rule a numeric sensor needs a threshold; an unreadable one is not checked."""
    staged = _group_site({})
    assert check_site(staged, is_numeric=_numeric) == {"g1": {"input_present": "threshold_required"}}
    assert check_site(staged, is_numeric=lambda _entity_id: None) == {}


def test_tier_without_a_name_is_name_required() -> None:
    """A stored tier with no name is a missing name, not a malformed item."""
    site = _base()
    tiers = {**site.tiers, "t1": {key: value for key, value in site.tiers["t1"].items() if key != "name"}}
    assert check_site(_with(site, tiers=tiers), is_numeric=_numeric) == {"t1": {"name": "name_required"}}


def test_check_load_needs_tuning_keys() -> None:
    """A load without a tuning key is malformed."""
    site = _base()
    load = _without(site.loads["l1"], "min_off_s")
    staged = _with(site, loads={**site.loads, "l1": load})
    assert check_site(staged, is_numeric=_numeric) == {"l1": {"base": "invalid_format"}}


@pytest.mark.parametrize("action", [{"kind": "set_option"}, {"kind": "set_option", "value": ""}])
def test_check_load_value_kind_needs_value(action: dict[str, Any]) -> None:
    """An action that takes a value is refused without one."""
    site = _base()
    load = _load("select.mode", "t1", 500, action)
    staged = _with(site, loads={**site.loads, "l1": load})
    assert check_site(staged, is_numeric=_numeric) == {"l1": {"action": "value_required"}}


def test_out_of_range_per_item() -> None:
    """A number outside the form limits is refused on its field, for the options, a tier and a load."""
    assert check_site(_with(options={"margin_w": -5}), is_numeric=_numeric) == {"options": {"margin_w": "out_of_range"}}
    tiers = {**_base().tiers, "t1": {**_base().tiers["t1"], "level": 1000}}
    assert check_site(_with(tiers=tiers), is_numeric=_numeric) == {"t1": {"level": "out_of_range"}}
    loads = {**_base().loads, "l1": _load("switch.a", "t1", 500, {"kind": "turn_off"}, surge=25)}
    assert check_site(_with(loads=loads), is_numeric=_numeric) == {"l1": {"surge_factor": "out_of_range"}}


def test_band_range_follows_the_battery_unit() -> None:
    """A percent band stops at 100; a voltage band at 1000."""
    tiers = {**_base().tiers, "t2": {**_base().tiers["t2"], "shed_below": 35, "restore_above": 120}}
    assert check_site(_with(tiers=tiers), is_numeric=_numeric) == {"t2": {"restore_above": "out_of_range"}}
    volts = {"bat1": {"kind": "battery", "name": "Battery", "battery": {"voltage_entity": "sensor.v"}}}
    sources = {**_base().sources, **volts}
    assert check_site(_with(sources=sources, tiers=tiers), is_numeric=_numeric) == {}
    tiers["t2"]["restore_above"] = 1200
    assert check_site(_with(sources=sources, tiers=tiers), is_numeric=_numeric) == {
        "t2": {"restore_above": "out_of_range"}
    }


@pytest.mark.parametrize(("value", "expected"), [(35, {"l1": {"action": "out_of_range"}}), (30, {})])
def test_action_value_range(value: int, expected: dict[str, Any]) -> None:
    """A numeric action's value must lie within what its target reports."""
    loads = {**_base().loads, "l1": _load("climate.a", "t1", 500, {"kind": "set_temperature", "value": value})}
    attributes = {"min_temp": 16, "max_temp": 30}
    assert check_site(_with(loads=loads), is_numeric=_numeric, attributes_of=lambda _id: attributes) == expected


def _with_value(target: str, key: str, value: Any) -> SiteDraft:
    """The base site with one number of one kind of item replaced."""
    site = _base()
    if target == "options":
        return _with(options={key: value})
    if target == "tier":
        return _with(tiers={**site.tiers, "t1": {**site.tiers["t1"], key: value}})
    if target == "load":
        return _with(loads={**site.loads, "l1": {**site.loads["l1"], key: value}})
    grid = {**site.sources["grid1"], "flow": {**site.sources["grid1"]["flow"], key: value}}
    return _with(sources={**site.sources, "grid1": grid})


_BASE_ERROR = {"base": "invalid_format"}


@pytest.mark.parametrize(
    ("target", "item", "key", "value", "expected"),
    [
        ("options", "options", "margin_w", "5", {"margin_w": "invalid_format"}),
        ("options", "options", "margin_w", True, {"margin_w": "invalid_format"}),
        ("options", "options", "margin_w", [1], {"margin_w": "invalid_format"}),
        ("options", "options", "margin_w", math.inf, {"margin_w": "out_of_range"}),
        ("options", "options", "margin_w", math.nan, {"margin_w": "out_of_range"}),
        ("options", "options", "pause_durations_min", [math.inf], _BASE_ERROR),
        ("options", "options", "override_durations_min", [math.inf], _BASE_ERROR),
        ("options", "options", "pause_durations_min", [math.nan], {"pause_durations_min": "invalid_duration"}),
        ("tier", "t1", "level", "5", {"level": "invalid_format"}),
        ("tier", "t1", "level", True, {"level": "invalid_format"}),
        ("tier", "t1", "level", [1], _BASE_ERROR),
        ("tier", "t1", "level", math.inf, _BASE_ERROR),
        ("tier", "t1", "level", math.nan, _BASE_ERROR),
        ("load", "l1", "surge_factor", "5", {"surge_factor": "invalid_format"}),
        ("load", "l1", "surge_factor", [1], {"surge_factor": "invalid_format"}),
        ("load", "l1", "order", math.inf, {"order": "out_of_range"}),
        ("load", "l1", "order", math.nan, {"order": "out_of_range"}),
        ("source", "grid1", "threshold", math.inf, {"flow.threshold": "out_of_range"}),
        ("source", "grid1", "threshold", math.nan, {"flow.threshold": "out_of_range"}),
    ],
)
def test_odd_numbers_are_invalid_format_not_errors(
    target: str, item: str, key: str, value: Any, expected: dict[str, str] | None
) -> None:
    """A string, a bool, a list, inf or NaN where a number belongs is answered, never raised; the answer is pinned."""
    errors = check_site(_with_value(target, key, value), is_numeric=_numeric)
    assert errors == ({} if expected is None else {item: expected})


@pytest.mark.parametrize(("value", "expected"), [([20], "invalid_format"), (math.inf, "out_of_range")])
def test_action_value_odd_numbers(value: Any, expected: str) -> None:
    """A list or inf as a numeric action's value is answered on the action."""
    loads = {**_base().loads, "l1": _load("climate.a", "t1", 500, {"kind": "set_temperature", "value": value})}
    attributes = {"min_temp": 16, "max_temp": 30}
    result = check_site(_with(loads=loads), is_numeric=_numeric, attributes_of=lambda _id: attributes)
    assert result == {"l1": {"action": expected}}


def test_stored_sites_still_pass(hass: HomeAssistant) -> None:
    """The stored fixtures of this file raise no range error."""
    assert check_site(_base(), is_numeric=_numeric) == {}


@pytest.mark.parametrize("order", [math.inf, math.nan])
def test_next_order_skips_a_non_finite_order(order: float) -> None:
    """A stored order that is inf or NaN is skipped, like a missing one, instead of raising."""
    loads = {"a": {"tier_id": "t1", "order": order}, "b": {"tier_id": "t1", "order": 3}}
    assert next_order_in(loads, "t1") == 4


def test_source_number_out_of_range() -> None:
    """A number outside the limits table is flagged by its stored path."""
    site = _base()
    sources = {**site.sources, "grid1": {**site.sources["grid1"], "cap": {"max_current_a": 40, "target_pct": 150}}}
    assert check_site(_with(site, sources=sources), is_numeric=_numeric) == {
        "grid1": {"cap.target_pct": "out_of_range"}
    }


def test_group_number_out_of_range() -> None:
    """An input group's max age of 0 is out of range."""
    site = _base()
    group = _group(
        ["grid1", "gen1"], input_present={"entity_id": "binary_sensor.in", "role": "line_live", "max_age_s": 0}
    )
    assert check_site(_with(site, groups={"g1": group}), is_numeric=_numeric) == {
        "g1": {"input_present.max_age_s": "out_of_range"}
    }


@pytest.mark.parametrize(
    ("unit", "errors"), [("%", {"gen1": {"generator.start_soc_below": "out_of_range"}}), ("V", {})]
)
def test_generator_soc_follows_the_band_unit(unit: str, errors: dict[str, Any]) -> None:
    """The generator's SoC thresholds use the battery's band unit."""
    site = _base()
    battery = {"soc_entity": "sensor.soc"} if unit == "%" else {"voltage_entity": "sensor.v"}
    sources = {
        **site.sources,
        "bat1": {"kind": "battery", "name": "Battery", "battery": battery},
        "gen1": {**site.sources["gen1"], "generator": {"start_soc_below": 120}},
    }
    assert check_site(_with(site, sources=sources), is_numeric=_numeric) == errors


def _limited(entity: str = "sensor.limit") -> SiteDraft:
    sources = {
        **_base().sources,
        "bat1": {
            "kind": "battery",
            "name": "Battery",
            "battery": {"soc_entity": "sensor.soc", "inverter_limit_entity": entity},
        },
    }
    return _with(sources=sources)


def test_check_site_rejects_non_power_limit_sensor() -> None:
    """A limit sensor that exists and reports something other than W, kW or MW is refused on its key."""
    result = check_site(_limited(), is_numeric=_numeric, attributes_of=lambda _id: {"unit_of_measurement": "A"})
    assert result == {"bat1": {"battery.inverter_limit_entity": "not_power_sensor"}}


@pytest.mark.parametrize("unit", ["W", "kW", "MW"])
def test_check_site_accepts_power_limit_sensor(unit: str) -> None:
    attributes = {"unit_of_measurement": unit}
    assert check_site(_limited(), is_numeric=_numeric, attributes_of=lambda _id: attributes) == {}


def test_check_site_accepts_missing_limit_sensor() -> None:
    """An entity that does not exist is the repair issue's business, not the check's."""
    assert check_site(_limited("sensor.gone"), is_numeric=_numeric) == {}


def test_check_site_records_range_limits() -> None:
    """Each first ``out_of_range`` error of a field leaves the limit it broke; a later one does not replace it."""
    site = _base()
    grid = {**site.sources["grid1"], "cap": {"max_current_a": 0}}
    found: dict[str, dict[str, dict[str, Any]]] = {}
    errors = check_site(_with(sources={**site.sources, "grid1": grid}), is_numeric=_numeric, error_limits=found)
    assert errors == {"grid1": {"cap.max_current_a": "out_of_range"}}
    assert found == {"grid1": {"cap.max_current_a": {"min": 0.1, "max": 10000, "unit": "A"}}}

    found = {}
    check_site(_with(options={"margin_w": -5}), is_numeric=_numeric, error_limits=found)
    assert found == {"options": {"margin_w": {"min": 0, "max": 100000, "unit": "W"}}}

    tiers = {**site.tiers, "t2": {**site.tiers["t2"], "shed_below": 150, "restore_above": 160}}
    found = {}
    check_site(_with(tiers=tiers), is_numeric=_numeric, error_limits=found)
    assert found == {"t2": {"shed_below": {"min": 0, "max": 100, "unit": "%"}}}

    loads = {**site.loads, "l1": _load("climate.a", "t1", 500, {"kind": "set_temperature", "value": 35})}
    found = {}
    check_site(
        _with(loads=loads),
        is_numeric=_numeric,
        attributes_of=lambda _id: {"min_temp": 16, "max_temp": 30},
        error_limits=found,
    )
    assert found == {"l1": {"action": {"min": 16, "max": 30}}}


def test_check_site_keeps_the_first_limit_of_a_field() -> None:
    """A second range error on the same field of an item does not replace the first limit."""
    errors: dict[str, dict[str, str]] = {}
    found: dict[str, dict[str, dict[str, Any]]] = {}
    for key in ("margin_w", "nominal_v"):
        raised = SourceInvalid("out_of_range", "shared", limit=OPTION_LIMITS[key])
        _check(errors, "x", lambda raised=raised: (_ for _ in ()).throw(raised), found)
    assert found == {"x": {"shared": limit_payload(OPTION_LIMITS["margin_w"])}}


def test_limits_of_errors_drops_replaced() -> None:
    """A limit stays only while its field's error is still ``out_of_range``."""
    limit = {"min": 1, "max": 9}
    limits = {"t1": {"level": limit}, "t2": {"level": limit}, "t3": {"level": limit, "name": limit}}
    errors = {"t1": {"base": "invalid_format"}, "t2": {"level": "level_in_use"}, "t3": {"level": "out_of_range"}}
    assert limits_of_errors(errors, limits) == {"t3": {"level": limit}}
