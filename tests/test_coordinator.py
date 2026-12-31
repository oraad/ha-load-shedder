"""Tests for the coordinator: listeners, debounce, startup grace, action execution and setup."""

import asyncio
from datetime import timedelta
from typing import Any
from unittest.mock import AsyncMock, patch

from freezegun.api import FrozenDateTimeFactory
import pytest
from pytest_homeassistant.common import (
    MockConfigEntry,
    async_fire_time_changed,
    async_fire_time_changed_exact,
    async_mock_service,
)

from custom_components.load_shedder.const import DOMAIN
from custom_components.load_shedder.coordinator import LoadShedderCoordinator
from custom_components.load_shedder.coordinator.base import referenced_entities
from custom_components.load_shedder.coordinator.engine import Engine, PlannedAction
from custom_components.load_shedder.coordinator.reasons import Reason, StatusReason
from custom_components.load_shedder.coordinator.store import DecisionStore, RuntimeStore
from custom_components.load_shedder.data import parse_entry
from custom_components.load_shedder.utils.admin_feed import trace_records
from custom_components.load_shedder.utils.status_feed import build_status
from homeassistant.config_entries import ConfigEntryState, ConfigSubentryData
from homeassistant.const import EVENT_HOMEASSISTANT_STARTED, EVENT_HOMEASSISTANT_STOP
from homeassistant.core import Context, CoreState, HomeAssistant, ServiceCall
from homeassistant.exceptions import HomeAssistantError
from homeassistant.setup import async_setup_component
from homeassistant.util import dt as dt_util

ENTRY_ID = "01LOADSHEDDER"
STORE_KEY = f"{DOMAIN}.{ENTRY_ID}"

type Storage = dict[str, Any]


def _sub(kind: str, sid: str, data: dict[str, Any]) -> ConfigSubentryData:
    return ConfigSubentryData(data=data, subentry_id=sid, subentry_type=kind, title=sid, unique_id=None)


def _grid(**extra: Any) -> ConfigSubentryData:
    data = {"kind": "grid", "name": "Grid", "evidence": [{"entity_id": "sensor.grid_status", "role": "status"}]}
    return _sub("source", "grid", data | extra)


def _gen(**spec: Any) -> ConfigSubentryData:
    generator = {"starting": None, "output_entity": "switch.gen_out", "min_run_s": 0, "cooldown_s": 0} | spec
    data = {
        "kind": "generator",
        "name": "Gen",
        "evidence": [{"entity_id": "sensor.gen_status", "role": "status"}],
        "generator": generator,
    }
    return _sub("source", "gen", data)


def _tier(allowed: tuple[str, ...] = ("grid",)) -> ConfigSubentryData:
    return _sub("tier", "t1", {"name": "T1", "level": 1, "allowed_sources": list(allowed)})


def _load(load_id: str = "l1", entity_id: str = "switch.heater", order: int = 1) -> ConfigSubentryData:
    data = {
        "name": load_id,
        "entity_id": entity_id,
        "tier_id": "t1",
        "order": order,
        "action": {"kind": "turn_off"},
        "power_entity": None,
        "current_entity": None,
        "rated_w": 500,
        "surge_factor": 1,
        "min_on_s": 0,
        "min_off_s": 0,
    }
    return _sub("load", load_id, data)


def _entry(
    subentries: list[ConfigSubentryData], *, monitor_only: bool = False, options: dict[str, Any] | None = None
) -> MockConfigEntry:
    return MockConfigEntry(
        domain=DOMAIN,
        entry_id=ENTRY_ID,
        data={"name": "Home", "monitor_only": monitor_only},
        options=options or {},
        subentries_data=subentries,
    )


def _seed(hass_storage: Storage, data: dict[str, Any]) -> None:
    hass_storage[STORE_KEY] = {"version": 1, "minor_version": 1, "key": STORE_KEY, "data": data}


def _snapshot_json(state: str = "on") -> dict[str, Any]:
    return {
        "was_on": True,
        "state": state,
        "attributes": {},
        "related": {},
        "taken": "2026-12-10T10:00:00+00:00",
        "main_restored": False,
    }


async def _setup(hass: HomeAssistant, entry: MockConfigEntry) -> LoadShedderCoordinator:
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    assert entry.state is ConfigEntryState.LOADED
    return entry.runtime_data.coordinator


async def _yield() -> None:
    for _ in range(100):
        await asyncio.sleep(0)


async def _advance(hass: HomeAssistant, freezer: FrozenDateTimeFactory, seconds: float) -> None:
    """Move the clock, fire due timers and let the tasks they start run."""
    freezer.tick(seconds)
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=seconds))
    await _yield()


def _count_evaluations(monkeypatch: pytest.MonkeyPatch) -> list[int]:
    calls: list[int] = []
    original = Engine.evaluate

    def spy(self: Engine, *args: Any, **kwargs: Any) -> Any:
        calls.append(1)
        return original(self, *args, **kwargs)

    monkeypatch.setattr(Engine, "evaluate", spy)
    return calls


def _ctx(user_id: str | None = "u1") -> Context:
    return Context(user_id=user_id)


# --- startup grace ---------------------------------------------------------------------------------------------------


async def test_startup_grace_no_writes(
    hass: HomeAssistant, hass_storage: Storage, freezer: FrozenDateTimeFactory
) -> None:
    """No load is written while a presence is still settling; the first settled evaluation acts."""
    grid = _sub(
        "source",
        "grid",
        {"kind": "grid", "name": "Grid", "evidence": [{"entity_id": "binary_sensor.grid", "role": "line_live"}]},
    )
    _seed(
        hass_storage,
        {"overrides": {"l1": {"mode": "keep_off", "until": None, "user_id": None, "until_supply_changes": False}}},
    )
    hass.states.async_set("binary_sensor.grid", "on")
    hass.states.async_set("switch.heater", "on")
    turn_off = async_mock_service(hass, "switch", "turn_off")
    coordinator = await _setup(hass, _entry([grid, _tier(), _load()]))
    assert coordinator.data.loads["l1"].state == "shed"
    await _advance(hass, freezer, 11)
    await _advance(hass, freezer, 2)
    assert turn_off == []
    await _advance(hass, freezer, 21)
    await _advance(hass, freezer, 2)
    assert [call.data["entity_id"] for call in turn_off] == ["switch.heater"]


async def test_startup_grace_ends_after_sixty_seconds(
    hass: HomeAssistant, hass_storage: Storage, freezer: FrozenDateTimeFactory
) -> None:
    """A source that never reports does not hold the actions back for ever."""
    _seed(
        hass_storage,
        {"overrides": {"l1": {"mode": "keep_off", "until": None, "user_id": None, "until_supply_changes": False}}},
    )
    hass.states.async_set("switch.heater", "on")
    turn_off = async_mock_service(hass, "switch", "turn_off")
    await _setup(hass, _entry([_grid(), _tier(), _load()]))
    await _advance(hass, freezer, 11)
    await _advance(hass, freezer, 2)
    assert turn_off == []
    await _advance(hass, freezer, 50)
    await _advance(hass, freezer, 2)
    assert len(turn_off) == 1


# --- listeners and the timer -----------------------------------------------------------------------------------------


async def test_state_change_triggers_debounced_eval(
    hass: HomeAssistant, freezer: FrozenDateTimeFactory, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Several changes inside the debounce window cause one evaluation; the 10 s timer causes another."""
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("switch.heater", "on")
    calls = _count_evaluations(monkeypatch)
    await _setup(hass, _entry([_grid(), _tier(), _load()]))
    await _advance(hass, freezer, 1.5)  # the evaluation that follows start-up
    first = len(calls)
    hass.states.async_set("sensor.grid_status", "off")
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("switch.heater", "off")
    await _yield()
    assert len(calls) == first
    await _advance(hass, freezer, 1.5)
    assert len(calls) == first + 1
    await _advance(hass, freezer, 10)
    await _advance(hass, freezer, 2)
    assert len(calls) >= first + 2


async def test_unrelated_state_change_does_not_evaluate(
    hass: HomeAssistant, freezer: FrozenDateTimeFactory, monkeypatch: pytest.MonkeyPatch
) -> None:
    hass.states.async_set("switch.heater", "on")
    calls = _count_evaluations(monkeypatch)
    await _setup(hass, _entry([_grid(), _tier(), _load()]))
    await _advance(hass, freezer, 1.5)  # the evaluation that follows start-up
    first = len(calls)
    hass.states.async_set("light.other", "on")
    await _advance(hass, freezer, 1.5)
    assert len(calls) == first


# --- executing actions -----------------------------------------------------------------------------------------------


async def test_monitor_only_end_to_end(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    """Monitor-only plans and reports but never calls a service."""
    grid = _grid(flow={"entity_id": "sensor.grid_w", "role": "flow"}, cap={"max_power_w": 1000, "max_current_a": None})
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("sensor.grid_w", 1200, {"unit_of_measurement": "W"})
    hass.states.async_set("switch.heater", "on")
    turn_off = async_mock_service(hass, "switch", "turn_off")
    coordinator = await _setup(hass, _entry([grid, _tier(), _load()], monitor_only=True))
    hass.states.async_set("sensor.grid_w", 1300, {"unit_of_measurement": "W"})
    await _advance(hass, freezer, 1.5)
    assert turn_off == []
    assert coordinator.data.loads["l1"].state == "shed"
    assert coordinator.data.decisions[-1]["outcome"] == "would_shed"
    assert coordinator.runtime.shed == ["l1"]


async def test_guard_shed_calls_the_service_and_saves(
    hass: HomeAssistant, hass_storage: Storage, freezer: FrozenDateTimeFactory
) -> None:
    grid = _grid(flow={"entity_id": "sensor.grid_w", "role": "flow"}, cap={"max_power_w": 1000, "max_current_a": None})
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("sensor.grid_w", 1200, {"unit_of_measurement": "W"})
    hass.states.async_set("switch.heater", "on")
    turn_off = async_mock_service(hass, "switch", "turn_off")
    coordinator = await _setup(hass, _entry([grid, _tier(), _load()]))
    hass.states.async_set("sensor.grid_w", 1300, {"unit_of_measurement": "W"})
    await _advance(hass, freezer, 1.5)
    assert len(turn_off) == 1
    assert coordinator.runtime.shed == ["l1"]
    assert "l1" in coordinator.runtime.snapshots
    await _advance(hass, freezer, 2)
    assert hass_storage[STORE_KEY]["data"]["shed"] == ["l1"]


# --- foreign changes -------------------------------------------------------------------------------------------------


def _shed_seed(hass_storage: Storage) -> None:
    _seed(hass_storage, {"shed": ["l1"], "snapshots": {"l1": _snapshot_json()}})


async def test_foreign_turn_on_of_shed_load_becomes_override(
    hass: HomeAssistant, hass_storage: Storage, freezer: FrozenDateTimeFactory
) -> None:
    _shed_seed(hass_storage)
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("switch.heater", "off")
    turn_off = async_mock_service(hass, "switch", "turn_off")
    coordinator = await _setup(hass, _entry([_grid(), _tier(("battery",)), _load()]))
    hass.states.async_set("switch.heater", "on", context=_ctx("u1"))
    await _advance(hass, freezer, 1.5)
    assert coordinator.data.loads["l1"].state == "override"
    assert coordinator.runtime.shed == []
    assert turn_off == []


async def test_own_context_change_is_not_foreign(hass: HomeAssistant, hass_storage: Storage) -> None:
    _shed_seed(hass_storage)
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("switch.heater", "off")
    coordinator = await _setup(hass, _entry([_grid(), _tier(("battery",)), _load()]))
    own = coordinator.actuator.new_context()
    hass.states.async_set("switch.heater", "on", context=own)
    await _yield()
    assert coordinator.runtime.overrides == {}


async def test_unreadable_target_state_is_ignored(hass: HomeAssistant, hass_storage: Storage) -> None:
    _shed_seed(hass_storage)
    hass.states.async_set("switch.heater", "off")
    coordinator = await _setup(hass, _entry([_grid(), _tier(("battery",)), _load()]))
    hass.states.async_set("switch.heater", "unavailable", context=_ctx("u1"))
    await _yield()
    assert "l1" in coordinator.runtime.snapshots
    assert coordinator.runtime.overrides == {}


async def test_foreign_turn_off_ends_episode_and_forgets_snapshot(
    hass: HomeAssistant, hass_storage: Storage, freezer: FrozenDateTimeFactory
) -> None:
    _seed(hass_storage, {"snapshots": {"l1": _snapshot_json()}})
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("switch.heater", "on")
    calls = [*async_mock_service(hass, "switch", "turn_off"), *async_mock_service(hass, "switch", "turn_on")]
    coordinator = await _setup(hass, _entry([_grid(), _tier(), _load()]))
    hass.states.async_set("switch.heater", "off", context=_ctx("u1"))
    await _advance(hass, freezer, 1.5)
    assert coordinator.runtime.snapshots == {}
    assert calls == []


async def test_repeated_automation_turn_on_is_a_fight(hass: HomeAssistant, hass_storage: Storage) -> None:
    _shed_seed(hass_storage)
    hass.states.async_set("switch.heater", "off")
    coordinator = await _setup(hass, _entry([_grid(), _tier(("battery",)), _load()]))
    for _ in range(3):
        hass.states.async_set("switch.heater", "on", context=_ctx(None))
        hass.states.async_set("switch.heater", "off", context=_ctx(None))
    assert coordinator.fights == {"l1"}


# --- generator output ------------------------------------------------------------------------------------------------


async def test_generator_start_and_stop_in_hold_mode(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    hass.states.async_set("sensor.gen_status", "off")
    turn_on = async_mock_service(hass, "switch", "turn_on")
    turn_off = async_mock_service(hass, "switch", "turn_off")
    coordinator = await _setup(hass, _entry([_gen()]))
    assert await coordinator.async_generator_request("gen", "start", "admin", None) == "accepted"
    await _advance(hass, freezer, 1.5)
    assert [call.data["entity_id"] for call in turn_on] == ["switch.gen_out"]
    hass.states.async_set("sensor.gen_status", "running")
    await _advance(hass, freezer, 1.5)
    assert await coordinator.async_generator_request("gen", "stop", "admin", None) == "accepted"
    await _advance(hass, freezer, 1.5)
    assert [call.data["entity_id"] for call in turn_off] == ["switch.gen_out"]


async def test_generator_commands_are_skipped_in_monitor_only(
    hass: HomeAssistant, freezer: FrozenDateTimeFactory
) -> None:
    hass.states.async_set("sensor.gen_status", "off")
    turn_on = async_mock_service(hass, "switch", "turn_on")
    coordinator = await _setup(hass, _entry([_gen()], monitor_only=True))
    await coordinator.async_generator_request("gen", "start", "admin", None)
    await _advance(hass, freezer, 1.5)
    assert turn_on == []


async def test_generator_pulse_button(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    hass.states.async_set("sensor.gen_status", "off")
    assert await async_setup_component(hass, "button", {})
    press = async_mock_service(hass, "button", "press")  # before setup, so a press during setup is captured
    coordinator = await _setup(hass, _entry([_gen(output_entity="button.gen", output_mode="pulse")]))
    await coordinator.async_generator_request("gen", "start", "admin", None)
    await _advance(hass, freezer, 1.5)
    assert [call.data["entity_id"] for call in press] == ["button.gen"]


async def test_generator_pulse_switch_turns_back_off(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    hass.states.async_set("sensor.gen_status", "off")
    turn_on = async_mock_service(hass, "switch", "turn_on")
    turn_off = async_mock_service(hass, "switch", "turn_off")
    coordinator = await _setup(hass, _entry([_gen(output_mode="pulse")]))
    await coordinator.async_generator_request("gen", "start", "admin", None)
    await _advance(hass, freezer, 1.5)
    assert len(turn_on) == 1
    assert turn_off == []
    await _advance(hass, freezer, 1.2)
    assert len(turn_off) == 1


@pytest.mark.parametrize(("domain", "service"), [("input_button", "press"), ("script", "turn_on")])
async def test_generator_pulse_other_domains(
    hass: HomeAssistant, freezer: FrozenDateTimeFactory, domain: str, service: str
) -> None:
    hass.states.async_set("sensor.gen_status", "off")
    calls = async_mock_service(hass, domain, service)
    coordinator = await _setup(hass, _entry([_gen(output_entity=f"{domain}.gen", output_mode="pulse")]))
    await coordinator.async_generator_request("gen", "start", "admin", None)
    await _advance(hass, freezer, 1.5)
    assert len(calls) == 1


async def test_generator_service_error_becomes_a_warning(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    hass.states.async_set("sensor.gen_status", "off")

    async def fail(call: ServiceCall) -> None:
        raise HomeAssistantError("boom")

    hass.services.async_register("switch", "turn_on", fail)
    coordinator = await _setup(hass, _entry([_gen()]))
    await coordinator.async_generator_request("gen", "start", "admin", None)
    await _advance(hass, freezer, 1.5)
    assert "generator_command_failed:gen" in coordinator.data.warnings


async def test_generator_request_before_first_evaluation_runs_one(hass: HomeAssistant) -> None:
    hass.states.async_set("sensor.gen_status", "off")
    entry = _entry([_gen()])
    entry.add_to_hass(hass)
    runtime = await _fresh_coordinator(hass, entry)
    assert await runtime.async_generator_request("gen", "start", "admin", None) == "accepted"
    await runtime.async_shutdown()


async def test_generator_request_before_first_evaluation_evaluates_exactly_once(
    hass: HomeAssistant, monkeypatch: pytest.MonkeyPatch
) -> None:
    """A request that arrives before any evaluation triggers exactly one evaluation."""
    hass.states.async_set("sensor.gen_status", "off")
    entry = _entry([_gen()])
    entry.add_to_hass(hass)
    runtime = await _fresh_coordinator(hass, entry)
    evaluations = _count_evaluations(monkeypatch)
    assert await runtime.async_generator_request("gen", "start", "admin", None) == "accepted"
    assert len(evaluations) == 1
    await runtime.async_shutdown()


async def test_clear_lockout_and_failed_start_take_effect(hass: HomeAssistant, hass_storage: Storage) -> None:
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("sensor.gen_status", "off")
    hass.states.async_set("switch.heater", "on")
    _seed(
        hass_storage,
        {
            "lockouts": {"restored": {"l1": "2026-12-10T11:00:00+00:00"}, "counts": {"l1": 3}, "locked": ["l1"]},
            "generators": {"gen": {"state": "failed", "alarm": "failed_start"}},
        },
    )
    coordinator = await _setup(hass, _entry([_grid(), _gen(), _tier(), _load()]))
    assert coordinator.engine.is_locked("l1")
    assert coordinator.engine.generator_request("gen", "start", "household", dt_util.utcnow()) == "refused_failed"

    await coordinator.async_clear_lockout("l1")
    await coordinator.async_clear_failed_start("gen")

    assert not coordinator.engine.is_locked("l1")
    assert coordinator.engine.generator_request("gen", "start", "household", dt_util.utcnow()) == "accepted"


async def _fresh_coordinator(hass: HomeAssistant, entry: MockConfigEntry) -> LoadShedderCoordinator:
    store = RuntimeStore(hass, entry.entry_id)
    return LoadShedderCoordinator(hass, entry, parse_entry(entry), store, await store.async_load())


# --- restart, persistence, setup and unload --------------------------------------------------------------------------


def _restart_seed(hass_storage: Storage) -> None:
    _seed(
        hass_storage,
        {
            "shed": ["l1", "l2"],
            "snapshots": {"l1": _snapshot_json(), "l2": _snapshot_json()},
            "generators": {
                "gen": {
                    "state": "running",
                    "external": False,
                    "alarm": None,
                    "connected_at": "2026-12-10T11:59:30+00:00",
                }
            },
        },
    )


def _restart_entry() -> MockConfigEntry:
    return _entry([_grid(), _gen(), _tier(("grid", "gen")), _load(), _load("l2", "switch.pump", 2)])


def _restart_states(hass: HomeAssistant) -> None:
    hass.states.async_set("sensor.grid_status", "off")
    hass.states.async_set("sensor.gen_status", "running")
    hass.states.async_set("switch.heater", "off")
    hass.states.async_set("switch.pump", "off")


def _report_again(hass: HomeAssistant, *entity_ids: str) -> None:
    """Re-report unchanged sensors so they do not go stale while the test moves the clock."""
    for entity_id in entity_ids:
        state = hass.states.get(entity_id)
        assert state is not None
        hass.states.async_set(entity_id, state.state, state.attributes)


async def test_restart_mid_episode_resumes(
    hass: HomeAssistant, hass_storage: Storage, freezer: FrozenDateTimeFactory
) -> None:
    """Two shed loads and a running generator come back from the store; one load returns after warm-up."""
    freezer.move_to("2026-12-10 12:00:00+00:00")
    _restart_seed(hass_storage)
    _restart_states(hass)
    turn_on = async_mock_service(hass, "switch", "turn_on")
    coordinator = await _setup(hass, _restart_entry())
    assert turn_on == []
    assert coordinator.data.generators["gen"].state == "running"
    assert [coordinator.data.loads[load_id].state for load_id in ("l1", "l2")] == ["shed", "shed"]
    await _advance(hass, freezer, 11)
    await _advance(hass, freezer, 2)
    assert turn_on == []  # the generator warmed up for 43 s of its 60 s
    _report_again(hass, "sensor.grid_status", "sensor.gen_status")
    await _advance(hass, freezer, 21)
    await _advance(hass, freezer, 2)
    assert [call.data["entity_id"] for call in turn_on] == ["switch.pump"]
    assert coordinator.runtime.shed == ["l1"]


async def test_restart_before_home_assistant_started_waits_for_it(
    hass: HomeAssistant, hass_storage: Storage, freezer: FrozenDateTimeFactory
) -> None:
    """Nothing is written while Home Assistant is still starting; one restore follows once it has started."""
    freezer.move_to("2026-12-10 12:00:00+00:00")
    hass.set_state(CoreState.not_running)
    _restart_seed(hass_storage)
    _restart_states(hass)
    turn_on = async_mock_service(hass, "switch", "turn_on")
    coordinator = await _setup(hass, _restart_entry())
    for _ in range(2):
        freezer.tick(40)
        _report_again(hass, "sensor.grid_status", "sensor.gen_status")
        await _advance(hass, freezer, 11)
        await _advance(hass, freezer, 2)
    assert turn_on == []
    hass.set_state(CoreState.running)
    hass.bus.async_fire(EVENT_HOMEASSISTANT_STARTED)
    await _yield()
    await _advance(hass, freezer, 1.5)
    assert [call.data["entity_id"] for call in turn_on] == ["switch.pump"]
    assert coordinator.data.generators["gen"].alarm is None


async def test_corrupt_runtime_data_does_not_crash_setup(hass: HomeAssistant, hass_storage: Storage) -> None:
    _seed(
        hass_storage,
        {
            "lockouts": {"restored": {"l1": "garbage"}, "counts": {"l1": 1}, "locked": []},
            "restore_scheduler": {"grid": "garbage"},
        },
    )
    hass.states.async_set("switch.heater", "on")
    await _setup(hass, _entry([_grid(), _tier(), _load()]))


DECISIONS_KEY = f"{STORE_KEY}.decisions"


async def _shed_once(
    hass: HomeAssistant, freezer: FrozenDateTimeFactory, entry: MockConfigEntry
) -> LoadShedderCoordinator:
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("sensor.grid_w", 1200, {"unit_of_measurement": "W"})
    hass.states.async_set("switch.heater", "on")
    async_mock_service(hass, "switch", "turn_off")
    coordinator = await _setup(hass, entry)
    hass.states.async_set("sensor.grid_w", 1300, {"unit_of_measurement": "W"})
    await _advance(hass, freezer, 1.5)
    assert coordinator.runtime.shed == ["l1"]
    return coordinator


def _shed_entry() -> MockConfigEntry:
    grid = _grid(flow={"entity_id": "sensor.grid_w", "role": "flow"}, cap={"max_power_w": 1000, "max_current_a": None})
    return _entry([grid, _tier(), _load()])


async def test_decision_log_survives_restart(
    hass: HomeAssistant, hass_storage: Storage, freezer: FrozenDateTimeFactory
) -> None:
    entry = _shed_entry()
    coordinator = await _shed_once(hass, freezer, entry)
    await coordinator.async_save_now()
    before = list(coordinator.engine.recent_decisions())
    assert before
    assert hass_storage[DECISIONS_KEY]["data"]["decisions"] == before
    assert "decisions" not in hass_storage[STORE_KEY]["data"]
    store = RuntimeStore(hass, entry.entry_id)
    decisions = await DecisionStore(hass, entry.entry_id).async_load()
    restarted = LoadShedderCoordinator(hass, entry, parse_entry(entry), store, await store.async_load(), decisions)
    assert list(restarted.engine.recent_decisions()) == before
    action = PlannedAction("shed", "l1", StatusReason(Reason.OVERLOAD))
    restarted.engine.apply_result(action, "applied", dt_util.utcnow())
    assert restarted.engine.recent_decisions()[-1]["seq"] == max(record["seq"] for record in before) + 1


async def test_decision_log_is_saved_a_minute_after_it_grows(
    hass: HomeAssistant, hass_storage: Storage, freezer: FrozenDateTimeFactory
) -> None:
    await _shed_once(hass, freezer, _shed_entry())
    await _advance(hass, freezer, 5)
    assert DECISIONS_KEY not in hass_storage
    await _advance(hass, freezer, 60)
    assert [record["action"] for record in hass_storage[DECISIONS_KEY]["data"]["decisions"]] == ["shed"]


async def test_evaluation_without_new_records_does_not_schedule_a_decisions_save(
    hass: HomeAssistant, hass_storage: Storage, freezer: FrozenDateTimeFactory
) -> None:
    coordinator = await _shed_once(hass, freezer, _shed_entry())
    await _advance(hass, freezer, 65)
    assert DECISIONS_KEY in hass_storage
    with patch.object(coordinator.decision_store, "async_save") as save:
        coordinator._persist()  # noqa: SLF001 - what every evaluation ends with
        coordinator._persist()  # noqa: SLF001
        save.assert_not_called()
        action = PlannedAction("shed", "l1", StatusReason(Reason.OVERLOAD))
        coordinator.engine.apply_result(action, "applied", dt_util.utcnow())
        coordinator._persist()  # noqa: SLF001
        coordinator._persist()  # noqa: SLF001
        save.assert_called_once()


@pytest.mark.parametrize("raw", ["x", {"decisions": "x"}])
async def test_unreadable_decision_log_is_discarded(
    hass: HomeAssistant, hass_storage: Storage, caplog: pytest.LogCaptureFixture, raw: Any
) -> None:
    hass_storage[DECISIONS_KEY] = {"version": 1, "minor_version": 1, "key": DECISIONS_KEY, "data": raw}
    assert await DecisionStore(hass, ENTRY_ID).async_load() == []
    assert "Discarding unreadable decision log" in caplog.text


def _record(seq: Any, **changes: Any) -> Any:
    record = {
        "seq": seq,
        "time": "2026-01-01T00:00:00+00:00",
        "action": "shed",
        "target": "l1",
        "reason": "overload",
        "outcome": "applied",
    }
    return {**record, **changes}


async def test_malformed_decision_records_are_dropped_one_by_one(
    hass: HomeAssistant, hass_storage: Storage, caplog: pytest.LogCaptureFixture
) -> None:
    good = _record(1, reason_params={"a": 1}, supply=None)
    records = [good, _record("2"), _record(3, time=None), 7, _record(4, reason_params="x"), _record(True)]
    hass_storage[DECISIONS_KEY] = {
        "version": 1,
        "minor_version": 1,
        "key": DECISIONS_KEY,
        "data": {"decisions": records},
    }
    assert await DecisionStore(hass, ENTRY_ID).async_load() == [good]
    assert "Discarding 5 unreadable decision records" in caplog.text


async def test_decision_log_with_malformed_records_still_feeds_status_and_trace(
    hass: HomeAssistant, hass_storage: Storage
) -> None:
    entry = _shed_entry()
    hass_storage[DECISIONS_KEY] = {
        "version": 1,
        "minor_version": 1,
        "key": DECISIONS_KEY,
        "data": {"decisions": [_record(1), {"seq": 2, "time": 5}, _record(3, target="l1")]},
    }
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("sensor.grid_w", 100, {"unit_of_measurement": "W"})
    hass.states.async_set("switch.heater", "on")
    coordinator = await _setup(hass, entry)
    assert [record["seq"] for record in coordinator.engine.recent_decisions()] == [1, 3]
    assert trace_records(hass, entry, None)
    assert build_status(hass, entry)


async def test_missing_decision_log_is_empty(hass: HomeAssistant) -> None:
    assert await DecisionStore(hass, ENTRY_ID).async_load() == []


async def test_unload_writes_nothing_to_loads_and_saves(hass: HomeAssistant, hass_storage: Storage) -> None:
    _shed_seed(hass_storage)
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("switch.heater", "off")
    calls = [*async_mock_service(hass, "switch", "turn_on"), *async_mock_service(hass, "switch", "turn_off")]
    entry = _entry([_grid(), _tier(), _load()])
    await _setup(hass, entry)
    assert await hass.config_entries.async_unload(entry.entry_id)
    assert entry.state is ConfigEntryState.NOT_LOADED
    assert calls == []
    assert hass_storage[STORE_KEY]["data"]["shed"] == ["l1"]


async def test_reload_once_for_many_subentry_changes(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    entry = _entry([_grid(), _tier(), _load()])
    await _setup(hass, entry)
    with patch.object(hass.config_entries, "async_reload", new=AsyncMock(return_value=True)) as reload:
        for i in range(4):
            hass.config_entries.async_update_entry(entry, options={"changed": i})
        await _yield()
        reload.assert_not_called()
        await _advance(hass, freezer, 2.5)
        reload.assert_awaited_once_with(entry.entry_id)


async def test_a_change_late_in_the_debounce_window_is_folded_into_one_reload(
    hass: HomeAssistant, freezer: FrozenDateTimeFactory
) -> None:
    """A second change 1.5 s into the 2 s window joins the pending reload: one reload at 2 s, none after."""
    entry = _entry([_grid(), _tier(), _load()])
    await _setup(hass, entry)
    with patch.object(hass.config_entries, "async_reload", new=AsyncMock(return_value=True)) as reload:
        hass.config_entries.async_update_entry(entry, options={"changed": 1})
        freezer.tick(1.5)
        async_fire_time_changed_exact(hass, dt_util.utcnow())
        await _yield()
        reload.assert_not_called()
        hass.config_entries.async_update_entry(entry, options={"changed": 2})
        freezer.tick(0.6)  # 2.1 s after the first change
        async_fire_time_changed_exact(hass, dt_util.utcnow())
        await _yield()
        reload.assert_awaited_once_with(entry.entry_id)
        freezer.tick(10)
        async_fire_time_changed_exact(hass, dt_util.utcnow())
        await _yield()
        reload.assert_awaited_once_with(entry.entry_id)


# --- requests --------------------------------------------------------------------------------------------------------


async def test_override_pause_and_release_requests(
    hass: HomeAssistant, hass_storage: Storage, freezer: FrozenDateTimeFactory
) -> None:
    _shed_seed(hass_storage)
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("switch.heater", "on")
    coordinator = await _setup(hass, _entry([_grid(), _tier(), _load()]))
    assert await coordinator.async_set_override("l1", "keep_off", 30, "u1") == "granted"
    assert "l1" in coordinator.runtime.overrides
    await coordinator.async_clear_override("l1")
    assert coordinator.runtime.overrides == {}
    assert await coordinator.async_set_pause(15) == "granted"
    assert coordinator.runtime.pause_until is not None
    await coordinator.async_resume()
    assert coordinator.runtime.pause_until is None
    assert await coordinator.async_set_pause("until_resumed") == "granted"
    assert coordinator.runtime.pause_until == "open"
    await coordinator.async_resume()
    assert coordinator.runtime.pause_until is None
    await coordinator.async_clear_lockout("l1")
    await coordinator.async_clear_failed_start("gen")
    await coordinator.async_release_all()
    assert coordinator.runtime.release == ["l1"]
    await coordinator.async_cancel_release()
    assert coordinator.runtime.release == []


async def test_set_monitor_only_updates_the_entry(hass: HomeAssistant) -> None:
    entry = _entry([_grid(), _tier(), _load()], monitor_only=True)
    coordinator = await _setup(hass, entry)
    with patch.object(hass.config_entries, "async_reload", new=AsyncMock(return_value=True)):
        await coordinator.async_set_monitor_only(False)
    assert entry.options["monitor_only"] is False


def test_referenced_entities_cover_every_configured_input() -> None:
    grid = _grid(
        flow={"entity_id": "sensor.grid_w", "role": "flow"},
        cap={"max_power_w": 1000, "max_current_a": None, "inverter_limit_entity": "number.limit"},
        voltage={
            "current_entity": "sensor.amps",
            "voltage_entity": "sensor.volts",
            "nominal_v": 230,
            "min_v": 195,
        },
        solar_entities=["sensor.pv"],
    )
    battery = _sub(
        "source",
        "bat",
        {
            "kind": "battery",
            "name": "Bat",
            "battery": {
                "soc_entity": "sensor.soc",
                "voltage_entity": "sensor.bat_v",
                "power_entity": "sensor.bat_w",
                "capacity_entity": "sensor.cap",
                "inverter_output_entity": "sensor.inv_w",
            },
        },
    )
    gen = _gen(
        starting={"entity_id": "binary_sensor.gen_starting", "role": "status"},
        start_permission_entity="input_boolean.may_start",
    )
    group = _sub(
        "input_group",
        "g1",
        {
            "name": "Mains",
            "input_present": {"entity_id": "binary_sensor.mains", "role": "line_live"},
            "position": {"entity_id": "sensor.ats", "role": "position"},
            "members": ["grid", "gen"],
        },
    )
    tier = _sub(
        "tier", "t1", {"name": "T1", "level": 1, "allowed_sources": ["grid"], "permission_entity": "input_boolean.ok"}
    )
    load = _load()
    load["data"]["related_entities"] = ["switch.related"]
    load["data"]["power_entity"] = "sensor.heater_w"
    entry = _entry(
        [grid, battery, gen, group, tier, load],
        options={"house_load": {"mode": "measured", "entity_id": "sensor.house"}},
    )
    assert referenced_entities(parse_entry(entry)) == {
        "sensor.grid_status",
        "sensor.grid_w",
        "number.limit",
        "sensor.amps",
        "sensor.volts",
        "sensor.pv",
        "sensor.soc",
        "sensor.bat_v",
        "sensor.bat_w",
        "sensor.cap",
        "sensor.inv_w",
        "sensor.gen_status",
        "switch.gen_out",
        "binary_sensor.gen_starting",
        "input_boolean.may_start",
        "binary_sensor.mains",
        "sensor.ats",
        "input_boolean.ok",
        "switch.heater",
        "sensor.heater_w",
        "switch.related",
        "sensor.house",
    }


async def test_home_assistant_stop_stops_the_coordinator(
    hass: HomeAssistant, freezer: FrozenDateTimeFactory, monkeypatch: pytest.MonkeyPatch
) -> None:
    hass.states.async_set("switch.heater", "on")
    calls = _count_evaluations(monkeypatch)
    await _setup(hass, _entry([_grid(), _tier(), _load()]))
    hass.bus.async_fire(EVENT_HOMEASSISTANT_STOP)
    await _yield()
    first = len(calls)
    hass.states.async_set("switch.heater", "off")
    await _advance(hass, freezer, 12)
    assert len(calls) == first


async def test_failing_shed_is_logged_once_and_retried(
    hass: HomeAssistant, hass_storage: Storage, freezer: FrozenDateTimeFactory, caplog: pytest.LogCaptureFixture
) -> None:
    _seed(
        hass_storage,
        {"overrides": {"l1": {"mode": "keep_off", "until": None, "user_id": None, "until_supply_changes": False}}},
    )
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("switch.heater", "on")
    attempts: list[ServiceCall] = []

    async def fail(call: ServiceCall) -> None:
        attempts.append(call)
        raise HomeAssistantError("relay stuck")

    hass.services.async_register("switch", "turn_off", fail)
    coordinator = await _setup(hass, _entry([_grid(), _tier(), _load()]))
    for _ in range(3):
        await _advance(hass, freezer, 11)
        await _advance(hass, freezer, 2)
    assert len(attempts) >= 2
    assert caplog.text.count("Could not shed l1: relay stuck") == 1
    assert coordinator.runtime.shed == []


async def test_unload_cancels_a_pending_pulse_end(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    hass.states.async_set("sensor.gen_status", "off")
    turn_off = async_mock_service(hass, "switch", "turn_off")
    async_mock_service(hass, "switch", "turn_on")
    entry = _entry([_gen(output_mode="pulse")])
    coordinator = await _setup(hass, entry)
    await coordinator.async_generator_request("gen", "start", "admin", None)
    await _advance(hass, freezer, 1.5)
    assert await hass.config_entries.async_unload(entry.entry_id)
    await _advance(hass, freezer, 2)
    assert turn_off == []


async def test_failing_pulse_end_is_logged(
    hass: HomeAssistant, freezer: FrozenDateTimeFactory, caplog: pytest.LogCaptureFixture
) -> None:
    hass.states.async_set("sensor.gen_status", "off")
    async_mock_service(hass, "switch", "turn_on")

    async def fail(call: ServiceCall) -> None:
        raise HomeAssistantError("stuck")

    hass.services.async_register("switch", "turn_off", fail)
    coordinator = await _setup(hass, _entry([_gen(output_mode="pulse")]))
    await coordinator.async_generator_request("gen", "start", "admin", None)
    await _advance(hass, freezer, 1.5)
    await _advance(hass, freezer, 1.2)
    assert "Could not end the pulse on switch.gen_out: stuck" in caplog.text


# --- review round 1 ---------------------------------------------------------------------------------------------------


async def _boot_wait(hass: HomeAssistant, freezer: FrozenDateTimeFactory, seconds: float, *entity_ids: str) -> None:
    """Let the clock run while Home Assistant is still starting, keeping the given sensors fresh."""
    freezer.tick(seconds)
    _report_again(hass, *entity_ids)
    await _advance(hass, freezer, 11)
    await _advance(hass, freezer, 2)


async def _finish_boot(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    hass.set_state(CoreState.running)
    hass.bus.async_fire(EVENT_HOMEASSISTANT_STARTED)
    await _yield()
    await _advance(hass, freezer, 1.5)


async def test_generator_start_during_grace_is_sent_after_grace(
    hass: HomeAssistant, freezer: FrozenDateTimeFactory
) -> None:
    hass.set_state(CoreState.not_running)
    hass.states.async_set("sensor.gen_status", "off")
    turn_on = async_mock_service(hass, "switch", "turn_on")
    coordinator = await _setup(hass, _entry([_gen()]))
    assert await coordinator.async_generator_request("gen", "start", "admin", None) == "accepted"
    await _advance(hass, freezer, 1.5)
    assert turn_on == []
    await _boot_wait(hass, freezer, 400, "sensor.gen_status")
    assert turn_on == []
    assert coordinator.data.generators["gen"].alarm is None
    await _finish_boot(hass, freezer)
    assert [call.data["entity_id"] for call in turn_on] == ["switch.gen_out"]
    await _boot_wait(hass, freezer, 30, "sensor.gen_status")
    assert len(turn_on) == 1
    assert coordinator.data.generators["gen"].alarm is None


async def test_expired_cooldown_stop_survives_the_boot_grace(
    hass: HomeAssistant, hass_storage: Storage, freezer: FrozenDateTimeFactory
) -> None:
    _seed(
        hass_storage,
        {
            "generators": {
                "gen": {
                    "state": "cooldown",
                    "external": False,
                    "alarm": None,
                    "connected_at": "2026-12-10T09:00:00+00:00",
                    "cooldown_at": "2026-12-10T09:30:00+00:00",
                }
            }
        },
    )
    hass.set_state(CoreState.not_running)
    hass.states.async_set("sensor.gen_status", "running")
    turn_off = async_mock_service(hass, "switch", "turn_off")
    coordinator = await _setup(hass, _entry([_gen()]))
    await _boot_wait(hass, freezer, 400, "sensor.gen_status")
    assert turn_off == []
    assert coordinator.data.generators["gen"].alarm is None
    await _finish_boot(hass, freezer)
    assert [call.data["entity_id"] for call in turn_off] == ["switch.gen_out"]
    await _boot_wait(hass, freezer, 30, "sensor.gen_status")
    assert len(turn_off) == 1
    assert coordinator.data.generators["gen"].alarm is None


@pytest.mark.parametrize(
    "stored",
    [
        {"state": "running", "external": False, "alarm": None, "connected_at": "2026-12-10T09:00:00+00:00"},
        {"state": "failed", "external": False, "alarm": "failed_run"},
    ],
    ids=["ran_before_restart", "latched_before_restart"],
)
async def test_failed_run_release_survives_the_boot_grace_in_hold_mode(
    hass: HomeAssistant, hass_storage: Storage, freezer: FrozenDateTimeFactory, stored: dict[str, Any]
) -> None:
    """A generator that ran, or was latched failed_run, before the restart: its release goes out once after grace."""
    _seed(hass_storage, {"generators": {"gen": stored}})
    hass.set_state(CoreState.not_running)
    hass.states.async_set("sensor.gen_status", "off")
    turn_off = async_mock_service(hass, "switch", "turn_off")
    coordinator = await _setup(hass, _entry([_gen()]))
    assert coordinator.data.generators["gen"].alarm == "failed_run"
    await _boot_wait(hass, freezer, 400, "sensor.gen_status")
    assert turn_off == []
    await _finish_boot(hass, freezer)
    assert [call.data["entity_id"] for call in turn_off] == ["switch.gen_out"]
    await _boot_wait(hass, freezer, 30, "sensor.gen_status")
    assert len(turn_off) == 1
    assert coordinator.data.generators["gen"].alarm == "failed_run"


async def test_pulse_mode_stored_failed_run_sends_no_press_after_the_grace(
    hass: HomeAssistant, hass_storage: Storage, freezer: FrozenDateTimeFactory
) -> None:
    """A pulse press toggles the generator: a latched failed_run is never released with one."""
    _seed(hass_storage, {"generators": {"gen": {"state": "failed", "external": False, "alarm": "failed_run"}}})
    hass.set_state(CoreState.not_running)
    hass.states.async_set("sensor.gen_status", "off")
    turn_off = async_mock_service(hass, "switch", "turn_off")
    turn_on = async_mock_service(hass, "switch", "turn_on")
    coordinator = await _setup(hass, _entry([_gen(output_entity="switch.gen_out", output_mode="pulse")]))
    await _boot_wait(hass, freezer, 400, "sensor.gen_status")
    await _finish_boot(hass, freezer)
    await _boot_wait(hass, freezer, 30, "sensor.gen_status")
    assert turn_off == turn_on == []
    assert coordinator.data.generators["gen"].alarm == "failed_run"


async def test_pulse_late_connect_after_a_failed_start_resolves_the_alarm(
    hass: HomeAssistant, hass_storage: Storage, freezer: FrozenDateTimeFactory
) -> None:
    """A pulse start that connected late is our run: the alarm clears and the generator is not external."""
    _seed(hass_storage, {"generators": {"gen": {"state": "failed", "external": False, "alarm": "failed_start"}}})
    hass.states.async_set("sensor.gen_status", "off")
    coordinator = await _setup(hass, _entry([_gen(output_entity="switch.gen_out", output_mode="pulse")]))
    await _advance(hass, freezer, 1.5)
    assert coordinator.data.generators["gen"].alarm == "failed_start"
    hass.states.async_set("sensor.gen_status", "running")
    await _advance(hass, freezer, 1.5)
    assert coordinator.data.generators["gen"].state == "running"
    assert coordinator.data.generators["gen"].alarm is None
    coordinator.engine.dump_runtime()
    assert coordinator.runtime.generators["gen"]["external"] is False


async def test_attribute_only_updates_are_not_a_fight(hass: HomeAssistant, hass_storage: Storage) -> None:
    _shed_seed(hass_storage)
    hass.states.async_set("switch.heater", "on", {"watts": 0})
    coordinator = await _setup(hass, _entry([_grid(), _tier(("battery",)), _load()]))
    for watts in (1, 2, 3, 4):
        hass.states.async_set("switch.heater", "on", {"watts": watts}, context=_ctx(None))
    assert coordinator.fights == set()
    assert coordinator.runtime.overrides == {}


async def test_foreign_changes_are_ignored_in_monitor_only(hass: HomeAssistant, hass_storage: Storage) -> None:
    _shed_seed(hass_storage)
    hass.states.async_set("switch.heater", "off")
    coordinator = await _setup(hass, _entry([_grid(), _tier(("battery",)), _load()], monitor_only=True))
    for _ in range(3):
        hass.states.async_set("switch.heater", "on", context=_ctx(None))
        hass.states.async_set("switch.heater", "off", context=_ctx(None))
    hass.states.async_set("switch.heater", "on", context=_ctx("u1"))
    assert coordinator.fights == set()
    assert coordinator.runtime.overrides == {}
    assert coordinator.runtime.shed == ["l1"]


async def test_monitor_only_generator_command_is_reported_as_would(
    hass: HomeAssistant, freezer: FrozenDateTimeFactory
) -> None:
    hass.states.async_set("sensor.gen_status", "off")
    turn_on = async_mock_service(hass, "switch", "turn_on")
    coordinator = await _setup(hass, _entry([_gen()], monitor_only=True))
    await coordinator.async_generator_request("gen", "start", "admin", None)
    await _advance(hass, freezer, 1.5)
    assert turn_on == []
    assert coordinator.data.decisions[-1]["action"] == "gen_start"
    assert coordinator.data.decisions[-1]["outcome"] == "would_start"


async def test_monitor_only_generator_never_latches_a_failure(
    hass: HomeAssistant, freezer: FrozenDateTimeFactory
) -> None:
    hass.states.async_set("sensor.gen_status", "off")
    coordinator = await _setup(hass, _entry([_gen()], monitor_only=True))
    await coordinator.async_generator_request("gen", "start", "admin", None)
    await _advance(hass, freezer, 1.5)
    await _boot_wait(hass, freezer, 200, "sensor.gen_status")
    assert coordinator.data.generators["gen"].alarm is None
    assert coordinator.data.generators["gen"].state == "idle"


async def test_forget_from_the_first_refresh_is_carried_out(
    hass: HomeAssistant, hass_storage: Storage, freezer: FrozenDateTimeFactory
) -> None:
    _seed(
        hass_storage,
        {
            "shed": ["l1"],
            "release": ["l1"],
            "snapshots": {"l1": _snapshot_json()},
            "overrides": {"l1": {"mode": "keep_off", "until": None, "user_id": None, "until_supply_changes": False}},
        },
    )
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("switch.heater", "off")
    calls = [*async_mock_service(hass, "switch", "turn_off"), *async_mock_service(hass, "switch", "turn_on")]
    coordinator = await _setup(hass, _entry([_grid(), _tier(("battery",)), _load()]))
    await _advance(hass, freezer, 1.5)
    assert coordinator.runtime.snapshots == {}
    assert calls == []


async def test_refresh_after_the_first_only_schedules_an_evaluation(
    hass: HomeAssistant, freezer: FrozenDateTimeFactory, monkeypatch: pytest.MonkeyPatch
) -> None:
    hass.states.async_set("switch.heater", "on")
    calls = _count_evaluations(monkeypatch)
    coordinator = await _setup(hass, _entry([_grid(), _tier(), _load()]))
    await _advance(hass, freezer, 1.5)
    baseline = len(calls)
    await coordinator.async_refresh()
    assert len(calls) == baseline
    await _advance(hass, freezer, 1.5)
    assert len(calls) == baseline + 1


# --- review round 2 ---------------------------------------------------------------------------------------------------


async def test_carried_start_is_dropped_when_the_generator_connected_during_grace(
    hass: HomeAssistant, freezer: FrozenDateTimeFactory
) -> None:
    hass.set_state(CoreState.not_running)
    hass.states.async_set("sensor.gen_status", "off")
    assert await async_setup_component(hass, "button", {})
    press = async_mock_service(hass, "button", "press")  # before setup, so a press during setup is captured
    coordinator = await _setup(hass, _entry([_gen(output_entity="button.gen", output_mode="pulse")]))
    assert await coordinator.async_generator_request("gen", "start", "admin", None) == "accepted"
    await _advance(hass, freezer, 1.5)
    hass.states.async_set("sensor.gen_status", "running")
    await _boot_wait(hass, freezer, 30, "sensor.gen_status")
    assert coordinator.data.generators["gen"].state == "running"
    await _finish_boot(hass, freezer)
    await _boot_wait(hass, freezer, 30, "sensor.gen_status")
    assert press == []
    assert coordinator.data.generators["gen"].alarm is None
    assert coordinator.data.generators["gen"].state == "running"


async def test_carried_stop_is_dropped_when_the_generator_stopped_during_grace(
    hass: HomeAssistant, hass_storage: Storage, freezer: FrozenDateTimeFactory
) -> None:
    _seed(
        hass_storage,
        {
            "generators": {
                "gen": {
                    "state": "cooldown",
                    "external": False,
                    "alarm": None,
                    "connected_at": "2026-12-10T09:00:00+00:00",
                    "cooldown_at": "2026-12-10T09:30:00+00:00",
                }
            }
        },
    )
    hass.set_state(CoreState.not_running)
    hass.states.async_set("sensor.gen_status", "running")
    assert await async_setup_component(hass, "button", {})
    press = async_mock_service(hass, "button", "press")  # before setup, so a press during setup is captured
    coordinator = await _setup(hass, _entry([_gen(output_entity="button.gen", output_mode="pulse")]))
    hass.states.async_set("sensor.gen_status", "off")
    await _boot_wait(hass, freezer, 30, "sensor.gen_status")
    await _finish_boot(hass, freezer)
    await _boot_wait(hass, freezer, 30, "sensor.gen_status")
    assert press == []
    assert coordinator.data.generators["gen"].state == "idle"
    assert coordinator.data.generators["gen"].alarm is None


async def test_fresh_stop_after_a_start_timeout_is_still_sent(
    hass: HomeAssistant, freezer: FrozenDateTimeFactory
) -> None:
    """Only carried commands are re-checked; one planned in the acting pass goes out."""
    hass.states.async_set("sensor.gen_status", "off")
    turn_off = async_mock_service(hass, "switch", "turn_off")
    async_mock_service(hass, "switch", "turn_on")
    coordinator = await _setup(hass, _entry([_gen()]))
    await coordinator.async_generator_request("gen", "start", "admin", None)
    await _advance(hass, freezer, 1.5)
    await _boot_wait(hass, freezer, 100, "sensor.gen_status")
    await _boot_wait(hass, freezer, 5, "sensor.gen_status")
    assert coordinator.data.generators["gen"].alarm == "failed_start"
    assert len(turn_off) == 1
