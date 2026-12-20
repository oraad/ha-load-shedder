"""Tests for unload, disable, removal and reload: loads stay untouched and the household is told what is still shed."""

from typing import Any

import pytest
from pytest_homeassistant.common import MockConfigEntry, async_mock_service

from custom_components.load_shedder.const import DOMAIN
from homeassistant.config_entries import ConfigEntryDisabler, ConfigEntryState
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError

from .site_builders import ENTRY_ID, STORE_KEY, Storage, capped_grid, entry, load, setup, sub, tier  # noqa: TID251 - shared test builders

NOTIFICATION_ID = f"load_shedder_{ENTRY_ID}_still_shed"


def _snapshot(*, was_on: bool | None = True) -> dict[str, Any]:
    return {
        "was_on": was_on,
        "state": "on",
        "attributes": {},
        "related": {},
        "taken": "2026-12-10T10:00:00+00:00",
        "main_restored": False,
    }


def _seed(hass_storage: Storage, snapshots: dict[str, Any]) -> None:
    data = {"shed": sorted(snapshots), "snapshots": snapshots}
    hass_storage[STORE_KEY] = {"version": 1, "minor_version": 1, "key": STORE_KEY, "data": data}


def _site() -> MockConfigEntry:
    hass_loads = [load("l1", name="Water heater"), load("l2", name="Dryer", order=2)]
    return entry([capped_grid(), tier(), *hass_loads])


def _states(hass: HomeAssistant) -> None:
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("sensor.grid_w", 100, {"unit_of_measurement": "W"})
    hass.states.async_set("switch.l1", "off")
    hass.states.async_set("switch.l2", "off")


class Calls:
    """The service calls a test cares about."""

    def __init__(self, hass: HomeAssistant) -> None:
        """Mock every service that could touch a load or the notifications."""
        self.loads = [
            *async_mock_service(hass, "switch", "turn_on"),
            *async_mock_service(hass, "switch", "turn_off"),
        ]
        self.created = async_mock_service(hass, "persistent_notification", "create")
        self.dismissed = async_mock_service(hass, "persistent_notification", "dismiss")


async def test_unload_writes_nothing(hass: HomeAssistant, hass_storage: Storage) -> None:
    """Unloading with loads shed leaves them as they are and keeps the episode in the store."""
    _states(hass)
    _seed(hass_storage, {"l1": _snapshot()})
    config_entry = _site()
    await setup(hass, config_entry)
    calls = Calls(hass)
    assert await hass.config_entries.async_unload(config_entry.entry_id)
    assert config_entry.state is ConfigEntryState.NOT_LOADED
    assert calls.loads == []
    assert hass_storage[STORE_KEY]["data"]["shed"] == ["l1"]
    assert "l1" in hass_storage[STORE_KEY]["data"]["snapshots"]


async def test_disable_notifies_still_shed(hass: HomeAssistant, hass_storage: Storage) -> None:
    """Disabling lists each shed load with its previous state and writes to no load."""
    _states(hass)
    _seed(hass_storage, {"l1": _snapshot(was_on=True), "l2": _snapshot(was_on=False)})
    config_entry = _site()
    await setup(hass, config_entry)
    calls = Calls(hass)
    assert await hass.config_entries.async_set_disabled_by(config_entry.entry_id, ConfigEntryDisabler.USER)
    assert calls.loads == []
    assert len(calls.created) == 1
    data = calls.created[0].data
    assert data["notification_id"] == NOTIFICATION_ID
    assert data["title"] == "Load Shedder: Home"
    assert "Water heater \u2014 was on" in data["message"]
    assert "Dryer \u2014 was off" in data["message"]


async def test_disable_with_nothing_shed_stays_quiet(hass: HomeAssistant, hass_storage: Storage) -> None:
    """No shed load, no notification."""
    _states(hass)
    config_entry = _site()
    await setup(hass, config_entry)
    calls = Calls(hass)
    assert await hass.config_entries.async_set_disabled_by(config_entry.entry_id, ConfigEntryDisabler.USER)
    assert calls.created == []


async def test_remove_notifies_still_shed_and_deletes_the_store(hass: HomeAssistant, hass_storage: Storage) -> None:
    """Removal reports the shed loads, writes to no load and deletes the runtime store."""
    _states(hass)
    _seed(hass_storage, {"l1": _snapshot(was_on=True)})
    config_entry = _site()
    await setup(hass, config_entry)
    calls = Calls(hass)
    assert await hass.config_entries.async_remove(config_entry.entry_id)
    assert calls.loads == []
    assert len(calls.created) == 1
    assert calls.created[0].data["notification_id"] == NOTIFICATION_ID
    assert "Water heater \u2014 was on" in calls.created[0].data["message"]
    assert "Dryer" not in calls.created[0].data["message"]
    assert STORE_KEY not in hass_storage


async def test_remove_deletes_the_decision_log_store(hass: HomeAssistant, hass_storage: Storage) -> None:
    """The decision log lives in its own store and goes with the entry."""
    _states(hass)
    config_entry = _site()
    coordinator = await setup(hass, config_entry)
    await coordinator.async_save_now()
    assert f"{STORE_KEY}.decisions" in hass_storage
    assert await hass.config_entries.async_remove(config_entry.entry_id)
    assert f"{STORE_KEY}.decisions" not in hass_storage


async def test_remove_of_a_disabled_entry_still_reports(hass: HomeAssistant, hass_storage: Storage) -> None:
    """A disabled entry is not loaded at removal; the store is read directly."""
    _states(hass)
    _seed(hass_storage, {"l1": _snapshot(was_on=None)})
    config_entry = _site()
    config_entry.add_to_hass(hass)
    await hass.config_entries.async_set_disabled_by(config_entry.entry_id, ConfigEntryDisabler.USER)
    calls = Calls(hass)
    assert await hass.config_entries.async_remove(config_entry.entry_id)
    assert len(calls.created) == 1
    assert "Water heater \u2014 was unknown" in calls.created[0].data["message"]
    assert STORE_KEY not in hass_storage


async def test_remove_with_nothing_shed_stays_quiet_and_deletes_the_store(
    hass: HomeAssistant, hass_storage: Storage
) -> None:
    """No shed load, no notification; the store file still goes."""
    _states(hass)
    config_entry = _site()
    await setup(hass, config_entry)
    await hass.config_entries.async_unload(config_entry.entry_id)
    assert STORE_KEY in hass_storage
    calls = Calls(hass)
    assert await hass.config_entries.async_remove(config_entry.entry_id)
    assert calls.created == []
    assert STORE_KEY not in hass_storage


async def test_reload_resumes_without_notification(hass: HomeAssistant, hass_storage: Storage) -> None:
    """A reload says nothing and the shed state resumes."""
    _states(hass)
    _seed(hass_storage, {"l1": _snapshot()})
    config_entry = _site()
    coordinator = await setup(hass, config_entry)
    calls = Calls(hass)
    assert await hass.config_entries.async_reload(config_entry.entry_id)
    assert config_entry.state is ConfigEntryState.LOADED
    assert calls.created == []
    assert calls.loads == []
    assert config_entry.runtime_data.coordinator is not coordinator
    assert config_entry.runtime_data.coordinator.runtime.shed == ["l1"]


async def test_reenable_dismisses_the_notification(hass: HomeAssistant, hass_storage: Storage) -> None:
    """Enabling the entry again dismisses the still-shed notification."""
    _states(hass)
    _seed(hass_storage, {"l1": _snapshot()})
    config_entry = _site()
    await setup(hass, config_entry)
    calls = Calls(hass)
    await hass.config_entries.async_set_disabled_by(config_entry.entry_id, ConfigEntryDisabler.USER)
    assert await hass.config_entries.async_set_disabled_by(config_entry.entry_id, None)
    assert config_entry.state is ConfigEntryState.LOADED
    assert [call.data["notification_id"] for call in calls.dismissed] == [NOTIFICATION_ID]
    assert config_entry.domain == DOMAIN


async def test_remove_with_an_unreadable_config_lists_the_load_ids(hass: HomeAssistant, hass_storage: Storage) -> None:
    """When the configuration cannot be parsed the notification falls back to the load ids."""
    _seed(hass_storage, {"l1": _snapshot(was_on=True)})
    config_entry = entry([capped_grid(), tier(), sub("load", "l1", {"name": "Water heater"})])
    config_entry.add_to_hass(hass)
    await hass.config_entries.async_set_disabled_by(config_entry.entry_id, ConfigEntryDisabler.USER)
    calls = Calls(hass)
    assert await hass.config_entries.async_remove(config_entry.entry_id)
    assert len(calls.created) == 1
    message = calls.created[0].data["message"]
    assert "l1 \u2014 was on" in message
    assert "Water heater" not in message
    assert STORE_KEY not in hass_storage


async def test_remove_still_deletes_the_store_when_the_notification_fails(
    hass: HomeAssistant, hass_storage: Storage, caplog: pytest.LogCaptureFixture
) -> None:
    """A persistent_notification error is logged and never keeps the store file."""
    _states(hass)
    _seed(hass_storage, {"l1": _snapshot(was_on=True)})
    config_entry = _site()
    await setup(hass, config_entry)
    async_mock_service(hass, "persistent_notification", "create", raise_exception=HomeAssistantError("boom"))
    assert await hass.config_entries.async_remove(config_entry.entry_id)
    assert "Could not create the notification: boom" in caplog.text
    assert STORE_KEY not in hass_storage


async def test_a_shed_load_without_a_snapshot_is_left_out_of_the_notification(
    hass: HomeAssistant, hass_storage: Storage
) -> None:
    """Only loads that still have a snapshot are listed; a shed id without one has nothing to say."""
    _states(hass)
    hass_storage[STORE_KEY] = {
        "version": 1,
        "minor_version": 1,
        "key": STORE_KEY,
        "data": {"shed": ["l1", "l2"], "snapshots": {"l1": _snapshot(was_on=True)}},
    }
    config_entry = _site()
    await setup(hass, config_entry)
    calls = Calls(hass)
    assert await hass.config_entries.async_set_disabled_by(config_entry.entry_id, ConfigEntryDisabler.USER)
    assert len(calls.created) == 1
    assert "Water heater" in calls.created[0].data["message"]
    assert "Dryer" not in calls.created[0].data["message"]
