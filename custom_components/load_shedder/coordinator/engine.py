"""
The decision engine: one pure ``evaluate()`` call turns states into a snapshot and planned actions.

No Home Assistant calls happen here. The coordinator reads states, calls ``evaluate``, runs the
planned actions through the actuator and reports each outcome back with ``apply_result``.
"""

from collections import deque
from collections.abc import Mapping, Sequence
from dataclasses import dataclass, field, replace
from datetime import datetime, timedelta
import logging
from typing import Any, Literal

from custom_components.load_shedder.const import (
    DEFAULT_EVIDENCE_MAX_AGE_S,
    DEFAULT_MIN_VOLTAGE_PCT,
    SHED_ATTEMPTS,
    SHED_RETRY_S,
)
from custom_components.load_shedder.coordinator.actuator import shed_target_reached
from custom_components.load_shedder.coordinator.budget import (
    FlowEstimator,
    Headroom,
    battery_runtime_h,
    compute_headroom,
    house_load_w,
    solar_surplus_w,
)
from custom_components.load_shedder.coordinator.engine_inputs import (
    battery_capacity_kwh,
    battery_discharge_w,
    battery_source,
    oldest_report,
    on_off,
    read_flow,
    solar_entities,
    solar_w,
)
from custom_components.load_shedder.coordinator.engine_types import (
    ActiveHeadroom,
    BatteryLimit,
    EngineSnapshot,
    LoadStatus,
    PlannedAction,
    StateView,
    TierSwitchOff,
)
from custom_components.load_shedder.coordinator.evidence import (
    DebouncedFlag,
    Presence,
    evaluate_evidence,
    source_presence,
)
from custom_components.load_shedder.coordinator.freshness import ReportLog
from custom_components.load_shedder.coordinator.generator import (
    GenAlarm,
    GeneratorController,
    GenInputs,
    GenStep,
    RequestRole,
)
from custom_components.load_shedder.coordinator.guard import (
    LockoutTracker,
    RestoreScheduler,
    admission_ok,
    guard_should_shed,
    select_sheds,
)
from custom_components.load_shedder.coordinator.overrides import OverrideManager, OverrideMode, PauseLength
from custom_components.load_shedder.coordinator.policy import (
    PolicyInputs,
    TierDecision,
    battery_floor_active,
    evaluate_tiers,
)
from custom_components.load_shedder.coordinator.reasons import Reason, StatusReason
from custom_components.load_shedder.coordinator.store import RuntimeData
from custom_components.load_shedder.coordinator.supply import (
    GroupResult,
    SupplyState,
    connected_states,
    infer_group,
    resolve_supply,
)
from custom_components.load_shedder.data import (
    BatterySpec,
    CapSpec,
    EvidenceSpec,
    LoadSpec,
    SiteConfig,
    SourceSpec,
    TierSpec,
    VoltageSpec,
)
from custom_components.load_shedder.utils.units import (
    amps_from_watts,
    read_percent,
    read_power_w,
    read_voltage_v,
    watts_from_amps,
)
from homeassistant.core import State

__all__ = ["Engine", "EngineSnapshot", "LoadStatus", "PlannedAction", "StateView"]

_LOGGER = logging.getLogger(__name__)

_BATTERY = "battery"
_DECISIONS_KEPT = 500
_UNREADABLE = ("unavailable", "unknown")
_APPLIED_SHED = frozenset({"applied", "would_shed", "already_off"})
_APPLIED_RESTORE = frozenset({"applied", "would_restore", "was_off", "no_snapshot"})
_RESTORE_DREW_POWER = frozenset({"applied", "would_restore"})


@dataclass
class _ShedCommands:
    """The shed commands sent to one load that did not bring it to its target."""

    last: datetime
    count: int = 1


@dataclass
class _Active:
    """The capped source whose headroom limits the house now."""

    source_id: str
    cap: CapSpec
    headroom: Headroom
    nominal_v: float
    low_v: float
    live_v: float | None
    pf: float


@dataclass
class _Context:
    """Everything one evaluation computes on the way."""

    states: StateView
    now: datetime
    local_now: datetime
    presences: dict[str, Presence] = field(default_factory=dict)
    supply: SupplyState = field(default_factory=lambda: SupplyState("undetermined", frozenset(), ""))
    connected: list[str] = field(default_factory=list)
    house_w: float | None = None
    soc: float | None = None
    level: float | None = None
    level_unit: str = "%"
    headroom: dict[str, Headroom] = field(default_factory=dict)
    active: _Active | None = None
    paused: bool = False
    tiers: dict[str, TierDecision] = field(default_factory=dict)
    gen_steps: dict[str, GenStep] = field(default_factory=dict)
    actions: list[PlannedAction] = field(default_factory=list)
    planned: dict[str, PlannedAction] = field(default_factory=dict)
    notes: dict[str, StatusReason] = field(default_factory=dict)
    warnings: list[str] = field(default_factory=list)
    gen_actions: list[PlannedAction] = field(default_factory=list)
    new_alarms: list[tuple[str, GenAlarm]] = field(default_factory=list)
    conflicts: list[str] = field(default_factory=list)
    connected_by_input: dict[str, bool | None] = field(default_factory=dict)
    held: set[str] = field(default_factory=set)
    not_responding: list[str] = field(default_factory=list)


def _drop_soc_when_unknown(decision: TierDecision) -> TierDecision:
    if "soc" in decision.params and decision.params["soc"] is None:
        return TierDecision(decision.allowed, decision.reason, {k: v for k, v in decision.params.items() if k != "soc"})
    return decision


def _room_w(headroom: Headroom, nominal_v: float) -> float | None:
    """The room left in the cap that binds first, in watts."""
    if headroom.binding == "w":
        return headroom.watts
    if headroom.binding == "a" and headroom.amps is not None:
        return watts_from_amps(headroom.amps, nominal_v)
    return None


def _conservative_room_w(
    headroom: Headroom, nominal_v: float, low_v: float, live_v: float | None, pf: float
) -> float | None:
    """The room in watts; spare amps are worth fewer watts at a low voltage and the estimated pf, a shortfall more."""
    if headroom.binding == "a" and headroom.amps is not None:
        if headroom.amps >= 0:
            return headroom.amps * low_v * pf
        return watts_from_amps(headroom.amps, live_v or nominal_v)
    return _room_w(headroom, nominal_v)


def _active_headroom(active: _Active | None) -> ActiveHeadroom | None:
    """Express the binding room of the active cap in watts and amps, converting conservatively."""
    if active is None:
        return None
    headroom = active.headroom
    cap = active.cap
    cap_w = cap.max_power_w
    if cap_w is None and cap.max_current_a is not None:
        cap_w = watts_from_amps(cap.max_current_a, active.nominal_v)
    room_w = _conservative_room_w(headroom, active.nominal_v, active.low_v, active.live_v, active.pf)
    room_a: float | None = None
    if headroom.binding == "a":
        room_a = headroom.amps
    elif room_w is not None:
        # Spare watts are worth fewer amps at a high voltage and unity power factor; a shortfall is worth more.
        if room_w >= 0:
            room_a = amps_from_watts(room_w, active.live_v or active.nominal_v, 1.0)
        else:
            room_a = amps_from_watts(room_w, active.low_v, active.pf)
    share = cap.target_pct / 100
    target_a = None if cap.max_current_a is None else cap.max_current_a * share
    target_w = None if cap_w is None else cap_w * share
    limit_kind = "inverter" if active.source_id == _BATTERY else "breaker"
    return ActiveHeadroom(
        active.source_id,
        room_w,
        room_a,
        cap_w,
        target_a,
        target_w,
        limit_kind,
        headroom.binding,
        cap.max_current_a,
        float(cap.target_pct),
    )


def _parse_time(value: str) -> datetime | None:
    try:
        parsed = datetime.fromisoformat(value)
    except ValueError:
        return None
    return parsed if parsed.tzinfo is not None else None


def _aged_inputs(config: SiteConfig) -> dict[str, float]:
    """Return each input whose reading ages out (flow sensors, numeric presence inputs) with its maximum age."""
    aged: dict[str, float] = {}

    def add(spec: EvidenceSpec | None) -> None:
        if spec is None:
            return
        if spec.role == "flow" or (spec.role == "line_live" and spec.threshold is not None):
            aged[spec.entity_id] = max(aged.get(spec.entity_id, 0.0), spec.max_age_s)

    for source in config.sources.values():
        add(source.flow)
        for spec in source.evidence:
            add(spec)
    for group in config.groups.values():
        add(group.input_present)
    return aged


class Engine:
    """Own the stateful pieces of the decision logic and run one evaluation at a time."""

    def __init__(
        self,
        config: SiteConfig,
        data: RuntimeData,
        decisions: Sequence[dict[str, Any]] = (),
        reports: ReportLog | None = None,
    ) -> None:
        """Rebuild every owned piece from the persisted runtime data, the stored decision log and the report log."""
        self._config = config
        self._data = data
        self._tiers = {tier.id: tier for tier in config.tiers}
        self._estimator = FlowEstimator()
        self._flags: dict[str, DebouncedFlag] = {}
        self._reports = ReportLog() if reports is None else reports
        self._aged = _aged_inputs(config)
        self._lockouts = LockoutTracker.restore(data.lockouts)
        self._scheduler = RestoreScheduler.restore(data.restore_scheduler)
        self._overrides = OverrideManager(data)
        self._generators: dict[str, GeneratorController] = {}
        # A generator that was commanded in the other mode never received (or never needed) those commands.
        mode_changed = data.monitor_only_last is not None and data.monitor_only_last != config.site.monitor_only
        for sid, source in config.sources.items():
            if source.kind == "generator" and source.generator is not None:
                stored = None if mode_changed else data.generators.get(sid)
                self._generators[sid] = (
                    GeneratorController.restore(source.generator, stored)
                    if stored
                    else GeneratorController(source.generator)
                )
        self._last_alarm = {sid: ctrl.dump()["alarm"] for sid, ctrl in self._generators.items()}
        self._tier_allowed = dict(data.tier_allowed)
        self._tier_disabled: dict[str, dict[str, Any]] = {
            tid: entry
            for tid, entry in data.tier_disabled.items()
            if tid in self._tiers and _parse_time(str(entry.get("since"))) is not None
        }
        self._floor_latched = data.floor_latched
        self._floor_active = data.floor_latched
        self._last_on_change = {
            lid: parsed for lid, raw in data.last_on_change.items() if (parsed := _parse_time(raw)) is not None
        }
        # Loads "shed" in monitor-only were never switched off: going live, policy decides afresh.
        going_live = data.monitor_only_last is True and not config.site.monitor_only
        self._shed: set[str] = set() if going_live else set(data.shed)
        self._release: set[str] = set() if going_live else set(data.release)
        # Loads the household asked to keep on while shed, oldest request first. Only the release list is persisted: a
        # request is a release of a shed load that has a keep-on override and the requests come first in the stored
        # order, so a restart rebuilds the queue, in order, from it. Invariant: every request is in the release set.
        self._requested: list[str] = [
            lid for lid in data.release if lid in self._shed and data.overrides.get(lid, {}).get("mode") == "keep_on"
        ]
        # The requests whose release entry the request itself created; a release_all entry outlives its request.
        self._owned_release: set[str] = set(data.owned_release) & set(self._requested)
        self._refused: set[str] = set()
        self._commands: dict[str, _ShedCommands] = {}
        self._last_supply: tuple[str, frozenset[str]] | None = None
        self._fed: dict[str, datetime] = {}
        self._load_power: dict[str, float] = {}
        self._known_power: dict[str, float] = {}
        self._over_since: dict[str, datetime] = {}
        self._plan_sources: dict[str, list[str]] = {}
        self._active_sources: list[str] = []
        self._decisions: deque[dict[str, Any]] = deque(decisions[-_DECISIONS_KEPT:], maxlen=_DECISIONS_KEPT)
        self._next_seq = 1 + max((seq for record in decisions if isinstance(seq := record.get("seq"), int)), default=0)
        self._battery = battery_source(config)
        # The battery cap is worked out again every tick in the read step: the limit sensor, else the fixed number.
        self._battery_cap: CapSpec | None = None
        self._battery_limit: BatteryLimit | None = None
        self._battery_capped = (
            self._battery is not None
            and self._battery.battery is not None
            and (
                self._battery.battery.inverter_limit_w is not None
                or self._battery.battery.inverter_limit_entity is not None
            )
        )
        self._own_flow = {
            sid for sid, source in config.sources.items() if source.kind in ("grid", "generator") and source.flow
        }
        if self._battery_capped and self._battery and self._battery.battery:
            if self._battery.battery.inverter_output_entity is not None:
                self._own_flow.add(_BATTERY)

    # ---------------------------------------------------------------------------------------------------------------
    # Persistence and requests
    # ---------------------------------------------------------------------------------------------------------------

    def dump_runtime(self) -> None:
        """Write every owned piece of state back into the runtime data; the caller saves it."""
        data = self._data
        data.lockouts = self._lockouts.dump()
        data.restore_scheduler = self._scheduler.dump()
        data.generators = {sid: ctrl.dump() for sid, ctrl in self._generators.items()}
        data.tier_allowed = dict(self._tier_allowed)
        data.tier_disabled = {tid: dict(entry) for tid, entry in self._tier_disabled.items()}
        data.floor_latched = self._floor_latched
        data.last_on_change = {lid: ts.isoformat() for lid, ts in self._last_on_change.items()}
        data.shed = sorted(self._shed)
        data.release = [*self._requested, *sorted(self._release - set(self._requested))]
        data.owned_release = [lid for lid in self._requested if lid in self._owned_release]
        data.monitor_only_last = self._config.site.monitor_only

    def reanchor_generators(self) -> None:
        """Count every generator's failure timers from the next evaluation (commands could not be sent before)."""
        for controller in self._generators.values():
            controller.reanchor()

    def generator_command_still_wanted(self, source_id: str, kind: Literal["start", "stop"]) -> bool:
        """Say whether a waiting generator command is still wanted by its controller."""
        controller = self._generators.get(source_id)
        return controller is not None and controller.command_still_wanted(kind)

    @property
    def decisions_version(self) -> int:
        """Return a number that changes whenever a record is appended to the decision log."""
        return self._next_seq

    def recent_decisions(self) -> deque[dict[str, Any]]:
        """Return a copy of the decision log, including outcomes reported after the last evaluation."""
        return deque(self._decisions, maxlen=_DECISIONS_KEPT)

    def set_override(
        self,
        load_id: str,
        mode: OverrideMode,
        minutes: int | None,
        user_id: str | None,
        now: datetime,
        *,
        until_supply_changes: bool = False,
    ) -> str:
        """Grant or refuse a household override."""
        load = self._config.loads.get(load_id)
        if load is None:
            return "refused_unknown_load"
        until = None if minutes is None else now + timedelta(minutes=minutes)
        result = self._overrides.set(
            load_id,
            mode,
            until,
            user_id,
            override_allowed=load.override_allowed,
            locked=self._lockouts.is_locked(load_id),
            floor_active=self._floor_active,
            until_supply_changes=until_supply_changes,
        )
        if result == "granted":
            if mode == "keep_on" and load_id in self._shed:
                if load_id not in self._requested:
                    if load_id not in self._release:
                        self._owned_release.add(load_id)
                    self._requested.append(load_id)
                self._release.add(load_id)  # a shed load that must stay on is restored, whatever its tier allows
            elif load_id in self._requested:
                self._end_request(load_id)
        return result

    def _end_request(self, load_id: str) -> None:
        """End a keep-on request: the load goes back to the normal restore rules."""
        if load_id in self._owned_release:
            self._release.discard(load_id)
        self._drop_request(load_id)

    def _drop_request(self, load_id: str) -> None:
        """Forget a request; the release entry is left as it is."""
        self._owned_release.discard(load_id)
        if load_id in self._requested:
            self._requested.remove(load_id)

    def load_state_event(self, load_id: str, *, reached: bool | None) -> None:
        """
        Forget the failed shed commands of a load whose state just changed.

        A load that reached its target answered the command, so a later turn-on is a new episode; otherwise only the
        count starts again and the retry spacing stays.
        """
        commands = self._commands.get(load_id)
        if commands is None:
            return
        if reached:
            del self._commands[load_id]
        else:
            commands.count = 0

    def clear_override(self, load_id: str) -> None:
        """End a load's override, and with it a pending keep-on request."""
        self._overrides.clear(load_id)
        self._end_request(load_id)

    def set_pause(self, length: PauseLength, now: datetime) -> str:
        """Pause shedding for some minutes or until resumed; refused while the battery floor holds."""
        if self._floor_active:
            return "refused_floor"
        self._overrides.set_pause("open" if length == "until_resumed" else now + timedelta(minutes=length))
        return "granted"

    def resume(self) -> None:
        """End the household pause."""
        self._overrides.clear_pause()

    def set_tier_enabled(
        self, tier_id: str, enabled: bool, user_id: str | None, user_name: str | None, now: datetime
    ) -> str:
        """Turn a tier's own load shedding off or on; turning it off is refused while the battery floor holds."""
        if tier_id not in self._tiers:
            return "refused_unknown_tier"
        if enabled:
            if self._tier_disabled.pop(tier_id, None) is not None:
                self._record("tier_on", tier_id, Reason.TIER_SWITCH, now)
            return "granted"
        if self._floor_active:
            return "refused_floor"
        if tier_id not in self._tier_disabled:
            self._tier_disabled[tier_id] = {"user_id": user_id, "user_name": user_name, "since": now.isoformat()}
            self._record("tier_off", tier_id, Reason.TIER_SWITCH, now)
        return "granted"

    def _covered(self, load: LoadSpec) -> bool:
        """Whether its tier's switch is off and the load follows it (a load that refuses overrides never does)."""
        return load.tier_id in self._tier_disabled and load.override_allowed

    def _decision_for(self, load: LoadSpec, ctx: _Context) -> TierDecision:
        """The tier decision that applies to one load: "allowed" while its tier's switch is off."""
        if self._covered(load):
            return TierDecision(True, Reason.TIER_SWITCH)
        return ctx.tiers[load.tier_id]

    def generator_request(
        self, source_id: str, kind: Literal["start", "stop"], role: RequestRole, now: datetime
    ) -> str:
        """Pass a manual generator request to its controller."""
        controller = self._generators.get(source_id)
        generator = self._config.sources[source_id].generator if source_id in self._config.sources else None
        if controller is None or generator is None or generator.output_entity is None:
            return "refused_no_output"
        return controller.request(kind, role, now)

    def clear_lockout(self, load_id: str) -> None:
        """Unlock a load."""
        self._lockouts.clear(load_id)

    def is_locked(self, load_id: str) -> bool:
        """Say whether a load is locked out."""
        return self._lockouts.is_locked(load_id)

    def clear_failed_start(self, source_id: str) -> None:
        """Release a generator's failed latch."""
        controller = self._generators.get(source_id)
        if controller is not None:
            controller.clear_failed()

    def cancel_release(self) -> None:
        """End a release in force; normal policy applies again."""
        self._release.clear()
        self._requested.clear()
        self._owned_release.clear()

    def release_all(self) -> None:
        """Ask every shed load to come back through the normal restore path, ignoring policy."""
        self._release |= self._shed
        self._owned_release -= self._shed  # these entries now belong to the release, not to a request

    def on_foreign_change(
        self,
        load_id: str,
        verdict: Literal["override_request", "episode_ended", "fight"],
        user_id: str | None,
        now: datetime,
    ) -> str | None:
        """Take another actor's change of a load: a household turn-on asks for a keep-on override."""
        if verdict == "episode_ended":
            self._shed.discard(load_id)
            self._release.discard(load_id)
            self._drop_request(load_id)
            self._refused.discard(load_id)
            return None
        if verdict != "override_request":
            return None
        durations = self._config.site.override_durations_min
        result = self.set_override(load_id, "keep_on", durations[0] if durations else None, user_id, now)
        if result == "granted":
            self._shed.discard(load_id)
            self._release.discard(load_id)
            self._drop_request(load_id)
            self._refused.discard(load_id)
        else:
            self._refused.add(load_id)
        return result

    def _record(
        self,
        action: str,
        target: str,
        reason: Reason,
        now: datetime,
        outcome: str = "applied",
        params: Mapping[str, Any] | None = None,
    ) -> None:
        self._decisions.append(
            {
                "seq": self._next_seq,
                "supply": None if self._last_supply is None else self._last_supply[0],
                "time": now.isoformat(),
                "action": action,
                "target": target,
                "reason": reason,
                "outcome": outcome,
                "reason_params": dict(params or {}),
            }
        )
        self._next_seq += 1

    def apply_result(self, action: PlannedAction, outcome: str, now: datetime) -> None:
        """Learn what the actuator did; a failed action changes nothing so it is retried."""
        self._record(action.kind, action.target_id, action.reason.key, now, outcome, action.reason.params)
        load = self._config.loads.get(action.target_id)
        if load is None:
            return
        if action.kind == "shed" and outcome in _APPLIED_SHED:
            if outcome in ("already_off", "would_shed") and load.id in self._shed:
                return
            if action.reason.key in (Reason.OVERLOAD, Reason.LOCKED_OUT):
                self._release.discard(load.id)
                self._drop_request(load.id)
            known = self._commands.get(load.id)
            if action.reason.key == Reason.OVERLOAD and outcome in ("applied", "would_shed") and known is None:
                self._lockouts.record_guard_shed(load.id, now)  # a retry of a command that failed is no new overload
            if outcome == "applied":
                self._commands[load.id] = _ShedCommands(now, 1 if known is None else known.count + 1)
            self._shed.add(load.id)
            self._last_on_change[load.id] = now
            for source_id in self._plan_sources.get(load.id) or self._active_sources:
                self._estimator.on_shed(source_id, load.id, self._known_w(load), now)
        elif action.kind == "restore" and outcome in _APPLIED_RESTORE:
            self._shed.discard(load.id)
            self._end_request(load.id)  # the request is fulfilled
            self._refused.discard(load.id)
            self._commands.pop(load.id, None)  # a restore ends the episode
            self._last_on_change[load.id] = now
            self._lockouts.record_restore(load.id, now)
            for source_id in self._plan_sources.get(load.id) or self._active_sources:
                self._scheduler.mark_restored(source_id, now)
                if outcome in _RESTORE_DREW_POWER:
                    self._estimator.on_restore(source_id, self._known_w(load), now)

    # ---------------------------------------------------------------------------------------------------------------
    # Evaluation
    # ---------------------------------------------------------------------------------------------------------------

    def note_report(self, entity_id: str, ts: datetime) -> None:
        """Record that an input whose age matters reported, changed or not; other entities are ignored."""
        if entity_id in self._aged:
            self._reports.record(entity_id, ts)

    def freshness_entities(self) -> list[str]:
        """Return the inputs whose readings age out, sorted."""
        return sorted(self._aged)

    def freshness(self) -> dict[str, dict[str, float | None]]:
        """Return each aged input's learned cadence and freshness window for its own maximum age, for diagnostics."""
        return self._reports.describe(self._aged)

    def update_interval_s(self, source_id: str) -> float | None:
        """Return the median seconds between a source's readings: its flow sensor's reports, else the estimator's."""
        source = self._config.sources.get(source_id)
        if source is not None and source.flow is not None:
            return self._reports.median_s(source.flow.entity_id)
        return self._estimator.update_interval_s(source_id)

    def evaluate(
        self, states: StateView, now: datetime, local_now: datetime
    ) -> tuple[EngineSnapshot, list[PlannedAction]]:
        """Run one full decision pass and return the snapshot and the actions to carry out."""
        ctx = _Context(states, now, local_now)
        self._read_supply(ctx)
        self._read_flows(ctx)
        self._compute_headroom(ctx)
        self._battery_floor(ctx)
        self._policy(ctx)
        self._step_generators(ctx)
        self._release_step(ctx)
        self._requests_step(ctx)
        self._track_commands(ctx)
        self._guard(ctx)
        self._reshed_running(ctx)
        self._policy_sheds(ctx)
        self._restores(ctx)
        ctx.not_responding = [load_id for load_id in ctx.not_responding if load_id not in ctx.planned]
        for load_id in ctx.not_responding:
            ctx.notes[load_id] = StatusReason(Reason.NOT_RESPONDING)
        self._active_sources = list(ctx.connected)
        snapshot = self._snapshot(ctx)
        return snapshot, [*ctx.actions, *ctx.gen_actions]

    # --- 1-2: evidence, groups, supply ---------------------------------------------------------------------------

    def _signal(self, owner: str, spec: EvidenceSpec, ctx: _Context) -> bool | str | None:
        state = ctx.states(spec.entity_id)
        if state is not None:
            self.note_report(spec.entity_id, state.last_reported)
        window = self._reports.window_s(spec.entity_id, spec.max_age_s)
        value = evaluate_evidence(spec, state, ctx.now, max_age_s=window)
        if isinstance(value, str):
            return value
        flag = self._flags.setdefault(f"{owner}|{spec.role}|{spec.entity_id}", DebouncedFlag())
        return flag.update(value, ctx.now)

    def _evidence_specs(self, source: SourceSpec) -> list[EvidenceSpec]:
        specs = list(source.evidence)
        roles = {spec.role for spec in specs}
        if source.flow is not None and source.flow.threshold is not None and "flow" not in roles:
            specs.append(source.flow)
        if source.generator is not None and source.generator.starting is not None and "status" not in roles:
            specs.append(source.generator.starting)
        return specs

    def _read_supply(self, ctx: _Context) -> None:
        for sid, source in self._config.sources.items():
            signals: dict[str, bool | str | None] = {}
            for spec in self._evidence_specs(source):
                value = self._signal(sid, spec, ctx)
                if signals.get(spec.role) is None:
                    signals[spec.role] = value
            ctx.presences[sid] = source_presence(signals, source_id=sid)
        groups: dict[str, GroupResult] = {}
        for gid, group in self._config.groups.items():
            present = self._signal(gid, group.input_present, ctx)
            position = None
            if group.position is not None:
                raw = evaluate_evidence(group.position, ctx.states(group.position.entity_id), ctx.now)
                position = raw if isinstance(raw, str) else None
            members = {member: ctx.presences[member] for member in group.members if member in ctx.presences}
            groups[gid] = infer_group(group, present if isinstance(present, bool) else None, members, position)
        ctx.supply = resolve_supply(self._config, ctx.presences, groups)
        ctx.connected_by_input = connected_states(self._config, ctx.presences, groups)
        ctx.conflicts = sorted(gid for gid, group in groups.items() if group.conflict)
        if ctx.supply.state != "undetermined":
            current = (ctx.supply.state, ctx.supply.candidates)
            if self._last_supply is not None and current != self._last_supply:
                self._lockouts.on_supply_change()
                self._overrides.on_supply_change()
                self._release.clear()
                self._requested.clear()
                self._owned_release.clear()
            self._last_supply = current
        if ctx.supply.state == "ambiguous":
            ctx.connected = sorted(ctx.supply.candidates)
        elif ctx.supply.state == _BATTERY or ctx.supply.state in self._config.sources:
            ctx.connected = [ctx.supply.state]
        ctx.paused = self._overrides.paused(ctx.now)

    # --- 3: flows ------------------------------------------------------------------------------------------------

    def _feed(self, source_id: str, watts: float | None, amps: float | None, ts: datetime | None) -> None:
        if ts is None:
            return
        last = self._fed.get(source_id)
        if last is not None and ts <= last:
            return
        self._estimator.on_reading(source_id, watts, amps, ts)
        self._fed[source_id] = ts

    def _house(self, ctx: _Context) -> tuple[float | None, datetime | None]:
        """Return the house load and the time of its newest input."""
        config, states = self._config, ctx.states
        spec = config.site.house_load
        used: list[Any] = []
        measured = solar = discharge = None
        flows: list[float | None] = []
        powers: list[float | None] = []
        if spec.mode == "measured" and spec.entity_id is not None:
            used.append(states(spec.entity_id))
            measured = read_power_w(used[-1])
        elif spec.mode == "derived":
            entities = solar_entities(config)
            used.extend(states(entity) for entity in entities)
            solar = solar_w(config, states) if entities else 0.0
            if self._battery is None:
                discharge = 0.0
            else:
                battery = self._battery.battery
                if battery is not None and battery.power_entity is not None:
                    used.append(states(battery.power_entity))
                discharge = battery_discharge_w(battery, states)
            seen: set[str] = set()
            for source in config.sources.values():
                if source.kind in ("grid", "generator") and source.flow is not None:
                    if source.flow.entity_id in seen:
                        continue  # one sensor shared by two sources is one flow
                    seen.add(source.flow.entity_id)
                    used.append(states(source.flow.entity_id))
                    reading = read_flow(source.flow, used[-1])
                    flows.append(None if reading is None else reading.watts)
        elif spec.mode == "sum_of_loads":
            for load in config.loads.values():
                if load.power_entity is not None:
                    used.append(states(load.power_entity))
                    powers.append(read_power_w(used[-1]))
        watts = house_load_w(spec, solar, discharge, flows, powers, measured)
        return watts, (oldest_report(used) if watts is not None else None)

    def _read_flows(self, ctx: _Context) -> None:
        states = ctx.states
        battery = self._battery.battery if self._battery is not None else None
        ctx.soc = read_percent(states(battery.soc_entity)) if battery and battery.soc_entity else None
        ctx.level = ctx.soc
        if battery is not None and battery.soc_entity is None and battery.voltage_entity is not None:
            ctx.level = read_voltage_v(states(battery.voltage_entity))  # a voltage-only battery bands in volts
            ctx.level_unit = "V"
        house_w, house_ts = self._house(ctx)
        ctx.house_w = house_w
        for sid, source in self._config.sources.items():
            if source.kind not in ("grid", "generator"):
                continue
            if source.flow is not None:
                flow_state = states(source.flow.entity_id)
                if flow_state is not None:
                    self.note_report(source.flow.entity_id, flow_state.last_reported)
                reading = read_flow(source.flow, flow_state)
                if reading is not None:
                    self._feed(sid, reading.watts, reading.amps, reading.ts)
            elif source.cap is not None and house_w is not None:
                self._feed(sid, house_w, None, house_ts)
        self._battery_cap, self._battery_limit = self._read_battery_cap(battery, states)
        if self._battery_capped and battery is not None:
            if battery.inverter_output_entity is not None:
                state = states(battery.inverter_output_entity)
                watts = read_power_w(state)
                if watts is not None and state is not None:
                    self._feed(_BATTERY, watts, None, state.last_reported)
            elif house_w is not None:
                self._feed(_BATTERY, house_w, None, house_ts)
        self._read_load_power(ctx)

    @staticmethod
    def _read_battery_cap(battery: BatterySpec | None, states: StateView) -> tuple[CapSpec | None, BatteryLimit | None]:
        """Work out this tick's battery cap and where it came from: a readable positive sensor, else the number."""
        if battery is None:
            return None, None
        sensor_id = battery.inverter_limit_entity
        if sensor_id is not None:
            sensed = read_power_w(states(sensor_id))
            if sensed is not None and sensed > 0:
                return CapSpec(max_current_a=None, max_power_w=sensed), BatteryLimit("sensor", sensor_id)
        if battery.inverter_limit_w is not None:
            return CapSpec(max_current_a=None, max_power_w=battery.inverter_limit_w), BatteryLimit(
                "entered" if sensor_id is None else "number", sensor_id
            )
        return None, BatteryLimit("none" if sensor_id is None else "unknown", sensor_id)

    def _read_load_power(self, ctx: _Context) -> None:
        targets = [sid for sid in ctx.connected if sid in self._own_flow]
        for load in self._config.loads.values():
            if load.power_entity is None:
                continue
            state = ctx.states(load.power_entity)
            value = read_power_w(state)
            if value is None or state is None:
                continue
            previous = self._load_power.get(load.id)
            self._load_power[load.id] = value
            if value > 0:
                self._known_power[load.id] = value
            if previous is not None and value != previous:
                for sid in targets:
                    self._estimator.on_load_delta(sid, value - previous, state.last_reported)

    # --- 4: headroom ---------------------------------------------------------------------------------------------

    def _cap_for(self, source_id: str) -> CapSpec | None:
        if source_id == _BATTERY:
            return self._battery_cap
        source = self._config.sources.get(source_id)
        return None if source is None else source.cap

    def _voltage_for(self, source_id: str) -> VoltageSpec:
        source = self._config.sources.get(source_id)
        if source is not None and source.voltage is not None:
            return source.voltage
        nominal = self._config.site.nominal_v
        return VoltageSpec(None, None, nominal, nominal * DEFAULT_MIN_VOLTAGE_PCT / 100)

    def _max_age_for(self, source_id: str) -> float:
        source = self._config.sources.get(source_id)
        if source is not None and source.flow is not None:
            return self._reports.window_s(source.flow.entity_id, source.flow.max_age_s)
        return DEFAULT_EVIDENCE_MAX_AGE_S

    def _compute_headroom(self, ctx: _Context) -> None:
        candidates: list[tuple[float, _Active]] = []
        for sid in ctx.connected:
            cap = self._cap_for(sid)
            if cap is None:
                continue
            voltage = self._voltage_for(sid)
            live = None if voltage.voltage_entity is None else read_voltage_v(ctx.states(voltage.voltage_entity))
            flow = self._estimator.estimate(sid, ctx.now, self._max_age_for(sid))
            headroom = compute_headroom(cap, flow, voltage, live, self._config.site.margin_w)
            ctx.headroom[sid] = headroom
            if cap.inverter_enforced and headroom.over_target:
                ctx.warnings.append("inverter_enforced_battery_draw")
            if headroom.over_target:
                self._over_since.setdefault(sid, ctx.now)
            else:
                self._over_since.pop(sid, None)
            room = _room_w(headroom, voltage.nominal_v)
            low_v = live if live is not None and live > 0 else voltage.min_v
            active = _Active(sid, cap, headroom, voltage.nominal_v, low_v, live, voltage.pf_estimate)
            candidates.append((float("inf") if room is None else room, active))
        for sid in [sid for sid in self._over_since if sid not in ctx.headroom]:
            del self._over_since[sid]
        ctx.active = min(candidates, key=lambda item: item[0])[1] if candidates else None

    # --- 5-6: battery floor and policy ---------------------------------------------------------------------------

    def _battery_floor(self, ctx: _Context) -> None:
        floor_pct = self._config.site.battery_floor_pct if self._battery is not None else None
        lowest = self._config.tiers[0] if self._config.tiers else None
        active = battery_floor_active(ctx.supply, ctx.soc, floor_pct, lowest, self._floor_latched)
        if active:
            was_paused = self._overrides.pause_end(ctx.now) is not None or self._overrides.pause_open_ended(ctx.now)
            tiers_ended = len(self._tier_disabled)
            self._tier_disabled.clear()  # a switch never covers a load while the floor holds, even one stored before it
            if not self._floor_latched:
                ended = self._overrides.end_all()
                _LOGGER.info(
                    "Battery floor reached: ended overrides of %s, any pause and %d tier switches", ended, tiers_ended
                )
                ctx.paused = False
                if ended or was_paused or tiers_ended:
                    self._record(
                        "floor_reset",
                        "site",
                        Reason.BATTERY_FLOOR,
                        ctx.now,
                        params={"overrides": len(ended), "pause": was_paused, "tiers": tiers_ended},
                    )
        self._floor_latched = active
        self._floor_active = active

    def _permissions(self, ctx: _Context) -> dict[str, bool | None]:
        return {
            tier.permission_entity: on_off(ctx.states(tier.permission_entity))
            for tier in self._config.tiers
            if tier.permission_entity is not None
        }

    def _policy(self, ctx: _Context) -> None:
        solar = solar_w(self._config, ctx.states)
        inputs = PolicyInputs(
            supply=ctx.supply,
            soc=ctx.level,
            permissions=self._permissions(ctx),
            surplus_w=solar_surplus_w(solar, ctx.house_w),
            battery_floor_pct=self._config.site.battery_floor_pct if self._battery is not None else None,
            floor_latched=self._floor_latched,
            level_unit=ctx.level_unit,
        )
        decisions = evaluate_tiers(self._config.tiers, inputs, self._tier_allowed)
        ctx.tiers = {tid: _drop_soc_when_unknown(decision) for tid, decision in decisions.items()}
        self._tier_allowed = {tid: decision.allowed for tid, decision in ctx.tiers.items()}

    # --- 10: generators (run before restores, which need warm-up) --------------------------------------------------

    def _step_generators(self, ctx: _Context) -> None:
        for sid, controller in self._generators.items():
            spec = self._config.sources[sid].generator
            if spec is None:  # pragma: no cover - controllers exist only for configured generators
                continue
            preferred = spec.stop_when_source_available
            preferred_presence = ctx.presences.get(preferred) if preferred is not None else None
            permission = None
            if spec.start_permission_entity is not None:
                permission = on_off(ctx.states(spec.start_permission_entity))
            step = controller.step(
                GenInputs(
                    now=ctx.now,
                    local_now=ctx.local_now,
                    presence=ctx.presences[sid],
                    soc=ctx.level,
                    house_load_w=ctx.house_w,
                    permission_on=permission,
                    preferred_available=preferred_presence is not None and preferred_presence.available is True,
                    monitor_only=self._config.site.monitor_only,
                )
            )
            ctx.gen_steps[sid] = step
            if step.command is not None:
                kind = "gen_start" if step.command == "start" else "gen_stop"
                ctx.gen_actions.append(PlannedAction(kind, sid, StatusReason(step.reason_key, {"detail": step.reason})))
            if step.alarm is not None and step.alarm != self._last_alarm.get(sid):
                ctx.new_alarms.append((sid, step.alarm))
            self._last_alarm[sid] = step.alarm

    # --- 7: guard ------------------------------------------------------------------------------------------------

    def _plan(self, ctx: _Context, kind: Literal["shed", "restore"], load: LoadSpec, reason: StatusReason) -> None:
        action = PlannedAction(kind, load.id, reason)
        ctx.actions.append(action)
        ctx.planned[load.id] = action
        self._plan_sources[load.id] = list(ctx.connected)

    def _known_w(self, load: LoadSpec) -> float:
        return self._known_power.get(load.id) or load.rated_w

    def _is_on(self, load: LoadSpec, ctx: _Context) -> bool:
        """A managed load that is running now and not already shed or planned."""
        state = ctx.states(load.entity_id)
        return (
            load.tier_id in self._tiers
            and state is not None
            and state.state not in (*_UNREADABLE, "off")
            and (load.id not in self._shed or self._running_while_shed(load, state, ctx))
            and load.id not in ctx.planned
        )

    def _running_while_shed(self, load: LoadSpec, state: State, ctx: _Context) -> bool:
        """A load in the shed set that something turned back on (no keep-on override) counts as running."""
        if load.id in ctx.held or self._config.site.monitor_only or shed_target_reached(load, state) is not False:
            return False  # monitor-only never turns anything off: a "shed" load still running is not a re-run
        override = self._overrides.active(load.id, ctx.now)
        return override is None or override.mode != "keep_on"

    def _track_commands(self, ctx: _Context) -> None:
        """Space out the shed commands of a load that stays on, and stop after too many."""
        for load_id, commands in list(self._commands.items()):
            load = self._config.loads.get(load_id)
            state = None if load is None else ctx.states(load.entity_id)
            reached = None if load is None or state is None else shed_target_reached(load, state)
            if load is None or load_id not in self._shed or reached is True:
                del self._commands[load_id]
                continue
            if reached is None:
                continue
            if (ctx.now - commands.last).total_seconds() < SHED_RETRY_S:
                ctx.held.add(load_id)
            elif commands.count >= SHED_ATTEMPTS:
                ctx.held.add(load_id)
                ctx.not_responding.append(load_id)

    def _release_step(self, ctx: _Context) -> None:
        """Keep the release only for loads whose tier is still held off; end episodes of keep-off loads."""
        for load_id in sorted(self._release):
            load = self._config.loads.get(load_id)
            decision = None if load is None or load.tier_id not in ctx.tiers else self._decision_for(load, ctx)
            override = self._overrides.active(load_id, ctx.now)
            if load is None or decision is None:
                self._release.discard(load_id)
                self._drop_request(load_id)
                continue
            if decision.allowed:
                if load_id not in self._requested:  # a request keeps its bypass: the tier may be held off again later
                    self._release.discard(load_id)
                continue
            if load_id in self._shed and override is not None and override.mode == "keep_off":
                self._shed.discard(load_id)
                self._release.discard(load_id)
                ctx.actions.append(PlannedAction("forget", load_id, StatusReason(Reason.OVERRIDE_OFF)))

    def _requests_step(self, ctx: _Context) -> None:
        """End the keep-on requests whose load, tier or keep-on override is gone."""
        for load_id in list(self._requested):
            load = self._config.loads.get(load_id)
            override = self._overrides.active(load_id, ctx.now)
            if load is None or load_id not in self._shed or override is None or override.mode != "keep_on":
                self._end_request(load_id)

    def _reshed_running(self, ctx: _Context) -> None:
        """Shed again a shed load that something turned back on, when policy still wants it off."""
        for load in self._ordered_loads():
            if load.id not in self._shed or load.id in ctx.planned or not self._is_on(load, ctx):
                continue
            override = self._overrides.active(load.id, ctx.now)
            if load.id in self._refused:
                reason = StatusReason(Reason.OVERRIDE_REFUSED)
            elif override is not None and override.mode == "keep_off":
                reason = StatusReason(Reason.OVERRIDE_OFF)
            elif load.id in self._release or ctx.paused or self._decision_for(load, ctx).allowed:
                continue
            else:
                decision = self._decision_for(load, ctx)
                reason = StatusReason(Reason(decision.reason), dict(decision.params))
            self._plan(ctx, "shed", load, reason)

    def _ordered_loads(self, *, descending: bool = False) -> list[LoadSpec]:
        def key(load: LoadSpec) -> tuple[int, int]:
            tier = self._tiers.get(load.tier_id)
            return (0 if tier is None else tier.level, load.order)

        return sorted(self._config.loads.values(), key=key, reverse=descending)

    def _guard(self, ctx: _Context) -> None:
        active = ctx.active
        if active is None:
            return
        sid, headroom = active.source_id, active.headroom
        if not guard_should_shed(active.cap, headroom, self._over_since.get(sid), ctx.now):
            return
        if self._estimator.pending_sheds(sid):
            return
        candidates = [load for load in self._ordered_loads() if self._is_on(load, ctx)]
        candidates.sort(key=self._covered)  # a tier switched off is shed last
        if headroom.binding == "a" and headroom.amps is not None:
            deficit = watts_from_amps(-headroom.amps, active.nominal_v)
        else:
            deficit = -(headroom.watts or 0.0)
        known = {load.id: self._known_w(load) for load in candidates}
        for load_id in select_sheds(candidates, deficit, known):
            locked = self._lockouts.is_locked(load_id)
            reason = StatusReason(Reason.LOCKED_OUT if locked else Reason.OVERLOAD)
            self._plan(ctx, "shed", self._config.loads[load_id], reason)

    # --- 8: policy sheds -----------------------------------------------------------------------------------------

    def _since_change(self, load: LoadSpec, seconds: float, ctx: _Context) -> datetime | None:
        """Return when the hold of ``seconds`` since the last change ends, or None when it is over."""
        changed = self._last_on_change.get(load.id)
        if changed is None:
            return None
        until = changed + timedelta(seconds=seconds)
        return until if ctx.now < until else None

    def _policy_sheds(self, ctx: _Context) -> None:
        for load in self._ordered_loads():
            if load.id in self._shed or not self._is_on(load, ctx):
                continue
            override = self._overrides.active(load.id, ctx.now)
            if override is not None and override.mode == "keep_off":
                self._plan(ctx, "shed", load, StatusReason(Reason.OVERRIDE_OFF))
                continue
            decision = self._decision_for(load, ctx)
            if decision.allowed or override is not None or load.id in self._release:
                continue
            if ctx.paused:
                ctx.notes[load.id] = StatusReason(Reason.PAUSED)
                continue
            hold_until = self._since_change(load, load.min_on_s, ctx)
            if hold_until is not None:
                ctx.notes[load.id] = StatusReason(Reason.MIN_ON, eta=hold_until)
                continue
            self._plan(ctx, "shed", load, StatusReason(Reason(decision.reason), dict(decision.params)))

    # --- 9: restores ---------------------------------------------------------------------------------------------

    def _restore_gate(self, ctx: _Context) -> StatusReason | None:
        """Why no load may be restored now, or None when the supply is steady."""
        state = ctx.supply.state
        if state == "ambiguous":
            return StatusReason(Reason.AMBIGUOUS_SUPPLY, {"candidates": sorted(ctx.supply.candidates)})
        if state == "undetermined":
            return StatusReason(Reason.STALE_HOLD)
        if state == "off":
            return StatusReason(Reason.SOURCE_NOT_ALLOWED)
        step = ctx.gen_steps.get(state)
        if step is not None and not step.ready:
            return StatusReason(Reason.WARMUP)
        return None

    def _restores(self, ctx: _Context) -> None:
        shed = [load for load in self._ordered_loads(descending=True) if load.id in self._shed]
        shed = [load for load in shed if load.id not in ctx.planned and load.tier_id in self._tiers]
        if not shed:
            return
        gate = self._restore_gate(ctx)
        if gate is not None:
            for load in shed:
                ctx.notes[load.id] = gate
            return
        source = ctx.supply.state
        # Requests come first, oldest first. A request that cannot be restored yet does not take the head slot, so
        # the normal queue (which keeps its head-of-line rule) and the other requests are tried in the same pass.
        order = {load_id: index for index, load_id in enumerate(self._requested)}
        queue = sorted((load for load in shed if load.id in order), key=lambda load: order[load.id])
        queue += [load for load in shed if load.id not in order]
        head_decided = False
        for load in queue:
            requested = load.id in order
            bypass = load.id in self._release
            if ctx.paused and not bypass and not requested:  # a household request also works during a pause
                ctx.notes[load.id] = StatusReason(Reason.PAUSED)
                continue
            if self._lockouts.is_locked(load.id):
                continue
            if not bypass:
                override = self._overrides.active(load.id, ctx.now)
                if override is not None and override.mode == "keep_off":
                    continue
                decision = self._decision_for(load, ctx)
                if not decision.allowed:
                    ctx.notes[load.id] = StatusReason(Reason(decision.reason), dict(decision.params))
                    continue
            hold_until = self._since_change(load, load.min_off_s, ctx)
            if hold_until is not None:
                ctx.notes[load.id] = StatusReason(Reason.MIN_OFF, eta=hold_until)
                continue
            if head_decided:
                ctx.notes[load.id] = StatusReason(Reason.WAITING_RESTORE)
                continue
            reason = self._restore_blocker(ctx, load, source)
            if reason is not None:
                ctx.notes[load.id] = reason
                head_decided = head_decided or not requested
                continue
            head_decided = True
            self._plan(ctx, "restore", load, StatusReason(Reason.ON))
            self._plan_sources[load.id] = [source]

    def _restore_blocker(self, ctx: _Context, load: LoadSpec, source: str) -> StatusReason | None:
        """Stagger and admission checks for the next restore on a source."""
        flow = self._estimator.estimate(source, ctx.now, self._max_age_for(source))
        headroom = ctx.headroom.get(source)
        has_input = source in self._own_flow or self._config.site.house_load.mode != "none"
        if self._cap_for(source) is not None and has_input:
            unknown = headroom is None or (headroom.watts is None and headroom.amps is None)
            if not flow.fresh or unknown:
                return StatusReason(Reason.STALE_HOLD)
        ready = self._scheduler.ready(
            source,
            ctx.now,
            self._config.site.restore_gap_s,
            self.update_interval_s(source),
            flow.last_reading,
            measured=source in self._own_flow,
        )
        if not ready:
            return StatusReason(Reason.WAITING_RESTORE)
        room = None
        if headroom is not None:
            voltage = self._voltage_for(source)
            live = None if voltage.voltage_entity is None else read_voltage_v(ctx.states(voltage.voltage_entity))
            low_v = live if live is not None and live > 0 else voltage.min_v
            room = _conservative_room_w(headroom, voltage.nominal_v, low_v, live, voltage.pf_estimate)
        if not admission_ok(room, self._known_w(load), load.surge_factor, self._config.site.margin_w):
            needed_w = self._known_w(load) * load.surge_factor + self._config.site.margin_w
            return StatusReason(Reason.ADMISSION, {"needed_w": round(needed_w)})
        return None

    # --- 11-12: statuses and snapshot ----------------------------------------------------------------------------

    def _status(self, load: LoadSpec, ctx: _Context) -> LoadStatus:
        tier = self._tiers.get(load.tier_id)
        if tier is None:
            return LoadStatus("unmanaged", StatusReason(Reason.TIER_MISSING), load.tier_id, None)
        state = ctx.states(load.entity_id)
        if state is None:
            return LoadStatus("unmanaged", StatusReason(Reason.UNMANAGED), tier.id, None)
        override = self._overrides.active(load.id, ctx.now)
        until = None if override is None else override.until
        mode = None if override is None else override.mode
        action = ctx.planned.get(load.id)
        if action is not None:
            if action.kind == "restore":
                return LoadStatus("restoring", action.reason, tier.id, until, mode)
            locked = action.reason.key == Reason.LOCKED_OUT
            return LoadStatus("locked_out" if locked else "shed", action.reason, tier.id, until, mode)
        if load.id in self._shed:
            return self._shed_status(load, tier, ctx, override is not None and override.mode == "keep_off", until, mode)
        if override is not None:
            reason = Reason.OVERRIDE_OFF if override.mode == "keep_off" else Reason.OVERRIDE_ON
            return LoadStatus("override", StatusReason(reason), tier.id, until, mode)
        if state.state in _UNREADABLE:
            return LoadStatus("undetermined", StatusReason(Reason.SNAPSHOT_UNAVAILABLE), tier.id, None)
        return LoadStatus("on", ctx.notes.get(load.id, StatusReason(Reason.ON)), tier.id, None)

    def _shed_status(
        self,
        load: LoadSpec,
        tier: TierSpec,
        ctx: _Context,
        keep_off: bool,
        until: datetime | None,
        mode: OverrideMode | None,
    ) -> LoadStatus:
        if self._lockouts.is_locked(load.id):
            return LoadStatus("locked_out", StatusReason(Reason.LOCKED_OUT), tier.id, until, mode)
        if load.id in self._refused:
            return LoadStatus("shed", StatusReason(Reason.OVERRIDE_REFUSED), tier.id, until, mode)
        if keep_off:
            return LoadStatus("override", StatusReason(Reason.OVERRIDE_OFF), tier.id, until, mode)
        note = ctx.notes.get(load.id)
        if note is None:
            decision = self._decision_for(load, ctx)
            note = StatusReason(Reason.WAITING_RESTORE)
            if not decision.allowed:
                note = StatusReason(Reason(decision.reason), dict(decision.params))
        return LoadStatus("shed", note, tier.id, until, mode)

    def _fresh_flows(self, ctx: _Context) -> dict[str, float | None]:
        """Return the estimated flow of each source with a flow sensor; None when it is not fresh."""
        flows: dict[str, float | None] = {}
        for sid, source in self._config.sources.items():
            if source.flow is not None:
                flow = self._estimator.estimate(sid, ctx.now, self._max_age_for(sid))
                flows[sid] = flow.watts if flow.fresh else None
        return flows

    def _snapshot(self, ctx: _Context) -> EngineSnapshot:
        battery = self._battery.battery if self._battery is not None else None
        runtime = None
        if battery is not None:
            runtime = battery_runtime_h(
                ctx.soc,
                battery_capacity_kwh(battery, ctx.states),
                battery_discharge_w(battery, ctx.states),
                self._config.site.battery_floor_pct,
            )
        blocked = [tier.level for tier in self._config.tiers if not ctx.tiers[tier.id].allowed]
        return EngineSnapshot(
            supply=ctx.supply,
            presences=ctx.presences,
            headroom=ctx.headroom,
            runtime_h=runtime,
            surplus_w=solar_surplus_w(solar_w(self._config, ctx.states), ctx.house_w),
            shed_level=max(blocked, default=0),
            paused_until=self._overrides.pause_end(ctx.now),
            paused_open_ended=self._overrides.pause_open_ended(ctx.now),
            tiers_disabled={
                tid: TierSwitchOff(entry.get("user_name"), _parse_time(str(entry["since"])) or ctx.now)
                for tid, entry in self._tier_disabled.items()
            },
            flow_w=self._fresh_flows(ctx),
            active_headroom=_active_headroom(ctx.active),
            battery_limit=self._battery_limit,
            overload=any(headroom.over_target for headroom in ctx.headroom.values()),
            tiers=ctx.tiers,
            loads={
                load.id: replace(self._status(load, ctx), turn_on_requested=load.id in self._requested)
                for load in self._config.loads.values()
            },
            generators=ctx.gen_steps,
            warnings=ctx.warnings,
            decisions=deque(self._decisions, maxlen=_DECISIONS_KEPT),
            released=frozenset(self._release),
            release_all_active=bool(self._release - self._owned_release),
            new_alarms=ctx.new_alarms,
            house_w=ctx.house_w,
            conflict_groups=ctx.conflicts,
            connected=ctx.connected_by_input,
            not_responding=sorted(ctx.not_responding),
        )
