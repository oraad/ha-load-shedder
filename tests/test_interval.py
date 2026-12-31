"""Tests for sensor update interval tracking."""

from datetime import datetime, timedelta

from custom_components.load_shedder.utils.interval import UpdateIntervalTracker

_T0 = datetime(2026, 12, 10, 12, 0, 0)


def test_interval_median() -> None:
    """The median of the gaps between updates is returned in seconds."""
    tracker = UpdateIntervalTracker()
    for offset in (0, 10, 20, 50):
        tracker.record(_T0 + timedelta(seconds=offset))
    assert tracker.median_s == 10.0


def test_interval_none_until_two_updates() -> None:
    """No interval exists before two updates have been seen."""
    tracker = UpdateIntervalTracker()
    assert tracker.median_s is None
    tracker.record(_T0)
    assert tracker.median_s is None
    tracker.record(_T0 + timedelta(seconds=7))
    assert tracker.median_s == 7.0


def test_interval_keeps_last_20_timestamps() -> None:
    """Only the most recent 20 updates count, so old cadence stops mattering."""
    tracker = UpdateIntervalTracker()
    current = _T0
    for _ in range(30):
        tracker.record(current)
        current += timedelta(seconds=5)
    for _ in range(20):
        tracker.record(current)
        current += timedelta(seconds=60)
    assert tracker.median_s == 60.0


def test_interval_ignores_repeated_timestamp() -> None:
    """An update with the same timestamp as the last does not add a gap."""
    tracker = UpdateIntervalTracker()
    tracker.record(_T0)
    tracker.record(_T0 + timedelta(seconds=10))
    tracker.record(_T0 + timedelta(seconds=10))
    tracker.record(_T0 + timedelta(seconds=20))
    assert tracker.median_s == 10.0


def test_interval_clock_regression_restarts_history() -> None:
    """A timestamp earlier than the last clears the history instead of being ignored."""
    tracker = UpdateIntervalTracker()
    tracker.record(_T0)
    tracker.record(_T0 + timedelta(seconds=100))
    tracker.record(_T0 - timedelta(seconds=500))
    assert tracker.median_s is None
    tracker.record(_T0 - timedelta(seconds=490))
    assert tracker.median_s == 10.0


def test_interval_longest_gap() -> None:
    """The largest gap between recorded updates is returned in seconds."""
    tracker = UpdateIntervalTracker()
    assert tracker.longest_s is None
    for offset in (0, 10, 20, 50):
        tracker.record(_T0 + timedelta(seconds=offset))
    assert tracker.longest_s == 30.0


def test_interval_peak_gap_outlives_the_20_report_history() -> None:
    """A quiet spell is remembered after a burst of more than 20 reports pushed it out of the history."""
    tracker = UpdateIntervalTracker()
    tracker.record(_T0)
    current = _T0 + timedelta(seconds=300)
    for _ in range(25):
        tracker.record(current)
        current += timedelta(seconds=1)
    assert tracker.longest_s == 1.0
    assert tracker.peak_gap_s == 300.0


def test_interval_peak_gap_expires_after_an_hour() -> None:
    """A gap older than an hour no longer counts."""
    tracker = UpdateIntervalTracker()
    tracker.record(_T0)
    current = _T0 + timedelta(seconds=300)
    while current < _T0 + timedelta(seconds=300 + 3700):
        tracker.record(current)
        current += timedelta(seconds=10)
    assert tracker.peak_gap_s == 10.0


def test_interval_span_since_first_report() -> None:
    """The span runs from the first report kept since the last restart of the history."""
    tracker = UpdateIntervalTracker()
    assert tracker.span_s == 0.0
    tracker.record(_T0)
    tracker.record(_T0 + timedelta(seconds=90))
    assert tracker.span_s == 90.0
