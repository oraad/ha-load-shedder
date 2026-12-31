"""How long a sensor's reading stays fresh, learned from how often that sensor reports."""

from collections.abc import Mapping
from datetime import datetime

from custom_components.load_shedder.const import (
    FRESHNESS_LONGEST_FACTOR,
    FRESHNESS_MAX_S,
    FRESHNESS_MEDIAN_FACTOR,
    FRESHNESS_MIN_S,
    FRESHNESS_NARROW_AFTER_S,
)
from custom_components.load_shedder.utils.interval import UpdateIntervalTracker
from homeassistant.core import HomeAssistant
from homeassistant.util.hass_dict import HassKey


def fresh_window_s(configured_s: float, tracker: UpdateIntervalTracker | None) -> float:
    """
    Return the seconds a reading stays fresh.

    The configured maximum age applies until two reports are seen. After that the window follows the sensor's own
    cadence (2.5 times its usual gap), and is at least as wide as its longest gap of the last hour, though that gap
    never widens it past the configured age: a quiet spell and an outage look the same. The result stays between
    1 s and 15 minutes, and it goes below the configured age only after an hour of reports shows no longer gap.
    """
    if tracker is None or tracker.median_s is None or tracker.peak_gap_s is None:
        return configured_s
    learned = max(
        FRESHNESS_MEDIAN_FACTOR * tracker.median_s,
        min(FRESHNESS_LONGEST_FACTOR * tracker.peak_gap_s, configured_s),
    )
    learned = min(max(learned, FRESHNESS_MIN_S), FRESHNESS_MAX_S)
    if learned < configured_s and tracker.span_s < FRESHNESS_NARROW_AFTER_S:
        return configured_s
    return learned


class ReportLog:
    """The report cadence of each entity the engine reads."""

    def __init__(self) -> None:
        """Start with nothing learned."""
        self._trackers: dict[str, UpdateIntervalTracker] = {}

    def record(self, entity_id: str, ts: datetime) -> None:
        """Record that an entity reported at ``ts``."""
        self._trackers.setdefault(entity_id, UpdateIntervalTracker()).record(ts)

    def window_s(self, entity_id: str, configured_s: float) -> float:
        """Return the freshness window of an entity, given its configured maximum age."""
        return fresh_window_s(configured_s, self._trackers.get(entity_id))

    def median_s(self, entity_id: str) -> float | None:
        """Return the median seconds between an entity's reports, if known."""
        tracker = self._trackers.get(entity_id)
        return None if tracker is None else tracker.median_s

    def describe(self, configured: Mapping[str, float]) -> dict[str, dict[str, float | None]]:
        """Describe the cadence and window of each entity in ``configured`` (entity id to its maximum age)."""
        result: dict[str, dict[str, float | None]] = {}
        for entity_id in sorted(configured):
            tracker = self._trackers.get(entity_id)
            median_s = None if tracker is None else tracker.median_s
            peak_s = None if tracker is None else tracker.peak_gap_s
            result[entity_id] = {
                "median_s": None if median_s is None else round(median_s, 1),
                "peak_gap_s": None if peak_s is None else round(peak_s, 1),
                "window_s": round(fresh_window_s(configured[entity_id], tracker), 1),
            }
        return result


_REPORT_LOGS: HassKey[dict[str, ReportLog]] = HassKey("load_shedder_report_logs")


def report_log(hass: HomeAssistant, entry_id: str) -> ReportLog:
    """Return the report log of a site, kept across reloads of its entry (not across restarts)."""
    return hass.data.setdefault(_REPORT_LOGS, {}).setdefault(entry_id, ReportLog())


def forget_report_log(hass: HomeAssistant, entry_id: str) -> None:
    """Drop the report log of a removed site."""
    hass.data.get(_REPORT_LOGS, {}).pop(entry_id, None)
