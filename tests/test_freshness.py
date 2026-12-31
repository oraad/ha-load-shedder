"""Tests for the freshness window learned from a sensor's report rate."""

from datetime import datetime, timedelta

from custom_components.load_shedder.coordinator.freshness import ReportLog, fresh_window_s
from custom_components.load_shedder.utils.interval import UpdateIntervalTracker

_T0 = datetime(2026, 12, 31, 21, 0, 0)


def _tracker(*offsets: float) -> UpdateIntervalTracker:
    tracker = UpdateIntervalTracker()
    for offset in offsets:
        tracker.record(_T0 + timedelta(seconds=offset))
    return tracker


def _cadence(step_s: float, for_s: float) -> UpdateIntervalTracker:
    """Reports every ``step_s`` seconds for ``for_s`` seconds."""
    return _tracker(*(index * step_s for index in range(int(for_s / step_s) + 1)))


def test_window_falls_back_until_two_reports() -> None:
    """Until two reports are seen, the configured maximum age applies."""
    assert fresh_window_s(120, None) == 120
    assert fresh_window_s(120, _tracker(0)) == 120


def test_window_slow_reporter() -> None:
    """A sensor reporting every 180 s gets 2.5 times that."""
    assert fresh_window_s(120, _tracker(0, 180, 360, 540)) == 450.0


def test_window_widens_after_two_reports() -> None:
    """A slow sensor gets its wider window as soon as one gap is known."""
    assert fresh_window_s(120, _tracker(0, 180)) == 450.0


def test_window_fast_reporter_goes_below_configured() -> None:
    """After an hour of fast reports the window drops below the configured age, but never under 1 s."""
    assert fresh_window_s(120, _cadence(0.2, 3700)) == 1.0


def test_window_fast_reporter_above_floor() -> None:
    """After an hour of reports every 2 s the window is 5 s."""
    assert fresh_window_s(120, _cadence(2, 3700)) == 5.0


def test_window_capped_at_15_minutes() -> None:
    """A very slow reporter is capped at 15 minutes."""
    assert fresh_window_s(120, _tracker(0, 1200, 2400)) == 900.0


def test_window_narrows_only_after_an_hour_of_short_gaps() -> None:
    """A few quick reports, or half an hour of them, never narrow the window below the configured age."""
    assert fresh_window_s(120, _tracker(0, 2)) == 120
    assert fresh_window_s(120, _tracker(0, 2, 4, 6, 8, 10)) == 120
    assert fresh_window_s(120, _cadence(2, 1800)) == 120
    assert fresh_window_s(120, _cadence(2, 3700)) == 5.0


def test_window_bursty_sensor_keeps_the_configured_age() -> None:
    """A sensor that reports only on change and was quiet for 300 s is never judged narrower than configured."""
    assert fresh_window_s(120, _tracker(0, 1, 2, 3, 4, 5, 305)) == 120
    assert fresh_window_s(600, _tracker(0, 1, 2, 3, 4, 5, 305)) == 600


def test_window_burst_does_not_evict_quiet_spell() -> None:
    """A burst of 20+ fast reports after a quiet spell does not narrow the window."""
    tracker = _tracker(0, 1, 2, 3, 4, 5, 305, *range(306, 325))
    assert tracker.longest_s == 1.0
    assert fresh_window_s(600, tracker) == 600
    assert fresh_window_s(120, tracker) == 120


def test_window_outage_does_not_widen_past_cadence() -> None:
    """One 10-minute outage of a 180 s sensor keeps its window at 2.5 times the cadence, not 15 minutes."""
    assert fresh_window_s(120, _tracker(0, 180, 360, 960, 1140, 1320)) == 450.0


def test_report_log_unknown_entity_uses_configured() -> None:
    """An entity never reported uses the configured maximum age."""
    assert ReportLog().window_s("sensor.x", 120) == 120


def test_report_log_learns_per_entity() -> None:
    """Each entity learns its own cadence."""
    log = ReportLog()
    for offset in (0, 180, 360):
        log.record("sensor.slow", _T0 + timedelta(seconds=offset))
    for index in range(1851):
        log.record("sensor.fast", _T0 + timedelta(seconds=index * 2))
    assert log.window_s("sensor.slow", 120) == 450.0
    assert log.window_s("sensor.fast", 120) == 5.0
    assert log.median_s("sensor.slow") == 180.0
    assert log.median_s("sensor.none") is None
    assert log.describe({"sensor.fast": 120, "sensor.slow": 300, "sensor.quiet": 60}) == {
        "sensor.fast": {"median_s": 2.0, "peak_gap_s": 2.0, "window_s": 5.0},
        "sensor.quiet": {"median_s": None, "peak_gap_s": None, "window_s": 60},
        "sensor.slow": {"median_s": 180.0, "peak_gap_s": 180.0, "window_s": 450.0},
    }
