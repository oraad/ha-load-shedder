"""Tests for per-item patches through the shared Edit write rule (pure, no Home Assistant)."""

import copy
from dataclasses import replace
from typing import Any

import pytest

from custom_components.load_shedder.config_flow_handler.staging import (
    PatchInvalid,
    apply_memberships,
    patch_item,
    stage_changes,
)
from custom_components.load_shedder.config_flow_handler.validators.edit_rule import changed_keys
from custom_components.load_shedder.config_flow_handler.validators.site import SiteDraft

STORED: dict[str, Any] = {"name": "T", "allowed_sources": ["grid", "gone"], "x": 1}


def test_patch_unchanged_is_identical() -> None:
    """Setting a value equal to the stored one changes nothing."""
    result = patch_item(STORED, {"name": "T"}, ())
    assert result == STORED
    assert changed_keys(STORED, result) == set()


def test_patch_writes_only_named_keys() -> None:
    """Keys not named keep their stored value, even ones the form would not show."""
    assert patch_item(STORED, {"name": "U"}, ()) == {"name": "U", "allowed_sources": ["grid", "gone"], "x": 1}


@pytest.mark.parametrize(
    ("set_", "unset", "expected"),
    [
        ({"x": None}, (), {"name": "T", "allowed_sources": ["grid", "gone"]}),
        ({"x": ""}, (), {"name": "T", "allowed_sources": ["grid", "gone"]}),
        ({"x": []}, (), {"name": "T", "allowed_sources": ["grid", "gone"]}),
        ({}, ["x"], {"name": "T", "allowed_sources": ["grid", "gone"]}),
        ({"x": 0}, (), {"name": "T", "allowed_sources": ["grid", "gone"], "x": 0}),
        ({}, ["absent"], STORED),
    ],
)
def test_patch_blank_removes_zero_is_a_value(set_: dict[str, Any], unset: Any, expected: dict[str, Any]) -> None:
    """A blank removes the key, zero is a value, and unsetting an absent key is no change."""
    assert patch_item(STORED, set_, unset) == expected


def test_patch_section_key() -> None:
    """A dotted key edits one key of a section; an emptied section is removed."""
    stored = {"cap": {"max_power_w": 1000, "max_current_a": None}}
    assert patch_item(stored, {"cap.target_pct": 90}, ()) == {
        "cap": {"max_power_w": 1000, "max_current_a": None, "target_pct": 90}
    }
    assert patch_item(stored, {}, ["cap.max_power_w", "cap.max_current_a"]) == {"cap": {"max_current_a": None}}
    assert patch_item({"cap": {"max_power_w": 1000}}, {}, ["cap.max_power_w"]) == {}
    assert patch_item({}, {"flow.sign": -1}, ()) == {"flow": {"sign": -1}}


def test_patch_whole_section() -> None:
    """A section key with a mapping replaces the section; an empty mapping removes it."""
    stored = {"cap": {"max_power_w": 1000}}
    assert "cap" not in patch_item(stored, {"cap": {}}, ())
    assert patch_item(stored, {"cap": {"max_power_w": 5}}, ()) == {"cap": {"max_power_w": 5}}


@pytest.mark.parametrize(
    ("stored", "set_", "unset", "key"),
    [
        ({}, {"group_id": "g"}, (), "group_id"),
        ({}, {}, ["group_id"], "group_id"),
        ({}, {"a.b.c": 1}, (), "a.b.c"),
        ({}, {"x": 1}, ["x"], "x"),
        ({"name": "T"}, {"name.first": "x"}, (), "name.first"),
        ({}, {"cap": {"max_power_w": 5}, "cap.target_pct": 90}, (), "cap.target_pct"),
        ({}, {"cap": {}}, ["cap.max_power_w"], "cap.max_power_w"),
    ],
)
def test_patch_refuses(stored: dict[str, Any], set_: dict[str, Any], unset: Any, key: str) -> None:
    """An ambiguous, too deep, server-owned or mistyped patch is refused, naming the key."""
    with pytest.raises(PatchInvalid) as err:
        patch_item(stored, set_, unset)
    assert err.value.key == key


def test_patch_does_not_mutate() -> None:
    """The inputs are left as they were."""
    stored = {"name": "T", "cap": {"max_power_w": 1}}
    set_ = {"name": "U", "cap.target_pct": 3}
    unset = ["cap.max_power_w"]
    before = copy.deepcopy((stored, set_, unset))
    patch_item(stored, set_, unset)
    assert (stored, set_, unset) == before


@pytest.mark.parametrize(("set_", "unset"), [({"group_id.x": 1}, ()), ({}, ["group_id.x"])])
def test_patch_refuses_server_owned_section(set_: dict[str, Any], unset: Any) -> None:
    """A dotted key inside a server-owned section is refused like the whole key."""
    with pytest.raises(PatchInvalid) as err:
        patch_item({}, set_, unset)
    assert err.value.key == "group_id.x"


def test_patch_none_section_is_absent() -> None:
    """A section stored as None takes a dotted key like an absent section."""
    assert patch_item({"cap": None}, {"cap.x": 1}, ()) == {"cap": {"x": 1}}


def test_patch_dotted_set_equal_to_stored_is_unchanged() -> None:
    """A dotted set equal to the stored value changes nothing."""
    stored = {"cap": {"max_power_w": 1000}}
    result = patch_item(stored, {"cap.max_power_w": 1000}, ())
    assert result == stored
    assert changed_keys(stored, result) == set()


# --- group membership side effects of a staged site ---------------------------------------------------------------------

IN = "binary_sensor.in"
PRESENT = {"entity_id": IN, "role": "line_live", "on_states": ["on"]}


def _own(entity_id: str) -> dict[str, Any]:
    return {"entity_id": entity_id, "role": "line_live", "on_states": ["on"]}


def _src(name: str, *, group: str | None = None, own: str | None = None, line_live_in: bool = False) -> dict[str, Any]:
    evidence: list[dict[str, Any]] = [{"entity_id": f"sensor.{name}_p", "role": "flow", "threshold": 50}]
    if own:
        evidence.append(_own(own))
    if line_live_in:
        evidence.append(dict(PRESENT))
    data: dict[str, Any] = {"kind": "grid" if name.startswith("grid") else "generator", "name": name}
    if evidence:
        data["evidence"] = evidence
    if group:
        data["group_id"] = group
    return data


def _group(members: list[str], **extra: Any) -> dict[str, Any]:
    return {
        "name": "G",
        "members": members,
        "mode": "ats",
        "preferred": "gen1",
        "input_present": dict(PRESENT),
        **extra,
    }


def _site(members: tuple[str, ...] = ("grid1", "gen1")) -> SiteDraft:
    sources = {
        sid: _src(
            sid, group="g1" if sid in members else None, own=None if sid in members else f"binary_sensor.{sid}_own"
        )
        for sid in ("grid1", "gen1", "gen2", "gen3")
    }
    return SiteDraft(options={}, sources=sources, groups={"g1": _group(list(members))}, tiers={}, loads={})


def _lines(source: dict[str, Any]) -> list[str]:
    return [i["entity_id"] for i in source.get("evidence", ()) if i["role"] == "line_live"]


def test_removed_group_gives_the_input_back() -> None:
    """A group staged away gives the input sensor back to each member exactly once, edits kept."""
    stored = _site()
    staged = replace(stored, sources={**stored.sources, "grid1": {**stored.sources["grid1"], "name": "new"}}, groups={})
    result = apply_memberships(stored, staged)
    for sid in ("grid1", "gen1"):
        assert "group_id" not in result.sources[sid]
        assert _lines(result.sources[sid]).count(IN) == 1
    assert result.sources["grid1"]["name"] == "new"


def test_leaving_preferred_resets_mode() -> None:
    """The preferred member leaving takes the group to manual; the leaver gets no input back."""
    stored = _site(("grid1", "gen1", "gen2"))
    staged = replace(stored, groups={"g1": _group(["grid1", "gen2"])})
    result = apply_memberships(stored, staged)
    assert "group_id" not in result.sources["gen1"]
    assert IN not in _lines(result.sources["gen1"])
    assert result.groups["g1"]["mode"] == "manual"
    assert "preferred" not in result.groups["g1"]


def test_joining_moves_the_input_sensor() -> None:
    """A source that joins loses its own line-live on the group's input sensor."""
    stored = _site()
    sources = {**stored.sources, "gen2": _src("gen2", line_live_in=True)}
    stored = replace(stored, sources=sources)
    staged = replace(stored, groups={"g1": _group(["grid1", "gen1", "gen2"])})
    result = apply_memberships(stored, staged)
    assert result.sources["gen2"]["group_id"] == "g1"
    assert IN not in _lines(result.sources["gen2"])


def test_added_group_joins_all_members() -> None:
    """A new group takes every member in and removes its own line-live on the input sensor."""
    base = _site()
    sources = {
        **base.sources,
        "grid1": _src("grid1", line_live_in=True),
        "gen1": _src("gen1", line_live_in=True),
    }
    stored = replace(base, sources=sources, groups={})
    staged = replace(stored, groups={"g1": _group(["grid1", "gen1"])})
    result = apply_memberships(stored, staged)
    for sid in ("grid1", "gen1"):
        assert result.sources[sid]["group_id"] == "g1"
        assert IN not in _lines(result.sources[sid])


def test_moving_between_groups() -> None:
    """A member can move from one group to a new one while another takes a different member in."""
    stored = _site(("grid1", "gen1", "gen3"))
    staged = replace(
        stored,
        groups={
            "g1": _group(["grid1", "gen3"]),
            "g2": _group(["gen1", "gen2"], name="H"),
        },
    )
    result = apply_memberships(stored, staged)
    assert result.sources["gen1"]["group_id"] == "g2"
    assert result.sources["gen3"]["group_id"] == "g1"
    assert result.sources["grid1"]["group_id"] == "g1"


def test_member_swap_is_not_a_dissolve() -> None:
    """Swapping one member for another keeps the group: no give-back, and a leaving preferred resets the mode."""
    stored = _site()
    staged = replace(stored, groups={"g1": _group(["grid1", "gen2"])})
    result = apply_memberships(stored, staged)
    assert "group_id" not in result.sources["gen1"]
    assert IN not in _lines(result.sources["gen1"])
    assert result.sources["gen2"]["group_id"] == "g1"
    assert result.groups["g1"]["mode"] == "manual"
    assert "preferred" not in result.groups["g1"]


def test_dissolving_by_members_is_left_to_the_checks() -> None:
    """A group staged with fewer than two members changes no source; the checks refuse it."""
    stored = _site()
    staged = replace(stored, groups={"g1": _group(["grid1"])})
    result = apply_memberships(stored, staged)
    assert result.sources == staged.sources
    assert result.groups == staged.groups


def test_unchanged_groups_change_nothing() -> None:
    """A site staged as stored comes back equal."""
    site = _site()
    assert apply_memberships(site, site) == site


def test_apply_memberships_does_not_mutate() -> None:
    """The inputs are left as they were."""
    stored = _site(("grid1", "gen1", "gen2"))
    staged = replace(stored, groups={"g1": _group(["grid1", "gen2"])})
    before = copy.deepcopy((stored, staged))
    apply_memberships(stored, staged)
    assert (stored, staged) == before


@pytest.mark.parametrize("bad", ["x", None, ["a"]])
def test_leaving_member_staged_as_non_mapping_is_skipped(bad: Any) -> None:
    """A leaving member whose staged source is not a mapping is left alone; the others are handled as usual."""
    stored = _site(("grid1", "gen1", "gen2"))
    staged = replace(stored, sources={**stored.sources, "gen1": bad}, groups={"g1": _group(["grid1", "gen2"])})
    result = apply_memberships(stored, staged)
    assert result.sources["gen1"] == bad
    assert result.groups["g1"]["mode"] == "manual"


@pytest.mark.parametrize("evidence", ["x", [None], [{"entity_id": IN}], 5])
def test_member_with_malformed_evidence_is_skipped(evidence: Any) -> None:
    """A member whose evidence is malformed is not touched, joining or in a removed group; the others are."""
    stored = _site(("grid1", "gen1"))
    sources = {**stored.sources, "gen2": {**_src("gen2"), "evidence": evidence}}
    removed = apply_memberships(
        stored, replace(stored, sources={**sources, "gen1": {**sources["gen1"], "evidence": evidence}}, groups={})
    )
    assert removed.sources["gen1"]["evidence"] == evidence
    assert "group_id" not in removed.sources["grid1"]
    assert _lines(removed.sources["grid1"]) == [IN]
    joined = apply_memberships(
        replace(stored, sources=sources),
        replace(stored, sources=sources, groups={"g1": _group(["grid1", "gen1", "gen2"])}),
    )
    assert joined.sources["gen2"] == sources["gen2"]


@pytest.mark.parametrize("present", ["x", None, 5])
def test_group_with_malformed_input_present_is_skipped(present: Any) -> None:
    """A group whose input_present is not a mapping gives and takes no evidence; nothing raises."""
    stored = _site()
    bad = {**_group(["grid1", "gen1"]), "input_present": present}
    removed = apply_memberships(replace(stored, groups={"g1": bad}), replace(stored, groups={}))
    assert removed.sources == stored.sources
    joined = apply_memberships(
        replace(stored, groups={}, sources={**stored.sources, "gen1": _src("gen1"), "grid1": _src("grid1")}),
        replace(stored, groups={"g1": bad}, sources={**stored.sources, "gen1": _src("gen1"), "grid1": _src("grid1")}),
    )
    assert "group_id" not in joined.sources["gen1"]


# --- staging a whole change set ------------------------------------------------------------------------------------------


def _stage_site() -> SiteDraft:
    return SiteDraft(
        options={"margin_w": 100, "settle_s": 20, "monitor_only": True},
        sources={},
        groups={},
        tiers={"t1": {"name": "T1", "level": 1}, "t2": {"name": "T2", "level": 2}},
        loads={"l1": {"name": "L1", "tier_id": "t1"}, "l2": {"name": "L2", "tier_id": "t2"}},
    )


def test_stage_add_update_remove() -> None:
    """Adds go last, updates patch in place, removes drop the item."""
    changes = {
        "items": [
            {"op": "add", "type": "tier", "id": "t3", "data": {"name": "T3", "level": 3}},
            {"op": "add", "type": "load", "id": "l9", "data": {"name": "L9", "tier_id": "t3"}},
            {"op": "update", "id": "t1", "set": {"level": 5}, "unset": []},
            {"op": "remove", "id": "l1"},
        ]
    }
    staged, errors = stage_changes(_stage_site(), changes, taken_ids=())
    assert errors == {}
    assert list(staged.tiers) == ["t1", "t2", "t3"]
    assert list(staged.loads) == ["l2", "l9"]
    assert staged.tiers["t1"]["level"] == 5


@pytest.mark.parametrize(
    ("ops", "taken", "expected"),
    [
        ([{"op": "update", "id": "gone", "set": {"a": 1}, "unset": []}], (), {"gone": {"base": "invalid_format"}}),
        ([{"op": "remove", "id": "gone"}], (), {"gone": {"base": "invalid_format"}}),
        ([{"op": "add", "type": "tier", "id": "t1", "data": {}}], (), {"t1": {"base": "invalid_format"}}),
        ([{"op": "add", "type": "tier", "id": "x", "data": {}}], ("x",), {"x": {"base": "invalid_format"}}),
        (
            [{"op": "add", "type": "load", "id": "x", "data": {"group_id": "g"}}],
            (),
            {"x": {"group_id": "invalid_format"}},
        ),
        (
            [
                {"op": "update", "id": "l1", "set": {"name": "A"}, "unset": []},
                {"op": "remove", "id": "l1"},
            ],
            (),
            {"l1": {"base": "invalid_format"}},
        ),
        (
            [{"op": "update", "id": "t1", "set": {"cap.a.b": 1}, "unset": []}],
            (),
            {"t1": {"cap": "invalid_format"}},
        ),
    ],
)
def test_stage_refuses_bad_ops(ops: list[dict[str, Any]], taken: tuple[str, ...], expected: dict[str, Any]) -> None:
    """A bad op becomes an error entry and the other ops still apply."""
    changes = {"items": [*ops, {"op": "update", "id": "t2", "set": {"level": 9}, "unset": []}]}
    staged, errors = stage_changes(_stage_site(), changes, taken_ids=taken)
    assert errors == expected
    assert staged.tiers["t2"]["level"] == 9


def test_stage_options_patch() -> None:
    """Options are patched through the same rule."""
    changes = {"options": {"set": {"margin_w": 50}, "unset": ["settle_s"]}}
    staged, errors = stage_changes(_stage_site(), changes, taken_ids=())
    assert errors == {}
    assert staged.options == {"margin_w": 50, "monitor_only": True}


def test_stage_bad_options_patch() -> None:
    """A refused options patch is reported under the options id and not applied."""
    changes = {"options": {"set": {"group_id": "g"}, "unset": []}}
    staged, errors = stage_changes(_stage_site(), changes, taken_ids=())
    assert errors == {"options": {"group_id": "invalid_format"}}
    assert staged.options == _stage_site().options


def test_stage_refused_ops_are_not_applied() -> None:
    """A refused add is not staged and a refused update leaves the item as stored."""
    changes = {
        "items": [
            {"op": "add", "type": "load", "id": "x", "data": {"name": "X", "group_id": "g"}},
            {"op": "update", "id": "t1", "set": {"group_id": "g", "name": "X"}, "unset": []},
        ]
    }
    staged, errors = stage_changes(_stage_site(), changes, taken_ids=())
    assert "x" not in staged.loads
    assert staged.tiers["t1"] == _stage_site().tiers["t1"]
    assert set(errors) == {"x", "t1"}


def test_stage_trims_a_patched_name() -> None:
    """A non-blank name is stored trimmed; a blank one is left for the site checks."""
    changes = {
        "items": [
            {"op": "update", "id": "l1", "set": {"name": "  Pump  "}, "unset": []},
            {"op": "add", "type": "tier", "id": "t3", "data": {"name": " New "}},
            {"op": "update", "id": "l2", "set": {"name": " "}, "unset": []},
        ]
    }
    staged, errors = stage_changes(_stage_site(), changes, taken_ids=())
    assert errors == {}
    assert staged.loads["l1"]["name"] == "Pump"
    assert staged.tiers["t3"]["name"] == "New"
    assert staged.loads["l2"]["name"] == " "


def test_stage_malformed_stored_item_never_raises() -> None:
    """Updating a stored item that is not a mapping is an invalid item."""
    site = replace(_stage_site(), loads={"l1": None})
    changes = {"items": [{"op": "update", "id": "l1", "set": {"name": "A"}, "unset": []}]}
    staged, errors = stage_changes(site, changes, taken_ids=())
    assert errors == {"l1": {"base": "invalid_format"}}
    assert staged.loads == {"l1": None}


def test_stage_empty_changes_is_identity() -> None:
    """No changes stage nothing."""
    site = _stage_site()
    assert stage_changes(site, {"items": []}, taken_ids=()) == (site, {})


def test_stage_refuses_an_add_with_the_options_id() -> None:
    """An added item may not use the id the options errors are reported under."""
    changes = {"items": [{"op": "add", "type": "tier", "id": "options", "data": {"name": "T", "level": 3}}]}
    staged, errors = stage_changes(_stage_site(), changes, taken_ids=())
    assert errors == {"options": {"base": "invalid_format"}}
    assert "options" not in staged.tiers
