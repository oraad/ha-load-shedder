"""Tests for the input group subentry flow: the short add form and the code it shares with the source flow."""

from datetime import timedelta
from types import MappingProxyType
from typing import Any
from unittest.mock import patch

import pytest
from pytest_homeassistant.common import MockConfigEntry, async_fire_time_changed

from custom_components.load_shedder.config_flow_handler.groups import (
    joined_member,
    left_member,
    plan_leaving,
    plan_leaving_in,
)
from custom_components.load_shedder.config_flow_handler.input_group_flow import InputGroupSubentryFlow
from custom_components.load_shedder.config_flow_handler.validators.source import SourceInvalid, validate_group
from custom_components.load_shedder.const import SUBENTRY_INPUT_GROUP, SUBENTRY_SOURCE
from custom_components.load_shedder.data import parse_entry
from homeassistant.config_entries import ConfigEntryState, ConfigSubentry
from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import FlowResultType
from homeassistant.helpers import selector
from homeassistant.util import dt as dt_util

from .flow_helpers import (  # noqa: TID251 - shared test builders
    GROUP_PRESENT,
    begin,
    fields_of,
    make_subentry,
    power_state,
    reconfigure,
    section_fields,
    source_entry,
    subentry_data,
    submit,
)

INPUT = GROUP_PRESENT["entity_id"]
MEMBERS = ["grid1", "gen1"]


def _entry() -> MockConfigEntry:
    return source_entry(("grid1", "grid", "Mains"), ("gen1", "generator", "Genset"))


def _add(**changes: Any) -> dict[str, Any]:
    return {"members": MEMBERS, "input_entity": INPUT, "mode": "manual", **changes}


async def test_group_add_short_form(hass: HomeAssistant) -> None:
    """The add form asks for the name, the sources, the input sensor, the mode and the preferred source only."""
    entry = _entry()
    entry.add_to_hass(hass)

    result = await begin(hass, entry, SUBENTRY_INPUT_GROUP)

    fields = fields_of(result["data_schema"])
    assert set(fields) == {"name", "members", "input_entity", "mode", "preferred"}
    assert fields["preferred"].visible == {"field": "mode", "value": "ats"}
    assert "position" not in fields


async def test_group_add_voltage_input_gets_threshold(hass: HomeAssistant) -> None:
    """A voltage input gets the line-live threshold of the site; a blank name joins the member titles."""
    entry = _entry()
    entry.add_to_hass(hass)
    hass.config_entries.async_update_entry(entry, options={"nominal_v": 230})
    power_state(hass, "sensor.ac_in_v", "230", "V", "voltage")
    result = await begin(hass, entry, SUBENTRY_INPUT_GROUP)

    result = await submit(hass, result, _add(input_entity="sensor.ac_in_v", name=""))

    assert result["reason"] == "group_created"
    (group,) = entry.get_subentries_of_type(SUBENTRY_INPUT_GROUP)
    assert group.title == "Mains / Genset"
    assert group.data["name"] == "Mains / Genset"
    assert group.data["input_present"] == {
        "entity_id": "sensor.ac_in_v",
        "role": "line_live",
        "max_age_s": 120,
        "threshold": 115.0,
    }
    assert "position" not in group.data
    assert entry.subentries["grid1"].data["group_id"] == group.subentry_id
    assert entry.subentries["gen1"].data["group_id"] == group.subentry_id


async def test_group_add_member_gives_up_line_live_on_input(hass: HomeAssistant) -> None:
    """A joining member's own line-live evidence on the group's input moves to the group; other evidence stays."""
    evidence = [
        {"entity_id": INPUT, "role": "line_live", "on_states": ["on"], "max_age_s": 120},
        {"entity_id": "binary_sensor.grid_ok", "role": "line_live", "on_states": ["on"], "max_age_s": 120},
    ]
    entry = source_entry(("grid1", "grid", "Mains"), ("gen1", "generator", "Genset"))
    entry.add_to_hass(hass)
    hass.config_entries.async_update_subentry(
        entry, entry.subentries["grid1"], data={**entry.subentries["grid1"].data, "evidence": evidence}
    )
    result = await begin(hass, entry, SUBENTRY_INPUT_GROUP)

    await submit(hass, result, _add())

    kept = entry.subentries["grid1"].data["evidence"]
    assert [item["entity_id"] for item in kept] == ["binary_sensor.grid_ok"]


async def test_group_add_rolls_back_on_failure(hass: HomeAssistant) -> None:
    """When the second source cannot be written, no group is left and the sources are as they were."""
    entry = _entry()
    entry.add_to_hass(hass)
    before = {sid: dict(sub.data) for sid, sub in entry.subentries.items()}
    result = await begin(hass, entry, SUBENTRY_INPUT_GROUP)
    real = hass.config_entries.async_update_subentry
    calls = 0

    def flaky(*args: Any, **kwargs: Any) -> bool:
        nonlocal calls
        calls += 1
        if calls == 2:
            msg = "boom"
            raise RuntimeError(msg)
        return real(*args, **kwargs)

    with (
        patch.object(hass.config_entries, "async_update_subentry", side_effect=flaky),
        pytest.raises(RuntimeError),
    ):
        await submit(hass, result, _add())

    assert not entry.get_subentries_of_type(SUBENTRY_INPUT_GROUP)
    assert {sid: dict(sub.data) for sid, sub in entry.subentries.items()} == before


# --- ported from tests/test_subentry_flows.py -------------------------------------------------------------------------


async def test_input_group_requires_two_members(hass: HomeAssistant) -> None:
    """A group needs at least two member sources."""
    entry = _entry()
    entry.add_to_hass(hass)
    result = await begin(hass, entry, SUBENTRY_INPUT_GROUP)
    assert result["step_id"] == "user"

    bad = await submit(hass, result, _add(name="Input", members=["grid1"]))

    assert bad["type"] is FlowResultType.FORM
    assert bad["errors"] == {"members": "members_required"}


async def test_input_group_members_list_only_external_sources(hass: HomeAssistant) -> None:
    """The member choice offers grid and generator sources, not batteries or solar."""
    entry = source_entry(
        ("grid1", "grid", "Mains"), ("gen1", "generator", "Genset"), ("bat1", "battery", "Bat"), ("pv", "solar", "PV")
    )
    entry.add_to_hass(hass)

    result = await begin(hass, entry, SUBENTRY_INPUT_GROUP)

    members = next(key for key in result["data_schema"].schema if key == "members")
    options = result["data_schema"].schema[members].config["options"]
    assert options == [{"value": "grid1", "label": "Mains"}, {"value": "gen1", "label": "Genset"}]


async def test_group_add_links_members_and_parses(hass: HomeAssistant) -> None:
    """Saving an ATS group stores it, sets only group_id on both members, and the entry parses."""
    entry = _entry()
    entry.add_to_hass(hass)
    hass.states.async_set(INPUT, "on")
    result = await begin(hass, entry, SUBENTRY_INPUT_GROUP)

    result = await submit(hass, result, _add(name="Input", mode="ats", preferred="grid1"))

    assert result["type"] is FlowResultType.ABORT
    assert result["reason"] == "group_created"
    (group,) = entry.get_subentries_of_type(SUBENTRY_INPUT_GROUP)
    assert group.title == "Input"
    assert group.data["members"] == MEMBERS
    assert group.data["mode"] == "ats"
    assert group.data["preferred"] == "grid1"
    assert group.data["input_present"] == {
        "entity_id": INPUT,
        "role": "line_live",
        "on_states": ["on"],
        "max_age_s": 120,
    }
    assert entry.subentries["grid1"].data == {"kind": "grid", "name": "Mains", "group_id": group.subentry_id}
    assert entry.subentries["gen1"].data == {"kind": "generator", "name": "Genset", "group_id": group.subentry_id}
    config = parse_entry(entry)
    assert config.groups[group.subentry_id].members == ("grid1", "gen1")
    assert config.sources["grid1"].group_id == group.subentry_id


async def test_input_group_reload_loaded(hass: HomeAssistant, init_integration: MockConfigEntry) -> None:
    """Adding a group to a loaded entry reloads it to LOADED."""
    for sid, kind in (("grid1", "grid"), ("gen1", "generator")):
        hass.config_entries.async_add_subentry(init_integration, make_subentry(sid, kind))
    result = await begin(hass, init_integration, SUBENTRY_INPUT_GROUP)
    await submit(hass, result, _add(name="Input"))

    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=5))
    await hass.async_block_till_done()

    assert init_integration.state is ConfigEntryState.LOADED
    (group,) = parse_entry(init_integration).groups.values()
    assert group.mode == "manual"


async def test_input_group_member_in_other_group(hass: HomeAssistant) -> None:
    """A source may be in only one group."""
    entry = source_entry(("grid1", "grid", "Mains"), ("gen1", "generator", "Genset"), ("gen2", "generator", "Genset 2"))
    entry.add_to_hass(hass)
    first = await begin(hass, entry, SUBENTRY_INPUT_GROUP)
    await submit(hass, first, _add(name="A"))

    second = await begin(hass, entry, SUBENTRY_INPUT_GROUP)
    bad = await submit(hass, second, _add(name="B", members=["gen1", "gen2"]))

    assert bad["errors"] == {"members": "member_in_other_group"}


async def test_input_group_preferred_required_for_ats(hass: HomeAssistant) -> None:
    """ATS mode needs a preferred member that is one of the members."""
    entry = source_entry(("grid1", "grid", "Mains"), ("gen1", "generator", "Genset"), ("gen2", "generator", "Spare"))
    entry.add_to_hass(hass)
    result = await begin(hass, entry, SUBENTRY_INPUT_GROUP)
    base = _add(name="Input", mode="ats")

    missing = await submit(hass, result, base)
    stranger = await submit(hass, result, {**base, "preferred": "gen2"})

    assert missing["errors"] == {"preferred": "preferred_required"}
    assert stranger["errors"] == {"preferred": "preferred_required"}


def test_validate_group_position_map_must_name_members() -> None:
    """A position state must map to a member of the group."""
    base = {"members": ["a", "b"], "input_present": {"entity_id": INPUT, "on_states": ["on"]}, "mode": "manual"}

    for state_map in ({"a": "nobody"}, "text"):
        with pytest.raises(SourceInvalid) as err:
            validate_group(
                {**base, "position": {"entity_id": "sensor.pos", "state_map": state_map}},
                is_numeric=lambda _: False,
                taken=(),
            )
        assert (err.value.key, err.value.field) == ("invalid_position_map", "position")


async def test_input_group_without_input_entity_is_refused() -> None:
    """The validator refuses a group whose input section has no entity (the form requires one)."""
    with pytest.raises(SourceInvalid) as err:
        validate_group({"members": ["a", "b"], "input_present": {}}, is_numeric=lambda _: False, taken=())

    assert (err.value.key, err.value.field) == ("evidence_required", "input_present")


async def test_input_group_filters_unknown_member_ids(hass: HomeAssistant) -> None:
    """Validation drops member ids that are not grid or generator sources of the site."""
    entry = _entry()
    entry.add_to_hass(hass)

    assert InputGroupSubentryFlow._existing_members(entry, ["grid1", "gone", "gen1"]) == ["grid1", "gen1"]  # noqa: SLF001


# --- the shared membership code ---------------------------------------------------------------------------------------

_PRESENT = {"entity_id": INPUT, "role": "line_live", "on_states": ["on"], "max_age_s": 120}
_GROUP = {
    "name": "Input",
    "members": ["a", "b", "c"],
    "mode": "ats",
    "preferred": "a",
    "input_present": _PRESENT,
    "position": {"entity_id": "sensor.pos", "role": "position", "state_map": {"U": "a"}},
}


def test_joined_member_strips_input_and_position() -> None:
    """A joining member loses its line-live on the input and its status on the position sensor, and gets group_id."""
    data = {
        "kind": "grid",
        "evidence": [
            {"entity_id": INPUT, "role": "line_live"},
            {"entity_id": "sensor.pos", "role": "status"},
            {"entity_id": "binary_sensor.own", "role": "line_live"},
        ],
    }

    result = joined_member(data, _GROUP, "grp")

    assert result == {
        "kind": "grid",
        "evidence": [{"entity_id": "binary_sensor.own", "role": "line_live"}],
        "group_id": "grp",
    }


def _group_entry(*, members: list[str], member_data: dict[str, dict[str, Any]] | None = None) -> MockConfigEntry:
    return MockConfigEntry(
        domain="load_shedder",
        data={},
        subentries_data=[
            subentry_data(
                sid, SUBENTRY_SOURCE, sid, {"kind": "grid", "group_id": "grp", **(member_data or {}).get(sid, {})}
            )
            for sid in members
        ],
    )


@pytest.mark.parametrize(
    ("members", "leaving", "own", "expected_members", "expected_mode"),
    [
        (["a", "b", "c"], ["c"], {}, ["a", "b"], "ats"),
        (["a", "b", "c"], ["a"], {}, ["b", "c"], "manual"),
    ],
)
def test_plan_leaving_keeps_a_group_of_two(
    members: list[str], leaving: list[str], own: dict[str, Any], expected_members: list[str], expected_mode: str
) -> None:
    """One of three leaves: that one loses group_id and keeps the rest; the group keeps two."""
    entry = _group_entry(members=members, member_data=own)
    group = {**_GROUP, "members": members}

    sources, after = plan_leaving(entry, group_id="grp", group=group, leaving=leaving)

    assert set(sources) == set(leaving)
    for sid in leaving:
        assert "group_id" not in sources[sid]
        assert sources[sid]["kind"] == "grid"
    assert after is not None
    assert after["members"] == expected_members
    assert after["mode"] == expected_mode
    assert ("preferred" in after) is (expected_mode == "ats")


def test_plan_leaving_group_of_two_is_deleted() -> None:
    """One of two leaves: the group goes and both give the input sensor back as their own line-live."""
    own = {"b": {"evidence": [{"entity_id": "binary_sensor.own", "role": "line_live"}]}}
    entry = _group_entry(members=["a", "b"], member_data=own)
    group = {**_GROUP, "members": ["a", "b"]}

    sources, after = plan_leaving(entry, group_id="grp", group=group, leaving=["a"])

    assert after is None
    assert sources["a"] == {"kind": "grid", "name": "a", "evidence": [_PRESENT]}
    assert sources["b"] == {
        "kind": "grid",
        "name": "b",
        "evidence": [{"entity_id": "binary_sensor.own", "role": "line_live"}],
    }


def test_plan_leaving_preferred_falls_back_to_manual() -> None:
    """The preferred source leaving removes preferred and puts the group in manual mode."""
    entry = _group_entry(members=["a", "b", "c"])

    _, after = plan_leaving(entry, group_id="grp", group={**_GROUP}, leaving=["a"])

    assert after is not None
    assert after["mode"] == "manual"
    assert "preferred" not in after


@pytest.mark.parametrize("leaving", [["gen"], ["gen", "gen2"]])
def test_plan_leaving_in_matches_plan_leaving(leaving: list[str]) -> None:
    """The entry-free planner gives the result ``plan_leaving`` gives for the entry's sources."""
    entry = _group_entry(members=["grid", "gen", "gen2"])
    group = {**_GROUP, "members": ["grid", "gen", "gen2"]}
    sources = {sub.subentry_id: sub.data for sub in entry.subentries.values() if sub.subentry_type == SUBENTRY_SOURCE}

    expected = plan_leaving(entry, group_id="grp", group=group, leaving=leaving)

    assert plan_leaving_in(sources, group=group, leaving=leaving) == expected
    assert (expected[1] is None) is (len(leaving) == 2)


@pytest.mark.parametrize(
    ("dissolves", "own", "expected_evidence"),
    [
        (False, [], []),
        (
            False,
            [{"entity_id": "binary_sensor.own", "role": "line_live"}],
            [{"entity_id": "binary_sensor.own", "role": "line_live"}],
        ),
        (True, [], [_PRESENT]),
        (
            True,
            [{"entity_id": "binary_sensor.own", "role": "line_live"}],
            [{"entity_id": "binary_sensor.own", "role": "line_live"}],
        ),
    ],
)
def test_left_member(dissolves: bool, own: list[dict[str, Any]], expected_evidence: list[dict[str, Any]]) -> None:
    """A leaving source loses group_id; when the group dissolves it gets the input sensor unless it has its own."""
    data = {"kind": "grid", "group_id": "grp", **({"evidence": own} if own else {})}

    result = left_member(data, _GROUP, group_dissolves=dissolves)

    assert "group_id" not in result
    assert result.get("evidence", []) == expected_evidence
    assert data["group_id"] == "grp"


async def test_group_add_input_error_shows_on_input_entity(hass: HomeAssistant) -> None:
    """The validator's evidence error is keyed to the field the add form shows."""
    entry = _entry()
    entry.add_to_hass(hass)
    result = await begin(hass, entry, SUBENTRY_INPUT_GROUP)

    with patch(
        "custom_components.load_shedder.config_flow_handler.input_group_flow.validate_group",
        side_effect=SourceInvalid("evidence_required", "input_present"),
    ):
        bad = await submit(hass, result, _add())

    assert bad["errors"] == {"input_entity": "evidence_required"}


# --- Edit menu ------------------------------------------------------------------------------------------------------

_POS = "select.ats_pos"
_OWN: dict[str, Any] = {"flow": {"entity_id": "sensor.own_p", "role": "flow", "threshold": 50, "max_age_s": 120}}
_STORED_PRESENT = {"entity_id": INPUT, "role": "line_live", "on_states": ["on"], "max_age_s": 120}


def _src(sid: str, kind: str, title: str, *, grouped: str | None = "grp", **data: Any) -> Any:
    return subentry_data(
        sid, SUBENTRY_SOURCE, title, {"kind": kind, **({"group_id": grouped} if grouped else {}), **data}
    )


def _grp(members: list[str] | None = None, **data: Any) -> Any:
    group = {"members": members or ["grid1", "gen1"], "mode": "manual", "input_present": dict(_STORED_PRESENT), **data}
    return subentry_data("grp", SUBENTRY_INPUT_GROUP, "Input", group)


def _group_site(*extra: Any, group: Any = None, sources: list[Any] | None = None) -> MockConfigEntry:
    return MockConfigEntry(
        domain="load_shedder",
        title="Home",
        data={"name": "Home"},
        subentries_data=[
            *(sources or [_src("grid1", "grid", "Mains", **_OWN), _src("gen1", "generator", "Genset", **_OWN)]),
            group or _grp(),
            *extra,
        ],
    )


async def _menu_page(hass: HomeAssistant, menu: dict[str, Any], page: str) -> dict[str, Any]:
    assert menu["type"] is FlowResultType.MENU, menu
    return await submit(hass, menu, {"next_step_id": page})


async def _data_of(entry: MockConfigEntry) -> dict[str, dict[str, Any]]:
    return {sid: dict(sub.data) for sid, sub in entry.subentries.items()}


async def test_group_edit_menu_entries(hass: HomeAssistant) -> None:
    """The menu offers one page per topic and describes the group as the draft has it."""
    entry = _group_site()
    entry.add_to_hass(hass)
    hass.states.async_set(INPUT, "on")

    menu = await reconfigure(hass, entry, "grp")

    assert menu["type"] is FlowResultType.MENU
    assert menu["step_id"] == "reconfigure"
    assert menu["menu_options"] == ["edit_members", "edit_input", "edit_mode", "edit_position", "save"]
    assert menu["description_placeholders"] == {
        "members": "Mains, Genset",
        "input_now": "on",
        "mode": "Manual",
        "position": "-",
    }


@pytest.mark.parametrize("input_age", [{"max_age_s": 120}, {}])
async def test_group_edit_unchanged_identical(hass: HomeAssistant, input_age: dict[str, Any]) -> None:
    """Every page submitted unchanged and Save stores the group and its members exactly as they were."""
    present = {"entity_id": INPUT, "role": "line_live", "on_states": ["on"], **input_age}
    position = {
        "entity_id": _POS,
        "role": "position",
        "state_map": {"Grid": "grid1", "Generator": "gen1"},
        "max_age_s": 600,
    }
    entry = _group_site(group=_grp(mode="ats", preferred="gen1", input_present=present, position=position))
    entry.add_to_hass(hass)
    hass.states.async_set(_POS, "Grid", {"options": ["Grid", "Generator"]})
    before = await _data_of(entry)

    menu = await reconfigure(hass, entry, "grp")
    page = await _menu_page(hass, menu, "edit_members")
    menu = await submit(hass, page, {"name": "Input", "members": ["grid1", "gen1"]})
    page = await _menu_page(hass, menu, "edit_input")
    menu = await submit(hass, page, {"input_present": {"entity_id": INPUT, "on_states": ["on"], "max_age_s": 120}})
    page = await _menu_page(hass, menu, "edit_mode")
    menu = await submit(hass, page, {"mode": "ats", "preferred": "gen1"})
    page = await _menu_page(hass, menu, "edit_position")
    page = await submit(hass, page, {"entity_id": _POS})
    assert page["step_id"] == "edit_position_map"
    menu = await submit(hass, page, {"Grid": "grid1", "Generator": "gen1"})
    done = await submit(hass, menu, {"next_step_id": "save"})

    assert done["reason"] == "reconfigure_successful"
    assert await _data_of(entry) == before


async def test_group_edit_remove_member_keeps_its_evidence(hass: HomeAssistant) -> None:
    """A removed member that has its own sensor loses only group_id; the group keeps two members."""
    entry = _group_site(
        group=_grp(["grid1", "gen1", "gen2"]),
        sources=[
            _src("grid1", "grid", "Mains", **_OWN),
            _src("gen1", "generator", "Genset", **_OWN),
            _src("gen2", "generator", "Spare", **_OWN),
        ],
    )
    entry.add_to_hass(hass)
    before = await _data_of(entry)

    page = await _menu_page(hass, await reconfigure(hass, entry, "grp"), "edit_members")
    menu = await submit(hass, page, {"name": "Input", "members": ["grid1", "gen1"]})
    await submit(hass, menu, {"next_step_id": "save"})

    assert entry.subentries["grp"].data["members"] == ["grid1", "gen1"]
    assert dict(entry.subentries["gen2"].data) == {k: v for k, v in before["gen2"].items() if k != "group_id"}
    assert "evidence" not in entry.subentries["gen2"].data
    assert dict(entry.subentries["grid1"].data) == before["grid1"]


async def test_group_edit_remove_member_without_sensor_refused(hass: HomeAssistant) -> None:
    """A removed member whose only evidence was the group is refused, and nothing is written."""
    entry = _group_site(
        group=_grp(["grid1", "gen1", "gen2"]),
        sources=[
            _src("grid1", "grid", "Mains", **_OWN),
            _src("gen1", "generator", "Genset", **_OWN),
            _src("gen2", "generator", "Spare"),
        ],
    )
    entry.add_to_hass(hass)
    before = await _data_of(entry)

    page = await _menu_page(hass, await reconfigure(hass, entry, "grp"), "edit_members")
    menu = await submit(hass, page, {"name": "Input", "members": ["grid1", "gen1"]})
    bad = await submit(hass, menu, {"next_step_id": "save"})

    assert bad["type"] is FlowResultType.FORM
    assert bad["step_id"] == "edit_members"
    assert bad["errors"] == {"members": "member_without_sensor"}
    assert bad["description_placeholders"]["source"] == "Spare"
    assert await _data_of(entry) == before


async def test_group_edit_add_member_gives_up_line_live(hass: HomeAssistant) -> None:
    """An added member's own line-live on the input sensor moves to the group; its other evidence stays."""
    other = {"entity_id": "binary_sensor.gen2_ok", "role": "line_live", "on_states": ["on"], "max_age_s": 120}
    entry = _group_site(
        sources=[
            _src("grid1", "grid", "Mains", **_OWN),
            _src("gen1", "generator", "Genset", **_OWN),
            _src("gen2", "generator", "Spare", grouped=None, evidence=[dict(_STORED_PRESENT), other]),
        ]
    )
    entry.add_to_hass(hass)

    page = await _menu_page(hass, await reconfigure(hass, entry, "grp"), "edit_members")
    menu = await submit(hass, page, {"name": "Input", "members": ["grid1", "gen1", "gen2"]})
    await submit(hass, menu, {"next_step_id": "save"})

    assert entry.subentries["gen2"].data["group_id"] == "grp"
    assert entry.subentries["gen2"].data["evidence"] == [other]
    assert entry.subentries["grp"].data["members"] == ["grid1", "gen1", "gen2"]


async def test_group_edit_preferred_leaving_resets_mode(hass: HomeAssistant) -> None:
    """Removing the preferred source puts the group in manual mode and drops preferred."""
    entry = _group_site(
        group=_grp(["grid1", "gen1", "gen2"], mode="ats", preferred="gen1"),
        sources=[
            _src("grid1", "grid", "Mains", **_OWN),
            _src("gen1", "generator", "Genset", **_OWN),
            _src("gen2", "generator", "Spare", **_OWN),
        ],
    )
    entry.add_to_hass(hass)

    page = await _menu_page(hass, await reconfigure(hass, entry, "grp"), "edit_members")
    menu = await submit(hass, page, {"name": "Input", "members": ["grid1", "gen2"]})
    await submit(hass, menu, {"next_step_id": "save"})

    group = entry.subentries["grp"].data
    assert group["mode"] == "manual"
    assert "preferred" not in group
    assert group["members"] == ["grid1", "gen2"]


async def test_group_edit_position_per_state_selects(hass: HomeAssistant) -> None:
    """A select position sensor gets one dropdown per state, pre-filled by kind, and the saved group parses."""
    entry = _group_site()
    entry.add_to_hass(hass)
    hass.states.async_set(_POS, "Grid", {"options": ["Grid", "Generator"]})

    seen: list[Any] = []
    page = await _menu_page(hass, await reconfigure(hass, entry, "grp"), "edit_position")
    seen.append(page["data_schema"])
    page = await submit(hass, page, {"entity_id": _POS})
    seen.append(page["data_schema"])
    assert page["step_id"] == "edit_position_map"
    suggested = {name: key.description["suggested_value"] for name, key in fields_of(page["data_schema"]).items()}
    assert suggested == {"Grid": "grid1", "Generator": "gen1"}
    menu = await submit(hass, page, suggested)
    await submit(hass, menu, {"next_step_id": "save"})

    assert parse_entry(entry).groups["grp"].position is not None
    assert entry.subentries["grp"].data["position"]["state_map"] == {"Grid": "grid1", "Generator": "gen1"}
    assert not any(isinstance(value, selector.ObjectSelector) for schema in seen for value in schema.schema.values())


async def test_group_edit_position_sensor_gone(hass: HomeAssistant) -> None:
    """A position sensor without a state still lists the states of its stored map."""
    position = {"entity_id": "sensor.pos", "role": "position", "state_map": {"U": "grid1"}}
    entry = _group_site(group=_grp(position=position))
    entry.add_to_hass(hass)

    page = await _menu_page(hass, await reconfigure(hass, entry, "grp"), "edit_position")
    page = await submit(hass, page, {"entity_id": "sensor.pos"})

    assert page["step_id"] == "edit_position_map"
    assert set(fields_of(page["data_schema"])) == {"U"}


async def test_group_edit_member_joined_other_group_meanwhile(hass: HomeAssistant) -> None:
    """A member that joined another group while the dialog was open is refused on the members page."""
    entry = _group_site(
        sources=[
            _src("grid1", "grid", "Mains", **_OWN),
            _src("gen1", "generator", "Genset", **_OWN),
            _src("gen2", "generator", "Spare", grouped=None, **_OWN),
            _src("gen3", "generator", "Third", grouped=None, **_OWN),
        ]
    )
    entry.add_to_hass(hass)
    page = await _menu_page(hass, await reconfigure(hass, entry, "grp"), "edit_members")
    menu = await submit(hass, page, {"name": "Input", "members": ["grid1", "gen1", "gen2"]})
    hass.config_entries.async_add_subentry(
        entry,
        ConfigSubentry(
            data=MappingProxyType(
                {"name": "Other", "members": ["gen2", "gen3"], "mode": "manual", "input_present": dict(_STORED_PRESENT)}
            ),
            subentry_id="grp2",
            subentry_type=SUBENTRY_INPUT_GROUP,
            title="Other",
            unique_id=None,
        ),
    )
    before = await _data_of(entry)

    bad = await submit(hass, menu, {"next_step_id": "save"})

    assert bad["step_id"] == "edit_members"
    assert bad["errors"] == {"members": "member_in_other_group"}
    assert await _data_of(entry) == before


async def test_group_edit_close_writes_nothing(hass: HomeAssistant) -> None:
    """Closing the dialog after edits writes nothing."""
    entry = _group_site()
    entry.add_to_hass(hass)
    before = await _data_of(entry)

    page = await _menu_page(hass, await reconfigure(hass, entry, "grp"), "edit_members")
    menu = await submit(hass, page, {"name": "Renamed", "members": ["grid1", "gen1"]})
    hass.config_entries.subentries.async_abort(menu["flow_id"])

    assert await _data_of(entry) == before


# --- ported from tests/test_subentry_flows.py -------------------------------------------------------------------------


async def test_group_edit_pages_update_group(hass: HomeAssistant) -> None:
    """The members page pre-fills the group, links new members and unlinks removed ones."""
    entry = _group_site(
        sources=[
            _src("grid1", "grid", "Mains", **_OWN),
            _src("gen1", "generator", "Genset", **_OWN),
            _src("gen2", "generator", "Gen2", grouped=None, **_OWN),
        ]
    )
    entry.add_to_hass(hass)

    page = await _menu_page(hass, await reconfigure(hass, entry, "grp"), "edit_members")
    members = fields_of(page["data_schema"])["members"]
    assert members.description == {"suggested_value": ["grid1", "gen1"]}
    menu = await submit(hass, page, {"name": "Input", "members": ["grid1", "gen2"]})
    result = await submit(hass, menu, {"next_step_id": "save"})

    assert result["type"] is FlowResultType.ABORT
    assert result["reason"] == "reconfigure_successful"
    assert entry.subentries["grp"].data["members"] == ["grid1", "gen2"]
    assert entry.subentries["grid1"].data["group_id"] == "grp"
    assert entry.subentries["gen2"].data["group_id"] == "grp"
    assert "group_id" not in entry.subentries["gen1"].data


async def test_group_edit_position_offers_no_maximum_age(hass: HomeAssistant) -> None:
    """The position page asks for the sensor only."""
    entry = _group_site()
    entry.add_to_hass(hass)

    page = await _menu_page(hass, await reconfigure(hass, entry, "grp"), "edit_position")

    assert list(fields_of(page["data_schema"])) == ["entity_id"]


async def test_group_edit_position_age_kept_for_same_sensor(hass: HomeAssistant) -> None:
    """The same position sensor with a new map keeps the stored age; another sensor drops it."""
    position = {"entity_id": "sensor.ats_pos", "role": "position", "state_map": {"U": "grid1"}, "max_age_s": 30}
    entry = _group_site(group=_grp(position=position))
    entry.add_to_hass(hass)
    hass.states.async_set("select.other_pos", "X", {"options": ["X"]})

    page = await _menu_page(hass, await reconfigure(hass, entry, "grp"), "edit_position")
    page = await submit(hass, page, {"entity_id": "sensor.ats_pos"})
    menu = await submit(hass, page, {"U": "gen1"})
    await submit(hass, menu, {"next_step_id": "save"})
    assert entry.subentries["grp"].data["position"] == {**position, "state_map": {"U": "gen1"}}

    page = await _menu_page(hass, await reconfigure(hass, entry, "grp"), "edit_position")
    page = await submit(hass, page, {"entity_id": "select.other_pos"})
    menu = await submit(hass, page, {"X": "grid1"})
    await submit(hass, menu, {"next_step_id": "save"})
    assert entry.subentries["grp"].data["position"] == {
        "entity_id": "select.other_pos",
        "role": "position",
        "state_map": {"X": "grid1"},
    }


async def test_group_edit_drops_deleted_member(hass: HomeAssistant) -> None:
    """A member id that is no longer a source is not offered and does not count toward the two-member rule."""
    entry = _group_site()
    entry.add_to_hass(hass)
    hass.config_entries.async_remove_subentry(entry, "gen1")

    page = await _menu_page(hass, await reconfigure(hass, entry, "grp"), "edit_members")
    members = fields_of(page["data_schema"])["members"]
    assert members.description == {"suggested_value": ["grid1"]}
    bad = await submit(hass, page, {"name": "Input", "members": ["grid1"]})

    assert bad["errors"] == {"members": "members_required"}


async def test_group_edit_input_numeric_needs_threshold(hass: HomeAssistant) -> None:
    """A numeric input sensor needs a threshold; with one it is stored without on-states."""
    entry = _group_site()
    entry.add_to_hass(hass)
    power_state(hass, "sensor.input_v", "230", "V", "voltage")

    page = await _menu_page(hass, await reconfigure(hass, entry, "grp"), "edit_input")
    assert list(section_fields(page, "input_present")) == ["entity_id", "threshold", "on_states", "max_age_s"]
    bad = await submit(hass, page, {"input_present": {"entity_id": "sensor.input_v", "max_age_s": 120}})
    assert bad["step_id"] == "edit_input"
    assert bad["errors"] == {"input_present": "threshold_required"}
    menu = await submit(
        hass, bad, {"input_present": {"entity_id": "sensor.input_v", "threshold": 150, "max_age_s": 120}}
    )
    await submit(hass, menu, {"next_step_id": "save"})

    assert entry.subentries["grp"].data["input_present"] == {
        "entity_id": "sensor.input_v",
        "role": "line_live",
        "max_age_s": 120,
        "threshold": 150,
    }


# --- Save writes only what changed ------------------------------------------------------------------------------------

_ODD_POSITION = {"entity_id": _POS, "role": "position", "state_map": {"U": "grid1", "V": "gone"}}
_ODD_PRESENT = {"entity_id": INPUT, "role": "line_live", "on_states": ["on"]}
_VALID_POSITION = {**_ODD_POSITION, "state_map": {"U": "grid1", "V": "gen1"}}
_ODD_A = {"preferred": "gen1", "legacy": 1, "input_present": _ODD_PRESENT, "position": _ODD_POSITION}
_ODD_B = {"mode": "ats", "preferred": "gone", "legacy": 1, "input_present": _ODD_PRESENT, "position": _ODD_POSITION}


def _odd_group(**data: Any) -> Any:
    """A group no add flow produces: no mode or a ghost preferred, an unknown key, a map naming a deleted source."""
    group = {"members": ["grid1", "gen1"], **data}
    return subentry_data("grp", SUBENTRY_INPUT_GROUP, "Input", group)


async def _unchanged_pages(
    hass: HomeAssistant, entry: MockConfigEntry, *, skip: tuple[str, ...] = ()
) -> dict[str, Any]:
    """Submit every page of the group's Edit menu with what it shows; return the menu."""
    stored = entry.subentries["grp"].data
    menu = await reconfigure(hass, entry, "grp")
    if "edit_members" not in skip:
        page = await _menu_page(hass, menu, "edit_members")
        menu = await submit(hass, page, {"name": "Input", "members": ["grid1", "gen1"]})
    if "edit_input" not in skip:
        page = await _menu_page(hass, menu, "edit_input")
        menu = await submit(hass, page, {"input_present": {"entity_id": INPUT, "on_states": ["on"], "max_age_s": 120}})
    if "edit_mode" not in skip:
        page = await _menu_page(hass, menu, "edit_mode")
        shown = {"mode": stored.get("mode", "manual")}
        if shown["mode"] == "ats":
            shown["preferred"] = stored["preferred"]
        menu = await submit(hass, page, shown)
    if "edit_position" not in skip:
        page = await _menu_page(hass, menu, "edit_position")
        page = await submit(hass, page, {"entity_id": _POS})
        menu = await submit(hass, page, dict(stored["position"]["state_map"]))
    return menu


@pytest.mark.parametrize("odd", [_ODD_A, _ODD_B])
async def test_group_edit_odd_shape_unchanged_identical(hass: HomeAssistant, odd: dict[str, Any]) -> None:
    """A group saved by no add flow saves back unchanged, with no error, after every page is submitted unchanged."""
    entry = _group_site(group=_odd_group(**odd))
    entry.add_to_hass(hass)
    hass.states.async_set(_POS, "U", {"options": ["U", "V"]})
    before = await _data_of(entry)

    menu = await _unchanged_pages(hass, entry)
    done = await submit(hass, menu, {"next_step_id": "save"})

    assert done["type"] is FlowResultType.ABORT
    assert done["reason"] == "reconfigure_successful"
    assert await _data_of(entry) == before


async def test_group_edit_nothing_changed_is_not_validated(hass: HomeAssistant) -> None:
    """Saving without a change ends the flow even when the stored group would not pass validation."""
    entry = _group_site(group=_odd_group(mode="ats", preferred="gone", input_present={}))
    entry.add_to_hass(hass)
    before = await _data_of(entry)

    menu = await reconfigure(hass, entry, "grp")
    done = await submit(hass, menu, {"next_step_id": "save"})

    assert done["reason"] == "reconfigure_successful"
    assert await _data_of(entry) == before


async def test_group_edit_one_change_writes_only_that_key(hass: HomeAssistant) -> None:
    """Changing the mode on an odd group writes the mode and leaves the other odd keys as they were."""
    entry = _group_site(group=_odd_group(**{**_ODD_A, "position": _VALID_POSITION}))
    entry.add_to_hass(hass)
    hass.states.async_set(_POS, "U", {"options": ["U", "V"]})
    before = await _data_of(entry)

    menu = await _unchanged_pages(hass, entry, skip=("edit_mode",))
    page = await _menu_page(hass, menu, "edit_mode")
    menu = await submit(hass, page, {"mode": "ats", "preferred": "gen1"})
    await submit(hass, menu, {"next_step_id": "save"})

    assert dict(entry.subentries["grp"].data) == {**before["grp"], "mode": "ats"}


async def test_group_edit_rename_writes_only_the_name(hass: HomeAssistant) -> None:
    """Renaming an odd group adds the name and nothing else."""
    entry = _group_site(group=_odd_group(**{**_ODD_A, "position": _VALID_POSITION}))
    entry.add_to_hass(hass)
    hass.states.async_set(_POS, "U", {"options": ["U", "V"]})
    before = await _data_of(entry)

    menu = await reconfigure(hass, entry, "grp")
    page = await _menu_page(hass, menu, "edit_members")
    menu = await submit(hass, page, {"name": "Renamed", "members": ["grid1", "gen1"]})
    await submit(hass, menu, {"next_step_id": "save"})

    assert dict(entry.subentries["grp"].data) == {**before["grp"], "name": "Renamed"}
    assert entry.subentries["grp"].title == "Renamed"


async def _rename(hass: HomeAssistant, entry: MockConfigEntry) -> dict[str, Any]:
    """Change the name, then Save."""
    menu = await reconfigure(hass, entry, "grp")
    page = await _menu_page(hass, menu, "edit_members")
    menu = await submit(hass, page, {"name": "Renamed", "members": ["grid1", "gen1"]})
    return await submit(hass, menu, {"next_step_id": "save"})


async def test_group_edit_save_preferred_error_goes_to_mode_page(hass: HomeAssistant) -> None:
    """A stored preferred source that is not a member is refused on the mode page when something else changed."""
    entry = _group_site(group=_odd_group(mode="ats", preferred="gone", input_present=dict(_STORED_PRESENT)))
    entry.add_to_hass(hass)
    before = await _data_of(entry)

    bad = await _rename(hass, entry)

    assert bad["step_id"] == "edit_mode"
    assert bad["errors"] == {"preferred": "preferred_required"}
    assert await _data_of(entry) == before


async def test_group_edit_save_evidence_error_goes_to_input_page(hass: HomeAssistant) -> None:
    """A stored group without an input sensor is refused on the input page when something else changed."""
    entry = _group_site(group=_odd_group(mode="manual", input_present={}))
    entry.add_to_hass(hass)

    bad = await _rename(hass, entry)

    assert bad["step_id"] == "edit_input"
    assert bad["errors"] == {"input_present": "evidence_required"}


async def test_group_edit_save_position_map_error_goes_to_map_page(hass: HomeAssistant) -> None:
    """A stored position map that names a deleted source is refused on the map page, as a base error."""
    entry = _group_site(group=_odd_group(mode="manual", input_present=dict(_STORED_PRESENT), position=_ODD_POSITION))
    entry.add_to_hass(hass)
    hass.states.async_set(_POS, "U", {"options": ["U", "V"]})

    bad = await _rename(hass, entry)

    assert bad["step_id"] == "edit_position_map"
    assert bad["errors"] == {"base": "invalid_position_map"}


async def test_group_edit_mode_page_needs_preferred_for_ats(hass: HomeAssistant) -> None:
    """Choosing the automatic transfer switch without a preferred source is refused on the mode page itself."""
    entry = _group_site()
    entry.add_to_hass(hass)

    page = await _menu_page(hass, await reconfigure(hass, entry, "grp"), "edit_mode")
    bad = await submit(hass, page, {"mode": "ats"})
    assert bad["step_id"] == "edit_mode"
    assert bad["errors"] == {"preferred": "preferred_required"}
    menu = await submit(hass, bad, {"mode": "ats", "preferred": "grid1"})
    await submit(hass, menu, {"next_step_id": "save"})

    assert entry.subentries["grp"].data["mode"] == "ats"
    assert entry.subentries["grp"].data["preferred"] == "grid1"


async def test_group_edit_clearing_the_position_sensor_removes_it(hass: HomeAssistant) -> None:
    """Submitting the position page without a sensor removes the position."""
    entry = _group_site(group=_grp(position={"entity_id": _POS, "role": "position", "state_map": {"U": "grid1"}}))
    entry.add_to_hass(hass)

    page = await _menu_page(hass, await reconfigure(hass, entry, "grp"), "edit_position")
    menu = await submit(hass, page, {})
    await submit(hass, menu, {"next_step_id": "save"})

    assert "position" not in entry.subentries["grp"].data


async def test_group_edit_ghost_option_is_named(hass: HomeAssistant) -> None:
    """A deleted source that a page still shows is offered as "Removed source", under its own value."""
    entry = _group_site(group=_odd_group(mode="ats", preferred="gone", input_present=dict(_STORED_PRESENT)))
    entry.add_to_hass(hass)

    page = await _menu_page(hass, await reconfigure(hass, entry, "grp"), "edit_mode")

    options = page["data_schema"].schema[fields_of(page["data_schema"])["preferred"]].config["options"]
    assert {option["value"]: option["label"] for option in options} == {
        "grid1": "Mains",
        "gen1": "Genset",
        "gone": "Removed source",
    }
    menu = await submit(hass, page, {"mode": "ats", "preferred": "gone"})
    assert menu["type"] is FlowResultType.MENU


async def test_group_edit_ghost_map_option_is_named(hass: HomeAssistant) -> None:
    """The position map offers a deleted member as "Removed source" too, and an unchanged submit passes."""
    entry = _group_site(group=_odd_group(mode="manual", input_present=dict(_STORED_PRESENT), position=_ODD_POSITION))
    entry.add_to_hass(hass)
    hass.states.async_set(_POS, "U", {"options": ["U", "V"]})

    page = await _menu_page(hass, await reconfigure(hass, entry, "grp"), "edit_position")
    page = await submit(hass, page, {"entity_id": _POS})

    options = page["data_schema"].schema[fields_of(page["data_schema"])["V"]].config["options"]
    assert {option["value"]: option["label"] for option in options}["gone"] == "Removed source"
    menu = await submit(hass, page, {"U": "grid1", "V": "gone"})
    assert menu["type"] is FlowResultType.MENU


async def test_group_edit_mode_back_to_default_stays_absent(hass: HomeAssistant) -> None:
    """A group stored without a mode stays so when a second visit sets the mode back to manual."""
    group = subentry_data(
        "grp", SUBENTRY_INPUT_GROUP, "Input", {"members": MEMBERS, "input_present": dict(_STORED_PRESENT)}
    )
    entry = _group_site(group=group)
    entry.add_to_hass(hass)
    before = await _data_of(entry)
    assert "mode" not in before["grp"]

    menu = await reconfigure(hass, entry, "grp")
    menu = await submit(hass, await _menu_page(hass, menu, "edit_mode"), {"mode": "ats", "preferred": "grid1"})
    menu = await submit(hass, await _menu_page(hass, menu, "edit_mode"), {"mode": "manual"})
    await submit(hass, menu, {"next_step_id": "save"})

    assert await _data_of(entry) == before


async def test_group_edit_input_age_back_to_default_stays_absent(hass: HomeAssistant) -> None:
    """An input sensor stored without a maximum age stays so when a second visit sets the age back to the default."""
    present = {"entity_id": INPUT, "role": "line_live", "on_states": ["on"]}
    entry = _group_site(group=_grp(input_present=present))
    entry.add_to_hass(hass)
    before = await _data_of(entry)

    menu = await reconfigure(hass, entry, "grp")
    menu = await submit(
        hass,
        await _menu_page(hass, menu, "edit_input"),
        {"input_present": {"entity_id": INPUT, "on_states": ["on"], "max_age_s": 60}},
    )
    menu = await submit(
        hass,
        await _menu_page(hass, menu, "edit_input"),
        {"input_present": {"entity_id": INPUT, "on_states": ["on"], "max_age_s": 120}},
    )
    await submit(hass, menu, {"next_step_id": "save"})

    assert await _data_of(entry) == before


async def test_group_edit_input_on_states_back_to_default_stays_absent(hass: HomeAssistant) -> None:
    """An input sensor stored without on-states stays so when a second visit sets them back to the default."""
    present = {"entity_id": INPUT, "role": "line_live", "max_age_s": 120}
    entry = _group_site(group=_grp(input_present=present))
    entry.add_to_hass(hass)
    before = await _data_of(entry)

    menu = await reconfigure(hass, entry, "grp")
    for states in (["off"], ["on"]):
        page = await _menu_page(hass, menu, "edit_input")
        menu = await submit(hass, page, {"input_present": {"entity_id": INPUT, "on_states": states, "max_age_s": 120}})
    await submit(hass, menu, {"next_step_id": "save"})

    assert await _data_of(entry) == before
