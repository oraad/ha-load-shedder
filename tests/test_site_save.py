"""Tests for the revision of a stored site."""

from collections.abc import Callable
from dataclasses import replace
from typing import Any
from unittest.mock import patch

import pytest
from pytest_homeassistant.common import MockConfigEntry

from custom_components.load_shedder.config_flow_handler.site import site_draft_of
from custom_components.load_shedder.config_flow_handler.site_save import (
    SiteWrites,
    apply_site_writes,
    plan_site_writes,
    revision_of,
    snapshot_entry,
)
from custom_components.load_shedder.config_flow_handler.staging import apply_memberships
from custom_components.load_shedder.utils.group_members import give_back_group_sensors
from homeassistant.config_entries import ConfigSubentry
from homeassistant.core import HomeAssistant

from .site_builders import capped_grid, entry, group, load, source, tier_at  # noqa: TID251 - shared test builders


def _site(hass: HomeAssistant, *, reverse: bool = False) -> MockConfigEntry:
    parts = [capped_grid(), tier_at("t1", 1, ("grid",)), load("l1", name="Fridge", tier_id="t1")]
    config_entry = entry(parts[::-1] if reverse else parts)
    config_entry.add_to_hass(hass)
    return config_entry


def _edit_data(hass: HomeAssistant, config_entry: MockConfigEntry) -> None:
    sub = config_entry.subentries["l1"]
    hass.config_entries.async_update_subentry(config_entry, sub, data={**sub.data, "name": "Freezer"})


def _edit_title(hass: HomeAssistant, config_entry: MockConfigEntry) -> None:
    hass.config_entries.async_update_subentry(config_entry, config_entry.subentries["l1"], title="Other")


def _add(hass: HomeAssistant, config_entry: MockConfigEntry) -> None:
    hass.config_entries.async_add_subentry(
        config_entry, ConfigSubentry(data={"name": "x"}, subentry_type="load", title="x", unique_id=None)
    )


def _remove(hass: HomeAssistant, config_entry: MockConfigEntry) -> None:
    hass.config_entries.async_remove_subentry(config_entry, "l1")


def _option(hass: HomeAssistant, config_entry: MockConfigEntry) -> None:
    hass.config_entries.async_update_entry(config_entry, options={"margin_w": 50})


def test_revision_is_stable(hass: HomeAssistant) -> None:
    """The same stored site has the same revision, whatever the order its subentries were added in."""
    first = _site(hass)
    assert revision_of(first) == revision_of(first)
    other = MockConfigEntry(
        domain=first.domain,
        entry_id="02OTHER",
        title=first.title,
        data=dict(first.data),
        subentries_data=[
            {
                "data": dict(sub.data),
                "subentry_id": sub.subentry_id,
                "subentry_type": sub.subentry_type,
                "title": sub.title,
                "unique_id": sub.unique_id,
            }
            for sub in reversed(list(first.subentries.values()))
        ],
    )
    other.add_to_hass(hass)
    assert list(other.subentries) != list(first.subentries)
    assert revision_of(other) == revision_of(first)


@pytest.mark.parametrize("change", [_edit_data, _edit_title, _add, _remove, _option])
def test_revision_changes_with_config(
    hass: HomeAssistant, change: Callable[[HomeAssistant, MockConfigEntry], Any]
) -> None:
    """Any stored subentry or option change gives another revision."""
    config_entry = _site(hass)
    before = revision_of(config_entry)
    change(hass, config_entry)
    assert revision_of(config_entry) != before


def test_revision_ignores_monitor_only(hass: HomeAssistant) -> None:
    """The panel's own monitor-only toggle does not change the revision."""
    config_entry = _site(hass)
    hass.config_entries.async_update_entry(config_entry, options={"monitor_only": True})
    held = revision_of(config_entry)
    hass.config_entries.async_update_entry(config_entry, options={"monitor_only": False})
    assert revision_of(config_entry) == held


def _full_site(hass: HomeAssistant) -> MockConfigEntry:
    """A site with two tiers, a load, a source pair in a group and an option."""
    parts = [
        capped_grid(),
        source("line", "s2", "S2", group_id="g1"),
        group("g1", ("grid", "s2"), "binary_sensor.input"),
        tier_at("t1", 1, ("grid",), name="T1"),
        tier_at("t2", 2, ("grid",), name="T2"),
        load("l1", name="Fridge", tier_id="t1"),
    ]
    config_entry = entry(parts, options={"margin_w": 10})
    config_entry.add_to_hass(hass)
    return config_entry


def _staged_changes(config_entry: MockConfigEntry) -> Any:
    """Stage an added tier, a renamed load, removed t2 and g1, and new options."""
    draft = site_draft_of(config_entry)
    tiers = {key: value for key, value in draft.tiers.items() if key != "t2"}
    tiers["t3"] = {"name": "T3", "level": 3, "allowed_sources": ["grid"]}
    loads = {**draft.loads, "l1": {**draft.loads["l1"], "name": "New"}}
    groups = {key: value for key, value in draft.groups.items() if key != "g1"}
    return replace(draft, options={"margin_w": 99}, tiers=tiers, loads=loads, groups=groups)


def test_plan_skips_unchanged_items(hass: HomeAssistant) -> None:
    """Nothing staged means nothing planned, though the builders' titles differ from the names."""
    config_entry = _full_site(hass)
    assert config_entry.subentries["t1"].title != config_entry.subentries["t1"].data["name"]
    assert plan_site_writes(config_entry, site_draft_of(config_entry)).empty


def test_plan_lists_each_kind_of_write(hass: HomeAssistant) -> None:
    """Added, updated, removed and options each land in their own part of the plan."""
    config_entry = _full_site(hass)
    staged = _staged_changes(config_entry)
    writes = plan_site_writes(config_entry, staged)
    assert writes.added == {"t3": ("tier", "T3", staged.tiers["t3"], None)}
    assert writes.updated == {"l1": ("New", staged.loads["l1"])}
    assert list(writes.removed) == ["t2", "g1"]
    assert writes.options == {"margin_w": 99}
    assert not writes.empty


def test_plan_takes_the_unique_id_of_an_added_item(hass: HomeAssistant) -> None:
    """An imported item keeps its unique id."""
    config_entry = _full_site(hass)
    staged = _staged_changes(config_entry)
    writes = plan_site_writes(config_entry, staged, unique_ids={"t3": "uid"})
    assert writes.added["t3"][3] == "uid"


def test_apply_writes_everything(hass: HomeAssistant) -> None:
    """After the apply the stored site is the staged one and every written subentry is titled by its name."""
    config_entry = _full_site(hass)
    staged = _staged_changes(config_entry)
    apply_site_writes(hass, config_entry, plan_site_writes(config_entry, staged))
    assert site_draft_of(config_entry) == staged
    assert config_entry.subentries["t3"].title == "T3"
    assert config_entry.subentries["l1"].title == "New"
    assert "t2" not in config_entry.subentries
    assert "g1" not in config_entry.subentries


@pytest.mark.parametrize("failing", ["async_update_subentry", "async_remove_subentry"])
def test_apply_restores_on_failure(hass: HomeAssistant, failing: str) -> None:
    """A write that fails puts back every subentry and the options, and the error is raised again."""
    config_entry = _full_site(hass)
    draft = site_draft_of(config_entry)
    staged = replace(
        _staged_changes(config_entry),
        tiers={**draft.tiers, "t1": {**draft.tiers["t1"], "name": "One"}, "t3": {"name": "T3", "level": 3}},
    )
    writes = plan_site_writes(config_entry, staged)
    before = snapshot_entry(config_entry)
    manager = hass.config_entries
    real = getattr(manager, failing)
    calls: list[int] = []

    def wrapper(*args: Any, **kwargs: Any) -> Any:
        calls.append(1)
        if len(calls) == (2 if failing == "async_update_subentry" else 1):
            raise RuntimeError("boom")
        return real(*args, **kwargs)

    with patch.object(manager, failing, wrapper), pytest.raises(RuntimeError):
        apply_site_writes(hass, config_entry, writes)
    assert snapshot_entry(config_entry) == before
    assert {"t2", "g1"} <= set(config_entry.subentries)
    assert "t3" not in config_entry.subentries


async def test_apply_refuses_unknown_ids_before_writing(hass: HomeAssistant) -> None:
    """An unknown id to remove or update, or a taken id to add, raises before any write."""
    config_entry = _full_site(hass)
    calls: list[int] = []

    async def listener(_hass: HomeAssistant, _entry: MockConfigEntry) -> None:
        calls.append(1)

    config_entry.add_update_listener(listener)
    before = snapshot_entry(config_entry)
    taken = {"t1": ("tier", "T1", {"name": "T1"}, None)}
    for writes in (
        SiteWrites(added={}, updated={}, options={"margin_w": 1}, removed=["gone"]),
        SiteWrites(added={}, updated={"gone": ("x", {})}, options=None, removed=[]),
        SiteWrites(added=taken, updated={}, options=None, removed=[]),
    ):
        with pytest.raises(ValueError, match="gone|t1"):
            apply_site_writes(hass, config_entry, writes)
    await hass.async_block_till_done()
    assert snapshot_entry(config_entry) == before
    assert not calls


async def test_removing_a_group_after_its_members_writes_them_once(hass: HomeAssistant) -> None:
    """A group removed with its members written first leaves nothing for the delete listener to fix."""
    config_entry = _full_site(hass)
    draft = site_draft_of(config_entry)
    staged = apply_memberships(draft, replace(draft, groups={}))
    groups = {"g1": site_draft_of(config_entry).groups["g1"]}
    given: list[str] = []

    async def listener(_hass: HomeAssistant, _entry: MockConfigEntry) -> None:
        current = {sub.subentry_id for sub in config_entry.get_subentries_of_type("input_group")}
        gone = {key: value for key, value in groups.items() if key not in current}
        for key in gone:
            groups.pop(key)
        with patch(
            "custom_components.load_shedder.utils.group_members.LOGGER.debug",
            side_effect=lambda *args: given.append(args[2]),
        ):
            give_back_group_sensors(hass, config_entry, gone)

    config_entry.add_update_listener(listener)
    apply_site_writes(hass, config_entry, plan_site_writes(config_entry, staged))
    await hass.async_block_till_done()
    assert not given
    for source_id in ("grid", "s2"):
        evidence = config_entry.subentries[source_id].data["evidence"]
        assert [item["role"] for item in evidence].count("line_live") == 1
        assert "group_id" not in config_entry.subentries[source_id].data
