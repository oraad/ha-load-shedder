"""Plain data the engine hands to the coordinator: planned actions, load statuses and the snapshot."""

from collections import deque
from collections.abc import Callable
from dataclasses import dataclass, field
from datetime import datetime
from typing import Any, Literal

from custom_components.load_shedder.coordinator.budget import Headroom
from custom_components.load_shedder.coordinator.evidence import Presence
from custom_components.load_shedder.coordinator.generator import GenAlarm, GenStep
from custom_components.load_shedder.coordinator.policy import TierDecision
from custom_components.load_shedder.coordinator.reasons import StatusReason
from custom_components.load_shedder.coordinator.supply import SupplyState
from homeassistant.core import State

type StateView = Callable[[str], State | None]


@dataclass
class PlannedAction:
    """One thing the coordinator should do; ``target_id`` is a load id or a generator source id."""

    kind: Literal["shed", "restore", "forget", "gen_start", "gen_stop"]
    target_id: str
    reason: StatusReason


@dataclass
class LoadStatus:
    """What the household sees for one load."""

    state: Literal["on", "shed", "restoring", "override", "locked_out", "unmanaged", "undetermined"]
    reason: StatusReason
    tier_id: str
    override_until: datetime | None
    override_mode: Literal["keep_on", "keep_off"] | None = None
    turn_on_requested: bool = False


@dataclass
class ActiveHeadroom:
    """
    The room under the cap that limits the house now, in both units; None where it is unknown.

    The room is measured under the cap's target: ``target_a`` and ``target_w`` are the cap times its target percentage.
    ``limit_kind`` says whether that cap is a breaker or the battery's inverter. ``binding`` is the unit of the cap that
    sets the room (``w`` power, ``a`` current); the room and the target are in that unit.
    """

    source_id: str
    room_w: float | None
    room_a: float | None
    cap_w: float | None
    target_a: float | None = None
    target_w: float | None = None
    limit_kind: Literal["breaker", "inverter"] = "breaker"
    binding: Literal["w", "a"] | None = None
    cap_a: float | None = None
    target_pct: float = 100.0


@dataclass(frozen=True, slots=True)
class BatteryLimit:
    """
    Where the battery's inverter limit comes from this tick.

    ``sensor`` the limit sensor reads, ``number`` a sensor is configured but does not read and the entered limit is
    used, ``entered`` only a number is set (no sensor configured), ``none`` no limit is set at all, ``unknown`` the
    sensor does not read and no number is set. ``entity_id`` is the sensor.
    """

    state: Literal["sensor", "number", "entered", "none", "unknown"]
    entity_id: str | None = None


@dataclass(frozen=True, slots=True)
class TierSwitchOff:
    """A tier whose household switch is off: who turned it off, and when."""

    user_name: str | None
    since: datetime


@dataclass
class EngineSnapshot:
    """The result of one evaluation; entities read it and nothing else."""

    supply: SupplyState
    presences: dict[str, Presence]
    headroom: dict[str, Headroom]
    runtime_h: float | None
    surplus_w: float | None
    shed_level: int
    overload: bool
    tiers: dict[str, TierDecision]
    loads: dict[str, LoadStatus]
    generators: dict[str, GenStep]
    warnings: list[str]
    decisions: deque[dict[str, Any]]
    new_alarms: list[tuple[str, GenAlarm]] = field(default_factory=list)
    paused_until: datetime | None = None
    paused_open_ended: bool = False
    tiers_disabled: dict[str, TierSwitchOff] = field(default_factory=dict)
    flow_w: dict[str, float | None] = field(default_factory=dict)
    active_headroom: ActiveHeadroom | None = None
    battery_limit: BatteryLimit | None = None
    house_w: float | None = None
    conflict_groups: list[str] = field(default_factory=list)
    connected: dict[str, bool | None] = field(default_factory=dict)
    not_responding: list[str] = field(default_factory=list)
    released: frozenset[str] = frozenset()
    release_all_active: bool = False
