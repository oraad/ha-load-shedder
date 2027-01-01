"""Shared reason keys for plain-language status."""

from dataclasses import dataclass, field
from datetime import datetime
from enum import StrEnum
from typing import Any


class Reason(StrEnum):
    """Why a tier or load is in its current state."""

    ON = "on"
    SOURCE_NOT_ALLOWED = "source_not_allowed"
    BATTERY_BAND = "battery_band"
    BATTERY_BAND_VOLTS = "battery_band_volts"
    BATTERY_FLOOR = "battery_floor"
    PERMISSION_OFF = "permission_off"
    NO_SURPLUS = "no_surplus"
    LOWER_THAN_SHED_TIER = "lower_than_shed_tier"
    OVERLOAD = "overload"
    ADMISSION = "admission"
    WAITING_RESTORE = "waiting_restore"
    MIN_ON = "min_on"
    MIN_OFF = "min_off"
    WARMUP = "warmup"
    LOCKED_OUT = "locked_out"
    OVERRIDE_ON = "override_on"
    OVERRIDE_OFF = "override_off"
    PAUSED = "paused"
    TIER_SWITCH = "tier_switch"
    STALE_HOLD = "stale_hold"
    STALE_SHED = "stale_shed"
    AMBIGUOUS_SUPPLY = "ambiguous_supply"
    MONITOR_ONLY = "monitor_only"
    UNMANAGED = "unmanaged"
    TIER_MISSING = "tier_missing"
    SNAPSHOT_UNAVAILABLE = "snapshot_unavailable"
    OVERRIDE_REFUSED = "override_refused"
    NOT_RESPONDING = "not_responding"
    GENERATOR_START_CONDITION = "generator_start_condition"
    GENERATOR_STOP_CONDITION = "generator_stop_condition"
    GENERATOR_MANUAL = "generator_manual"
    GENERATOR_FAILED = "generator_failed"


@dataclass
class StatusReason:
    """A reason key with the values its translation needs."""

    key: Reason
    params: dict[str, Any] = field(default_factory=dict)
    eta: datetime | None = None
