"""Tests for household overrides and pause."""

from datetime import UTC, datetime, timedelta

import pytest

from custom_components.load_shedder.coordinator.overrides import Override, OverrideManager
from custom_components.load_shedder.coordinator.store import RuntimeData

NOW = datetime(2026, 12, 10, 12, 0, tzinfo=UTC)


def _set(manager, mode="keep_on", until=None, *, allowed=True, locked=False, floor=False, supply=False):
    return manager.set(
        "l1",
        mode,
        until,
        "user1",
        override_allowed=allowed,
        locked=locked,
        floor_active=floor,
        until_supply_changes=supply,
    )


def test_override_granted_and_expires() -> None:
    manager = OverrideManager(RuntimeData())
    assert _set(manager, until=NOW + timedelta(minutes=30)) == "granted"
    assert manager.active("l1", NOW) == Override("keep_on", NOW + timedelta(minutes=30), "user1", False)
    assert manager.active("l1", NOW + timedelta(minutes=31)) is None
    assert manager.active("l1", NOW) is None


def test_override_without_expiry_stays() -> None:
    manager = OverrideManager(RuntimeData())
    _set(manager, "keep_off")
    assert manager.active("l1", NOW + timedelta(days=365)) is not None


def test_override_refused_when_not_allowed() -> None:
    data = RuntimeData()
    manager = OverrideManager(data)
    assert _set(manager, "keep_on", allowed=False) == "refused_not_allowed"
    assert _set(manager, "keep_off", allowed=False) == "refused_not_allowed"
    assert data.overrides == {}


def test_override_refused_when_locked() -> None:
    manager = OverrideManager(RuntimeData())
    assert _set(manager, "keep_on", locked=True) == "refused_locked"
    assert manager.active("l1", NOW) is None
    assert _set(manager, "keep_off", locked=True) == "granted"


def test_override_refused_below_floor() -> None:
    manager = OverrideManager(RuntimeData())
    assert _set(manager, "keep_on", floor=True) == "refused_floor"
    assert manager.active("l1", NOW) is None


def test_keep_off_granted_during_floor() -> None:
    manager = OverrideManager(RuntimeData())
    assert _set(manager, "keep_off", floor=True) == "granted"


def test_replace_override() -> None:
    manager = OverrideManager(RuntimeData())
    _set(manager, "keep_on")
    _set(manager, "keep_off")
    override = manager.active("l1", NOW)
    assert override is not None
    assert override.mode == "keep_off"


def test_clear() -> None:
    manager = OverrideManager(RuntimeData())
    _set(manager)
    manager.clear("l1")
    manager.clear("l1")
    assert manager.active("l1", NOW) is None


def test_until_supply_changes_cleared_by_supply_change() -> None:
    manager = OverrideManager(RuntimeData())
    _set(manager, "keep_on", supply=True)
    manager.set("l2", "keep_on", None, None, override_allowed=True, locked=False, floor_active=False)
    manager.on_supply_change()
    assert manager.active("l1", NOW) is None
    assert manager.active("l2", NOW) is not None


def test_end_all_on_floor() -> None:
    data = RuntimeData()
    manager = OverrideManager(data)
    _set(manager, "keep_on")
    manager.set("l2", "keep_off", None, None, override_allowed=True, locked=False, floor_active=False)
    manager.set_pause(NOW + timedelta(hours=1))
    assert sorted(manager.end_all()) == ["l1", "l2"]
    assert data.overrides == {}
    assert data.pause_until is None
    assert manager.paused(NOW) is False
    assert manager.end_all() == []


def test_pause_expires() -> None:
    manager = OverrideManager(RuntimeData())
    assert manager.paused(NOW) is False
    manager.set_pause(NOW + timedelta(minutes=10))
    assert manager.paused(NOW) is True
    assert manager.paused(NOW + timedelta(minutes=11)) is False
    assert manager.paused(NOW) is False
    manager.set_pause(NOW + timedelta(hours=1))
    manager.clear_pause()
    assert manager.paused(NOW) is False


def test_open_pause_has_no_end() -> None:
    data = RuntimeData()
    manager = OverrideManager(data)
    manager.set_pause("open")
    assert data.pause_until == "open"
    assert manager.paused(NOW + timedelta(days=365)) is True
    assert manager.pause_end(NOW) is None
    assert manager.pause_open_ended(NOW) is True
    manager.clear_pause()
    assert manager.paused(NOW) is False
    assert manager.pause_open_ended(NOW) is False


def test_timed_pause_is_not_open_ended() -> None:
    manager = OverrideManager(RuntimeData())
    manager.set_pause(NOW + timedelta(minutes=10))
    assert manager.pause_open_ended(NOW) is False
    assert manager.pause_end(NOW) == NOW + timedelta(minutes=10)


def test_battery_floor_ends_open_pause() -> None:
    data = RuntimeData()
    manager = OverrideManager(data)
    manager.set_pause("open")
    manager.end_all()
    assert manager.paused(NOW) is False
    assert data.pause_until is None


def test_unreadable_pause_is_dropped() -> None:
    data = RuntimeData(pause_until="tomorrow")
    manager = OverrideManager(data)
    assert manager.paused(NOW) is False
    assert data.pause_until is None


def test_round_trip_through_runtime_data() -> None:
    data = RuntimeData()
    manager = OverrideManager(data)
    _set(manager, "keep_on", NOW + timedelta(hours=1), supply=True)
    manager.set_pause(NOW + timedelta(hours=2))
    restored = OverrideManager(RuntimeData.from_json(data.to_json()))
    assert restored.active("l1", NOW) == Override("keep_on", NOW + timedelta(hours=1), "user1", True)
    assert restored.paused(NOW) is True


def test_on_supply_change_returns_ended_ids() -> None:
    manager = OverrideManager(RuntimeData())
    _set(manager, "keep_on", supply=True)
    manager.set("l2", "keep_on", None, None, override_allowed=True, locked=False, floor_active=False)
    assert manager.on_supply_change() == ["l1"]
    assert manager.on_supply_change() == []


@pytest.mark.parametrize(
    "bad",
    [
        {"mode": "keep_on", "until": "not-a-date", "user_id": None, "until_supply_changes": False},
        {"mode": "keep_on", "until": "2026-12-10T13:00:00", "user_id": None, "until_supply_changes": False},
        {"mode": "keep_on", "until": None, "user_id": None},
        {"until": None},
    ],
)
def test_unparseable_override_is_dropped_and_logged(bad, caplog: pytest.LogCaptureFixture) -> None:
    data = RuntimeData(overrides={"l1": bad})
    manager = OverrideManager(data)
    assert manager.active("l1", NOW) is None
    assert data.overrides == {}
    assert "l1" in caplog.text


@pytest.mark.parametrize("bad", ["not-a-date", "2026-12-10T13:00:00"])
def test_unparseable_pause_is_dropped_and_logged(bad, caplog: pytest.LogCaptureFixture) -> None:
    data = RuntimeData(pause_until=bad)
    manager = OverrideManager(data)
    assert manager.paused(NOW) is False
    assert data.pause_until is None
    assert "pause" in caplog.text


def test_override_with_until_equal_to_now_is_expired() -> None:
    manager = OverrideManager(RuntimeData())
    _set(manager, until=NOW)
    assert manager.active("l1", NOW) is None


def test_pause_with_until_equal_to_now_is_expired() -> None:
    data = RuntimeData()
    manager = OverrideManager(data)
    manager.set_pause(NOW)
    assert not manager.paused(NOW)
    assert data.pause_until is None


def test_keep_on_locked_and_floor_active_reports_locked_first() -> None:
    manager = OverrideManager(RuntimeData())
    assert _set(manager, "keep_on", locked=True, floor=True) == "refused_locked"
