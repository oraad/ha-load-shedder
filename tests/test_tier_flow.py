"""Tests of the tier flow: the one-form add and the Edit menu."""

import json
from pathlib import Path
from types import MappingProxyType
from typing import Any

import pytest
from pytest_homeassistant.common import MockConfigEntry

from custom_components.load_shedder.config_flow_handler.validators.tier import preset_of
from custom_components.load_shedder.const import DOMAIN, SUBENTRY_SOURCE, SUBENTRY_TIER
from custom_components.load_shedder.data import parse_entry
from homeassistant.config_entries import ConfigSubentry
from homeassistant.const import CONF_NAME
from homeassistant.core import HomeAssistant
from homeassistant.data_entry_flow import FlowResultType

from .flow_helpers import (  # noqa: TID251 - shared test builders
    begin,
    fields_of,
    flow_site,
    options_of,
    reconfigure,
    subentry_data,
    submit,
    submit_tier_add,
    tier_sub,
)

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


# --- Edit menu ------------------------------------------------------------------------------------------------------


def _stored(**data: Any) -> Any:
    """Build the stored tier "tier1" with the given data on top of a name, level and the grid."""
    return subentry_data("tier1", SUBENTRY_TIER, "Comfort", {"level": 1, "allowed_sources": ["grid1"], **data})


async def _page(hass: HomeAssistant, menu: dict[str, Any], page: str) -> dict[str, Any]:
    assert menu["type"] is FlowResultType.MENU, menu
    return await submit(hass, menu, {"next_step_id": page})


async def _edit(hass: HomeAssistant, entry: MockConfigEntry, page: str, tier_id: str = "tier1") -> dict[str, Any]:
    return await _page(hass, await reconfigure(hass, entry, tier_id), page)


async def test_tier_edit_menu_and_pages(hass: HomeAssistant) -> None:
    """The menu names the tier; the pages offer the fields that fit the site."""
    entry = flow_site(_stored(shed_below=35, restore_above=50, allowed_sources=["grid1", "battery"]))
    plain = flow_site(_stored(), battery=False, solar=False, entry_id="site2")
    entry.add_to_hass(hass)
    plain.add_to_hass(hass)

    menu = await reconfigure(hass, entry, "tier1")
    assert menu["type"] is FlowResultType.MENU
    assert menu["step_id"] == "reconfigure"
    assert menu["menu_options"] == ["edit_tier", "edit_advanced", "save"]
    assert menu["description_placeholders"] == {"level": "1", "allowed": "Mains, Pack", "band": "35–50 %"}
    tier = await _page(hass, menu, "edit_tier")
    advanced = await _page(hass, await reconfigure(hass, entry, "tier1"), "edit_advanced")
    bare_menu = await reconfigure(hass, plain, "tier1")
    bare_tier = await _page(hass, bare_menu, "edit_tier")
    bare_advanced = await _page(hass, await reconfigure(hass, plain, "tier1"), "edit_advanced")

    assert bare_menu["description_placeholders"]["band"] == "-"
    assert list(fields_of(tier["data_schema"])) == ["name", "level", "allowed_sources", "preset"]
    assert list(fields_of(advanced["data_schema"])) == [
        "shed_below",
        "restore_above",
        "band_applies_on",
        "permission_entity",
        "surplus_min_w",
        "stale_policy",
    ]
    assert fields_of(advanced["data_schema"])["band_applies_on"].default() == ["battery"]
    assert "battery" in [option["value"] for option in options_of(advanced, "band_applies_on")]
    assert list(fields_of(bare_tier["data_schema"])) == ["name", "level", "allowed_sources"]
    assert list(fields_of(bare_advanced["data_schema"])) == ["permission_entity", "stale_policy"]


async def test_tier_edit_unchanged_custom_band_identical(hass: HomeAssistant) -> None:
    """A tier saved by the old form saves back byte-identical after every page is submitted unchanged."""
    entry = flow_site(
        _stored(
            allowed_sources=["grid1", "gone"],
            shed_below=30,
            restore_above=45,
            band_applies_on=["battery", "gone"],
            permission_entity="input_boolean.allow",
            surplus_min_w=200,
        ),
        solar=False,
    )
    entry.add_to_hass(hass)
    stored = dict(entry.subentries["tier1"].data)

    tier = await _edit(hass, entry, "edit_tier")
    fields = fields_of(tier["data_schema"])
    assert fields["preset"].default() == "custom"
    assert fields["allowed_sources"].description == {"suggested_value": ["grid1"]}
    assert "custom" in options_of(tier, "preset")
    menu = await submit(hass, tier, {"name": "Comfort", "level": 1, "allowed_sources": ["grid1"], "preset": "custom"})
    advanced = await _page(hass, menu, "edit_advanced")
    assert fields_of(advanced["data_schema"])["band_applies_on"].default() == ["battery"]
    menu = await submit(
        hass,
        advanced,
        {
            "shed_below": 30,
            "restore_above": 45,
            "band_applies_on": ["battery"],
            "permission_entity": "input_boolean.allow",
            "stale_policy": "hold",
        },
    )
    done = await _page(hass, menu, "save")

    assert done["type"] is FlowResultType.ABORT
    assert dict(entry.subentries["tier1"].data) == stored


async def test_tier_edit_changed_sources_drop_the_gone_one(hass: HomeAssistant) -> None:
    """Changing the allowed sources writes the submitted list, so a gone source id leaves it."""
    entry = flow_site(_stored(allowed_sources=["grid1", "gone"]))
    entry.add_to_hass(hass)

    tier = await _edit(hass, entry, "edit_tier")
    menu = await submit(
        hass, tier, {"name": "Comfort", "level": 1, "allowed_sources": ["grid1", "gen1"], "preset": "none"}
    )
    await _page(hass, menu, "save")

    assert entry.subentries["tier1"].data["allowed_sources"] == ["grid1", "gen1"]


async def test_tier_edit_unchanged_band_without_battery_no_warning(hass: HomeAssistant) -> None:
    """A band preset saved without the battery allowed is not warned about when nothing about it changes."""
    entry = flow_site(_stored(shed_below=35, restore_above=50, band_applies_on=["battery"]))
    entry.add_to_hass(hass)
    stored = dict(entry.subentries["tier1"].data)

    tier = await _edit(hass, entry, "edit_tier")
    assert fields_of(tier["data_schema"])["preset"].default() == "balanced"
    menu = await submit(hass, tier, {"name": "Comfort", "level": 1, "allowed_sources": ["grid1"], "preset": "balanced"})
    assert menu["type"] is FlowResultType.MENU
    assert not menu.get("errors")
    await _page(hass, menu, "save")

    assert dict(entry.subentries["tier1"].data) == stored


async def test_tier_edit_preset_sets_band_and_adds_battery(hass: HomeAssistant) -> None:
    """Newly picking a preset on the untouched list sets its band and lets the tier run on the battery."""
    entry = flow_site(_stored(allowed_sources=["grid1", "gen1"]))
    entry.add_to_hass(hass)

    tier = await _edit(hass, entry, "edit_tier")
    menu = await submit(
        hass, tier, {"name": "Comfort", "level": 1, "allowed_sources": ["grid1", "gen1"], "preset": "balanced"}
    )
    await _page(hass, menu, "save")

    data = entry.subentries["tier1"].data
    assert data["allowed_sources"] == ["grid1", "gen1", "battery"]
    assert (data["shed_below"], data["restore_above"]) == (35, 50)


async def test_tier_edit_new_preset_on_hand_list_warns_once(hass: HomeAssistant) -> None:
    """A preset newly picked on a hand-changed list warns once, then keeps the choice."""
    entry = flow_site(_stored(allowed_sources=["grid1", "gen1"]))
    entry.add_to_hass(hass)
    values = {"name": "Comfort", "level": 1, "allowed_sources": ["grid1"], "preset": "balanced"}

    warned = await submit(hass, await _edit(hass, entry, "edit_tier"), values)
    done = await submit(hass, warned, values)

    assert warned["errors"] == {"base": "band_needs_battery"}
    assert done["type"] is FlowResultType.MENU


async def test_tier_edit_preset_none_keeps_battery(hass: HomeAssistant) -> None:
    """Choosing no preset removes the band and never takes the battery away."""
    entry = flow_site(_stored(allowed_sources=["grid1", "battery"], shed_below=35, restore_above=50))
    entry.add_to_hass(hass)

    tier = await _edit(hass, entry, "edit_tier")
    menu = await submit(
        hass, tier, {"name": "Comfort", "level": 1, "allowed_sources": ["grid1", "battery"], "preset": "none"}
    )
    await _page(hass, menu, "save")

    data = entry.subentries["tier1"].data
    assert "shed_below" not in data
    assert "restore_above" not in data
    assert "battery" in data["allowed_sources"]


async def test_tier_edit_volt_battery_leaves_band_alone(hass: HomeAssistant) -> None:
    """A battery measured in volts gets no preset, and the page leaves a stored band as it is."""
    entry = flow_site(_stored(allowed_sources=["grid1", "battery"], shed_below=48, restore_above=51), soc=False)
    entry.add_to_hass(hass)

    tier = await _edit(hass, entry, "edit_tier")
    assert "preset" not in fields_of(tier["data_schema"])
    menu = await submit(hass, tier, {"name": "Comfort", "level": 1, "allowed_sources": ["grid1", "battery"]})
    await _page(hass, menu, "save")

    data = entry.subentries["tier1"].data
    assert (data["shed_below"], data["restore_above"]) == (48, 51)


async def test_tier_edit_battery_removed_keeps_band_until_advanced(hass: HomeAssistant) -> None:
    """A site that lost its battery keeps the stored band on Save, and the Advanced page removes it, saying so."""
    entry = flow_site(_stored(shed_below=30, restore_above=45, band_applies_on=["battery"]), battery=False)
    entry.add_to_hass(hass)
    stored = dict(entry.subentries["tier1"].data)

    menu = await reconfigure(hass, entry, "tier1")
    await _page(hass, menu, "save")
    assert dict(entry.subentries["tier1"].data) == stored

    advanced = await _edit(hass, entry, "edit_advanced")
    assert "no battery reports a percentage" in advanced["description_placeholders"]["band_note"]
    menu = await submit(hass, advanced, {"stale_policy": "hold"})
    await _page(hass, menu, "save")

    data = entry.subentries["tier1"].data
    assert not {"shed_below", "restore_above", "band_applies_on"} & set(data)


async def test_tier_edit_advanced_band_note_only_for_an_orphaned_band(hass: HomeAssistant) -> None:
    """The note appears only when no band field is shown and the tier still has band keys."""
    plain = flow_site(_stored(), battery=False)
    plain.add_to_hass(hass)
    banded = flow_site(_stored(shed_below=30, restore_above=45), entry_id="site2")
    banded.add_to_hass(hass)

    assert (await _edit(hass, plain, "edit_advanced"))["description_placeholders"]["band_note"] == ""
    assert (await _edit(hass, banded, "edit_advanced"))["description_placeholders"]["band_note"] == ""


async def test_tier_edit_cleared_band_sources_are_removed(hass: HomeAssistant) -> None:
    """An emptied "apply the band on" list is not stored; the key goes and the default applies."""
    entry = flow_site(_stored(shed_below=30, restore_above=45, band_applies_on=["battery", "grid1"]))
    entry.add_to_hass(hass)

    advanced = await _edit(hass, entry, "edit_advanced")
    menu = await submit(hass, advanced, {"shed_below": 30, "restore_above": 45, "band_applies_on": []})
    await _page(hass, menu, "save")

    data = entry.subentries["tier1"].data
    assert "band_applies_on" not in data
    assert parse_entry(entry).tiers[0].band_applies_on == frozenset({"battery"})


async def test_tier_edit_level_taken_meanwhile(hass: HomeAssistant) -> None:
    """Another tier taking the level while the dialog is open is refused at Save, on the page that owns it."""
    entry = flow_site(_stored())
    entry.add_to_hass(hass)
    stored = dict(entry.subentries["tier1"].data)

    tier = await _edit(hass, entry, "edit_tier")
    menu = await submit(hass, tier, {"name": "Comfort", "level": 5, "allowed_sources": ["grid1"], "preset": "none"})
    hass.config_entries.async_add_subentry(
        entry,
        ConfigSubentry(
            data=MappingProxyType({"name": "Late", "level": 5, "allowed_sources": ["grid1"]}),
            subentry_type=SUBENTRY_TIER,
            title="Late",
            unique_id=None,
            subentry_id="tier9",
        ),
    )
    result = await _page(hass, menu, "save")

    assert result["type"] is FlowResultType.FORM
    assert result["step_id"] == "edit_tier"
    assert result["errors"] == {"level": "level_in_use"}
    assert dict(entry.subentries["tier1"].data) == stored


async def test_tier_edit_save_band_error_opens_advanced(hass: HomeAssistant) -> None:
    """A stored band that is wrong sends Save to the Advanced page."""
    entry = flow_site(_stored(shed_below=40))
    entry.add_to_hass(hass)

    result = await _page(hass, await reconfigure(hass, entry, "tier1"), "save")

    assert result["step_id"] == "edit_advanced"
    assert result["errors"] == {"restore_above": "band_incomplete"}


async def test_tier_edit_close_writes_nothing(hass: HomeAssistant) -> None:
    """Closing the dialog after edited pages stores nothing."""
    entry = flow_site(_stored())
    entry.add_to_hass(hass)
    stored = dict(entry.subentries["tier1"].data)

    tier = await _edit(hass, entry, "edit_tier")
    menu = await submit(hass, tier, {"name": "Renamed", "level": 3, "allowed_sources": ["gen1"], "preset": "none"})
    assert menu["type"] is FlowResultType.MENU
    hass.config_entries.subentries.async_abort(menu["flow_id"])

    assert dict(entry.subentries["tier1"].data) == stored
    assert entry.subentries["tier1"].title == "Comfort"


async def test_tier_edit_pages_update_subentry(hass: HomeAssistant) -> None:
    """The pages pre-fill a tier and change their own keys; Save updates it in place."""
    stored = _stored(
        allowed_sources=["grid1", "battery"],
        shed_below=25,
        restore_above=40,
        band_applies_on=["battery"],
        permission_entity="input_boolean.allow",
        stale_policy="hold",
    )
    entry = flow_site(stored, tier_sub("tier2", level=2, name="Essentials"))
    entry.add_to_hass(hass)

    tier = await _edit(hass, entry, "edit_tier")
    fields = fields_of(tier["data_schema"])
    assert tier["step_id"] == "edit_tier"
    assert fields["name"].description == {"suggested_value": "Comfort"}
    assert fields["level"].default() == 1
    assert fields["allowed_sources"].description == {"suggested_value": ["grid1", "battery"]}
    assert fields["preset"].default() == "conservative"
    bad = await submit(
        hass, tier, {"name": "Comfort", "level": 2, "allowed_sources": ["grid1"], "preset": "conservative"}
    )
    assert bad["errors"] == {"level": "level_in_use"}
    menu = await submit(hass, bad, {"name": "Core", "level": 1, "allowed_sources": ["grid1"], "preset": "conservative"})
    advanced = await _page(hass, menu, "edit_advanced")
    fields = fields_of(advanced["data_schema"])
    assert fields["shed_below"].description == {"suggested_value": 25}
    assert fields["permission_entity"].description == {"suggested_value": "input_boolean.allow"}
    menu = await submit(
        hass,
        advanced,
        {"shed_below": 30, "restore_above": 45, "band_applies_on": ["battery"], "stale_policy": "shed"},
    )
    done = await _page(hass, menu, "save")

    assert done["type"] is FlowResultType.ABORT
    assert done["reason"] == "reconfigure_successful"
    subentry = entry.subentries["tier1"]
    assert subentry.title == "Core"
    assert subentry.data["name"] == "Core"
    assert subentry.data["allowed_sources"] == ["grid1"]
    assert (subentry.data["shed_below"], subentry.data["restore_above"]) == (30, 45)
    assert subentry.data["stale_policy"] == "shed"
    assert "permission_entity" not in subentry.data


async def test_tier_add_then_advanced_parsed(hass: HomeAssistant) -> None:
    """A tier with a band, permission and surplus gate is stored under the TierSpec field names and parses."""
    entry = flow_site()
    entry.add_to_hass(hass)
    created = await submit_tier_add(hass, entry, name="Comfort", level=1, allowed_sources=["grid1", "battery"])
    assert created["type"] is FlowResultType.CREATE_ENTRY
    (added,) = entry.get_subentries_of_type(SUBENTRY_TIER)

    advanced = await _edit(hass, entry, "edit_advanced", added.subentry_id)
    menu = await submit(
        hass,
        advanced,
        {
            "shed_below": 25,
            "restore_above": 40,
            "band_applies_on": ["battery", "grid1"],
            "permission_entity": "input_boolean.allow",
            "surplus_min_w": 300,
            "stale_policy": "shed",
        },
    )
    result = await _page(hass, menu, "save")

    assert result["type"] is FlowResultType.ABORT
    subentry = entry.subentries[added.subentry_id]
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


@pytest.mark.parametrize(
    ("band", "error"),
    [
        ({"shed_below": 40, "restore_above": 25}, "band_hysteresis"),
        ({"shed_below": 40, "restore_above": 40}, "band_hysteresis"),
        ({"shed_below": 40}, "band_incomplete"),
        ({"restore_above": 40}, "band_incomplete"),
    ],
)
async def test_tier_edit_advanced_hysteresis(hass: HomeAssistant, band: dict[str, float], error: str) -> None:
    """Both thresholds or neither; restore must lie above shed."""
    entry = flow_site(_stored())
    entry.add_to_hass(hass)

    result = await submit(hass, await _edit(hass, entry, "edit_advanced"), band)

    assert result["type"] is FlowResultType.FORM
    assert result["errors"] == {"restore_above": error}
    assert "shed_below" not in entry.subentries["tier1"].data


async def test_tier_edit_advanced_explicit_values_win(hass: HomeAssistant) -> None:
    """Typed thresholds are stored as typed and read back as the custom preset."""
    entry = flow_site(_stored(shed_below=35, restore_above=50))
    entry.add_to_hass(hass)

    menu = await submit(hass, await _edit(hass, entry, "edit_advanced"), {"shed_below": 10, "restore_above": 20})
    await _page(hass, menu, "save")

    data = entry.subentries["tier1"].data
    assert (data["shed_below"], data["restore_above"]) == (10, 20)
    assert preset_of(data) == "custom"


async def test_tier_edit_surplus_gate_needs_solar(hass: HomeAssistant) -> None:
    """The surplus gate is offered only when the site has a solar source."""
    with_solar = flow_site(_stored())
    with_solar.add_to_hass(hass)
    without = flow_site(_stored(), solar=False, entry_id="site2")
    without.add_to_hass(hass)

    shown = await _edit(hass, with_solar, "edit_advanced")
    hidden = await _edit(hass, without, "edit_advanced")

    assert "surplus_min_w" in fields_of(shown["data_schema"])
    assert "surplus_min_w" not in fields_of(hidden["data_schema"])


@pytest.mark.parametrize(("soc", "unit"), [(True, "%"), (False, "V")])
async def test_tier_edit_band_unit_follows_battery(hass: HomeAssistant, soc: bool, unit: str) -> None:
    """The band is labelled in % for a SoC battery and in V for a voltage-only battery."""
    entry = flow_site(_stored(), soc=soc)
    entry.add_to_hass(hass)

    result = await _edit(hass, entry, "edit_advanced")

    assert result["description_placeholders"]["band_unit"] == unit


def test_level_help_says_one_is_shed_first() -> None:
    """Level 1 is shed first (spec §5); every tier step that asks for a level says so."""
    path = Path(__file__).parents[1] / "custom_components" / DOMAIN / "translations" / "en.json"
    steps = json.loads(path.read_text())["config_subentries"]["tier"]["step"]

    level_steps = [name for name, step in steps.items() if "level" in step.get("data", {})]
    for name, step in steps.items():
        assert "shed last" not in step["description"]
        if name in level_steps:
            assert "1 is shed first" in step["data_description"]["level"]
            assert "shed last" not in step["data_description"]["level"]
    assert level_steps == ["user", "edit_tier"]


async def test_tier_edit_advanced_back_to_default_stays_absent(hass: HomeAssistant) -> None:
    """A key the stored tier lacks stays absent when a second visit sets it back to the default shown for it."""
    entry = flow_site(_stored())
    entry.add_to_hass(hass)
    stored = dict(entry.subentries["tier1"].data)
    assert not {"stale_policy", "band_applies_on"} & set(stored)

    menu = await submit(
        hass, await _edit(hass, entry, "edit_advanced"), {"stale_policy": "shed", "band_applies_on": ["grid1"]}
    )
    menu = await submit(
        hass, await _page(hass, menu, "edit_advanced"), {"stale_policy": "hold", "band_applies_on": ["battery"]}
    )
    await _page(hass, menu, "save")

    assert dict(entry.subentries["tier1"].data) == stored
