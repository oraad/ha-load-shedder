"""Track how often a sensor updates, from the timestamps of its recent updates."""

from collections import deque
from datetime import datetime
from itertools import pairwise
from statistics import median

_MAX_UPDATES = 20


class UpdateIntervalTracker:
    """Median gap between the last 20 updates of one sensor, in seconds."""

    def __init__(self) -> None:
        """Start with no updates recorded."""
        self._timestamps: deque[datetime] = deque(maxlen=_MAX_UPDATES)

    def record(self, ts: datetime) -> None:
        """Record an update; a repeat is ignored and an earlier timestamp (clock regression) restarts the history."""
        if self._timestamps:
            if ts == self._timestamps[-1]:
                return
            if ts < self._timestamps[-1]:
                self._timestamps.clear()
        self._timestamps.append(ts)

    @property
    def median_s(self) -> float | None:
        """Median seconds between updates, or None until two updates are recorded."""
        if len(self._timestamps) < 2:
            return None
        gaps = [(later - earlier).total_seconds() for earlier, later in pairwise(self._timestamps)]
        return float(median(gaps))
