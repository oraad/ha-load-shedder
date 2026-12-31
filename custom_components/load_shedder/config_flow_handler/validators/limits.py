"""The number limits of the options, tiers and loads: one table the form selectors and the whole-site check both read."""

from collections.abc import Mapping
from dataclasses import dataclass
from typing import Any, Literal

from .edit_rule import is_blank
from .source import SourceInvalid

WIDE = 1000000
BAND_MAX = {"%": 100, "V": 1000}


@dataclass(frozen=True, slots=True)
class Limit:
    """The range of one number field; ``scalar`` refuses a list (the duration lists are checked per element)."""

    min: float
    max: float | None
    step: float | Literal["any"] = 1
    unit: str | None = None
    scalar: bool = False


def _one(minimum: float, maximum: float | None, unit: str | None = None, step: float | Literal["any"] = 1) -> Limit:
    return Limit(minimum, maximum, step, unit, scalar=True)


OPTION_LIMITS: Mapping[str, Limit] = {
    "margin_w": _one(0, 100000, "W"),
    "nominal_v": _one(50, 500, "V"),
    "battery_floor_pct": _one(0, 100, "%"),
    "restore_gap_s": _one(0, 3600, "s"),
    "settle_s": _one(0, 600, "s"),
    "slow_sensor_warn_s": _one(1, 600, "s"),
    "notify_rate_limit_s": _one(0, 86400, "s"),
    "override_durations_min": Limit(1, None),
    "pause_durations_min": Limit(1, None),
}
TIER_LIMITS: Mapping[str, Limit] = {
    "level": _one(1, 999),
    "surplus_min_w": _one(0, WIDE, "W", "any"),
}
LOAD_LIMITS: Mapping[str, Limit] = {
    "order": _one(1, 9999),
    "rated_w": _one(0, WIDE, "W", "any"),
    "surge_factor": _one(1, 20, step="any"),
    "min_on_s": _one(0, 86400, "s"),
    "min_off_s": _one(0, 86400, "s"),
}


def band_limit(band_unit: str) -> Limit:
    """
    Give the limit of the battery band thresholds.

    Returns:
        0 up to the maximum of the unit (``%`` or ``V``).

    """
    return _one(0, BAND_MAX[band_unit], band_unit, "any")


def _check_value(value: Any, limit: Limit, key: str) -> None:
    """Check one number against its limit."""
    if isinstance(value, bool) or not isinstance(value, int | float):
        raise SourceInvalid("invalid_format", key)
    if not value >= limit.min or (limit.max is not None and not value <= limit.max):
        raise SourceInvalid("out_of_range", key)


def check_limits(item: Mapping[str, Any], limits: Mapping[str, Limit]) -> None:
    """
    Check each present, non-blank key of ``item`` against its limit, in table order; a list is checked per element.

    Raises:
        SourceInvalid: ``invalid_format`` for a value that is not a number (or a list where one number belongs),
            ``out_of_range`` for a number outside its limit.

    """
    for key, limit in limits.items():
        value = item.get(key)
        if is_blank(value):
            continue
        if isinstance(value, list | tuple):
            if limit.scalar:
                raise SourceInvalid("invalid_format", key)
            for element in value:
                _check_value(element, limit, key)
        else:
            _check_value(value, limit, key)
