"""Tests for the revision of a stored site."""

from collections.abc import Callable
from typing import Any

import pytest
from pytest_homeassistant.common import MockConfigEntry

from custom_components.load_shedder.config_flow_handler.site_save import revision_of
from homeassistant.config_entries import ConfigSubentry
from homeassistant.core import HomeAssistant

from .site_builders import capped_grid, entry, load, tier_at  # noqa: TID251 - shared test builders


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
