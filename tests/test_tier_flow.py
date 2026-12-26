"""Tests of the tier flow: the one-form add."""

from typing import Any

import pytest
from pytest_homeassistant.common import MockConfigEntry

from custom_components.load_shedder.const import DOMAIN, SUBENTRY_SOURCE, SUBENTRY_TIER
from custom_components.load_shedder.data import parse_entry
from homeassistant.const import CONF_NAME
from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import FlowResultType

from .flow_helpers import begin, fields_of, flow_site, options_of, subentry_data, submit, submit_tier_add, tier_sub  # noqa: TID251 - shared test builders

PRESET_INPUT = {"name": "Comfort", "level": 1, "allowed_sources": ["grid1", "gen1"], "preset": "balanced"}


async def test_tier_add_one_form(hass: HomeAssistant) -> None:
    """The add form asks the name, level, sources and the preset, and names what a preset does."""
    entry = flow_site()
    entry.add_to_hass(hass)

    result = await begin(hass, entry, SUBENTRY_TIER)

    fields = fields_of(result["data_schema"])
    assert list(fields) == ["name", "level", "allowed_sources", "preset"]
    assert fields["level"].default() == 1
    assert fields["allowed_sources"].description == {"suggested_value": ["grid1", "gen1"]}
    assert fields["preset"].default() == "none"
    assert [option["value"] for option in options_of(result, "allowed_sources")] == ["grid1", "gen1", "battery"]
    assert result["description_placeholders"]["preset_hint"]


@pytest.mark.parametrize(
    ("preset", "expected"),
    [("conservative", (25, 40)), ("balanced", (35, 50)), ("aggressive", (45, 60))],
)
async def test_tier_add_preset_fills_thresholds(hass: HomeAssistant, preset: str, expected: tuple[int, int]) -> None:
    """A preset fills both thresholds."""
    entry = flow_site()
    entry.add_to_hass(hass)

    await submit_tier_add(hass, entry, **{**PRESET_INPUT, "preset": preset})

    (subentry,) = entry.get_subentries_of_type(SUBENTRY_TIER)
    assert (subentry.data["shed_below"], subentry.data["restore_above"]) == expected


async def test_tier_add_preset_adds_battery(hass: HomeAssistant) -> None:
    """A preset on the pre-filled sources also lets the tier run on the battery."""
    entry = flow_site()
    entry.add_to_hass(hass)

    result = await submit_tier_add(hass, entry, **PRESET_INPUT)

    assert result["type"] is FlowResultType.CREATE_ENTRY
    (subentry,) = entry.get_subentries_of_type(SUBENTRY_TIER)
    assert dict(subentry.data) == {
        "name": "Comfort",
        "level": 1,
        "allowed_sources": ["grid1", "gen1", "battery"],
        "shed_below": 35,
        "restore_above": 50,
        "band_applies_on": ["battery"],
        "stale_policy": "hold",
    }
    assert parse_entry(entry).tiers[0].shed_below == 35


async def test_tier_add_no_preset_leaves_battery_out(hass: HomeAssistant) -> None:
    """Without a preset the battery stays out, and there are no thresholds."""
    entry = flow_site()
    entry.add_to_hass(hass)

    await submit_tier_add(hass, entry, allowed_sources=["grid1", "gen1"], preset="none")

    (subentry,) = entry.get_subentries_of_type(SUBENTRY_TIER)
    assert subentry.data["allowed_sources"] == ["grid1", "gen1"]
    assert "shed_below" not in subentry.data
    assert "restore_above" not in subentry.data
    assert subentry.data["band_applies_on"] == ["battery"]
    assert subentry.data["stale_policy"] == "hold"
    assert "permission_entity" not in subentry.data
    assert "surplus_min_w" not in subentry.data
    assert parse_entry(entry).tiers[0].shed_below is None


async def test_tier_add_hand_choice_without_battery_warns_once(hass: HomeAssistant) -> None:
    """A hand-picked list without the battery warns once; the same values again keep the choice."""
    entry = flow_site()
    entry.add_to_hass(hass)
    first = await begin(hass, entry, SUBENTRY_TIER)
    hand = {**PRESET_INPUT, "allowed_sources": ["grid1"]}

    warned = await submit(hass, first, hand)

    assert warned["type"] is FlowResultType.FORM
    assert warned["errors"] == {"base": "band_needs_battery"}
    assert fields_of(warned["data_schema"])["allowed_sources"].description == {"suggested_value": ["grid1"]}
    assert not entry.get_subentries_of_type(SUBENTRY_TIER)
    changed = await submit(hass, warned, {**hand, "allowed_sources": ["gen1"]})
    assert changed["errors"] == {"base": "band_needs_battery"}
    done = await submit(hass, changed, {**hand, "allowed_sources": ["gen1"]})
    assert done["type"] is FlowResultType.CREATE_ENTRY
    (subentry,) = entry.get_subentries_of_type(SUBENTRY_TIER)
    assert subentry.data["allowed_sources"] == ["gen1"]
    assert subentry.data["shed_below"] == 35


async def test_tier_add_same_hand_choice_keeps_without_warning(hass: HomeAssistant) -> None:
    """The exact same input a second time stores the hand choice, with no further warning."""
    entry = flow_site()
    entry.add_to_hass(hass)
    first = await begin(hass, entry, SUBENTRY_TIER)
    hand = {**PRESET_INPUT, "allowed_sources": ["grid1"]}

    warned = await submit(hass, first, hand)
    done = await submit(hass, warned, hand)

    assert warned["errors"] == {"base": "band_needs_battery"}
    assert done["type"] is FlowResultType.CREATE_ENTRY
    (subentry,) = entry.get_subentries_of_type(SUBENTRY_TIER)
    assert subentry.data["allowed_sources"] == ["grid1"]


@pytest.mark.parametrize("change", [{"allowed_sources": ["gen1"]}, {"preset": "aggressive"}])
async def test_tier_add_warns_again_after_the_choice_changes(hass: HomeAssistant, change: dict[str, Any]) -> None:
    """A changed allowed list or preset warns again; the changed choice then keeps on a repeat."""
    entry = flow_site()
    entry.add_to_hass(hass)
    hand = {**PRESET_INPUT, "allowed_sources": ["grid1"]}
    warned = await submit(hass, await begin(hass, entry, SUBENTRY_TIER), hand)

    again = await submit(hass, warned, {**hand, **change})
    done = await submit(hass, again, {**hand, **change})

    assert again["errors"] == {"base": "band_needs_battery"}
    assert done["type"] is FlowResultType.CREATE_ENTRY


async def test_tier_add_other_error_after_warning_does_not_warn_again(hass: HomeAssistant) -> None:
    """A submit that fails for another reason, or changes another field, does not bring the warning back."""
    entry = flow_site(tier_sub("tier1", level=2))
    entry.add_to_hass(hass)
    hand = {**PRESET_INPUT, "allowed_sources": ["grid1"], "level": 2}
    warned = await submit(hass, await begin(hass, entry, SUBENTRY_TIER), hand)

    taken = await submit(hass, warned, hand)
    renamed = await submit(hass, taken, {**hand, "name": "Other"})
    done = await submit(hass, renamed, {**hand, "name": "Other", "level": 3})

    assert warned["errors"] == {"base": "band_needs_battery"}
    assert taken["errors"] == {"level": "level_in_use"}
    assert renamed["errors"] == {"level": "level_in_use"}
    assert done["type"] is FlowResultType.CREATE_ENTRY


async def test_tier_add_battery_only_site_preset_adds_battery(hass: HomeAssistant) -> None:
    """With no grid or generator the pre-filled list is empty, so a preset adds the battery (D1)."""
    entry = MockConfigEntry(
        domain=DOMAIN,
        title="Solo",
        data={CONF_NAME: "Solo"},
        entry_id="solo",
        subentries_data=[
            subentry_data("bat1", SUBENTRY_SOURCE, "Pack", {"kind": "battery", "battery": {"soc_entity": "sensor.soc"}})
        ],
    )
    entry.add_to_hass(hass)

    result = await submit_tier_add(hass, entry, **{**PRESET_INPUT, "allowed_sources": []})

    assert result["type"] is FlowResultType.CREATE_ENTRY
    (subentry,) = entry.get_subentries_of_type(SUBENTRY_TIER)
    assert subentry.data["allowed_sources"] == ["battery"]


async def test_tier_add_hand_choice_with_battery_kept(hass: HomeAssistant) -> None:
    """A list that already holds the battery is stored as given, at once."""
    entry = flow_site()
    entry.add_to_hass(hass)

    result = await submit_tier_add(hass, entry, **{**PRESET_INPUT, "allowed_sources": ["grid1", "battery"]})

    assert result["type"] is FlowResultType.CREATE_ENTRY
    (subentry,) = entry.get_subentries_of_type(SUBENTRY_TIER)
    assert subentry.data["allowed_sources"] == ["grid1", "battery"]


@pytest.mark.parametrize(("soc", "battery"), [(False, True), (True, False)])
async def test_tier_add_no_preset_without_soc_battery(hass: HomeAssistant, soc: bool, battery: bool) -> None:
    """A volt battery or no battery: no preset field, no hint, no battery added, no thresholds."""
    entry = flow_site(soc=soc, battery=battery)
    entry.add_to_hass(hass)

    result = await begin(hass, entry, SUBENTRY_TIER)

    assert "preset" not in fields_of(result["data_schema"])
    assert result["description_placeholders"]["preset_hint"] == ""
    done = await submit(hass, result, {"name": "Comfort", "level": 1, "allowed_sources": ["grid1", "gen1"]})
    assert done["type"] is FlowResultType.CREATE_ENTRY
    (subentry,) = entry.get_subentries_of_type(SUBENTRY_TIER)
    assert subentry.data["allowed_sources"] == ["grid1", "gen1"]
    assert "shed_below" not in subentry.data
    if battery:
        assert subentry.data["band_applies_on"] == ["battery"]
    else:
        assert "band_applies_on" not in subentry.data


async def test_tier_level_unique(hass: HomeAssistant) -> None:
    """A level may be used by one tier only."""
    entry = flow_site(tier_sub("tier1", level=2))
    entry.add_to_hass(hass)

    result = await submit_tier_add(hass, entry, level=2)

    assert result["errors"] == {"level": "level_in_use"}
    ok = await submit_tier_add(hass, entry, level=3)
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

    result = await submit_tier_add(hass, entry, allowed_sources=[])

    assert result["errors"] == {"allowed_sources": "allowed_sources_required"}


async def test_tier_name_required(hass: HomeAssistant) -> None:
    """A blank name is refused."""
    entry = flow_site()
    entry.add_to_hass(hass)

    result = await submit_tier_add(hass, entry, name="  ")

    assert result["errors"] == {"name": "name_required"}


async def test_tier_add_preset_only_for_soc_battery(hass: HomeAssistant) -> None:
    """A voltage-only battery gets no % preset field; a state-of-charge battery does."""
    volts = flow_site(soc=False)
    volts.add_to_hass(hass)
    percent = flow_site(entry_id="site2")
    percent.add_to_hass(hass)

    shown_volts = await begin(hass, volts, SUBENTRY_TIER)
    shown_percent = await begin(hass, percent, SUBENTRY_TIER)

    assert "preset" not in fields_of(shown_volts["data_schema"])
    assert "preset" in fields_of(shown_percent["data_schema"])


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
