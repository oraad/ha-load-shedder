"""Convert between the duration selector's dict and seconds."""

from collections.abc import Mapping
from datetime import timedelta


def duration_to_s(value: Mapping[str, float]) -> float:
    """Return the seconds of a duration selector value (days, hours, minutes, seconds, milliseconds)."""
    total = timedelta(**value).total_seconds()
    return int(total) if total.is_integer() else total


def s_to_duration(seconds: float) -> dict[str, int]:
    """Return the duration selector value for a number of seconds, rounded to whole seconds."""
    hours, rest = divmod(round(seconds), 3600)
    minutes, secs = divmod(rest, 60)
    return {"hours": hours, "minutes": minutes, "seconds": secs}
