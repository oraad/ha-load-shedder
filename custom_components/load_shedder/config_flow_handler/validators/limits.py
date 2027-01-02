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


_DAY = 86400
_WEEK = 604800
_POWER = 10000000
_ANY: Literal["any"] = "any"

SOURCE_LIMITS: Mapping[str, Limit] = {
    "cap.max_current_a": _one(0.1, 10000, "A", _ANY),
    "cap.max_power_w": _one(1, _POWER, "W", _ANY),
    "cap.target_pct": _one(1, 100, "%"),
    "cap.tolerant_over_pct": _one(1, 100, "%", _ANY),
    "cap.tolerant_duration_s": _one(1, _DAY, "s", _ANY),
    "flow.threshold": _one(0, WIDE, step=_ANY),
    "flow.max_age_s": _one(1, _DAY, "s"),
    "evidence:line_live.threshold": _one(0, WIDE, step=_ANY),
    "evidence:line_live.max_age_s": _one(1, _DAY, "s"),
    "evidence:status.max_age_s": _one(1, _DAY, "s"),
    "evidence:hint.max_age_s": _one(1, _DAY, "s"),
    "voltage.nominal_v": _one(50, 500, "V", _ANY),
    "voltage.min_v": _one(10, 500, "V", _ANY),
    "voltage.pf_estimate": _one(0.1, 1, step=0.01),
    "generator.start_load_above_w": _one(0, _POWER, "W", _ANY),
    "generator.stop_load_below_w": _one(0, _POWER, "W", _ANY),
    "generator.quiet_start_load_above_w": _one(0, _POWER, "W", _ANY),
    "generator.warmup_s": _one(0, _WEEK, "s"),
    "generator.min_run_s": _one(0, _WEEK, "s"),
    "generator.max_run_s": _one(0, _WEEK, "s"),
    "generator.cooldown_s": _one(0, _WEEK, "s"),
    "generator.rest_s": _one(0, _WEEK, "s"),
    "generator.fail_start_s": _one(0, _WEEK, "s"),
    "generator.fail_stop_s": _one(0, _WEEK, "s"),
    "battery.capacity_kwh": _one(0.1, 100000, "kWh", _ANY),
    "battery.inverter_limit_w": _one(1, _POWER, "W", _ANY),
}
SOURCE_BAND_KEYS = (
    "generator.start_soc_below",
    "generator.stop_soc_above",
    "generator.quiet_start_soc_below",
)
GROUP_LIMITS: Mapping[str, Limit] = {
    "input_present.threshold": _one(0, WIDE, step=_ANY),
    "input_present.max_age_s": _one(1, _DAY, "s"),
}


def value_at(item: Mapping[str, Any], path: str) -> Any:
    """
    Read the value a stored path points at.

    ``key`` is a top-level key, ``section.key`` a key of a section, and ``evidence:<role>.key`` a key of the first
    item of the ``evidence`` list whose role is ``<role>``.

    Returns:
        The value, or None when any part of the path is missing or has another shape.

    """
    head, _, key = path.partition(".")
    if not key:
        return item.get(head)
    if head.startswith("evidence:"):
        role = head.partition(":")[2]
        items = item.get("evidence")
        found = (
            (e for e in items if isinstance(e, Mapping) and e.get("role") == role) if isinstance(items, list) else ()
        )
        section = next(iter(found), None)
    else:
        section = item.get(head)
    return section.get(key) if isinstance(section, Mapping) else None


def band_limit(band_unit: str) -> Limit:
    """
    Give the limit of the battery band thresholds.

    Returns:
        0 up to the maximum of the unit (``%`` or ``V``).

    """
    return _one(0, BAND_MAX[band_unit], band_unit, "any")


def limit_payload(limit: Limit) -> dict[str, float | str]:
    """
    Describe a limit for the panel.

    Returns:
        ``min``, ``max`` when the limit has one and ``unit`` when it has one.

    """
    payload: dict[str, float | str] = {"min": limit.min}
    if limit.max is not None:
        payload["max"] = limit.max
    if limit.unit:
        payload["unit"] = limit.unit
    return payload


def _check_value(value: Any, limit: Limit, key: str) -> None:
    """Check one number against its limit."""
    if isinstance(value, bool) or not isinstance(value, int | float):
        raise SourceInvalid("invalid_format", key)
    if not value >= limit.min or (limit.max is not None and not value <= limit.max):
        raise SourceInvalid("out_of_range", key, limit=limit)


def check_limits(item: Mapping[str, Any], limits: Mapping[str, Limit]) -> None:
    """
    Check each present, non-blank key of ``item`` against its limit, in table order; a list is checked per element.

    Raises:
        SourceInvalid: ``invalid_format`` for a value that is not a number (or a list where one number belongs),
            ``out_of_range`` for a number outside its limit.

    """
    for key, limit in limits.items():
        value = value_at(item, key)
        if is_blank(value):
            continue
        if isinstance(value, list | tuple):
            if limit.scalar:
                raise SourceInvalid("invalid_format", key)
            for element in value:
                _check_value(element, limit, key)
        else:
            _check_value(value, limit, key)
