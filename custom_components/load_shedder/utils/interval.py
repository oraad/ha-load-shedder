"""Track how often a sensor updates, from the timestamps of its recent updates."""

from collections import deque
from datetime import datetime
from itertools import pairwise
from statistics import median

_MAX_UPDATES = 20
_PEAK_HORIZON_S = 3600.0


class UpdateIntervalTracker:
    """Median gap between the last 20 updates of one sensor, and its largest gap of the last hour, in seconds."""

    def __init__(self) -> None:
        """Start with no updates recorded."""
        self._timestamps: deque[datetime] = deque(maxlen=_MAX_UPDATES)
        self._peaks: deque[tuple[datetime, float]] = deque()  # (when the gap closed, gap), gaps decreasing
        self._first: datetime | None = None

    def record(self, ts: datetime) -> None:
        """Record an update; a repeat is ignored and an earlier timestamp (clock regression) restarts the history."""
        if self._timestamps:
            if ts == self._timestamps[-1]:
                return
            if ts < self._timestamps[-1]:
                self._timestamps.clear()
                self._peaks.clear()
                self._first = None
        if self._timestamps:
            gap = (ts - self._timestamps[-1]).total_seconds()
            while self._peaks and self._peaks[-1][1] <= gap:
                self._peaks.pop()
            self._peaks.append((ts, gap))
            while (ts - self._peaks[0][0]).total_seconds() > _PEAK_HORIZON_S:
                self._peaks.popleft()
        if self._first is None:
            self._first = ts
        self._timestamps.append(ts)

    @property
    def median_s(self) -> float | None:
        """Median seconds between updates, or None until two updates are recorded."""
        if len(self._timestamps) < 2:
            return None
        return float(median(self._gaps()))

    @property
    def peak_gap_s(self) -> float | None:
        """Largest gap in seconds that closed within the last hour, or None until two updates are recorded."""
        return self._peaks[0][1] if self._peaks else None

    @property
    def span_s(self) -> float:
        """Seconds from the first update kept to the latest one."""
        if self._first is None:
            return 0.0
        return (self._timestamps[-1] - self._first).total_seconds()

    @property
    def longest_s(self) -> float | None:
        """Largest gap in seconds between the recorded updates, or None until two updates are recorded."""
        if len(self._timestamps) < 2:
            return None
        return max(self._gaps())

    def _gaps(self) -> list[float]:
        return [(later - earlier).total_seconds() for earlier, later in pairwise(self._timestamps)]
