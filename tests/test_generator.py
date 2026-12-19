"""Tests for the generator start/stop controller."""

from datetime import UTC, datetime, time, timedelta
import json
from zoneinfo import ZoneInfo

from custom_components.load_shedder.coordinator.evidence import Presence
from custom_components.load_shedder.coordinator.generator import GeneratorController, GenInputs, GenStep
from custom_components.load_shedder.coordinator.reasons import Reason
from custom_components.load_shedder.data import GeneratorSpec

T0 = datetime(2026, 12, 10, 12, 0, tzinfo=UTC)
BEIRUT = ZoneInfo("Asia/Beirut")
OFF = Presence(available=None, connected=False, starting=False, evidence="none", decided_by=None)
ON = Presence(available=True, connected=True, starting=False, evidence="flow", decided_by="gen")
STARTING = Presence(available=None, connected=False, starting=True, evidence="status", decided_by="gen")


def _spec(**kw) -> GeneratorSpec:
    base = {
        "starting": None,
        "output_entity": "switch.gen",
        "start_soc_below": 30,
        "stop_soc_above": 80,
        "min_run_s": 600,
    }
    base.update(kw)
    return GeneratorSpec(**base)


def _in(
    t: float,
    presence: Presence = OFF,
    *,
    soc: float | None = 50,
    load: float | None = None,
    permission: bool | None = None,
    preferred: bool = False,
    local_now: datetime | None = None,
    monitor_only: bool = False,
) -> GenInputs:
    now = T0 + timedelta(seconds=t)
    return GenInputs(
        now=now,
        local_now=local_now or now,
        presence=presence,
        soc=soc,
        house_load_w=load,
        permission_on=permission,
        preferred_available=preferred,
        monitor_only=monitor_only,
    )


def _run_until_started(ctrl: GeneratorController) -> float:
    """Drive a low-SoC start to the running state; return the time the generator connected."""
    assert ctrl.step(_in(0, soc=20)).command is None
    assert ctrl.step(_in(30, soc=20)).command is None
    step = ctrl.step(_in(60, soc=20))
    assert step.command == "start"
    assert step.state == "start_requested"
    assert ctrl.step(_in(65, STARTING, soc=20)).state == "starting"
    assert ctrl.step(_in(100, ON, soc=20)).state == "running"
    return 100


def test_start_on_low_soc() -> None:
    ctrl = GeneratorController(_spec())
    assert ctrl.step(_in(0, soc=50)) == GenStep("idle", None, None, "idle")
    assert ctrl.step(_in(1, soc=20)).command is None
    assert ctrl.step(_in(59, soc=20)).command is None  # held 58 s only
    step = ctrl.step(_in(61, soc=20))
    assert (step.state, step.command) == ("start_requested", "start")


def test_start_condition_must_hold_continuously() -> None:
    ctrl = GeneratorController(_spec())
    ctrl.step(_in(0, soc=20))
    ctrl.step(_in(40, soc=50))  # interrupted
    assert ctrl.step(_in(70, soc=20)).command is None
    assert ctrl.step(_in(129, soc=20)).command is None
    assert ctrl.step(_in(131, soc=20)).command == "start"


def test_missing_inputs_are_not_satisfied() -> None:
    ctrl = GeneratorController(_spec(start_load_above_w=3000, start_permission_entity="input_boolean.ok"))
    for t in (0, 100, 200):
        assert ctrl.step(_in(t, soc=None, load=None, permission=None)).command is None


def test_start_on_load_and_permission() -> None:
    ctrl = GeneratorController(_spec(start_soc_below=None, start_load_above_w=3000))
    ctrl.step(_in(0, load=3500))
    assert ctrl.step(_in(61, load=3500)).command == "start"
    ctrl = GeneratorController(_spec(start_soc_below=None, start_permission_entity="input_boolean.ok"))
    ctrl.step(_in(0, permission=True))
    assert ctrl.step(_in(61, permission=True)).command == "start"


def test_quiet_hours_stricter() -> None:
    spec = _spec(start_soc_below=30, quiet_start=time(22), quiet_end=time(6), quiet_start_soc_below=15)
    quiet = datetime(2026, 12, 10, 23, 0, tzinfo=UTC)
    ctrl = GeneratorController(spec)
    for t in (0, 61, 200):
        assert ctrl.step(_in(t, soc=25, local_now=quiet)).command is None
    day = datetime(2026, 12, 10, 12, 0, tzinfo=UTC)
    ctrl = GeneratorController(spec)
    ctrl.step(_in(0, soc=25, local_now=day))
    assert ctrl.step(_in(61, soc=25, local_now=day)).command == "start"
    ctrl = GeneratorController(spec)
    ctrl.step(_in(0, soc=10, local_now=quiet))
    assert ctrl.step(_in(61, soc=10, local_now=quiet)).command == "start"


def test_quiet_hours_none_value_disables_condition() -> None:
    spec = _spec(start_soc_below=30, quiet_start=time(22), quiet_end=time(6), quiet_start_soc_below=None)
    quiet = datetime(2026, 12, 10, 23, 0, tzinfo=UTC)
    ctrl = GeneratorController(spec)
    ctrl.step(_in(0, soc=1, local_now=quiet))
    assert ctrl.step(_in(100, soc=1, local_now=quiet)).command is None


def test_quiet_hours_cross_midnight() -> None:
    spec = _spec(start_soc_below=30, quiet_start=time(22), quiet_end=time(6), quiet_start_soc_below=15)
    for hour, quiet in ((2, True), (23, True), (5, True), (6, False), (12, False), (21, False)):
        local = datetime(2026, 12, 10, hour, 0, tzinfo=UTC)
        ctrl = GeneratorController(spec)
        ctrl.step(_in(0, soc=25, local_now=local))
        started = ctrl.step(_in(61, soc=25, local_now=local)).command == "start"
        assert started is not quiet, hour


def test_quiet_hours_same_day_window() -> None:
    spec = _spec(start_soc_below=30, quiet_start=time(13), quiet_end=time(15), quiet_start_soc_below=15)
    inside = datetime(2026, 12, 10, 14, 0, tzinfo=UTC)
    ctrl = GeneratorController(spec)
    ctrl.step(_in(0, soc=25, local_now=inside))
    assert ctrl.step(_in(61, soc=25, local_now=inside)).command is None


def test_quiet_hours_dst_day() -> None:
    """Beirut springs forward on 2026-03-29 at 00:00; the window follows wall-clock time."""
    spec = _spec(start_soc_below=30, quiet_start=time(22), quiet_end=time(6), quiet_start_soc_below=15)

    def started_at(utc: datetime) -> bool:
        ctrl = GeneratorController(spec)
        local = utc.astimezone(BEIRUT)
        first = GenInputs(utc, local, OFF, 25, None, None, False)
        later = GenInputs(utc + timedelta(seconds=61), local, OFF, 25, None, None, False)
        ctrl.step(first)
        return ctrl.step(later).command == "start"

    # 02:59 UTC = 05:59 EEST: still quiet. A fixed UTC+2 offset would say 04:59 (also quiet).
    assert not started_at(datetime(2026, 3, 29, 2, 59, tzinfo=UTC))
    # 03:00 UTC = 06:00 EEST: window over. A fixed UTC+2 offset would say 05:00 (still quiet).
    assert started_at(datetime(2026, 3, 29, 3, 0, tzinfo=UTC))
    # 21:30 UTC on the 28th = 23:30 EET: quiet.
    assert not started_at(datetime(2026, 3, 28, 21, 30, tzinfo=UTC))
    # Autumn: Beirut falls back on 2026-10-25 at 00:00; 03:30 UTC = 05:30 EET (UTC+2) quiet.
    assert not started_at(datetime(2026, 10, 25, 3, 30, tzinfo=UTC))
    # 04:00 UTC = 06:00 EET: over.
    assert started_at(datetime(2026, 10, 25, 4, 0, tzinfo=UTC))
    # 03:59 UTC = 05:59 EET: quiet. A fixed UTC+3 offset (summer time) would say 06:59 and start.
    assert not started_at(datetime(2026, 10, 25, 3, 59, tzinfo=UTC))


def test_min_run_blocks_stop() -> None:
    ctrl = GeneratorController(_spec(min_run_s=600))
    t = _run_until_started(ctrl)
    ctrl.step(_in(t + 10, ON, soc=90))
    step = ctrl.step(_in(t + 200, ON, soc=90))  # held 190 s but only 200 s into a 600 s minimum
    assert step.state == "running"
    step = ctrl.step(_in(t + 599, ON, soc=90))
    assert step.state == "running"
    step = ctrl.step(_in(t + 601, ON, soc=90))
    assert step.state == "cooldown"
    assert step.command is None


def test_stop_condition_hold_and_alternatives() -> None:
    ctrl = GeneratorController(_spec(min_run_s=0, stop_soc_above=None, stop_load_below_w=500))
    t = _run_until_started(ctrl)
    ctrl.step(_in(t, ON, soc=20, load=100))
    assert ctrl.step(_in(t + 30, ON, soc=20, load=100)).state == "running"
    assert ctrl.step(_in(t + 61, ON, soc=20, load=None)).state == "running"  # unknown breaks the hold
    ctrl.step(_in(t + 70, ON, soc=20, load=100))
    assert ctrl.step(_in(t + 131, ON, soc=20, load=100)).state == "cooldown"

    ctrl = GeneratorController(_spec(min_run_s=0, stop_soc_above=None, stop_when_source_available="grid"))
    t = _run_until_started(ctrl)
    ctrl.step(_in(t, ON, soc=20, preferred=True))
    assert ctrl.step(_in(t + 61, ON, soc=20, preferred=True)).state == "cooldown"

    ctrl = GeneratorController(
        _spec(min_run_s=0, stop_soc_above=None, start_soc_below=None, start_permission_entity="input_boolean.ok")
    )
    ctrl.step(_in(0, permission=True))
    assert ctrl.step(_in(61, permission=True)).command == "start"
    ctrl.step(_in(70, ON, permission=True))
    ctrl.step(_in(80, ON, permission=False))
    assert ctrl.step(_in(141, ON, permission=False)).state == "cooldown"


def test_max_run_stops() -> None:
    ctrl = GeneratorController(_spec(min_run_s=3600, max_run_s=1000))
    t = _run_until_started(ctrl)
    assert ctrl.step(_in(t + 999, ON, soc=20)).state == "running"
    step = ctrl.step(_in(t + 1000, ON, soc=20))  # soc low, min run not reached
    assert step.state == "cooldown"


def test_cooldown_then_idle() -> None:
    ctrl = GeneratorController(_spec(min_run_s=0, cooldown_s=180, rest_s=300))
    t = _run_until_started(ctrl)
    ctrl.step(_in(t, ON, soc=90))
    step = ctrl.step(_in(t + 61, ON, soc=90))
    assert step.state == "cooldown"
    c0 = t + 61
    assert ctrl.step(_in(c0 + 179, ON, soc=90)).command is None
    step = ctrl.step(_in(c0 + 180, ON, soc=90))
    assert (step.state, step.command) == ("idle", "stop")
    s0 = c0 + 180
    # generator stopped: rest of 300 s blocks a new start even with low SoC
    ctrl.step(_in(s0 + 5, OFF, soc=10))
    assert ctrl.step(_in(s0 + 200, OFF, soc=10)).command is None
    assert ctrl.step(_in(s0 + 299, OFF, soc=10)).command is None
    step = ctrl.step(_in(s0 + 301, OFF, soc=10))
    assert step.command == "start"


def test_failed_start_after_90s_no_retry() -> None:
    ctrl = GeneratorController(_spec(fail_start_s=90))
    ctrl.step(_in(0, soc=20))
    assert ctrl.step(_in(61, soc=20)).command == "start"
    assert ctrl.step(_in(100, STARTING, soc=20)).state == "starting"
    assert ctrl.step(_in(150, OFF, soc=20)).state == "starting"
    step = ctrl.step(_in(151, OFF, soc=20))
    assert (step.state, step.command, step.alarm) == ("failed", "stop", "failed_start")
    assert step.reason
    for t in (200, 400, 4000):
        step = ctrl.step(_in(t, OFF, soc=5))
        assert (step.state, step.command, step.alarm) == ("failed", None, "failed_start")
    ctrl.clear_failed()
    step = ctrl.step(_in(4100, OFF, soc=5))
    assert (step.state, step.alarm) == ("idle", None)
    ctrl.step(_in(4101, OFF, soc=5))
    assert ctrl.step(_in(4170, OFF, soc=5)).command == "start"


def test_failed_latch_cleared_by_start_seen_without_request() -> None:
    ctrl = GeneratorController(_spec(fail_start_s=90))
    ctrl.step(_in(0, soc=20))
    ctrl.step(_in(61, soc=20))
    ctrl.step(_in(200, OFF, soc=20))
    assert ctrl.step(_in(210, OFF, soc=20)).state == "failed"
    step = ctrl.step(_in(300, ON, soc=20))
    assert (step.state, step.alarm) == ("running", None)


def test_failed_stop_alarm() -> None:
    ctrl = GeneratorController(_spec(min_run_s=0, cooldown_s=10, fail_stop_s=300))
    t = _run_until_started(ctrl)
    ctrl.step(_in(t, ON, soc=90))
    ctrl.step(_in(t + 61, ON, soc=90))
    step = ctrl.step(_in(t + 71, ON, soc=90))
    assert (step.state, step.command) == ("idle", "stop")
    s0 = t + 71
    # still connected: not treated as an external start while the stop is pending
    assert ctrl.step(_in(s0 + 100, ON, soc=90)).state == "idle"
    assert ctrl.step(_in(s0 + 299, ON, soc=90)).alarm is None
    step = ctrl.step(_in(s0 + 301, ON, soc=90))
    assert (step.state, step.command, step.alarm) == ("failed", None, "failed_stop")
    assert ctrl.step(_in(s0 + 400, OFF, soc=90)).alarm == "failed_stop"  # latched
    ctrl.clear_failed()
    assert ctrl.step(_in(s0 + 500, OFF, soc=90)).state == "idle"


def test_stop_confirmed_clears_pending() -> None:
    ctrl = GeneratorController(_spec(min_run_s=0, cooldown_s=10, fail_stop_s=300))
    t = _run_until_started(ctrl)
    ctrl.step(_in(t, ON, soc=90))
    ctrl.step(_in(t + 61, ON, soc=90))
    ctrl.step(_in(t + 71, ON, soc=90))
    assert ctrl.step(_in(t + 100, OFF, soc=90)).state == "idle"
    # a later start by someone else is external, not a failed stop
    step = ctrl.step(_in(t + 1000, ON, soc=90))
    assert (step.state, step.alarm) == ("running", None)


def _at(t: float) -> datetime:
    return T0 + timedelta(seconds=t)


def test_manual_request_obeys_safeties() -> None:
    ctrl = GeneratorController(_spec(min_run_s=600, rest_s=300, cooldown_s=10))
    assert ctrl.request("start", "admin", _at(0)) == "accepted"
    step = ctrl.step(_in(0, soc=50))
    assert (step.state, step.command) == ("start_requested", "start")
    ctrl.step(_in(5, STARTING, soc=50))
    assert ctrl.step(_in(10, ON, soc=50)).state == "running"
    # manual stop obeys min run
    assert ctrl.request("stop", "admin", _at(300)) == "accepted"
    assert ctrl.step(_in(300, ON, soc=50)).state == "running"
    assert ctrl.step(_in(611, ON, soc=50)).state == "cooldown"
    step = ctrl.step(_in(621, ON, soc=50))
    assert (step.state, step.command) == ("idle", "stop")
    # manual start obeys rest
    assert ctrl.request("start", "admin", _at(700)) == "refused_rest"
    assert ctrl.step(_in(700, OFF, soc=50)).command is None
    assert ctrl.request("start", "admin", _at(922)) == "accepted"
    assert ctrl.step(_in(922, OFF, soc=50)).command == "start"


def test_manual_start_blocked_while_failed() -> None:
    ctrl = GeneratorController(_spec(fail_start_s=30))
    assert ctrl.request("start", "admin", _at(0)) == "accepted"
    ctrl.step(_in(0, soc=50))
    assert ctrl.step(_in(31, OFF, soc=50)).state == "failed"
    for role in ("admin", "household", "automation"):
        assert ctrl.request("start", role, _at(100)) == "refused_failed"  # type: ignore[arg-type]
    assert ctrl.step(_in(100, OFF, soc=50)).command is None


def test_manual_stop_in_idle_is_noop() -> None:
    ctrl = GeneratorController(_spec())
    ctrl.request("stop", "admin", _at(0))
    step = ctrl.step(_in(0))
    assert (step.state, step.command) == ("idle", None)


def test_start_request_does_not_restart_after_stop() -> None:
    ctrl = GeneratorController(_spec(min_run_s=0, cooldown_s=10, rest_s=0))
    ctrl.request("start", "admin", _at(0))
    assert ctrl.step(_in(0, soc=50)).command == "start"
    ctrl.step(_in(5, ON, soc=50))
    ctrl.request("start", "admin", _at(6))  # asked again while running
    ctrl.step(_in(10, ON, soc=90))
    assert ctrl.step(_in(71, ON, soc=90)).state == "cooldown"
    assert ctrl.step(_in(81, ON, soc=90)).command == "stop"
    for t in range(100, 3000, 10):
        assert ctrl.step(_in(t, OFF, soc=50)).command is None


def test_stop_request_does_not_cut_later_run() -> None:
    ctrl = GeneratorController(_spec(min_run_s=0))
    ctrl.request("stop", "admin", _at(0))
    ctrl.step(_in(0, OFF, soc=20))
    ctrl.step(_in(1, OFF, soc=20))
    assert ctrl.step(_in(61, OFF, soc=20)).command == "start"
    ctrl.step(_in(65, ON, soc=20))
    for t in range(100, 3000, 100):
        assert ctrl.step(_in(t, ON, soc=20)).state == "running"


def test_newest_request_wins() -> None:
    ctrl = GeneratorController(_spec())
    ctrl.request("start", "admin", _at(0))
    ctrl.request("stop", "admin", _at(1))
    assert ctrl.step(_in(2, soc=50)).command is None


def test_household_refused_in_quiet_hours() -> None:
    spec = _spec(start_soc_below=30, quiet_start=time(22), quiet_end=time(6), quiet_start_soc_below=15)
    night = datetime(2026, 12, 10, 23, 0, tzinfo=UTC)
    day = datetime(2026, 12, 10, 12, 0, tzinfo=UTC)
    ctrl = GeneratorController(spec)
    ctrl.step(_in(0, soc=25, local_now=night))
    assert ctrl.request("start", "household", _at(1)) == "refused_quiet_hours"
    assert ctrl.request("start", "admin", _at(1)) == "accepted"
    assert ctrl.request("start", "automation", _at(1)) == "accepted"
    ctrl.step(_in(2, soc=10, local_now=night))  # quiet start condition now holds
    assert ctrl.request("start", "household", _at(3)) == "accepted"
    ctrl.step(_in(4, soc=25, local_now=day))
    assert ctrl.request("start", "household", _at(5)) == "accepted"


def test_pending_request_dump_restore() -> None:
    spec = _spec()
    ctrl = GeneratorController(spec)
    ctrl.request("start", "admin", _at(0))
    data = ctrl.dump()
    assert json.loads(json.dumps(data)) == data
    restored = GeneratorController.restore(spec, data)
    assert restored.dump() == data
    assert restored.step(_in(1, soc=50)).command == "start"


def test_request_without_output_is_dropped() -> None:
    ctrl = GeneratorController(_spec(output_entity=None))
    ctrl.request("start", "admin", _at(0))
    assert ctrl.step(_in(0, soc=50)).command is None
    assert ctrl.dump()["pending_request"] is None


def test_restore_does_not_fail_start_on_stale_timer() -> None:
    spec = _spec(fail_start_s=30)
    ctrl = GeneratorController(spec)
    ctrl.request("start", "admin", _at(0))
    ctrl.step(_in(0, soc=50))
    restored = GeneratorController.restore(spec, json.loads(json.dumps(ctrl.dump())))
    assert restored.step(_in(10000, OFF, soc=50)).state == "starting"
    assert restored.step(_in(10029, OFF, soc=50)).state == "starting"
    step = restored.step(_in(10031, OFF, soc=50))
    assert (step.state, step.alarm) == ("failed", "failed_start")


def test_restore_does_not_fail_stop_on_stale_timer() -> None:
    spec = _spec(min_run_s=0, cooldown_s=10, fail_stop_s=300)
    ctrl = GeneratorController(spec)
    t = _run_until_started(ctrl)
    ctrl.step(_in(t, ON, soc=90))
    ctrl.step(_in(t + 61, ON, soc=90))
    assert ctrl.step(_in(t + 71, ON, soc=90)).command == "stop"
    restored = GeneratorController.restore(spec, json.loads(json.dumps(ctrl.dump())))
    assert restored.step(_in(t + 100000, ON, soc=90)).state == "idle"
    assert restored.step(_in(t + 100299, ON, soc=90)).alarm is None
    assert restored.step(_in(t + 100301, ON, soc=90)).alarm == "failed_stop"


def test_uncommanded_loss_never_cranks_again() -> None:
    ctrl = GeneratorController(_spec())
    t = _run_until_started(ctrl)
    step = ctrl.step(_in(t + 50, OFF, soc=20))
    assert (step.state, step.command, step.alarm) == ("failed", "stop", "failed_run")
    assert step.reason
    commands = []
    for sec in range(t + 60, t + 3000, 10):
        step = ctrl.step(_in(sec, OFF, soc=20))
        commands.append(step.command)
        assert (step.state, step.alarm) == ("failed", "failed_run")
    assert not any(commands)
    ctrl.clear_failed()
    ctrl.step(_in(t + 3000, OFF, soc=20))
    assert ctrl.step(_in(t + 3061, OFF, soc=20)).command == "start"


def test_failed_run_readopts_external_start() -> None:
    ctrl = GeneratorController(_spec())
    t = _run_until_started(ctrl)
    ctrl.step(_in(t + 50, OFF, soc=20))
    step = ctrl.step(_in(t + 100, ON, soc=20))
    assert (step.state, step.alarm) == ("running", None)


def test_no_start_while_stop_condition_active() -> None:
    ctrl = GeneratorController(_spec(stop_soc_above=None, stop_when_source_available="grid"))
    for t in range(0, 600, 10):
        assert ctrl.step(_in(t, OFF, soc=20, preferred=True)).command is None
    ctrl = GeneratorController(_spec(stop_soc_above=None, start_permission_entity="input_boolean.ok"))
    for t in range(0, 600, 10):
        assert ctrl.step(_in(t, OFF, soc=20, permission=False)).command is None


def test_external_start_is_not_stopped() -> None:
    ctrl = GeneratorController(_spec(min_run_s=0, max_run_s=100))
    assert ctrl.step(_in(0, ON, soc=95)).state == "running"
    for t in (100, 1000, 5000):
        step = ctrl.step(_in(t, ON, soc=95))
        assert (step.state, step.command) == ("running", None)
    assert ctrl.step(_in(5100, OFF, soc=95)).state == "idle"


def test_external_starting_tracked() -> None:
    ctrl = GeneratorController(_spec())
    assert ctrl.step(_in(0, STARTING)).state == "starting"
    assert ctrl.step(_in(10, ON)).state == "running"
    ctrl = GeneratorController(_spec())
    ctrl.step(_in(0, STARTING))
    assert ctrl.step(_in(10, OFF)).state == "idle"


def test_generator_lost_while_running_releases_output() -> None:
    ctrl = GeneratorController(_spec())
    t = _run_until_started(ctrl)
    step = ctrl.step(_in(t + 50, OFF, soc=20))
    assert (step.state, step.command) == ("failed", "stop")


def test_unknown_presence_while_running_holds_state() -> None:
    unknown = Presence(available=None, connected=None, starting=False, evidence="none", decided_by=None)
    ctrl = GeneratorController(_spec())
    t = _run_until_started(ctrl)
    assert ctrl.step(_in(t + 50, unknown, soc=20)).state == "running"


def test_no_output_entity_never_commands() -> None:
    ctrl = GeneratorController(_spec(output_entity=None, min_run_s=0, max_run_s=10))
    for t in (0, 61, 200):
        ctrl.request("start", "admin", _at(t))
        step = ctrl.step(_in(t, soc=5))
        assert (step.state, step.command) == ("idle", None)
    assert ctrl.step(_in(300, STARTING, soc=95)).state == "starting"
    assert ctrl.step(_in(310, ON, soc=95)).state == "running"
    ctrl.request("stop", "admin", _at(2000))
    step = ctrl.step(_in(2000, ON, soc=95))
    assert (step.state, step.command) == ("running", None)
    assert ctrl.step(_in(2100, OFF, soc=95)).state == "idle"


def test_ready_after_warmup() -> None:
    ctrl = GeneratorController(_spec(warmup_s=60))
    t = _run_until_started(ctrl)
    assert ctrl.step(_in(t, ON, soc=20)).ready is False
    assert ctrl.step(_in(t + 59, ON, soc=20)).ready is False
    assert ctrl.step(_in(t + 60, ON, soc=20)).ready is True
    ctrl2 = GeneratorController(_spec())
    assert ctrl2.step(_in(0, OFF)).ready is False


def test_dump_restore_roundtrip() -> None:
    spec = _spec(min_run_s=0, cooldown_s=100, rest_s=50)
    ctrl = GeneratorController(spec)
    t = _run_until_started(ctrl)
    ctrl.step(_in(t, ON, soc=90))
    assert ctrl.step(_in(t + 61, ON, soc=90)).state == "cooldown"
    data = ctrl.dump()
    assert json.loads(json.dumps(data)) == data  # JSON-safe
    restored = GeneratorController.restore(spec, data)
    assert restored.dump() == data
    # the cool-down counts from the first step after a restore, the original from its own start
    step = restored.step(_in(t + 61 + 100, ON, soc=90))
    assert (step.state, step.command) == ("cooldown", None)
    orig = ctrl.step(_in(t + 61 + 100, ON, soc=90))
    assert (orig.state, orig.command) == ("idle", "stop")
    step = restored.step(_in(t + 61 + 200, ON, soc=90))
    assert (step.state, step.command) == ("idle", "stop")


def test_dump_restore_keeps_failed_latch() -> None:
    spec = _spec(fail_start_s=30)
    ctrl = GeneratorController(spec)
    ctrl.request("start", "admin", _at(0))
    ctrl.step(_in(0, soc=90))
    assert ctrl.step(_in(31, OFF, soc=90)).alarm == "failed_start"
    restored = GeneratorController.restore(spec, json.loads(json.dumps(ctrl.dump())))
    step = restored.step(_in(100, OFF, soc=5))
    assert (step.state, step.alarm, step.command) == ("failed", "failed_start", None)


def test_restore_running_keeps_warmup() -> None:
    spec = _spec(warmup_s=60)
    ctrl = GeneratorController(spec)
    t = _run_until_started(ctrl)
    restored = GeneratorController.restore(spec, ctrl.dump())
    assert restored.step(_in(t + 30, ON, soc=20)).ready is False
    assert restored.step(_in(t + 60, ON, soc=20)).ready is True


def test_restore_malformed_gives_fresh_idle() -> None:
    spec = _spec()
    for data in (
        {},
        {"state": "bogus"},
        {"state": "running", "connected_at": "nope"},
        {"state": "failed", "alarm": "x"},
    ):
        assert GeneratorController.restore(spec, data).dump()["state"] == "idle"


def test_reanchor_restarts_the_failure_timers() -> None:
    ctrl = GeneratorController(_spec(fail_start_s=30))
    ctrl.request("start", "admin", _at(0))
    assert ctrl.step(_in(0, soc=50)).command == "start"
    ctrl.reanchor()
    assert ctrl.step(_in(10000, OFF, soc=50)).state == "starting"
    assert ctrl.step(_in(10029, OFF, soc=50)).state == "starting"
    assert ctrl.step(_in(10031, OFF, soc=50)).alarm == "failed_start"


def test_reanchor_restarts_the_cooldown() -> None:
    spec = _spec(min_run_s=0, cooldown_s=180)
    ctrl = GeneratorController(spec)
    t = _run_until_started(ctrl)
    ctrl.step(_in(t, ON, soc=90))
    ctrl.step(_in(t + 61, ON, soc=90))
    assert ctrl.step(_in(t + 71, ON, soc=90)).state == "cooldown"
    restored = GeneratorController.restore(spec, json.loads(json.dumps(ctrl.dump())))
    assert restored.step(_in(t + 5000, ON, soc=90)).command is None
    assert restored.step(_in(t + 5179, ON, soc=90)).command is None
    assert restored.step(_in(t + 5181, ON, soc=90)).command == "stop"


def test_monitor_only_start_timeout_does_not_latch() -> None:
    ctrl = GeneratorController(_spec(fail_start_s=90))
    ctrl.step(_in(0, soc=20, monitor_only=True))
    assert ctrl.step(_in(61, soc=20, monitor_only=True)).command == "start"
    step = ctrl.step(_in(200, OFF, soc=20, monitor_only=True))
    assert (step.state, step.command, step.alarm) == ("idle", None, None)


def test_monitor_only_stop_timeout_does_not_latch() -> None:
    ctrl = GeneratorController(_spec(min_run_s=0, cooldown_s=10, fail_stop_s=300))
    t = _run_until_started(ctrl)
    ctrl.step(_in(t, ON, soc=90, monitor_only=True))
    ctrl.step(_in(t + 61, ON, soc=90, monitor_only=True))
    assert ctrl.step(_in(t + 71, ON, soc=90, monitor_only=True)).command == "stop"
    step = ctrl.step(_in(t + 500, ON, soc=90, monitor_only=True))
    assert step.alarm is None
    assert step.state != "failed"


def test_monitor_only_lost_power_does_not_latch() -> None:
    ctrl = GeneratorController(_spec())
    t = _run_until_started(ctrl)
    step = ctrl.step(_in(t + 100, OFF, soc=20, monitor_only=True))
    assert (step.state, step.command, step.alarm) == ("idle", None, None)


def test_command_still_wanted() -> None:
    ctrl = GeneratorController(_spec(fail_start_s=30, min_run_s=0, cooldown_s=10))
    assert not ctrl.command_still_wanted("start")
    assert not ctrl.command_still_wanted("stop")
    ctrl.request("start", "admin", _at(0))
    assert ctrl.step(_in(0, soc=50)).command == "start"
    assert ctrl.command_still_wanted("start")
    assert not ctrl.command_still_wanted("stop")
    ctrl.step(_in(10, ON, soc=50))
    assert not ctrl.command_still_wanted("start")
    ctrl.step(_in(100, ON, soc=95))
    ctrl.step(_in(161, ON, soc=95))
    assert ctrl.step(_in(172, ON, soc=95)).command == "stop"
    assert ctrl.command_still_wanted("stop")
    ctrl.step(_in(180, OFF, soc=95))
    assert not ctrl.command_still_wanted("stop")


def test_command_still_wanted_after_a_start_timeout() -> None:
    ctrl = GeneratorController(_spec(fail_start_s=30))
    ctrl.request("start", "admin", _at(0))
    ctrl.step(_in(0, soc=50))
    assert ctrl.step(_in(40, OFF, soc=50)).command == "stop"
    assert ctrl.command_still_wanted("stop")
    ctrl.step(_in(50, ON, soc=50))
    assert not ctrl.command_still_wanted("stop")


def test_a_carried_failed_run_release_is_still_wanted() -> None:
    ctrl = GeneratorController(_spec())
    t = _run_until_started(ctrl)
    step = ctrl.step(_in(t + 50, OFF, soc=20))
    assert (step.state, step.alarm, step.command) == ("failed", "failed_run", "stop")
    assert ctrl.command_still_wanted("stop")
    ctrl.step(_in(t + 100, ON, soc=20))  # it runs again: the release is moot
    assert not ctrl.command_still_wanted("stop")


def test_a_pending_start_request_expires_after_ten_minutes() -> None:
    ctrl = GeneratorController(_spec())
    assert ctrl.request("start", "admin", _at(0)) == "accepted"
    step = ctrl.step(_in(601, OFF, soc=50))
    assert (step.state, step.command) == ("idle", None)
    assert ctrl.dump()["pending_request"] is None
    ctrl.request("start", "admin", _at(700))
    assert ctrl.step(_in(1299, OFF, soc=50)).command == "start"


def test_reason_key_of_a_start_by_condition_and_by_request() -> None:
    """The start carries a structured reason: the condition, or the person's request."""
    auto = GeneratorController(_spec())
    auto.step(_in(0, soc=20))
    assert auto.step(_in(61, soc=20)).reason_key == Reason.GENERATOR_START_CONDITION
    manual = GeneratorController(_spec())
    manual.request("start", "admin", _at(0))
    assert manual.step(_in(0, soc=50)).reason_key == Reason.GENERATOR_MANUAL


def test_reason_key_of_the_stop_after_cooldown_remembers_the_request() -> None:
    """The real stop after the cool-down is manual when a person asked for it, else a condition."""
    manual = GeneratorController(_spec(min_run_s=0, cooldown_s=10))
    manual.request("start", "admin", _at(0))
    manual.step(_in(0, soc=50))
    manual.step(_in(10, ON, soc=50))
    manual.request("stop", "admin", _at(100))
    assert manual.step(_in(100, ON, soc=50)).state == "cooldown"
    step = manual.step(_in(111, ON, soc=50))
    assert (step.command, step.reason_key) == ("stop", Reason.GENERATOR_MANUAL)
    auto = GeneratorController(_spec(min_run_s=0, cooldown_s=10))
    t = _run_until_started(auto)
    auto.step(_in(t, ON, soc=90))
    auto.step(_in(t + 61, ON, soc=90))
    step = auto.step(_in(t + 71, ON, soc=90))
    assert (step.command, step.reason_key) == ("stop", Reason.GENERATOR_STOP_CONDITION)


def test_reason_key_of_the_stop_after_a_failed_start_is_failed() -> None:
    """The release after a failure is not a plan decision."""
    ctrl = GeneratorController(_spec(fail_start_s=30))
    ctrl.request("start", "admin", _at(0))
    ctrl.step(_in(0, soc=50))
    step = ctrl.step(_in(31, OFF, soc=50))
    assert (step.command, step.reason_key) == ("stop", Reason.GENERATOR_FAILED)


def test_manual_flag_survives_a_restart() -> None:
    """The remembered request is persisted with the controller."""
    ctrl = GeneratorController(_spec(min_run_s=0, cooldown_s=10))
    ctrl.request("start", "admin", _at(0))
    ctrl.step(_in(0, soc=50))
    ctrl.step(_in(10, ON, soc=50))
    ctrl.request("stop", "admin", _at(100))
    ctrl.step(_in(100, ON, soc=50))
    restored = GeneratorController.restore(_spec(min_run_s=0, cooldown_s=10), json.loads(json.dumps(ctrl.dump())))
    restored.step(_in(105, ON, soc=50))
    step = restored.step(_in(116, ON, soc=50))
    assert (step.command, step.reason_key) == ("stop", Reason.GENERATOR_MANUAL)


def test_pulse_mode_failed_start_sends_no_release() -> None:
    ctrl = GeneratorController(_spec(fail_start_s=90, output_mode="pulse"))
    ctrl.step(_in(0, soc=20))
    assert ctrl.step(_in(61, soc=20)).command == "start"
    step = ctrl.step(_in(152, OFF, soc=20))
    assert (step.state, step.command, step.alarm) == ("failed", None, "failed_start")
    assert not ctrl.command_still_wanted("stop")


def test_pulse_mode_failed_run_sends_no_release() -> None:
    ctrl = GeneratorController(_spec(output_mode="pulse"))
    t = _run_until_started(ctrl)
    step = ctrl.step(_in(t + 50, OFF, soc=20))
    assert (step.state, step.command, step.alarm) == ("failed", None, "failed_run")
    assert not ctrl.command_still_wanted("stop")


def test_pulse_mode_restored_failed_run_sends_no_release() -> None:
    spec = _spec(output_mode="pulse")
    restored = GeneratorController.restore(spec, {"state": "failed", "alarm": "failed_run", "external": False})
    step = restored.step(_in(1000, OFF, soc=20))
    assert (step.state, step.command, step.alarm) == ("failed", None, "failed_run")


def test_hold_mode_restored_failed_run_releases_once() -> None:
    restored = GeneratorController.restore(_spec(), {"state": "failed", "alarm": "failed_run", "external": False})
    assert restored.step(_in(1000, OFF, soc=20)).command == "stop"
    assert restored.step(_in(1010, OFF, soc=20)).command is None


def _pulse_failed_start(**kw) -> GeneratorController:
    ctrl = GeneratorController(_spec(fail_start_s=90, output_mode="pulse", **kw))
    ctrl.step(_in(0, soc=20))
    assert ctrl.step(_in(61, soc=20)).command == "start"
    step = ctrl.step(_in(200, OFF, soc=20))
    assert (step.state, step.command, step.alarm) == ("failed", None, "failed_start")
    return ctrl


def test_pulse_late_connect_after_a_failed_start_is_our_run() -> None:
    ctrl = _pulse_failed_start(min_run_s=0, max_run_s=1000)
    step = ctrl.step(_in(300, ON, soc=20))
    assert (step.state, step.alarm) == ("running", None)
    assert ctrl.dump()["external"] is False
    assert ctrl.step(_in(1299, ON, soc=20)).state == "running"
    assert ctrl.step(_in(1300, ON, soc=20)).state == "cooldown"  # max run applies: it is not external


def test_pulse_late_connect_after_a_failed_start_obeys_the_stop_condition() -> None:
    ctrl = _pulse_failed_start(min_run_s=0)
    ctrl.step(_in(300, ON, soc=20))
    ctrl.step(_in(310, ON, soc=90))
    assert ctrl.step(_in(400, ON, soc=90)).state == "cooldown"


def test_hold_late_connect_after_a_failed_start_stays_external() -> None:
    ctrl = GeneratorController(_spec(fail_start_s=90, output_mode="hold", max_run_s=1000, min_run_s=0))
    ctrl.step(_in(0, soc=20))
    ctrl.step(_in(61, soc=20))
    assert ctrl.step(_in(200, OFF, soc=20)).command == "stop"
    ctrl.step(_in(300, ON, soc=20))
    assert ctrl.dump()["external"] is True
    assert ctrl.step(_in(2000, ON, soc=20)).state == "running"


def test_pulse_failed_run_late_connect_stays_external() -> None:
    ctrl = GeneratorController(_spec(output_mode="pulse"))
    t = _run_until_started(ctrl)
    assert ctrl.step(_in(t + 50, OFF, soc=20)).alarm == "failed_run"
    ctrl.step(_in(t + 100, ON, soc=20))
    assert ctrl.dump()["external"] is True
