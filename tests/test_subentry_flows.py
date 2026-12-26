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
from homeassistant.data_entry_flow import FlowResultType, InvalidData
from homeassistant.helpers import device_registry as dr, entity_registry as er
from homeassistant.util import dt as dt_util

from .flow_helpers import (  # noqa: TID251 - shared test builders
    AC,
    GRID_POWER,
    GROUP_PRESENT,
    HEATER,
    begin,
    fields_of,
    flow_site,
    load_site,
    load_sub,
    make_subentry,
    options_of,
    position_fields,
    power_state,
    reconfigure,
    section_fields,
    source_entry,
    subentry_data,
    submit,
    submit_tier,
    tier_input,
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


async def test_tier_created_and_parsed(hass: HomeAssistant) -> None:
    """A tier with a band, permission and surplus gate is stored under the TierSpec field names and parses."""
    entry = flow_site()
    entry.add_to_hass(hass)

    result = await submit_tier(
        hass,
        entry,
        name="Comfort",
        level=1,
        allowed_sources=["grid1", "battery"],
        battery_band={"shed_below": 25, "restore_above": 40, "band_applies_on": ["battery", "grid1"]},
        permission_entity="input_boolean.allow",
        surplus_min_w=300,
        stale_policy="shed",
    )

    assert result["type"] is FlowResultType.CREATE_ENTRY
    (subentry,) = entry.get_subentries_of_type(SUBENTRY_TIER)
    assert subentry.title == "Comfort"
    assert dict(subentry.data) == {
        "name": "Comfort",
        "level": 1,
        "allowed_sources": ["grid1", "battery"],
        "shed_below": 25,
        "restore_above": 40,
        "band_applies_on": ["battery", "grid1"],
        "permission_entity": "input_boolean.allow",
        "surplus_min_w": 300,
        "stale_policy": "shed",
    }
    tier = parse_entry(entry).tiers[0]
    assert tier.level == 1
    assert tier.allowed_sources == frozenset({"grid1", "battery"})
    assert (tier.shed_below, tier.restore_above) == (25, 40)
    assert tier.band_applies_on == frozenset({"battery", "grid1"})
    assert tier.stale_policy == "shed"


async def test_tier_without_band_defaults(hass: HomeAssistant) -> None:
    """A tier without a band stores no thresholds and applies the band on the battery."""
    entry = flow_site()
    entry.add_to_hass(hass)

    await submit_tier(hass, entry)

    (subentry,) = entry.get_subentries_of_type(SUBENTRY_TIER)
    assert "shed_below" not in subentry.data
    assert "restore_above" not in subentry.data
    assert subentry.data["band_applies_on"] == ["battery"]
    assert parse_entry(entry).tiers[0].shed_below is None


@pytest.mark.parametrize(
    ("band", "error"),
    [
        ({"shed_below": 40, "restore_above": 25}, "band_hysteresis"),
        ({"shed_below": 40, "restore_above": 40}, "band_hysteresis"),
        ({"shed_below": 40}, "band_incomplete"),
        ({"restore_above": 40}, "band_incomplete"),
    ],
)
async def test_tier_hysteresis_validation(hass: HomeAssistant, band: dict[str, float], error: str) -> None:
    """Both thresholds or neither; restore must lie above shed."""
    entry = flow_site()
    entry.add_to_hass(hass)

    result = await submit_tier(hass, entry, battery_band=band)

    assert result["type"] is FlowResultType.FORM
    assert result["errors"] == {"battery_band": error}
    assert not entry.get_subentries_of_type(SUBENTRY_TIER)


@pytest.mark.parametrize(
    ("preset", "expected"),
    [("conservative", (25, 40)), ("balanced", (35, 50)), ("aggressive", (45, 60))],
)
async def test_tier_preset_fills_thresholds(hass: HomeAssistant, preset: str, expected: tuple[int, int]) -> None:
    """A preset fills both thresholds when they are left empty."""
    entry = flow_site()
    entry.add_to_hass(hass)

    await submit_tier(hass, entry, battery_band={"preset": preset})

    (subentry,) = entry.get_subentries_of_type(SUBENTRY_TIER)
    assert (subentry.data["shed_below"], subentry.data["restore_above"]) == expected


async def test_tier_preset_none_and_explicit_values_win(hass: HomeAssistant) -> None:
    """``none`` fills nothing, and typed thresholds beat a preset."""
    entry = flow_site()
    entry.add_to_hass(hass)

    await submit_tier(hass, entry, level=2, battery_band={"preset": "none"})
    await submit_tier(
        hass,
        entry,
        name="Other",
        level=3,
        battery_band={"preset": "aggressive", "shed_below": 10, "restore_above": 20},
    )

    first, second = sorted(entry.get_subentries_of_type(SUBENTRY_TIER), key=lambda sub: sub.data["level"])
    assert "shed_below" not in first.data
    assert (second.data["shed_below"], second.data["restore_above"]) == (10, 20)


async def test_tier_band_hidden_without_battery(hass: HomeAssistant) -> None:
    """Without a battery source the band section is not offered and battery is not an allowed source."""
    entry = flow_site(battery=False)
    entry.add_to_hass(hass)

    result = await begin(hass, entry, SUBENTRY_TIER)

    fields = fields_of(result["data_schema"])
    assert "battery_band" not in fields
    options = [option["value"] for option in options_of(result, "allowed_sources")]
    assert options == ["grid1", "gen1"]
    done = await submit(
        hass, result, {"name": "Essentials", "level": 1, "allowed_sources": ["grid1"], "stale_policy": "hold"}
    )
    assert done["type"] is FlowResultType.CREATE_ENTRY
    (subentry,) = entry.get_subentries_of_type(SUBENTRY_TIER)
    assert "band_applies_on" not in subentry.data


async def test_tier_battery_is_an_allowed_source_and_band_option(hass: HomeAssistant) -> None:
    """With a battery, ``battery`` joins the allowed sources and the band's applies-on choices."""
    entry = flow_site()
    entry.add_to_hass(hass)

    result = await begin(hass, entry, SUBENTRY_TIER)

    assert [option["value"] for option in options_of(result, "allowed_sources")] == ["grid1", "gen1", "battery"]
    band = section_fields(result, "battery_band")
    assert band["band_applies_on"].default() == ["battery"]
    assert set(band) == {"preset", "shed_below", "restore_above", "band_applies_on"}


async def test_tier_surplus_gate_needs_solar(hass: HomeAssistant) -> None:
    """The surplus gate is offered only when the site has a solar source."""
    with_solar = flow_site()
    with_solar.add_to_hass(hass)
    without = flow_site(solar=False, entry_id="site2")
    without.add_to_hass(hass)

    shown = await begin(hass, with_solar, SUBENTRY_TIER)
    hidden = await begin(hass, without, SUBENTRY_TIER)

    assert "surplus_min_w" in fields_of(shown["data_schema"])
    assert "surplus_min_w" not in fields_of(hidden["data_schema"])


async def test_tier_level_unique(hass: HomeAssistant) -> None:
    """A level may be used by one tier only."""
    entry = flow_site(tier_sub("tier1", level=2))
    entry.add_to_hass(hass)

    result = await submit_tier(hass, entry, level=2)

    assert result["errors"] == {"level": "level_in_use"}
    ok = await submit_tier(hass, entry, level=3)
    assert ok["type"] is FlowResultType.CREATE_ENTRY


async def test_tier_level_defaults_to_next_free(hass: HomeAssistant) -> None:
    """The level defaults to one above the highest existing level (1 for the first tier)."""
    empty = flow_site()
    empty.add_to_hass(hass)
    used = flow_site(tier_sub("tier1", level=1), tier_sub("tier3", level=4, name="Late"), entry_id="site2")
    used.add_to_hass(hass)

    first = await begin(hass, empty, SUBENTRY_TIER)
    later = await begin(hass, used, SUBENTRY_TIER)

    assert fields_of(first["data_schema"])["level"].default() == 1
    assert fields_of(later["data_schema"])["level"].default() == 5


async def test_tier_allowed_sources_required(hass: HomeAssistant) -> None:
    """At least one allowed source is needed."""
    entry = flow_site()
    entry.add_to_hass(hass)

    result = await submit_tier(hass, entry, allowed_sources=[])

    assert result["errors"] == {"allowed_sources": "allowed_sources_required"}


async def test_tier_name_required(hass: HomeAssistant) -> None:
    """A blank name is refused."""
    entry = flow_site()
    entry.add_to_hass(hass)

    result = await submit_tier(hass, entry, name="  ")

    assert result["errors"] == {"name": "name_required"}


@pytest.mark.parametrize(("soc", "unit"), [(True, "%"), (False, "V")])
async def test_tier_band_unit_follows_battery(hass: HomeAssistant, soc: bool, unit: str) -> None:
    """The band is labelled in % for a SoC battery and in V for a voltage-only battery."""
    entry = flow_site(soc=soc)
    entry.add_to_hass(hass)

    result = await begin(hass, entry, SUBENTRY_TIER)

    assert result["description_placeholders"]["band_unit"] == unit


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
    bad = await submit(hass, result, tier_input(name="Comfort", level=2))
    assert bad["errors"] == {"level": "level_in_use"}

    done = await submit(
        hass,
        bad,
        tier_input(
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


# --- loads ----------------------------------------------------------------------------------------------------------


async def test_load_surge_below_one_refused(hass: HomeAssistant) -> None:
    """A surge factor under 1 is refused by the reconfigure power form's own bound."""
    entry = load_site(load_sub("load1", HEATER))
    entry.add_to_hass(hass)
    result = await reconfigure(hass, entry, "load1")
    result = await submit(hass, result, {"name": "Heater", "entity_id": HEATER, "tier_id": "tier1"})
    result = await submit(hass, result, {"kind": "turn_off"})
    assert result["step_id"] == "power"

    with pytest.raises(InvalidData):
        await submit(hass, result, {"rated_w": 100, "surge_factor": 0.5})


async def test_load_reconfigure_updates_subentry(hass: HomeAssistant) -> None:
    """Reconfigure pre-fills every step, lets the entity change, and keeps its own entity valid."""
    entry = load_site(
        load_sub(
            "load1", HEATER, power_entity="sensor.heater_w", related_entities=["sensor.t"], override_allowed=False
        ),
        load_sub("load2", "switch.other", order=2),
    )
    entry.add_to_hass(hass)
    hass.states.async_set(AC, "cool", {"hvac_modes": ["off", "cool"]})

    result = await reconfigure(hass, entry, "load1")
    assert result["step_id"] == "reconfigure"
    fields = fields_of(result["data_schema"])
    assert fields["name"].description == {"suggested_value": "Heater"}
    assert fields["entity_id"].description == {"suggested_value": HEATER}
    assert fields["tier_id"].description == {"suggested_value": "tier1"}
    assert fields["order"].description == {"suggested_value": 1}

    taken = await submit(hass, result, {"name": "Heater", "entity_id": "switch.other", "tier_id": "tier1"})
    assert taken["errors"] == {"entity_id": "entity_in_use"}
    result = await submit(hass, taken, {"name": "AC", "entity_id": AC, "tier_id": "tier1", "order": 1})
    assert result["step_id"] == "action"
    assert options_of(result, "kind") == ["turn_off", "set_hvac_mode", "set_preset", "set_temperature"]
    result = await submit(hass, result, {"kind": "set_hvac_mode"})
    assert result["step_id"] == "value"
    result = await submit(hass, result, {"value": "off"})
    assert result["step_id"] == "power"
    fields = fields_of(result["data_schema"])
    assert fields["power_entity"].description is None  # the old device's sensors are not carried over
    assert fields["related_entities"].description is None
    assert fields["rated_w"].description == {"suggested_value": 1500}
    assert fields["override_allowed"].default() is False
    done = await submit(hass, result, {"rated_w": 1100, "power_entity": "sensor.heater_w", "override_allowed": True})

    assert done["type"] is FlowResultType.ABORT
    assert done["reason"] == "reconfigure_successful"
    subentry = entry.subentries["load1"]
    assert subentry.title == "AC"
    assert subentry.data["entity_id"] == AC
    assert subentry.data["action"] == {"kind": "set_hvac_mode", "value": "off"}
    assert subentry.data["rated_w"] == 1100
    assert subentry.data["override_allowed"] is True


async def test_load_reconfigure_keeps_own_entity(hass: HomeAssistant) -> None:
    """A load may be saved again with the entity it already manages."""
    entry = load_site(load_sub("load1", HEATER))
    entry.add_to_hass(hass)

    result = await reconfigure(hass, entry, "load1")
    result = await submit(hass, result, {"name": "Heater", "entity_id": HEATER, "tier_id": "tier1"})

    assert result["step_id"] == "action"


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


async def test_tier_preset_hidden_for_voltage_battery(hass: HomeAssistant) -> None:
    """A voltage-only battery gets no % preset field."""
    entry = flow_site(soc=False)
    entry.add_to_hass(hass)
    entry2 = flow_site(entry_id="site2")
    entry2.add_to_hass(hass)

    volts = await begin(hass, entry, SUBENTRY_TIER)
    percent = await begin(hass, entry2, SUBENTRY_TIER)

    assert "preset" not in section_fields(volts, "battery_band")
    assert "preset" in section_fields(percent, "battery_band")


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


async def test_tier_aborts_without_any_source(hass: HomeAssistant) -> None:
    """A site with no grid, generator or battery cannot have a tier."""
    entry = flow_site(battery=False, solar=True)
    entry.add_to_hass(hass)
    bare = MockConfigEntry(
        domain=DOMAIN,
        title="Bare",
        data={CONF_NAME: "Bare"},
        entry_id="bare",
        subentries_data=[
            subentry_data("sol1", SUBENTRY_SOURCE, "Roof", {"kind": "solar", "solar_entities": ["sensor.pv"]})
        ],
    )
    bare.add_to_hass(hass)

    result = await begin(hass, bare, SUBENTRY_TIER)

    assert result["type"] is FlowResultType.ABORT
    assert result["reason"] == "no_sources"
    assert (await begin(hass, entry, SUBENTRY_TIER))["type"] is FlowResultType.FORM


async def test_load_reconfigure_resuggests_from_new_entity_device(hass: HomeAssistant) -> None:
    """Changing the target re-suggests power and related entities from the new device; the same target keeps its own."""
    entry = load_site(
        load_sub("load1", HEATER, power_entity="sensor.heater_w", related_entities=["sensor.t"]),
    )
    entry.add_to_hass(hass)
    hardware = MockConfigEntry(domain="test", entry_id="hw")
    hardware.add_to_hass(hass)
    device = dr.async_get(hass).async_get_or_create(config_entry_id="hw", identifiers={("test", "pump")})
    registry = er.async_get(hass)
    for domain, uid, device_class in (("switch", "pump", None), ("sensor", "pump_power", "power")):
        registry.async_get_or_create(
            domain,
            "test",
            uid,
            suggested_object_id=uid,
            device_id=device.id,
            config_entry=hardware,
            original_device_class=device_class,
        )

    result = await reconfigure(hass, entry, "load1")
    result = await submit(hass, result, {"name": "Pump", "entity_id": "switch.pump", "tier_id": "tier1"})
    result = await submit(hass, result, {"kind": "turn_off"})
    fields = fields_of(result["data_schema"])
    assert fields["power_entity"].description == {"suggested_value": "sensor.pump_power"}
    assert fields["related_entities"].description == {"suggested_value": ["sensor.pump_power"]}

    again = await reconfigure(hass, entry, "load1")
    again = await submit(hass, again, {"name": "Heater", "entity_id": HEATER, "tier_id": "tier1"})
    again = await submit(hass, again, {"kind": "turn_off"})
    kept = fields_of(again["data_schema"])
    assert kept["power_entity"].description == {"suggested_value": "sensor.heater_w"}
    assert kept["related_entities"].description == {"suggested_value": ["sensor.t"]}


async def test_load_reconfigure_new_tier_gets_next_order(hass: HomeAssistant) -> None:
    """Moving a load to another tier without changing its order puts it last there; an edited order is kept."""
    entry = load_site(
        tier_sub("tier2", level=2, name="Essentials"),
        load_sub("load1", HEATER, order=3),
        load_sub("load2", "switch.b", order=5, tier_id="tier2"),
    )
    entry.add_to_hass(hass)

    async def move(order: int) -> None:
        result = await reconfigure(hass, entry, "load1")
        result = await submit(hass, result, {"name": "Heater", "entity_id": HEATER, "tier_id": "tier2", "order": order})
        result = await submit(hass, result, {"kind": "turn_off"})
        await submit(hass, result, {"rated_w": 100})

    await move(3)
    assert entry.subentries["load1"].data["order"] == 6
    assert entry.subentries["load1"].data["tier_id"] == "tier2"
    await move(6)  # same tier now: order stays
    assert entry.subentries["load1"].data["order"] == 6
