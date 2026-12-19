"""Generator start/stop controller: a pure state machine, one step per evaluation."""

from dataclasses import dataclass
from datetime import datetime, time
from typing import Any, Literal, Self, cast, get_args

from custom_components.load_shedder.const import DEFAULT_GENERATOR_CONDITION_HOLD_S
from custom_components.load_shedder.coordinator.evidence import Presence
from custom_components.load_shedder.coordinator.reasons import Reason
from custom_components.load_shedder.data import GeneratorSpec

GenState = Literal["idle", "start_requested", "starting", "running", "cooldown", "failed"]
GenCommand = Literal["start", "stop"]
GenAlarm = Literal["failed_start", "failed_stop", "failed_run"]
RequestRole = Literal["admin", "household", "automation"]
RequestResult = Literal["accepted", "refused_failed", "refused_rest", "refused_quiet_hours"]

PENDING_REQUEST_TTL_S = 600

_STATES = frozenset(get_args(GenState))
_ALARMS = frozenset(get_args(GenAlarm))


@dataclass
class GenInputs:
    """Everything one evaluation needs."""

    now: datetime
    local_now: datetime
    presence: Presence
    soc: float | None
    house_load_w: float | None
    permission_on: bool | None
    preferred_available: bool
    monitor_only: bool = False


@dataclass
class GenStep:
    """The controller's answer for one evaluation."""

    state: GenState
    command: GenCommand | None
    alarm: GenAlarm | None
    reason: str
    ready: bool = False
    reason_key: Reason = Reason.ON


def _in_window(local: time, start: time | None, end: time | None) -> bool:
    """Wall-clock window test; the window may cross midnight, equal bounds mean no window."""
    if start is None or end is None or start == end:
        return False
    if start < end:
        return start <= local < end
    return local >= start or local < end


def _iso(value: datetime | None) -> str | None:
    return None if value is None else value.isoformat()


def _parse(value: str | None) -> datetime | None:
    return None if value is None else datetime.fromisoformat(value)


class GeneratorController:
    """Decide when to ask the generator to start or stop and track its warm-up."""

    def __init__(self, spec: GeneratorSpec) -> None:
        """Start idle with no history."""
        self._spec = spec
        self._state: GenState = "idle"
        self._external = False
        self._alarm: GenAlarm | None = None
        self._start_since: datetime | None = None
        self._stop_since: datetime | None = None
        self._start_cmd_at: datetime | None = None
        self._connected_at: datetime | None = None
        self._cooldown_at: datetime | None = None
        self._stop_cmd_at: datetime | None = None
        self._stop_pending = False
        self._resend_release = False
        self._pending: Literal["start", "stop"] | None = None
        self._pending_at: datetime | None = None
        self._last: GenInputs | None = None
        self._reanchor = False
        self._manual = False

    def request(self, kind: Literal["start", "stop"], role: RequestRole, now: datetime) -> RequestResult:
        """Store one pending manual request (newest wins); a start can be refused."""
        if kind == "start":
            if self._state == "failed":
                return "refused_failed"
            rest_s = self._spec.rest_s
            if self._stop_cmd_at is not None and (now - self._stop_cmd_at).total_seconds() < rest_s:
                return "refused_rest"
            last = self._last
            if role == "household" and self._quiet(last.local_now if last else now):
                if last is None or not self._start_wanted(last):
                    return "refused_quiet_hours"
        self._pending = kind
        self._pending_at = now
        return "accepted"

    def reanchor(self) -> None:
        """Count the failure and cool-down timers from the next step; used while commands cannot be sent yet."""
        self._reanchor = True

    def command_still_wanted(self, kind: Literal["start", "stop"]) -> bool:
        """Say whether a command that had to wait is still what the controller is waiting to see carried out."""
        if kind == "start":
            return self._state in ("start_requested", "starting")
        if self._stop_pending:
            return True
        return self._holds_output() and self._state == "failed" and self._alarm in ("failed_start", "failed_run")

    def clear_failed(self) -> None:
        """Release the failed latch and return to idle."""
        if self._state == "failed":
            self._state = "idle"
        self._alarm = None
        self._stop_pending = False
        self._start_since = None

    def step(self, inputs: GenInputs) -> GenStep:
        """Advance the state machine and return the state, command and alarm."""
        now = inputs.now
        connected = inputs.presence.connected
        command: GenCommand | None = None
        reason = self._state
        self._last = inputs
        resend_release, self._resend_release = self._resend_release, False
        if self._reanchor:
            self._reanchor = False
            if self._start_cmd_at is not None:
                self._start_cmd_at = now
            if self._cooldown_at is not None:
                self._cooldown_at = now
            if self._stop_pending and self._stop_cmd_at is not None:
                self._stop_cmd_at = now
        if self._pending is not None and (
            self._pending_at is None or (now - self._pending_at).total_seconds() > PENDING_REQUEST_TTL_S
        ):
            self._pending = None  # a request nobody acted on for ten minutes is stale
        if self._state in ("idle", "failed") and self._pending == "stop":
            self._pending = None

        if self._state == "failed":
            reason = f"latched: {self._alarm}"
            if resend_release and self._holds_output() and not inputs.monitor_only and connected is not True:
                # Hold mode only: the output is still held on after a restart, so release it.
                command, reason = "stop", "generator output released (hold mode)"
            if connected is True and self._alarm in ("failed_start", "failed_run"):
                # Pulse mode never released after a failed start, so the late start is our own press taking effect.
                ours = self._alarm == "failed_start" and not self._holds_output() and self._can_command()
                self._alarm = None
                self._enter_running(now, external=not ours)
                reason = "started late after our start command" if ours else "started without our request"
        elif self._state == "idle":
            command, reason = self._step_idle(inputs)
        elif self._state in ("start_requested", "starting"):
            command, reason = self._step_starting(inputs)
        elif self._state == "running":
            command, reason = self._step_running(inputs)
        if self._state == "cooldown":
            command, reason = self._step_cooldown(inputs, reason)
        if (self._pending == "start" and self._state != "idle") or (
            self._pending == "stop" and self._state in ("idle", "failed", "cooldown")
        ):
            self._pending = None
        if self._pending is None:
            self._pending_at = None
        return GenStep(self._state, command, self._alarm, reason, self._ready(now), self._reason_key(command))

    def _reason_key(self, command: GenCommand | None) -> Reason:
        """Say why a command is sent: a person asked, a condition held, or a failure is being released."""
        if command is None:
            return Reason.ON
        if command == "start":
            return Reason.GENERATOR_MANUAL if self._manual else Reason.GENERATOR_START_CONDITION
        if self._state == "failed":
            return Reason.GENERATOR_FAILED
        return Reason.GENERATOR_MANUAL if self._manual else Reason.GENERATOR_STOP_CONDITION

    def _ready(self, now: datetime) -> bool:
        if self._state != "running" or self._connected_at is None:
            return False
        return (now - self._connected_at).total_seconds() >= self._spec.warmup_s

    def _enter_running(self, now: datetime, *, external: bool) -> None:
        self._state = "running"
        self._external = external
        self._connected_at = now
        self._start_since = None
        self._stop_since = None
        self._start_cmd_at = None

    def _can_command(self) -> bool:
        return self._spec.output_entity is not None

    def _holds_output(self) -> bool:
        """Say whether a release is meaningful: only a held output stays on; a pulse press would toggle."""
        return self._can_command() and self._spec.output_mode == "hold"

    def _hold(self, since: datetime | None, active: bool, now: datetime) -> tuple[datetime | None, bool]:
        """Track a continuous condition; return the new start time and whether it has held long enough."""
        if not active:
            return None, False
        since = since or now
        return since, (now - since).total_seconds() >= DEFAULT_GENERATOR_CONDITION_HOLD_S

    def _quiet(self, local_now: datetime) -> bool:
        return _in_window(local_now.time(), self._spec.quiet_start, self._spec.quiet_end)

    def _start_wanted(self, inputs: GenInputs) -> bool:
        spec = self._spec
        quiet = self._quiet(inputs.local_now)
        soc_below = spec.quiet_start_soc_below if quiet else spec.start_soc_below
        load_above = spec.quiet_start_load_above_w if quiet else spec.start_load_above_w
        return (
            (soc_below is not None and inputs.soc is not None and inputs.soc < soc_below)
            or (load_above is not None and inputs.house_load_w is not None and inputs.house_load_w > load_above)
            or (spec.start_permission_entity is not None and inputs.permission_on is True)
        )

    def _stop_wanted(self, inputs: GenInputs) -> bool:
        spec = self._spec
        return (
            (spec.stop_soc_above is not None and inputs.soc is not None and inputs.soc >= spec.stop_soc_above)
            or (
                spec.stop_load_below_w is not None
                and inputs.house_load_w is not None
                and inputs.house_load_w < spec.stop_load_below_w
            )
            or (spec.stop_when_source_available is not None and inputs.preferred_available)
            or (spec.start_permission_entity is not None and inputs.permission_on is False)
        )

    def _step_idle(self, inputs: GenInputs) -> tuple[GenCommand | None, str]:
        now = inputs.now
        connected = inputs.presence.connected
        if self._stop_pending:
            if connected is False:
                self._stop_pending = False
            elif connected is True and self._stop_cmd_at is not None:
                if (now - self._stop_cmd_at).total_seconds() >= self._spec.fail_stop_s:
                    if inputs.monitor_only:
                        self._stop_pending = False
                        self._enter_running(now, external=True)
                        return None, "generator still connected; nothing was sent in monitor-only"
                    self._state = "failed"
                    self._alarm = "failed_stop"
                    return None, "generator still connected after the stop command"
                return None, "waiting for the generator to stop"
        if connected is True:
            self._enter_running(now, external=True)
            return None, "generator started externally"
        if inputs.presence.starting:
            self._state = "starting"
            self._external = True
            self._start_cmd_at = None
            return None, "generator starting externally"
        if not self._can_command():
            self._pending = None
            return None, "idle"
        manual = self._pending == "start"
        wanted = self._start_wanted(inputs) and not self._stop_wanted(inputs)
        self._start_since, held = self._hold(self._start_since, wanted, now)
        if not (manual or held):
            return None, "idle"
        if self._stop_cmd_at is not None and (now - self._stop_cmd_at).total_seconds() < self._spec.rest_s:
            return None, "resting after stop"
        self._state = "start_requested"
        self._external = False
        self._manual = manual
        self._start_cmd_at = now
        self._start_since = None
        return "start", "manual start" if manual else "start condition held"

    def _step_starting(self, inputs: GenInputs) -> tuple[GenCommand | None, str]:
        now = inputs.now
        if inputs.presence.connected is True:
            self._enter_running(now, external=self._external)
            return None, "generator connected"
        if self._start_cmd_at is None:
            if not inputs.presence.starting:
                self._state = "idle"
                return None, "external start ended"
            return None, "generator starting externally"
        if (now - self._start_cmd_at).total_seconds() >= self._spec.fail_start_s:
            if inputs.monitor_only:
                self._state = "idle"
                self._start_cmd_at = None
                return None, "generator did not start; nothing was sent in monitor-only"
            self._state = "failed"
            self._alarm = "failed_start"
            self._start_cmd_at = None
            if not self._holds_output():
                return None, "generator did not connect after the start command"
            return "stop", "generator did not connect after the start command"
        self._state = "starting"
        return None, "waiting for the generator"

    def _step_running(self, inputs: GenInputs) -> tuple[GenCommand | None, str]:
        now = inputs.now
        if inputs.presence.connected is False:
            release = self._can_command() and not self._external and not inputs.monitor_only
            self._stop_since = None
            self._connected_at = None
            self._external = False
            if release:
                self._state = "failed"
                self._alarm = "failed_run"
                if not self._holds_output():
                    return None, "generator lost power without a stop command"
                return "stop", "generator lost power without a stop command; output released"
            self._state = "idle"
            return None, "generator power lost"
        if not self._can_command():
            return None, "running"
        run_s = (now - (self._connected_at or now)).total_seconds()
        spec = self._spec
        if not self._external and spec.max_run_s is not None and run_s >= spec.max_run_s:
            return None, self._begin_cooldown(now, "maximum run time reached", manual=False)
        if self._pending == "stop" and run_s >= spec.min_run_s:
            return None, self._begin_cooldown(now, "manual stop", manual=True)
        wanted = not self._external and self._stop_wanted(inputs)
        self._stop_since, held = self._hold(self._stop_since, wanted, now)
        if held and run_s >= spec.min_run_s:
            return None, self._begin_cooldown(now, "stop condition held", manual=False)
        return None, "running"

    def _begin_cooldown(self, now: datetime, reason: str, *, manual: bool) -> str:
        self._state = "cooldown"
        self._manual = manual
        self._cooldown_at = now
        self._stop_since = None
        return reason

    def _step_cooldown(self, inputs: GenInputs, reason: str) -> tuple[GenCommand | None, str]:
        now = inputs.now
        if self._cooldown_at is not None and (now - self._cooldown_at).total_seconds() < self._spec.cooldown_s:
            return None, reason if reason != "cooldown" else "cooling down"
        self._state = "idle"
        self._stop_cmd_at = now
        self._stop_pending = True
        self._connected_at = None
        self._external = False
        self._cooldown_at = None
        return "stop", "cool-down finished"

    def dump(self) -> dict[str, Any]:
        """Return a JSON-safe snapshot of the controller."""
        return {
            "state": self._state,
            "external": self._external,
            "alarm": self._alarm,
            "start_since": _iso(self._start_since),
            "stop_since": _iso(self._stop_since),
            "start_cmd_at": _iso(self._start_cmd_at),
            "connected_at": _iso(self._connected_at),
            "cooldown_at": _iso(self._cooldown_at),
            "stop_cmd_at": _iso(self._stop_cmd_at),
            "stop_pending": self._stop_pending,
            "pending_request": self._pending,
            "pending_at": _iso(self._pending_at),
            "manual": self._manual,
        }

    @classmethod
    def restore(cls, spec: GeneratorSpec, data: dict[str, Any]) -> Self:
        """Resume from a snapshot; unreadable data gives a fresh idle controller."""
        ctrl = cls(spec)
        try:
            state = data["state"]
            alarm = data.get("alarm")
            if state not in _STATES or (alarm is not None and alarm not in _ALARMS):
                return ctrl
            ctrl._state = cast("GenState", state)
            ctrl._alarm = cast("GenAlarm | None", alarm)
            ctrl._external = bool(data.get("external"))
            ctrl._start_since = _parse(data.get("start_since"))
            ctrl._stop_since = _parse(data.get("stop_since"))
            ctrl._start_cmd_at = _parse(data.get("start_cmd_at"))
            ctrl._connected_at = _parse(data.get("connected_at"))
            ctrl._cooldown_at = _parse(data.get("cooldown_at"))
            ctrl._stop_cmd_at = _parse(data.get("stop_cmd_at"))
            ctrl._stop_pending = bool(data.get("stop_pending"))
            ctrl._manual = bool(data.get("manual"))
            pending = data.get("pending_request")
            if pending in ("start", "stop"):
                ctrl._pending = pending
                ctrl._pending_at = _parse(data.get("pending_at"))
            ctrl._reanchor = True
            ctrl._resend_release = state == "failed" and alarm == "failed_run"
        except Exception:  # noqa: BLE001 - any malformed snapshot restarts idle
            return cls(spec)
        return ctrl
