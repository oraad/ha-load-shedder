"""Tests for the input group subentry flow: the short add form and the code it shares with the source flow."""

from datetime import timedelta
from typing import Any
from unittest.mock import patch

import pytest
from pytest_homeassistant.common import MockConfigEntry, async_fire_time_changed

from custom_components.load_shedder.config_flow_handler.groups import joined_member, left_member, plan_leaving
from custom_components.load_shedder.config_flow_handler.input_group_flow import InputGroupSubentryFlow
from custom_components.load_shedder.config_flow_handler.validators.source import SourceInvalid, validate_group
from custom_components.load_shedder.const import SUBENTRY_INPUT_GROUP, SUBENTRY_SOURCE
from custom_components.load_shedder.data import parse_entry
from homeassistant.config_entries import ConfigEntryState
from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import FlowResultType
from homeassistant.util import dt as dt_util

from .flow_helpers import (  # noqa: TID251 - shared test builders
    GROUP_PRESENT,
    begin,
    fields_of,
    make_subentry,
    power_state,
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
