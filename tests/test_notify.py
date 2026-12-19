"""Tests for the notifier and for the conditions that send notifications."""

from datetime import timedelta
from typing import Any
from unittest.mock import AsyncMock

from freezegun.api import FrozenDateTimeFactory
import pytest
from pytest_homeassistant.common import MockConfigEntry, async_mock_service

from custom_components.load_shedder.const import DOMAIN
from custom_components.load_shedder.coordinator.notify import ALARM_KINDS, INFO_KINDS, Notifier
from custom_components.load_shedder.data import parse_entry
from custom_components.load_shedder.utils.texts import common_texts
from homeassistant.core import Context, HomeAssistant, ServiceCall
from homeassistant.exceptions import HomeAssistantError

from .site_builders import (  # noqa: TID251 - shared test builders
    ENTRY_ID,
    STORE_KEY,
    Storage,
    advance,
    capped_grid,
    device_id,
    entry,
    gen,
    grid,
    load,
    setup,
    source,
    sub,
    tier,
    yield_loop,
)

TAG = f"load_shedder_{ENTRY_ID}"
MOBILE = {"notify_targets": ["notify.mobile"]}


async def _notifier(hass: HomeAssistant, **options: Any) -> tuple[Notifier, MockConfigEntry]:
    config_entry = entry([capped_grid(), tier(), load()], options=options)
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("switch.l1", "on")
    await setup(hass, config_entry)
    return Notifier(hass, parse_entry(config_entry), ENTRY_ID), config_entry


async def test_notify_rate_limited(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    """One notification per kind per hour; another kind is not held back."""
    notifier, _ = await _notifier(hass, **MOBILE)
    calls = async_mock_service(hass, "notify", "mobile")
    await notifier.send("lockout", "alarm", "lockout", {"name": "Water heater"})
    await notifier.send("lockout", "alarm", "lockout", {"name": "Water heater"})
    assert len(calls) == 1
    assert calls[0].data["title"] == "Load Shedder: Home"
    assert calls[0].data["message"].startswith("Water heater was locked out")
    assert calls[0].data["data"]["tag"] == f"{TAG}_lockout"
    await notifier.send("overload_shed", "alarm", "overload_shed", {"name": "Water heater"})
    assert len(calls) == 2
    freezer.tick(timedelta(hours=1, seconds=1))
    await notifier.send("lockout", "alarm", "lockout", {"name": "Water heater"})
    assert len(calls) == 3


async def test_notify_rate_limit_follows_the_option(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    """The site's rate limit replaces the hour."""
    notifier, _ = await _notifier(hass, **MOBILE, notify_rate_limit_s=60)
    calls = async_mock_service(hass, "notify", "mobile")
    await notifier.send("grid_back", "info", "grid_back", {})
    freezer.tick(timedelta(seconds=61))
    await notifier.send("grid_back", "info", "grid_back", {})
    assert len(calls) == 2


async def test_notify_resolved_followup(hass: HomeAssistant) -> None:
    """When the condition clears, a follow-up with the same tag replaces the alarm; once only."""
    notifier, _ = await _notifier(hass, **MOBILE)
    calls = async_mock_service(hass, "notify", "mobile")
    await notifier.resolved("lockout", {"name": "Water heater"})
    assert calls == []
    await notifier.send("lockout", "alarm", "lockout", {"name": "Water heater"})
    await notifier.resolved("lockout", {"name": "Water heater"})
    await notifier.resolved("lockout", {"name": "Water heater"})
    assert len(calls) == 2
    assert calls[1].data["data"]["tag"] == f"{TAG}_lockout"
    assert calls[1].data["message"] == "Water heater is no longer locked out."


async def test_notify_without_targets_uses_a_persistent_notification(hass: HomeAssistant) -> None:
    """With no target configured the alarm still reaches the household."""
    notifier, _ = await _notifier(hass)
    created = async_mock_service(hass, "persistent_notification", "create")
    dismissed = async_mock_service(hass, "persistent_notification", "dismiss")
    await notifier.send("lockout", "alarm", "lockout", {"name": "Water heater"})
    assert created[0].data["notification_id"] == f"{TAG}_lockout"
    await notifier.resolved("lockout", {"name": "Water heater"})
    assert [call.data["notification_id"] for call in dismissed] == [f"{TAG}_lockout"]


async def test_notify_entity_target(hass: HomeAssistant) -> None:
    """A notify entity receives the text through notify.send_message."""
    notifier, _ = await _notifier(hass, notify_targets=["notify.phone"])
    hass.states.async_set("notify.phone", "unknown")
    sent = async_mock_service(hass, "notify", "send_message")
    await notifier.send("grid_lost", "info", "grid_lost", {})
    assert sent[0].data["entity_id"] == "notify.phone"
    assert sent[0].data["message"] == "The grid is down."


async def test_notify_failures_do_not_stop_other_targets(hass: HomeAssistant) -> None:
    """A failing service and an unknown target are logged; the working target still receives the text."""
    notifier, _ = await _notifier(hass, notify_targets=["notify.broken", "notify.gone", "notify.mobile"])

    async def fail(_call: ServiceCall) -> None:
        message = "boom"
        raise HomeAssistantError(message)

    hass.services.async_register("notify", "broken", fail)
    mobile = async_mock_service(hass, "notify", "mobile")
    created = async_mock_service(hass, "persistent_notification", "create")
    await notifier.send("grid_lost", "info", "grid_lost", {})
    assert len(mobile) == 1
    assert created == []


async def test_notify_falls_back_when_no_target_works(hass: HomeAssistant) -> None:
    """When every configured target fails the alarm is still shown as a persistent notification."""
    notifier, _ = await _notifier(hass, notify_targets=["notify.gone"])
    created = async_mock_service(hass, "persistent_notification", "create")
    await notifier.send("grid_lost", "info", "grid_lost", {})
    assert len(created) == 1


async def test_notify_monitor_only_sends_nothing(hass: HomeAssistant) -> None:
    """Monitor-only never notifies."""
    config_entry = entry([capped_grid(), tier(), load()], monitor_only=True, options=MOBILE)
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("switch.l1", "on")
    await setup(hass, config_entry)
    calls = async_mock_service(hass, "notify", "mobile")
    notifier = Notifier(hass, parse_entry(config_entry), ENTRY_ID)
    await notifier.send("lockout", "alarm", "lockout", {"name": "x"})
    assert calls == []


async def test_notify_text_is_unknown_key_safe(hass: HomeAssistant) -> None:
    """A key without a text still sends something readable."""
    notifier, _ = await _notifier(hass, **MOBILE)
    calls = async_mock_service(hass, "notify", "mobile")
    await notifier.send("odd", "info", "odd_key", {})
    assert calls[0].data["message"] == "odd_key"


@pytest.mark.parametrize("kind", [*ALARM_KINDS, *INFO_KINDS])
async def test_every_kind_has_a_text(hass: HomeAssistant, kind: str) -> None:
    """Each alarm and info kind has its text."""
    await _notifier(hass)
    assert f"notify_{kind}" in common_texts(hass)


# --- conditions ------------------------------------------------------------------------------------------------------


def _mobile(hass: HomeAssistant) -> list[ServiceCall]:
    return async_mock_service(hass, "notify", "mobile")


def _messages(calls: list[ServiceCall]) -> list[str]:
    return [call.data["message"] for call in calls]


async def _over_cap(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    hass.states.async_set("sensor.grid_w", 1300, {"unit_of_measurement": "W"})
    await advance(hass, freezer, 1.5)


async def test_guard_shed_is_an_alarm_and_resolves(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    """An overload shed alarms; when the load is back under the cap the follow-up arrives."""
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("sensor.grid_w", 1200, {"unit_of_measurement": "W"})
    hass.states.async_set("switch.l1", "on")
    async_mock_service(hass, "switch", "turn_off")
    calls = _mobile(hass)
    await setup(hass, entry([capped_grid(), tier(), load(name="Water heater")], options=MOBILE))
    await _over_cap(hass, freezer)
    assert _messages(calls) == ["Water heater was shed because the supply limit was exceeded."]
    hass.states.async_set("sensor.grid_w", 300, {"unit_of_measurement": "W"})
    await advance(hass, freezer, 1.5)
    await advance(hass, freezer, 11)
    assert _messages(calls)[-1] == "The supply is back under its limit."


async def test_routine_policy_shed_is_not_notified(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    """A shed by the plan (not an overload) is logbook only."""
    hass.states.async_set("sensor.grid_status", "off")
    hass.states.async_set("switch.l1", "on")
    async_mock_service(hass, "switch", "turn_off")
    calls = _mobile(hass)
    await setup(hass, entry([grid(), tier(), load()], options=MOBILE))
    await advance(hass, freezer, 70)
    await advance(hass, freezer, 2)
    assert calls == []


async def test_lockout_notifies_once_and_resolves_when_cleared(
    hass: HomeAssistant, hass_storage: Storage, freezer: FrozenDateTimeFactory
) -> None:
    """The third guard shed after a restore locks the load out; clearing it sends the follow-up."""
    now = "2026-12-18T12:00:00+00:00"
    freezer.move_to(now)
    hass_storage[STORE_KEY] = {
        "version": 1,
        "minor_version": 1,
        "key": STORE_KEY,
        "data": {"lockouts": {"restored": {"l1": now}, "counts": {"l1": 2}, "locked": []}},
    }
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("sensor.grid_w", 1200, {"unit_of_measurement": "W"})
    hass.states.async_set("switch.l1", "on")
    async_mock_service(hass, "switch", "turn_off")
    calls = _mobile(hass)
    coordinator = await setup(hass, entry([capped_grid(), tier(), load(name="Water heater")], options=MOBILE))
    await _over_cap(hass, freezer)
    assert any("locked out" in message for message in _messages(calls))
    await advance(hass, freezer, 11)
    await advance(hass, freezer, 2)
    assert coordinator.data.loads["l1"].state == "locked_out"
    await hass.services.async_call(DOMAIN, "clear_lockout", {"device_id": device_id(hass, "l1")}, blocking=True)
    await advance(hass, freezer, 1.5)
    assert "Water heater is no longer locked out." in _messages(calls)


async def test_failed_start_notifies_and_resolves_when_cleared(
    hass: HomeAssistant, freezer: FrozenDateTimeFactory
) -> None:
    """A generator that never starts alarms; the administrator's clear action sends the follow-up."""
    hass.states.async_set("sensor.gen_status", "off")
    async_mock_service(hass, "switch", "turn_on")
    async_mock_service(hass, "switch", "turn_off")
    calls = _mobile(hass)
    coordinator = await setup(hass, entry([gen(fail_start_s=5)], options=MOBILE))
    await coordinator.async_generator_request("gen", "start", "admin", None)
    for _ in range(4):
        await advance(hass, freezer, 3)
    assert coordinator.data.generators["gen"].alarm == "failed_start"
    assert _messages(calls) == ["The generator Gen did not start in time. Check it, then clear the failed start."]
    await hass.services.async_call(DOMAIN, "clear_failed_start", {"device_id": device_id(hass, "gen")}, blocking=True)
    await advance(hass, freezer, 1.5)
    assert _messages(calls)[-1] == "The generator Gen is no longer in a failed state."


async def test_supply_unknown_for_ten_minutes_alarms(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    """Unknown supply is only reported once it lasted ten minutes, and resolves when it is known again."""
    hass.states.async_set("sensor.grid_status", "unavailable")
    hass.states.async_set("switch.l1", "on")
    calls = _mobile(hass)
    await setup(hass, entry([grid(), tier(), load()], options=MOBILE))
    for _ in range(5):
        await advance(hass, freezer, 100)
    assert calls == []
    for _ in range(3):
        await advance(hass, freezer, 100)
    assert _messages(calls) == ["Load Shedder cannot tell which source supplies the house. Loads stay as they are."]
    hass.states.async_set("sensor.grid_status", "connected")
    await advance(hass, freezer, 11)
    assert _messages(calls)[-1] == "Load Shedder knows the supply again."


async def test_grid_lost_and_back_are_info(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    """The grid going away and coming back is announced; the first reading is not."""
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("switch.l1", "on")
    calls = _mobile(hass)
    await setup(hass, entry([grid(), tier(), load()], options=MOBILE))
    await advance(hass, freezer, 11)
    assert calls == []
    hass.states.async_set("sensor.grid_status", "off")
    await advance(hass, freezer, 11)
    hass.states.async_set("sensor.grid_status", "connected")
    await advance(hass, freezer, 11)
    assert _messages(calls) == ["The grid is down.", "The grid is back."]


async def test_grid_lost_is_announced_even_when_the_supply_is_unclear(
    hass: HomeAssistant, freezer: FrozenDateTimeFactory
) -> None:
    """The grid alert reads the grid itself: it is sent although the generator is unknown and nothing supplies."""
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("sensor.gen_status", "unavailable")
    hass.states.async_set("switch.l1", "on")
    calls = _mobile(hass)
    coordinator = await setup(hass, entry([grid(), gen(), tier(("grid", "gen")), load()], options=MOBILE))
    await advance(hass, freezer, 11)
    assert _messages(calls) == []
    hass.states.async_set("sensor.grid_status", "off")
    await advance(hass, freezer, 11)
    assert coordinator.data.supply.state == "undetermined"
    assert _messages(calls) == ["The grid is down."]
    hass.states.async_set("sensor.grid_status", "connected")
    await advance(hass, freezer, 11)
    assert _messages(calls) == ["The grid is down.", "The grid is back."]


async def test_generator_started_and_stopped_are_info(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    """The plan starting or stopping a generator is announced; a request by hand is not repeated."""
    hass.states.async_set("sensor.gen_status", "off")
    hass.states.async_set("sensor.soc", 10, {"unit_of_measurement": "%"})
    async_mock_service(hass, "switch", "turn_on")
    async_mock_service(hass, "switch", "turn_off")
    calls = _mobile(hass)
    battery = {
        "kind": "battery",
        "name": "Battery",
        "battery": {"soc_entity": "sensor.soc", "voltage_entity": None, "power_entity": None},
    }
    coordinator = await setup(
        hass, entry([sub("source", "bat", battery), gen(start_soc_below=20, stop_soc_above=80)], options=MOBILE)
    )
    await advance(hass, freezer, 70)
    await advance(hass, freezer, 2)
    assert coordinator.data.generators["gen"].state in ("start_requested", "starting")
    assert _messages(calls) == []  # the command alone is not news: the generator has not connected yet
    hass.states.async_set("sensor.gen_status", "connected")
    await advance(hass, freezer, 11)
    assert coordinator.data.generators["gen"].state == "running"
    assert _messages(calls) == ["The generator Gen started."]


async def test_refused_override_of_a_turned_on_load_alarms(
    hass: HomeAssistant, hass_storage: Storage, freezer: FrozenDateTimeFactory
) -> None:
    """A person turning on a shed load whose override is refused is told it was shed again."""
    hass_storage[STORE_KEY] = {
        "version": 1,
        "minor_version": 1,
        "key": STORE_KEY,
        "data": {
            "shed": ["l1"],
            "snapshots": {
                "l1": {
                    "was_on": True,
                    "state": "on",
                    "attributes": {},
                    "related": {},
                    "taken": "2026-12-10T10:00:00+00:00",
                    "main_restored": False,
                }
            },
        },
    }
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("switch.l1", "off")
    async_mock_service(hass, "switch", "turn_off")
    calls = _mobile(hass)
    await setup(
        hass, entry([grid(), tier(("battery",)), load(name="Water heater", override_allowed=False)], options=MOBILE)
    )
    hass.states.async_set("switch.l1", "on", context=Context(user_id="u1"))
    await advance(hass, freezer, 1.5)
    assert _messages(calls) == [
        "Water heater was turned on by hand but its override was refused (overrides are not allowed for it)."
    ]


async def test_controller_fight_alarms_once(
    hass: HomeAssistant, hass_storage: Storage, freezer: FrozenDateTimeFactory
) -> None:
    """Three automatic reverts in ten minutes are reported as a fight."""
    hass_storage[STORE_KEY] = {
        "version": 1,
        "minor_version": 1,
        "key": STORE_KEY,
        "data": {
            "shed": ["l1"],
            "snapshots": {
                "l1": {
                    "was_on": True,
                    "state": "on",
                    "attributes": {},
                    "related": {},
                    "taken": "2026-12-10T10:00:00+00:00",
                    "main_restored": False,
                }
            },
        },
    }
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("switch.l1", "off")
    calls = _mobile(hass)
    await setup(hass, entry([grid(), tier(("battery",)), load(name="Water heater")], options=MOBILE))
    for _ in range(3):
        hass.states.async_set("switch.l1", "on", context=Context(user_id=None))
        hass.states.async_set("switch.l1", "off", context=Context(user_id=None))
    await advance(hass, freezer, 1.5)
    assert _messages(calls) == ["Another automation keeps turning Water heater back on. Check your automations."]


async def test_notify_failure_does_not_break_the_evaluation(
    hass: HomeAssistant, freezer: FrozenDateTimeFactory
) -> None:
    """A notify service that raises is logged and the coordinator carries on."""
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("switch.l1", "on")
    hass.services.async_register("notify", "mobile", AsyncMock(side_effect=HomeAssistantError("down")))
    coordinator = await setup(hass, entry([grid(), tier(), load()], options=MOBILE))
    hass.states.async_set("sensor.grid_status", "off")
    await advance(hass, freezer, 11)
    hass.states.async_set("sensor.grid_status", "connected")
    await advance(hass, freezer, 11)
    await yield_loop()
    assert coordinator.last_update_success


async def test_alarm_after_a_resolved_followup_is_sent_when_the_window_ends(
    hass: HomeAssistant, freezer: FrozenDateTimeFactory
) -> None:
    """A new alarm inside the window must not stay silent while the phone shows "resolved"."""
    notifier, _ = await _notifier(hass, **MOBILE)
    calls = async_mock_service(hass, "notify", "mobile")
    await notifier.send("overload_shed", "alarm", "overload_shed", {"name": "Water heater"})
    await notifier.resolved("overload_shed")
    await notifier.send("overload_shed", "alarm", "overload_shed", {"name": "Water heater"})
    assert len(calls) == 2
    await notifier.flush()
    assert len(calls) == 2
    freezer.tick(timedelta(hours=1, seconds=1))
    await notifier.flush()
    assert len(calls) == 3
    assert calls[2].data["message"] == "Water heater was shed because the supply limit was exceeded."
    await notifier.flush()
    assert len(calls) == 3
    await notifier.resolved("overload_shed")
    assert len(calls) == 4


async def test_pending_alarm_is_dropped_when_it_clears_before_the_window_ends(
    hass: HomeAssistant, freezer: FrozenDateTimeFactory
) -> None:
    """An alarm that ended again inside the window is neither sent nor followed up."""
    notifier, _ = await _notifier(hass, **MOBILE)
    calls = async_mock_service(hass, "notify", "mobile")
    await notifier.send("overload_shed", "alarm", "overload_shed", {"name": "x"})
    await notifier.resolved("overload_shed")
    await notifier.send("overload_shed", "alarm", "overload_shed", {"name": "x"})
    await notifier.resolved("overload_shed")
    freezer.tick(timedelta(hours=2))
    await notifier.flush()
    assert len(calls) == 2


async def test_unresolved_suppressed_alarm_stays_silent(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    """Without a follow-up the phone still shows the alarm, so a repeat is not queued."""
    notifier, _ = await _notifier(hass, **MOBILE)
    calls = async_mock_service(hass, "notify", "mobile")
    await notifier.send("lockout", "alarm", "lockout", {"name": "x"})
    await notifier.send("lockout", "alarm", "lockout", {"name": "x"})
    freezer.tick(timedelta(hours=2))
    await notifier.flush()
    assert len(calls) == 1


async def test_the_evaluation_sends_the_pending_alarm(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    """The coordinator checks the window on its tick."""
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("switch.l1", "on")
    calls = _mobile(hass)
    coordinator = await setup(hass, entry([grid(), tier(), load()], options=MOBILE))
    await coordinator.notifier.send("lockout", "alarm", "lockout", {"name": "Water heater"})
    await coordinator.notifier.resolved("lockout")
    await coordinator.notifier.send("lockout", "alarm", "lockout", {"name": "Water heater"})
    assert len(calls) == 2
    await advance(hass, freezer, 3601)
    await advance(hass, freezer, 2)
    assert len(calls) == 3


async def test_paired_info_kinds_share_a_tag(hass: HomeAssistant) -> None:
    """Grid lost and back replace each other on the phone, as do a generator's start and stop."""
    notifier, _ = await _notifier(hass, **MOBILE)
    calls = async_mock_service(hass, "notify", "mobile")
    await notifier.send("grid_lost", "info", "grid_lost", {}, tag="grid")
    await notifier.send("grid_back", "info", "grid_back", {}, tag="grid")
    await notifier.send("generator_started", "info", "generator_started", {"name": "Gen"}, tag="generator_gen")
    await notifier.send("generator_stopped", "info", "generator_stopped", {"name": "Gen"}, tag="generator_gen")
    assert [call.data["data"]["tag"] for call in calls] == [
        f"{TAG}_grid",
        f"{TAG}_grid",
        f"{TAG}_generator_gen",
        f"{TAG}_generator_gen",
    ]


async def test_notifications_are_keyed_per_subject(hass: HomeAssistant) -> None:
    """The rate limit, the open alarm and the tag belong to a kind and its subject, not to the kind alone."""
    notifier, _ = await _notifier(hass, **MOBILE)
    calls = async_mock_service(hass, "notify", "mobile")
    await notifier.send("failed_start", "alarm", "failed_start", {"name": "Gen A"}, subject="gen_a")
    await notifier.send("failed_start", "alarm", "failed_start", {"name": "Gen B"}, subject="gen_b")
    await notifier.send("failed_start", "alarm", "failed_start", {"name": "Gen B"}, subject="gen_b")
    assert [call.data["data"]["tag"] for call in calls] == [f"{TAG}_failed_start_gen_a", f"{TAG}_failed_start_gen_b"]
    await notifier.resolved("failed_start", {"name": "Gen A"}, subject="gen_a")
    assert len(calls) == 3
    assert calls[2].data["data"]["tag"] == f"{TAG}_failed_start_gen_a"
    await notifier.resolved("failed_start", {"name": "Gen A"}, subject="gen_a")
    assert len(calls) == 3  # Gen A's follow-up is sent once
    await notifier.resolved("failed_start", {"name": "Gen B"}, subject="gen_b")  # Gen B was still open
    assert len(calls) == 4
    assert calls[3].data["data"]["tag"] == f"{TAG}_failed_start_gen_b"


async def test_two_generators_failing_are_both_notified_and_resolved_separately(
    hass: HomeAssistant, freezer: FrozenDateTimeFactory
) -> None:
    """One generator's alarm does not hide, rate-limit or dismiss the other's."""
    hass.states.async_set("sensor.gen_status", "off")
    hass.states.async_set("sensor.gen2_status", "off")
    async_mock_service(hass, "switch", "turn_on")
    async_mock_service(hass, "switch", "turn_off")
    calls = _mobile(hass)
    second = source(
        "generator",
        "gen2",
        "Gen2",
        evidence=[{"entity_id": "sensor.gen2_status", "role": "status"}],
        generator={
            "starting": None,
            "output_entity": "switch.gen2_out",
            "min_run_s": 0,
            "cooldown_s": 0,
            "fail_start_s": 5,
        },
    )
    coordinator = await setup(hass, entry([gen(fail_start_s=5), second], options=MOBILE))
    await coordinator.async_generator_request("gen", "start", "admin", None)
    await coordinator.async_generator_request("gen2", "start", "admin", None)
    for _ in range(4):
        await advance(hass, freezer, 3)
    assert sorted(_messages(calls)) == [
        "The generator Gen did not start in time. Check it, then clear the failed start.",
        "The generator Gen2 did not start in time. Check it, then clear the failed start.",
    ]
    await hass.services.async_call(DOMAIN, "clear_failed_start", {"device_id": device_id(hass, "gen")}, blocking=True)
    await advance(hass, freezer, 1.5)
    assert _messages(calls)[2:] == ["The generator Gen is no longer in a failed state."]
    assert calls[2].data["data"]["tag"] == f"{TAG}_failed_start_gen"
    await hass.services.async_call(DOMAIN, "clear_failed_start", {"device_id": device_id(hass, "gen2")}, blocking=True)
    await advance(hass, freezer, 1.5)
    assert _messages(calls)[3:] == ["The generator Gen2 is no longer in a failed state."]


async def test_grid_and_generator_notifications_use_the_shared_tags(
    hass: HomeAssistant, freezer: FrozenDateTimeFactory
) -> None:
    """The conditions pass the shared tags, and a manual start is announced when the output switches."""
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("sensor.gen_status", "off")
    async_mock_service(hass, "switch", "turn_on")
    calls = _mobile(hass)
    coordinator = await setup(hass, entry([grid(), gen(), tier(), load()], options=MOBILE))
    await advance(hass, freezer, 11)
    hass.states.async_set("sensor.grid_status", "off")
    await advance(hass, freezer, 11)
    await coordinator.async_generator_request("gen", "start", "admin", "user-1")
    await advance(hass, freezer, 1.5)
    hass.states.async_set("sensor.gen_status", "connected")
    await advance(hass, freezer, 11)
    assert [call.data["data"]["tag"] for call in calls] == [f"{TAG}_grid", f"{TAG}_generator_gen"]
    assert _messages(calls)[1] == "The generator Gen started."
