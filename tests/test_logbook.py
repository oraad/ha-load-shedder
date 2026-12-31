"""Tests for the action events and their logbook descriptions."""

from collections.abc import Callable
from types import SimpleNamespace
from typing import Any

from freezegun.api import FrozenDateTimeFactory
import pytest
from pytest_homeassistant.common import async_mock_service

from custom_components.load_shedder import logbook
from custom_components.load_shedder.const import DOMAIN, EVENT_ACTION
from custom_components.load_shedder.coordinator.reasons import Reason
from homeassistant.const import EVENT_STATE_CHANGED
from homeassistant.core import Context, Event, HomeAssistant, ServiceCall
from homeassistant.helpers import entity_registry as er, translation

from .site_builders import (  # noqa: TID251 - shared test builders
    ENTRY_ID,
    advance,
    capped_grid,
    device_id,
    entry,
    gen,
    load,
    record_events,
    setup,
    tier,
    yield_loop,
)


@pytest.fixture(autouse=True)
def _enable_all_entities(entity_registry_enabled_by_default: None) -> None:
    """Enable the disabled-by-default entities."""


def _describer(hass: HomeAssistant) -> Callable[[Any], dict[str, Any]]:
    described: dict[str, Callable[[Any], dict[str, Any]]] = {}
    logbook.async_describe_events(hass, lambda domain, event_type, func: described.update({event_type: func}))
    return described[EVENT_ACTION]


def _event(kind: str, **data: Any) -> SimpleNamespace:
    payload = {"entry_id": ENTRY_ID, "kind": kind, "monitor_only": False, "reason_params": {}} | data
    return SimpleNamespace(data=payload, context_id="ctx-1")


async def _shed_over_the_cap(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> list[Event]:
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("sensor.grid_w", 1200, {"unit_of_measurement": "W"})
    hass.states.async_set("switch.l1", "on")
    async_mock_service(hass, "switch", "turn_off")
    events = record_events(hass, EVENT_ACTION)
    await setup(hass, entry([capped_grid(), tier(), load(name="Water heater")]))
    hass.states.async_set("sensor.grid_w", 1300, {"unit_of_measurement": "W"})
    await advance(hass, freezer, 1.5)
    return events


async def test_guard_shed_fires_an_action_event(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    """A shed carried out by the engine fires one event with the load, tier and reason; no person is named."""
    events = await _shed_over_the_cap(hass, freezer)
    assert [event.data for event in events] == [
        {
            "entry_id": ENTRY_ID,
            "kind": "shed",
            "load_id": "l1",
            "name": "Water heater",
            "tier_id": "t1",
            "reason": "overload",
            "reason_params": {},
            "monitor_only": False,
        }
    ]
    assert events[0].context.user_id is None


async def test_monitor_only_shed_event_is_flagged(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    """In monitor-only the event still fires, flagged so it reads "would shed"."""
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("sensor.grid_w", 1200, {"unit_of_measurement": "W"})
    hass.states.async_set("switch.l1", "on")
    events = record_events(hass, EVENT_ACTION)
    await setup(hass, entry([capped_grid(), tier(), load()], monitor_only=True))
    hass.states.async_set("sensor.grid_w", 1300, {"unit_of_measurement": "W"})
    await advance(hass, freezer, 1.5)
    assert [(event.data["kind"], event.data["monitor_only"]) for event in events] == [("shed", True)]
    for _ in range(3):  # later evaluations must not repeat the would-shed event
        hass.states.async_set("sensor.grid_w", 1300, {"unit_of_measurement": "W"})
        await advance(hass, freezer, 30)
    assert [event.data["kind"] for event in events] == ["shed"]


async def test_person_initiated_override_event_carries_the_user_id(hass: HomeAssistant) -> None:
    """The household's override fires with the caller's context so the logbook names the person."""
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("switch.l1", "on")
    events = record_events(hass, EVENT_ACTION)
    await setup(hass, entry([capped_grid(), tier(), load()]))
    await hass.services.async_call(
        DOMAIN,
        "override",
        {"device_id": device_id(hass, "l1"), "mode": "keep_off"},
        blocking=True,
        context=Context(user_id="user-1"),
    )
    await yield_loop()
    override = next(event for event in events if event.data["kind"] == "override")
    assert override.context.user_id == "user-1"
    assert override.data["load_id"] == "l1"
    assert override.data["reason"] == "override_off"


async def test_refused_override_fires_a_refused_event(hass: HomeAssistant) -> None:
    """A refused override is an event too, with the engine's verdict as reason."""
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("switch.l1", "on")
    events = record_events(hass, EVENT_ACTION)
    coordinator = await setup(hass, entry([capped_grid(), tier(), load(override_allowed=False)]))
    assert await coordinator.async_set_override("l1", "keep_on", 60, "user-2") == "refused_not_allowed"
    await yield_loop()
    refused = next(event for event in events if event.data["kind"] == "override_refused")
    assert refused.data["reason"] == "refused_not_allowed"
    assert refused.context.user_id == "user-2"


@pytest.mark.parametrize(
    ("method", "args", "kind"),
    [
        ("async_clear_override", ("l1",), "override_cleared"),
        ("async_clear_lockout", ("l1",), "lockout_cleared"),
        ("async_clear_failed_start", ("gen",), "failed_cleared"),
        ("async_release_all", (), "release_all"),
        ("async_cancel_release", (), "cancel_release"),
    ],
)
async def test_person_requests_fire_events(hass: HomeAssistant, method: str, args: tuple[str, ...], kind: str) -> None:
    """Every request method announces itself with the caller's context."""
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("sensor.gen_status", "off")
    hass.states.async_set("switch.l1", "on")
    events = record_events(hass, EVENT_ACTION)
    coordinator = await setup(hass, entry([capped_grid(), gen(), tier(), load()]))
    await getattr(coordinator, method)(*args, user_id="user-3")
    await yield_loop()
    fired = [event for event in events if event.data["kind"] == kind]
    assert len(fired) == 1
    assert fired[0].context.user_id == "user-3"


async def test_pause_resume_and_generator_requests_fire_events(hass: HomeAssistant) -> None:
    """Pause, resume and a manual generator start are announced."""
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("sensor.gen_status", "off")
    hass.states.async_set("switch.l1", "on")
    events = record_events(hass, EVENT_ACTION)
    coordinator = await setup(hass, entry([capped_grid(), gen(), tier(), load()]))
    await coordinator.async_set_pause(60, user_id="user-3")
    await coordinator.async_resume(user_id="user-3")
    assert await coordinator.async_generator_request("gen", "start", "admin", "user-3") == "accepted"
    await yield_loop()
    kinds = [(event.data["kind"], event.data.get("reason")) for event in events]
    assert ("pause", None) in kinds
    assert ("resume", None) in kinds
    assert ("generator_request", "generator_manual") in kinds


async def test_manual_generator_start_announces_the_request_and_the_real_switch(
    hass: HomeAssistant, freezer: FrozenDateTimeFactory
) -> None:
    """The request is one entry naming the person; the real switch is another, reported as requested by hand."""
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("sensor.gen_status", "off")
    async_mock_service(hass, "switch", "turn_on")
    events = record_events(hass, EVENT_ACTION)
    coordinator = await setup(hass, entry([gen()]))
    assert await coordinator.async_generator_request("gen", "start", "admin", "user-4") == "accepted"
    await advance(hass, freezer, 1.5)
    requests = [event for event in events if event.data["kind"] == "generator_request"]
    starts = [event for event in events if event.data["kind"] == "generator_start"]
    assert [event.context.user_id for event in requests] == ["user-4"]
    assert requests[0].data["reason_params"] == {"command": "start"}
    assert len(starts) == 1
    assert starts[0].data["source_id"] == "gen"
    assert starts[0].data["reason"] == "generator_manual"


async def test_engine_event_shares_the_context_of_the_switch_change(
    hass: HomeAssistant, freezer: FrozenDateTimeFactory
) -> None:
    """The shed event and the load's state change carry the same context, so the logbook links them."""
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("sensor.grid_w", 1200, {"unit_of_measurement": "W"})
    hass.states.async_set("switch.l1", "on")

    async def turn_off(call: ServiceCall) -> None:
        hass.states.async_set("switch.l1", "off", context=call.context)

    hass.services.async_register("switch", "turn_off", turn_off)
    events = record_events(hass, EVENT_ACTION)
    changes = record_events(hass, EVENT_STATE_CHANGED)
    await setup(hass, entry([capped_grid(), tier(), load()]))
    hass.states.async_set("sensor.grid_w", 1300, {"unit_of_measurement": "W"})
    await advance(hass, freezer, 1.5)
    switched = next(
        event for event in changes if event.data["entity_id"] == "switch.l1" and event.data["new_state"].state == "off"
    )
    shed = next(event for event in events if event.data["kind"] == "shed")
    assert shed.context.id == switched.data["new_state"].context.id


async def test_generator_event_shares_the_context_of_the_output_change(
    hass: HomeAssistant, freezer: FrozenDateTimeFactory
) -> None:
    """The generator start event carries the context of the call that switched the output."""
    hass.states.async_set("sensor.gen_status", "off")

    async def turn_on(call: ServiceCall) -> None:
        hass.states.async_set("switch.gen_out", "on", context=call.context)

    hass.services.async_register("switch", "turn_on", turn_on)
    events = record_events(hass, EVENT_ACTION)
    changes = record_events(hass, EVENT_STATE_CHANGED)
    coordinator = await setup(hass, entry([gen()]))
    await coordinator.async_generator_request("gen", "start", "admin", None)
    await advance(hass, freezer, 1.5)
    switched = next(event for event in changes if event.data["entity_id"] == "switch.gen_out")
    start = next(event for event in events if event.data["kind"] == "generator_start")
    assert start.context.id == switched.data["new_state"].context.id


async def test_logbook_falls_back_to_english_when_the_language_has_no_cache(hass: HomeAssistant) -> None:
    """A language without cached texts still reads in English."""
    await setup(hass, entry([capped_grid(), tier(), load()]))
    hass.config.language = "xx"
    described = _describer(hass)(_event("shed", load_id="l1", name="Name", reason="overload"))
    assert described["message"] == "shed: the supply limit was exceeded"


async def test_texts_are_reloaded_when_the_language_changes(hass: HomeAssistant) -> None:
    """Changing the Home Assistant language loads the texts of the new language."""
    await setup(hass, entry([capped_grid(), tier(), load()]))
    await hass.config.async_update(language="fr")
    await yield_loop()
    assert translation.async_get_cached_translations(hass, "fr", "common", DOMAIN)


async def test_new_generator_alarm_fires_generator_failed(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    """A start that never connects raises the alarm once."""
    hass.states.async_set("sensor.gen_status", "off")
    async_mock_service(hass, "switch", "turn_on")
    async_mock_service(hass, "switch", "turn_off")
    events = record_events(hass, EVENT_ACTION)
    coordinator = await setup(hass, entry([gen(fail_start_s=5)]))
    await coordinator.async_generator_request("gen", "start", "admin", None)
    for _ in range(4):
        await advance(hass, freezer, 3)
    failed = [event for event in events if event.data["kind"] == "generator_failed"]
    assert len(failed) == 1
    assert failed[0].data["reason"] == "generator_failed"
    assert failed[0].data["reason_params"] == {"alarm": "failed_start"}


async def test_logbook_describes_shed_with_user(hass: HomeAssistant) -> None:
    """A shed reads as plain text and attaches to the load's status sensor."""
    await setup(hass, entry([capped_grid(), tier(), load(name="Water heater")]))
    described = _describer(hass)(
        _event(
            "shed",
            load_id="l1",
            name="Water heater",
            tier_id="t1",
            reason="battery_band",
            reason_params={"soc": 38.0, "shed_below": 40, "restore_above": 50},
        )
    )
    assert described["message"] == "shed: battery 38 %, below 40 %"
    assert described["name"] == "Water heater"
    assert described["context_id"] == "ctx-1"
    assert described["entity_id"] == er.async_get(hass).async_get_entity_id("sensor", DOMAIN, f"{ENTRY_ID}_l1_status")


async def test_logbook_monitor_only_says_would(hass: HomeAssistant) -> None:
    """Monitor-only entries say what Load Shedder would do."""
    await setup(hass, entry([capped_grid(), tier(), load(name="Water heater")], monitor_only=True))
    describe = _describer(hass)
    shed = describe(_event("shed", load_id="l1", name="Water heater", reason="overload", monitor_only=True))
    restore = describe(_event("restore", load_id="l1", name="Water heater", reason="on", monitor_only=True))
    start = describe(
        _event("generator_start", source_id="gen", name="Gen", reason="generator_manual", monitor_only=True)
    )
    assert shed["message"] == "would shed: the supply limit was exceeded"
    assert restore["message"] == "would restore"
    assert start["message"] == "would start: requested by hand"


@pytest.mark.parametrize(
    ("kind", "data", "message"),
    [
        ("restore", {"load_id": "l1", "reason": "on"}, "restored"),
        ("override", {"load_id": "l1", "reason": "override_on"}, "override set: kept on by request"),
        ("override_cleared", {"load_id": "l1"}, "override ended, back to automatic"),
        ("override_refused", {"load_id": "l1", "reason": "refused_locked"}, "override refused: it is locked out"),
        ("lockout", {"load_id": "l1"}, "locked out after repeated overloads"),
        ("lockout_cleared", {"load_id": "l1"}, "lockout cleared"),
        ("tier_off", {"tier_id": "t1"}, "load shedding turned off"),
        ("tier_on", {"tier_id": "t1"}, "load shedding turned back on"),
        ("floor_reset", {}, "battery at its floor: overrides, the pause and tier switches ended"),
        ("pause", {}, "shedding paused"),
        ("resume", {}, "shedding resumed"),
        ("monitor_only", {"reason_params": {"enabled": True}}, "monitor only switched on"),
        ("monitor_only", {"reason_params": {"enabled": False}}, "monitor only switched off"),
        ("release_all", {}, "all shed loads released"),
        ("cancel_release", {}, "release cancelled"),
        ("generator_stop", {"source_id": "gen", "reason": "generator_stop_condition"}, "stopped: stop condition met"),
        (
            "generator_failed",
            {"source_id": "gen", "reason": "generator_failed", "reason_params": {"alarm": "failed_start"}},
            "failed: it did not start in time",
        ),
        ("failed_cleared", {"source_id": "gen"}, "failure cleared"),
        (
            "generator_request",
            {"source_id": "gen", "reason": "generator_manual", "reason_params": {"command": "start"}},
            "start requested",
        ),
        (
            "generator_request",
            {"source_id": "gen", "reason": "generator_manual", "reason_params": {"command": "stop"}},
            "stop requested",
        ),
    ],
)
async def test_logbook_describes_every_kind(hass: HomeAssistant, kind: str, data: dict[str, Any], message: str) -> None:
    """Each kind has a plain sentence."""
    await setup(hass, entry([capped_grid(), gen(), tier(), load(name="Name")]))
    described = _describer(hass)(_event(kind, name="Name", **data))
    assert described["message"] == message


async def test_every_reason_has_a_text(hass: HomeAssistant) -> None:
    """No reason key may reach the logbook as a bare key."""
    await setup(hass, entry([capped_grid(), tier(), load()]))
    describe = _describer(hass)
    for reason in Reason:
        message = describe(_event("shed", load_id="l1", name="Name", reason=str(reason)))["message"]
        assert "reason_" not in message
        assert message != "shed: "


async def test_tier_event_points_at_the_tier_switch(hass: HomeAssistant) -> None:
    """A tier action names the user through its context and points at the tier's switch."""
    coordinator = await setup(hass, entry([capped_grid(), tier(), load(name="Water heater")]))
    events = record_events(hass, EVENT_ACTION)

    result = await coordinator.async_set_tier_enabled("t1", False, user_id="u1")
    await yield_loop()

    assert result == "granted"
    assert [event.data["kind"] for event in events] == ["tier_off"]
    assert events[0].data["tier_id"] == "t1"
    assert events[0].context.user_id == "u1"
    described = _describer(hass)(SimpleNamespace(data=events[0].data, context_id=events[0].context.id))
    switch_id = er.async_get(hass).async_get_entity_id("switch", DOMAIN, f"{ENTRY_ID}_t1_shedding")
    assert switch_id is not None
    assert described[logbook.LOGBOOK_ENTRY_ENTITY_ID] == switch_id
    assert described["message"] == "load shedding turned off"
