"""Household overrides and pause, kept inside ``RuntimeData``."""

from dataclasses import dataclass
from datetime import datetime
import logging
from typing import Literal

from .store import RuntimeData

_LOGGER = logging.getLogger(__name__)

type OverrideMode = Literal["keep_on", "keep_off"]
type SetResult = Literal["granted", "refused_locked", "refused_not_allowed", "refused_floor"]
type PauseLength = int | Literal["until_resumed"]

_OPEN_PAUSE = "open"


@dataclass(slots=True)
class Override:
    """A household request to keep a load on or off."""

    mode: OverrideMode
    until: datetime | None
    user_id: str | None
    until_supply_changes: bool = False


def _parse_until(value: str | None) -> datetime | None:
    """Parse a stored end time; a naive time cannot be compared with now and is rejected."""
    if value is None:
        return None
    parsed = datetime.fromisoformat(value)
    if parsed.tzinfo is None:
        raise ValueError(f"naive datetime {value!r}")
    return parsed


class OverrideManager:
    """Read and write overrides and the pause in ``RuntimeData``; the caller saves."""

    def __init__(self, data: RuntimeData) -> None:
        """Bind to the runtime data."""
        self._data = data

    def set(
        self,
        load_id: str,
        mode: OverrideMode,
        until: datetime | None,
        user_id: str | None,
        *,
        override_allowed: bool,
        locked: bool,
        floor_active: bool,
        until_supply_changes: bool = False,
    ) -> SetResult:
        """Grant an override unless the admin or a safety rule forbids it."""
        if not override_allowed:
            return "refused_not_allowed"
        if mode == "keep_on":
            if locked:
                return "refused_locked"
            if floor_active:
                return "refused_floor"
        self._data.overrides[load_id] = {
            "mode": mode,
            "until": None if until is None else until.isoformat(),
            "user_id": user_id,
            "until_supply_changes": until_supply_changes,
        }
        return "granted"

    def clear(self, load_id: str) -> None:
        """Remove a load's override."""
        self._data.overrides.pop(load_id, None)

    def active(self, load_id: str, now: datetime) -> Override | None:
        """Return the load's override; an expired one is removed."""
        raw = self._data.overrides.get(load_id)
        if raw is None:
            return None
        try:
            until = _parse_until(raw["until"])
            override = Override(raw["mode"], until, raw["user_id"], bool(raw["until_supply_changes"]))
        except (KeyError, TypeError, ValueError) as err:
            _LOGGER.warning("Dropping unreadable override of %s: %s", load_id, err)
            del self._data.overrides[load_id]
            return None
        if until is not None and until <= now:
            del self._data.overrides[load_id]
            return None
        return override

    def on_supply_change(self) -> list[str]:
        """
        Remove overrides that last only until the supply changes.

        Returns:
            The ids of the loads whose override ended.

        """
        ended = [lid for lid, raw in self._data.overrides.items() if raw.get("until_supply_changes")]
        for load_id in ended:
            del self._data.overrides[load_id]
        return ended

    def set_pause(self, until: datetime | Literal["open"]) -> None:
        """Pause shedding until a time, or until it is cleared with ``"open"``."""
        self._data.pause_until = until if isinstance(until, str) else until.isoformat()

    def clear_pause(self) -> None:
        """End the household pause."""
        self._data.pause_until = None

    def paused(self, now: datetime) -> bool:
        """Return whether the household pause is in force; an expired pause is cleared."""
        if self._data.pause_until is None:
            return False
        if self._data.pause_until == _OPEN_PAUSE:
            return True
        try:
            until = _parse_until(self._data.pause_until)
        except (TypeError, ValueError) as err:
            _LOGGER.warning("Dropping unreadable pause %r: %s", self._data.pause_until, err)
            self._data.pause_until = None
            return False
        if until is not None and until <= now:
            self._data.pause_until = None
            return False
        return True

    def pause_end(self, now: datetime) -> datetime | None:
        """Return when the household pause ends, or None when none is in force."""
        if not self.paused(now) or self._data.pause_until in {None, _OPEN_PAUSE}:
            return None
        return _parse_until(self._data.pause_until)

    def pause_open_ended(self, now: datetime) -> bool:
        """Return whether the household pause lasts until it is turned back on."""
        return self.paused(now) and self._data.pause_until == _OPEN_PAUSE

    def end_all(self) -> list[str]:
        """End every override and the pause (battery floor); return the load ids that had an override."""
        ended = list(self._data.overrides)
        self._data.overrides.clear()
        self._data.pause_until = None
        return ended
