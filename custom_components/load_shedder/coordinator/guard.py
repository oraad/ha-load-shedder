"""Decide when to shed, whether a restore fits, how fast to restore, and when a load is locked out."""

from collections.abc import Callable, Mapping, Sequence
from datetime import datetime
import logging
from typing import Any, Self

from custom_components.load_shedder.const import LOCKOUT_GUARD_SHEDS, LOCKOUT_WINDOW_S
from custom_components.load_shedder.coordinator.budget import Headroom
from custom_components.load_shedder.data import CapSpec, LoadSpec

_LOGGER = logging.getLogger(__name__)


def _tolerant_map[T](raw: Any, parse: Callable[[Any], T], what: str) -> dict[str, T]:
    """Parse a stored mapping entry by entry; an unreadable entry or a wrong shape is dropped with a warning."""
    if not isinstance(raw, Mapping):
        if raw not in (None, {}):
            _LOGGER.warning("Dropping unreadable stored %s: %r", what, raw)
        return {}
    parsed: dict[str, T] = {}
    for key, value in raw.items():
        try:
            parsed[str(key)] = parse(value)
        except (TypeError, ValueError) as err:
            _LOGGER.warning("Dropping unreadable stored %s for %s: %s", what, key, err)
    return parsed


def select_sheds(candidates: Sequence[LoadSpec], deficit_w: float, known_w: Mapping[str, float]) -> list[str]:
    """Take loads, lowest level first, until their known power covers the deficit; at least one."""
    chosen: list[str] = []
    total = 0.0
    for load in candidates:
        chosen.append(load.id)
        total += known_w.get(load.id, 0.0)
        if total >= deficit_w:
            break
    return chosen


def guard_should_shed(cap: CapSpec, headroom: Headroom | None, over_since: datetime | None, now: datetime) -> bool:
    """Say whether the guard must shed now under the cap's breaker profile."""
    if cap.inverter_enforced or headroom is None:
        return False
    if headroom.watts is None and headroom.amps is None:
        return False
    if cap.profile != "tolerant" or cap.tolerant_over_pct is None or cap.tolerant_duration_s is None:
        return headroom.over_target
    if headroom.over_cap:
        return True
    if not headroom.over_target:
        return False
    for limit, room in ((cap.max_power_w, headroom.watts), (cap.max_current_a, headroom.amps)):
        if limit is None or room is None or room >= 0:
            continue
        allowance = limit * cap.target_pct / 100 * cap.tolerant_over_pct / 100
        if -room > allowance:
            return True
    return over_since is not None and (now - over_since).total_seconds() >= cap.tolerant_duration_s


def admission_ok(headroom_w: float | None, load_w: float, surge_factor: float, margin_w: float) -> bool:
    """Check that the start-up surge of a load fits; no measurement means policy-only, so allow."""
    if headroom_w is None:
        return True
    return headroom_w >= load_w * surge_factor + margin_w


class RestoreScheduler:
    """Pace restores per source so each one is verified by a fresh reading."""

    def __init__(self) -> None:
        """Start with no restores recorded."""
        self._last: dict[str, datetime] = {}

    def ready(
        self,
        source_id: str,
        now: datetime,
        gap_s: float,
        interval_s: float | None,
        last_reading: datetime | None,
        *,
        measured: bool = True,
    ) -> bool:
        """Say whether another restore may happen on this source."""
        previous = self._last.get(source_id)
        if previous is None:
            return True
        required = gap_s if interval_s is None else max(gap_s, 2 * interval_s)
        if (now - previous).total_seconds() < required:
            return False
        return not measured or (last_reading is not None and last_reading > previous)

    def mark_restored(self, source_id: str, now: datetime) -> None:
        """Record a restore on the source."""
        self._last[source_id] = now

    def dump(self) -> dict[str, Any]:
        """Serialise for storage."""
        return {sid: ts.isoformat() for sid, ts in self._last.items()}

    @classmethod
    def restore(cls, data: Mapping[str, Any]) -> Self:
        """Rebuild from stored data."""
        scheduler = cls()
        scheduler._last = _tolerant_map(data, datetime.fromisoformat, "restore time")
        return scheduler


class LockoutTracker:
    """Lock out a load whose restores keep tripping the guard."""

    def __init__(self) -> None:
        """Start with nothing restored, counted or locked."""
        self._restored: dict[str, datetime] = {}
        self._counts: dict[str, int] = {}
        self._locked: set[str] = set()

    def record_restore(self, load_id: str, now: datetime) -> None:
        """Remember when the load was last restored."""
        self._restored[load_id] = now

    def record_guard_shed(self, load_id: str, now: datetime) -> bool:
        """Count a guard shed; return True when the load is (now) locked out."""
        if load_id in self._locked:
            return True
        restored = self._restored.get(load_id)
        if restored is not None and (now - restored).total_seconds() <= LOCKOUT_WINDOW_S:
            self._counts[load_id] = self._counts.get(load_id, 0) + 1
        else:
            self._counts[load_id] = 0
        if self._counts[load_id] >= LOCKOUT_GUARD_SHEDS:
            self._locked.add(load_id)
            return True
        return False

    def clear(self, load_id: str) -> None:
        """Unlock a load and reset its count."""
        self._locked.discard(load_id)
        self._counts.pop(load_id, None)

    def on_supply_change(self) -> None:
        """Clear every lock and count: the supply changed, so past trips no longer apply."""
        self._locked.clear()
        self._counts.clear()

    def is_locked(self, load_id: str) -> bool:
        """Say whether the load is locked out."""
        return load_id in self._locked

    def dump(self) -> dict[str, Any]:
        """Serialise for storage."""
        return {
            "restored": {lid: ts.isoformat() for lid, ts in self._restored.items()},
            "counts": dict(self._counts),
            "locked": sorted(self._locked),
        }

    @classmethod
    def restore(cls, data: Mapping[str, Any]) -> Self:
        """Rebuild from stored data."""
        tracker = cls()
        tracker._restored = _tolerant_map(data.get("restored"), datetime.fromisoformat, "lockout restore time")
        tracker._counts = _tolerant_map(data.get("counts"), int, "lockout count")
        locked = data.get("locked")
        tracker._locked = {str(lid) for lid in locked} if isinstance(locked, list) else set()
        return tracker
