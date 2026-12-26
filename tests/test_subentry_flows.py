"""Tests for the source and input group subentry flows."""

from datetime import datetime, timedelta
from types import MappingProxyType
from typing import Any
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from pytest_homeassistant.common import MockConfigEntry, async_fire_time_changed

from custom_components.load_shedder.config_flow_handler import live
from custom_components.load_shedder.const import DOMAIN, SUBENTRY_INPUT_GROUP, SUBENTRY_SOURCE, SUBENTRY_TIER
from custom_components.load_shedder.data import parse_entry
from homeassistant.config_entries import ConfigEntryState, ConfigSubentry, ConfigSubentryData
from homeassistant.const import CONF_NAME
from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import FlowResultType
from homeassistant.util import dt as dt_util

from .flow_helpers import (  # noqa: TID251 - shared test builders
    GRID_POWER,
    GROUP_PRESENT,
    begin,
    fields_of,
    flow_site,
    legacy_tier_input,
    make_subentry,
    position_fields,
    power_state,
    reconfigure,
    section_fields,
    source_entry,
    subentry_data,
    submit,
    tier_sub,
)

# --- input groups ---------------------------------------------------------------------------------------------------


async def test_input_group_requires_two_members(hass: HomeAssistant) -> None:
    """A group needs at least two member sources."""
    entry = source_entry(("grid1", "grid", "Mains"), ("gen1", "generator", "Genset"))
    entry.add_to_hass(hass)
    result = await begin(hass, entry, SUBENTRY_INPUT_GROUP)
    assert result["step_id"] == "user"

    bad = await submit(
        hass, result, {CONF_NAME: "Input", "members": ["grid1"], "input_present": GROUP_PRESENT, "mode": "manual"}
    )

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


async def test_input_group_created_links_members(hass: HomeAssistant) -> None:
    """Saving a group stores it, sets group_id on both members, and the entry reloads once and parses."""
    entry = source_entry(("grid1", "grid", "Mains"), ("gen1", "generator", "Genset"))
    entry.add_to_hass(hass)
    hass.states.async_set("binary_sensor.input_live", "on")
    result = await begin(hass, entry, SUBENTRY_INPUT_GROUP)

    result = await submit(
        hass,
        result,
        {
            CONF_NAME: "Input",
            "members": ["grid1", "gen1"],
            "input_present": GROUP_PRESENT,
            "mode": "ats",
            "preferred": "grid1",
            "position": {"entity_id": "sensor.ats_pos", "state_map": {"Utility": "grid1", "Generator": "gen1"}},
        },
    )

    assert result["type"] is FlowResultType.ABORT
    assert result["reason"] == "group_created"
    (group,) = entry.get_subentries_of_type(SUBENTRY_INPUT_GROUP)
    assert group.title == "Input"
    assert group.data["members"] == ["grid1", "gen1"]
    assert group.data["mode"] == "ats"
    assert group.data["preferred"] == "grid1"
    assert group.data["input_present"] == {
        "entity_id": "binary_sensor.input_live",
        "role": "line_live",
        "on_states": ["on"],
        "max_age_s": 120,
    }
    assert group.data["position"] == {
        "entity_id": "sensor.ats_pos",
        "role": "position",
        "state_map": {"Utility": "grid1", "Generator": "gen1"},
    }
    assert entry.subentries["grid1"].data["group_id"] == group.subentry_id
    assert entry.subentries["gen1"].data["group_id"] == group.subentry_id
    config = parse_entry(entry)
    assert config.groups[group.subentry_id].members == ("grid1", "gen1")
    assert config.groups[group.subentry_id].position is not None
    assert config.sources["grid1"].group_id == group.subentry_id


async def test_input_group_reload_loaded(hass: HomeAssistant, init_integration: MockConfigEntry) -> None:
    """Adding a group to a loaded entry reloads it to LOADED."""
    for sid, kind in (("grid1", "grid"), ("gen1", "generator")):
        hass.config_entries.async_add_subentry(
            init_integration,
            make_subentry(sid, kind),
        )
    result = await begin(hass, init_integration, SUBENTRY_INPUT_GROUP)
    await submit(
        hass,
        result,
        {CONF_NAME: "Input", "members": ["grid1", "gen1"], "input_present": GROUP_PRESENT, "mode": "manual"},
    )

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
    await submit(
        hass,
        first,
        {CONF_NAME: "A", "members": ["grid1", "gen1"], "input_present": GROUP_PRESENT, "mode": "manual"},
    )

    second = await begin(hass, entry, SUBENTRY_INPUT_GROUP)
    bad = await submit(
        hass,
        second,
        {CONF_NAME: "B", "members": ["gen1", "gen2"], "input_present": GROUP_PRESENT, "mode": "manual"},
    )

    assert bad["errors"] == {"members": "member_in_other_group"}


async def test_input_group_preferred_required_for_ats(hass: HomeAssistant) -> None:
    """ATS mode needs a preferred member that is one of the members."""
    entry = source_entry(("grid1", "grid", "Mains"), ("gen1", "generator", "Genset"), ("gen2", "generator", "Spare"))
    entry.add_to_hass(hass)
    result = await begin(hass, entry, SUBENTRY_INPUT_GROUP)
    base = {CONF_NAME: "Input", "members": ["grid1", "gen1"], "input_present": GROUP_PRESENT, "mode": "ats"}

    missing = await submit(hass, result, base)
    stranger = await submit(hass, result, {**base, "preferred": "gen2"})

    assert missing["errors"] == {"preferred": "preferred_required"}
    assert stranger["errors"] == {"preferred": "preferred_required"}


async def test_input_group_position_map_must_name_members(hass: HomeAssistant) -> None:
    """A position state must map to a member of the group."""
    entry = source_entry(("grid1", "grid", "Mains"), ("gen1", "generator", "Genset"))
    entry.add_to_hass(hass)
    result = await begin(hass, entry, SUBENTRY_INPUT_GROUP)
    base = {CONF_NAME: "Input", "members": ["grid1", "gen1"], "input_present": GROUP_PRESENT, "mode": "manual"}

    bad = await submit(hass, result, {**base, "position": {"entity_id": "sensor.pos", "state_map": {"a": "nobody"}}})
    bad_type = await submit(hass, result, {**base, "position": {"entity_id": "sensor.pos", "state_map": "text"}})

    assert bad["errors"] == {"position": "invalid_position_map"}
    assert bad_type["errors"] == {"position": "invalid_position_map"}


async def test_input_group_numeric_presence_needs_threshold(hass: HomeAssistant) -> None:
    """A voltage sensor as the group's input evidence needs a threshold; with one it is stored."""
    entry = source_entry(("grid1", "grid", "Mains"), ("gen1", "generator", "Genset"))
    entry.add_to_hass(hass)
    power_state(hass, "sensor.input_v", "230", "V", "voltage")
    result = await begin(hass, entry, SUBENTRY_INPUT_GROUP)
    base = {CONF_NAME: "Input", "members": ["grid1", "gen1"], "mode": "manual"}

    bad = await submit(hass, result, {**base, "input_present": {"entity_id": "sensor.input_v"}})
    assert bad["errors"] == {"input_present": "threshold_required"}
    await submit(hass, result, {**base, "input_present": {"entity_id": "sensor.input_v", "threshold": 150}})

    (group,) = entry.get_subentries_of_type(SUBENTRY_INPUT_GROUP)
    assert group.data["input_present"]["threshold"] == 150
    assert "on_states" not in group.data["input_present"]


async def test_input_group_reconfigure_updates_members(hass: HomeAssistant) -> None:
    """Reconfiguring a group pre-fills it, links new members and unlinks removed ones."""
    entry = MockConfigEntry(
        domain=DOMAIN,
        title="Home",
        data={CONF_NAME: "Home"},
        subentries_data=[
            ConfigSubentryData(
                subentry_id="grid1",
                subentry_type=SUBENTRY_SOURCE,
                title="Mains",
                unique_id=None,
                data={"kind": "grid", "name": "Mains", "group_id": "grp"},
            ),
            ConfigSubentryData(
                subentry_id="gen1",
                subentry_type=SUBENTRY_SOURCE,
                title="Gen",
                unique_id=None,
                data={"kind": "generator", "name": "Gen", "group_id": "grp"},
            ),
            ConfigSubentryData(
                subentry_id="gen2",
                subentry_type=SUBENTRY_SOURCE,
                title="Gen2",
                unique_id=None,
                data={"kind": "generator", "name": "Gen2"},
            ),
            ConfigSubentryData(
                subentry_id="grp",
                subentry_type=SUBENTRY_INPUT_GROUP,
                title="Input",
                unique_id=None,
                data={
                    "name": "Input",
                    "members": ["grid1", "gen1"],
                    "mode": "manual",
                    "input_present": {
                        "entity_id": "binary_sensor.input_live",
                        "role": "line_live",
                        "on_states": ["on"],
                        "max_age_s": 120,
                    },
                },
            ),
        ],
    )
    entry.add_to_hass(hass)

    result = await reconfigure(hass, entry, "grp")
    assert result["step_id"] == "reconfigure"
    members = next(key for key in result["data_schema"].schema if key == "members")
    assert members.description == {"suggested_value": ["grid1", "gen1"]}
    result = await submit(
        hass,
        result,
        {CONF_NAME: "Input", "members": ["grid1", "gen2"], "input_present": GROUP_PRESENT, "mode": "manual"},
    )

    assert result["type"] is FlowResultType.ABORT
    assert result["reason"] == "reconfigure_successful"
    assert entry.subentries["grp"].data["members"] == ["grid1", "gen2"]
    assert entry.subentries["grid1"].data["group_id"] == "grp"
    assert entry.subentries["gen2"].data["group_id"] == "grp"
    assert "group_id" not in entry.subentries["gen1"].data


async def test_input_group_position_offers_no_maximum_age(hass: HomeAssistant) -> None:
    """The position section asks for the sensor and its state map only."""
    entry = source_entry(("grid1", "grid", "Mains"), ("gen1", "generator", "Genset"))
    entry.add_to_hass(hass)

    result = await begin(hass, entry, SUBENTRY_INPUT_GROUP)

    assert position_fields(result) == {"entity_id", "state_map"}


async def test_input_group_reconfigure_keeps_a_stored_position_age(hass: HomeAssistant) -> None:
    """A group with a stored position age reconfigures without the field and keeps the stored value."""
    position = {"entity_id": "sensor.ats_pos", "role": "position", "state_map": {"U": "grid1"}, "max_age_s": 30}
    present = {"entity_id": "binary_sensor.input_live", "role": "line_live", "on_states": ["on"], "max_age_s": 120}
    entry = source_entry(("grid1", "grid", "Mains"), ("gen1", "generator", "Genset"), extra={"group_id": "grp"})
    entry.add_to_hass(hass)
    hass.config_entries.async_add_subentry(
        entry,
        ConfigSubentry(
            data=MappingProxyType(
                {
                    "name": "Input",
                    "members": ["grid1", "gen1"],
                    "mode": "manual",
                    "input_present": present,
                    "position": position,
                }
            ),
            subentry_id="grp",
            subentry_type=SUBENTRY_INPUT_GROUP,
            title="Input",
            unique_id=None,
        ),
    )
    assert parse_entry(entry).groups["grp"].position is not None

    result = await reconfigure(hass, entry, "grp")
    assert position_fields(result) == {"entity_id", "state_map"}
    result = await submit(
        hass,
        result,
        {
            CONF_NAME: "Input",
            "members": ["grid1", "gen1"],
            "input_present": GROUP_PRESENT,
            "mode": "manual",
            "position": {"entity_id": "sensor.ats_pos", "state_map": {"U": "grid1"}},
        },
    )

    assert result["reason"] == "reconfigure_successful"
    assert entry.subentries["grp"].data["position"] == position


async def test_input_group_name_required(hass: HomeAssistant) -> None:
    """A blank group name is refused."""
    entry = source_entry(("grid1", "grid", "Mains"), ("gen1", "generator", "Genset"))
    entry.add_to_hass(hass)
    result = await begin(hass, entry, SUBENTRY_INPUT_GROUP)

    bad = await submit(
        hass,
        result,
        {CONF_NAME: " ", "members": ["grid1", "gen1"], "input_present": GROUP_PRESENT, "mode": "manual"},
    )

    assert bad["errors"] == {CONF_NAME: "name_required"}


# --- supported types -----------------------------------------------------------------------------------------------


async def test_supported_subentry_types(config_entry: MockConfigEntry) -> None:
    """The source, input group, tier and load flows are registered."""
    from custom_components.load_shedder.config_flow_handler import LoadShedderConfigFlowHandler  # noqa: PLC0415

    types = LoadShedderConfigFlowHandler.async_get_supported_subentry_types(config_entry)

    assert set(types) == {"source", "input_group", "tier", "load"}


# --- live helpers ---------------------------------------------------------------------------------------------------


async def test_update_interval_unknown_without_recorder(hass: HomeAssistant) -> None:
    """Without the recorder the measured update interval is unknown."""
    assert await live.async_recent_update_times(hass, GRID_POWER) == []
    assert await live.async_update_interval_s(hass, GRID_POWER) is None


async def test_update_times_come_from_recorder_history(hass: HomeAssistant) -> None:
    """With the recorder loaded, the update times are the last_updated of the last state changes."""
    base = datetime(2026, 1, 1, tzinfo=dt_util.UTC)
    states = [MagicMock(last_updated=base + timedelta(seconds=3 * index)) for index in range(4)]
    instance = MagicMock()
    instance.async_add_executor_job = AsyncMock(return_value={GRID_POWER: states})
    hass.config.components.add("recorder")

    with patch.object(live, "get_instance", return_value=instance):
        assert await live.async_update_interval_s(hass, GRID_POWER) == 3
        instance.async_add_executor_job.return_value = {}
        assert await live.async_recent_update_times(hass, GRID_POWER) == []


@pytest.mark.parametrize(
    ("state", "attributes", "sign", "expected"),
    [
        ("820", {"unit_of_measurement": "W"}, 1, "820 W"),
        ("-820", {"unit_of_measurement": "W"}, -1, "820 W"),
        ("1.5", {"unit_of_measurement": "kW"}, 1, "1500 W"),
        ("1500", {"unit_of_measurement": "mA"}, 1, "1.5 A"),
        ("229.4", {"unit_of_measurement": "V"}, 1, "229.4 V"),
        ("64", {"unit_of_measurement": "%"}, 1, "64 %"),
        ("100", {"unit_of_measurement": "kWh"}, 1, "100 kWh"),
        ("2500", {"unit_of_measurement": "Wh"}, 1, "2.5 kWh"),
        ("0", {"unit_of_measurement": "W"}, -1, "0 W"),
        ("-0.02", {"unit_of_measurement": "W"}, 1, "0 W"),
        ("0", {"unit_of_measurement": "A"}, -1, "0 A"),
        ("on", {}, 1, "on"),
        ("nan", {"unit_of_measurement": "W"}, 1, "-"),
        ("unavailable", {}, 1, "-"),
        ("5", {"unit_of_measurement": "bananas"}, 1, "-"),
    ],
)
async def test_live_text(hass: HomeAssistant, state: str, attributes: dict[str, Any], sign: int, expected: str) -> None:
    """Live text interprets the sensor with the Task 3 readers; bad input is a dash, never 0."""
    hass.states.async_set("sensor.x", state, attributes)

    assert live.live_text(hass, "sensor.x", sign) == expected


async def test_live_text_missing_entity(hass: HomeAssistant) -> None:
    """An entity that does not exist reads as a dash."""
    assert live.live_text(hass, "sensor.nope") == "-"
    assert live.live_text(hass, None) == "-"


@pytest.mark.parametrize(
    ("entity_id", "state", "attributes", "expected"),
    [
        ("sensor.nope", None, {}, True),
        ("sensor.unit", "5", {"unit_of_measurement": "V"}, True),
        ("sensor.cls", "5", {"state_class": "measurement"}, True),
        ("sensor.bare_number", "5", {}, True),
        ("sensor.text", "online", {}, False),
        ("binary_sensor.mains", "on", {}, False),
    ],
)
async def test_is_numeric_entity(
    hass: HomeAssistant, entity_id: str, state: str | None, attributes: dict[str, Any], expected: bool
) -> None:
    """A sensor with a unit, a state class or a numeric state is compared with a threshold; text and binary ones are not."""
    if state is not None:
        hass.states.async_set(entity_id, state, attributes)

    assert live.is_numeric_entity(hass, entity_id) is expected


async def test_input_group_without_input_entity_is_refused() -> None:
    """The validator refuses a group whose input section has no entity (the form requires one)."""
    from custom_components.load_shedder.config_flow_handler.validators.source import SourceInvalid, validate_group  # noqa: PLC0415

    with pytest.raises(SourceInvalid) as err:
        validate_group({"members": ["a", "b"], "input_present": {}}, is_numeric=lambda _: False, taken=())

    assert (err.value.key, err.value.field) == ("evidence_required", "input_present")


async def test_input_group_ignores_deleted_sources(hass: HomeAssistant) -> None:
    """A member id that is no longer a source is not offered and does not count toward the two-member rule."""
    entry = source_entry(("grid1", "grid", "Mains"), ("gen1", "generator", "Genset"))
    entry.add_to_hass(hass)
    result = await begin(hass, entry, SUBENTRY_INPUT_GROUP)
    members = next(key for key in result["data_schema"].schema if key == "members")
    assert [option["value"] for option in result["data_schema"].schema[members].config["options"]] == ["grid1", "gen1"]

    ok = await submit(
        hass,
        result,
        {CONF_NAME: "Input", "members": ["grid1", "gen1"], "input_present": GROUP_PRESENT, "mode": "manual"},
    )
    assert ok["reason"] == "group_created"
    hass.config_entries.async_remove_subentry(entry, "gen1")
    again = await reconfigure(hass, entry, entry.get_subentries_of_type(SUBENTRY_INPUT_GROUP)[0].subentry_id)
    defaults = next(key for key in again["data_schema"].schema if key == "members")
    assert defaults.description == {"suggested_value": ["grid1"]}
    bad = await submit(
        hass,
        again,
        {CONF_NAME: "Input", "members": ["grid1"], "input_present": GROUP_PRESENT, "mode": "manual"},
    )
    assert bad["errors"] == {"members": "members_required"}


async def test_input_group_filters_unknown_member_ids(hass: HomeAssistant) -> None:
    """Validation drops member ids that are not grid or generator sources of the site."""
    from custom_components.load_shedder.config_flow_handler.subentry_flow import InputGroupSubentryFlow  # noqa: PLC0415

    entry = source_entry(("grid1", "grid", "Mains"), ("gen1", "generator", "Genset"))
    entry.add_to_hass(hass)

    assert InputGroupSubentryFlow._existing_members(entry, ["grid1", "gone", "gen1"]) == ["grid1", "gen1"]  # noqa: SLF001


# --- tiers ----------------------------------------------------------------------------------------------------------


async def test_tier_reconfigure_updates_subentry(hass: HomeAssistant) -> None:
    """Reconfigure pre-fills a tier, keeps its own level and saves in place."""
    stored = subentry_data(
        "tier1",
        SUBENTRY_TIER,
        "Comfort",
        {
            "level": 1,
            "allowed_sources": ["grid1", "battery"],
            "shed_below": 25,
            "restore_above": 40,
            "band_applies_on": ["battery"],
            "permission_entity": "input_boolean.allow",
            "stale_policy": "hold",
        },
    )
    entry = flow_site(stored, tier_sub("tier2", level=2, name="Essentials"))
    entry.add_to_hass(hass)

    result = await reconfigure(hass, entry, "tier1")

    assert result["step_id"] == "reconfigure"
    fields = fields_of(result["data_schema"])
    assert fields["name"].description == {"suggested_value": "Comfort"}
    assert fields["level"].default() == 1
    assert fields["allowed_sources"].description == {"suggested_value": ["grid1", "battery"]}
    assert fields["permission_entity"].description == {"suggested_value": "input_boolean.allow"}
    band = section_fields(result, "battery_band")
    assert band["shed_below"].description == {"suggested_value": 25}
    bad = await submit(hass, result, legacy_tier_input(name="Comfort", level=2))
    assert bad["errors"] == {"level": "level_in_use"}

    done = await submit(
        hass,
        bad,
        legacy_tier_input(
            name="Core",
            level=1,
            allowed_sources=["grid1"],
            battery_band={"shed_below": 30, "restore_above": 45},
            stale_policy="shed",
        ),
    )

    assert done["type"] is FlowResultType.ABORT
    assert done["reason"] == "reconfigure_successful"
    subentry = entry.subentries["tier1"]
    assert subentry.title == "Core"
    assert subentry.data["name"] == "Core"
    assert subentry.data["allowed_sources"] == ["grid1"]
    assert (subentry.data["shed_below"], subentry.data["restore_above"]) == (30, 45)
    assert subentry.data["stale_policy"] == "shed"
    assert "permission_entity" not in subentry.data


# --- reload --------------------------------------------------------------------------------------------------------


async def test_reload_once_for_many_subentry_changes(hass: HomeAssistant, init_integration: MockConfigEntry) -> None:
    """Several real subentry changes in a row reload the entry once, after the debounce."""
    with patch.object(hass.config_entries, "async_reload", AsyncMock(return_value=True)) as reload:
        tier = ConfigSubentry(
            data=MappingProxyType({"name": "T", "level": 1, "allowed_sources": ["grid1"]}),
            subentry_type=SUBENTRY_TIER,
            title="T",
            unique_id=None,
            subentry_id="tierA",
        )
        hass.config_entries.async_add_subentry(init_integration, tier)
        hass.config_entries.async_update_subentry(
            init_integration, tier, data={"name": "T", "level": 2, "allowed_sources": ["grid1"]}
        )
        hass.config_entries.async_update_subentry(init_integration, tier, title="T2")
        reload.assert_not_called()

        async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=5))
        await hass.async_block_till_done()

    reload.assert_awaited_once_with(init_integration.entry_id)


# --- review round 1 ------------------------------------------------------------------------------------------------


def test_level_help_says_one_is_shed_first() -> None:
    """Level 1 is shed first (spec §5); the help text of both tier steps must say so."""
    import json  # noqa: PLC0415
    from pathlib import Path  # noqa: PLC0415

    path = Path(__file__).parents[1] / "custom_components" / DOMAIN / "translations" / "en.json"
    steps = json.loads(path.read_text())["config_subentries"]["tier"]["step"]

    for step in steps.values():
        assert "1 is shed first" in step["data_description"]["level"]
        assert "shed last" not in step["description"]
        assert "shed last" not in step["data_description"]["level"]


async def test_tier_preset_refused_for_voltage_band() -> None:
    """The validator refuses a % preset when the band is in volts, and still takes typed volts."""
    from custom_components.load_shedder.config_flow_handler.validators.source import SourceInvalid  # noqa: PLC0415
    from custom_components.load_shedder.config_flow_handler.validators.tier import build_tier  # noqa: PLC0415

    def build(band: dict[str, Any]) -> dict[str, Any]:
        return build_tier(
            {"name": "T", "level": 1, "allowed_sources": ["battery"], "battery_band": band},
            taken_levels=[],
            allowed_choices={"battery"},
            has_battery=True,
            has_solar=False,
            band_unit="V",
        )

    with pytest.raises(SourceInvalid) as err:
        build({"preset": "balanced"})
    assert (err.value.key, err.value.field) == ("preset_needs_percent", "battery_band")
    assert build({"preset": "none", "shed_below": 48, "restore_above": 51})["shed_below"] == 48
