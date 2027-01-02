"""Tests for the repair issues."""

from dataclasses import replace
from types import SimpleNamespace
from typing import Any

from freezegun.api import FrozenDateTimeFactory
import pytest
from pytest_homeassistant.common import async_mock_service

from custom_components.load_shedder.const import DOMAIN, EVENT_ACTION
from custom_components.load_shedder.repairs import async_create_fix_flow, desired_issues
from custom_components.load_shedder.utils.units import has_unusable_unit
from homeassistant.core import Context, HomeAssistant, State
from homeassistant.helpers import issue_registry as ir
from homeassistant.helpers.http import current_request

from .site_builders import (  # noqa: TID251 - shared test builders
    ENTRY_ID,
    STORE_KEY,
    Storage,
    advance,
    device_id,
    entry,
    gen,
    grid,
    group,
    load,
    record_events,
    setup,
    source,
    tier,
    yield_loop,
)


def _issues(hass: HomeAssistant) -> dict[str, ir.IssueEntry]:
    return {issue_id: issue for (domain, issue_id), issue in ir.async_get(hass).issues.items() if domain == DOMAIN}


def _keys(hass: HomeAssistant) -> set[str]:
    return {issue.translation_key or "" for issue in _issues(hass).values()}


async def _settle(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    """Let the start-up grace run out and one evaluation follow."""
    await advance(hass, freezer, 70)
    await advance(hass, freezer, 2)


def _shed_seed(hass_storage: Storage, extra: dict[str, Any] | None = None) -> None:
    snapshot = {
        "was_on": True,
        "state": "on",
        "attributes": {},
        "related": {},
        "taken": "2026-12-10T10:00:00+00:00",
        "main_restored": False,
    }
    data = {"shed": ["l1"], "snapshots": {"l1": snapshot}} | (extra or {})
    hass_storage[STORE_KEY] = {"version": 1, "minor_version": 1, "key": STORE_KEY, "data": data}


async def test_repair_entity_missing_load_unmanaged(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    """A deleted target entity makes that load unmanaged and raises an issue; the other loads are still evaluated."""
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("switch.l1", "on")
    hass.states.async_set("switch.l2", "on")
    turn_off = async_mock_service(hass, "switch", "turn_off")
    coordinator = await setup(hass, entry([grid(), tier(), load("l1"), load("l2", order=2)]))
    await _settle(hass, freezer)
    assert _keys(hass) == set()
    hass.states.async_remove("switch.l1")
    await advance(hass, freezer, 1.5)
    assert coordinator.data.loads["l1"].state == "unmanaged"
    assert coordinator.data.loads["l2"].state == "on"
    issue = _issues(hass)[f"{ENTRY_ID}_entity_missing_l1"]
    assert issue.translation_key == "entity_missing"
    assert issue.translation_placeholders == {"name": "l1", "entity_id": "switch.l1"}
    assert issue.severity is ir.IssueSeverity.WARNING
    assert (issue.config_entry_id, issue.config_subentry_id) == (ENTRY_ID, "l1")
    assert turn_off == []


async def test_repair_evidence_entity_missing(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    """A source whose evidence entity does not exist raises an issue; its evidence reads as unknown, not connected."""
    hass.states.async_set("switch.l1", "on")
    coordinator = await setup(hass, entry([grid(), tier(), load()]))
    await _settle(hass, freezer)
    issue = _issues(hass)[f"{ENTRY_ID}_evidence_entity_missing_sensor.grid_status"]
    assert issue.translation_key == "evidence_entity_missing"
    assert issue.translation_placeholders == {"name": "Grid", "entity_id": "sensor.grid_status"}
    assert issue.severity is ir.IssueSeverity.WARNING
    assert (issue.config_entry_id, issue.config_subentry_id) == (ENTRY_ID, "grid")
    assert coordinator.data.supply.state != "grid"
    hass.states.async_set("sensor.grid_status", "connected")
    await advance(hass, freezer, 1.5)
    assert _keys(hass) == set()


async def test_repair_cleared_when_fixed(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    """The issue disappears on its own when the entity is back, and on unload."""
    hass.states.async_set("sensor.grid_status", "connected")
    config_entry = entry([grid(), tier(), load()])
    coordinator = await setup(hass, config_entry)
    await _settle(hass, freezer)
    assert _keys(hass) == {"entity_missing"}
    hass.states.async_set("switch.l1", "on")
    await advance(hass, freezer, 1.5)
    assert coordinator.data.loads["l1"].state == "on"
    assert _keys(hass) == set()
    hass.states.async_remove("switch.l1")
    await advance(hass, freezer, 1.5)
    assert _keys(hass) == {"entity_missing"}
    await hass.config_entries.async_unload(config_entry.entry_id)
    assert _keys(hass) == {"entity_missing"}


async def test_ignored_issue_stays_ignored_across_a_reload(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    """The user's "ignore" survives an unload and a reload; nothing is deleted on the way."""
    hass.states.async_set("sensor.grid_status", "connected")
    config_entry = entry([grid(), tier(), load()])
    await setup(hass, config_entry)
    await _settle(hass, freezer)
    issue_id = f"{ENTRY_ID}_entity_missing_l1"
    ir.async_ignore_issue(hass, DOMAIN, issue_id, True)
    assert await hass.config_entries.async_reload(config_entry.entry_id)
    assert _issues(hass)[issue_id].dismissed_version is not None
    await _settle(hass, freezer)
    assert _issues(hass)[issue_id].dismissed_version is not None


async def test_reconciliation_after_the_grace_removes_stale_issues(
    hass: HomeAssistant, freezer: FrozenDateTimeFactory
) -> None:
    """An issue of this entry that is no longer true is removed once, after start-up."""
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("switch.l1", "on")
    config_entry = entry([grid(), tier(), load()])
    await setup(hass, config_entry)
    ir.async_create_issue(
        hass,
        DOMAIN,
        "stale",
        config_entry_id=ENTRY_ID,
        is_fixable=False,
        severity=ir.IssueSeverity.WARNING,
        translation_key="entity_missing",
    )
    assert "stale" in _issues(hass)
    await _settle(hass, freezer)
    assert "stale" not in _issues(hass)


async def test_no_entity_issue_before_the_start_up_grace_is_over(hass: HomeAssistant) -> None:
    """An entity that has not loaded yet right after start-up is not reported."""
    hass.states.async_set("sensor.grid_status", "connected")
    await setup(hass, entry([grid(), tier(), load()]))
    assert _keys(hass) == set()


async def test_repair_tier_missing_load_stays_as_it_is(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    """A load whose tier was deleted is left alone and an issue tells the owner to move it."""
    hass.states.async_set("sensor.grid_status", "off")
    hass.states.async_set("switch.l1", "on")
    turn_off = async_mock_service(hass, "switch", "turn_off")
    coordinator = await setup(hass, entry([grid(), tier(), load(tier_id="gone")]))
    await _settle(hass, freezer)
    assert coordinator.data.loads["l1"].state == "unmanaged"
    assert coordinator.data.loads["l1"].reason.key == "tier_missing"
    assert "tier_missing" in _keys(hass)
    assert turn_off == []
    assert coordinator.runtime.shed == []
    assert hass.states.get("switch.l1").state == "on"  # type: ignore[union-attr]


async def test_repair_source_removed_referenced(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    """A tier that still allows a source that no longer exists is reported."""
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("switch.l1", "on")
    await setup(hass, entry([grid(), tier(("grid", "ghost")), load()]))
    await _settle(hass, freezer)
    issue = _issues(hass)[f"{ENTRY_ID}_source_removed_referenced_t1_ghost"]
    assert issue.translation_placeholders == {"tier": "T1", "source": "ghost"}
    assert issue.severity is ir.IssueSeverity.ERROR


async def test_repair_unit_unusable(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    """A power sensor reporting an unsupported unit is reported, and cleared when it reports watts."""
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("switch.l1", "on")
    hass.states.async_set("sensor.l1_power", "5", {"unit_of_measurement": "BTU/h"})
    await setup(hass, entry([grid(), tier(), load(power_entity="sensor.l1_power")]))
    await _settle(hass, freezer)
    assert _issues(hass)[f"{ENTRY_ID}_unit_unusable_sensor.l1_power"].translation_placeholders == {
        "entity_id": "sensor.l1_power",
        "unit": "BTU/h",
    }
    hass.states.async_set("sensor.l1_power", "5", {"unit_of_measurement": "W"})
    await advance(hass, freezer, 1.5)
    assert _keys(hass) == set()


async def test_repair_flags_limit_sensor_unit(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    """A battery's inverter limit sensor in an unsupported unit is reported like any other power sensor."""
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("switch.l1", "on")
    hass.states.async_set("sensor.lim", "5", {"unit_of_measurement": "A"})
    data = {"soc_entity": "sensor.soc", "inverter_limit_entity": "sensor.lim"}
    await setup(hass, entry([grid(), source("battery", "bat1", "Battery", battery=data), tier(), load()]))
    await _settle(hass, freezer)
    assert _issues(hass)[f"{ENTRY_ID}_unit_unusable_sensor.lim"].translation_placeholders == {
        "entity_id": "sensor.lim",
        "unit": "A",
    }


@pytest.mark.parametrize(
    ("state", "kinds", "unusable"),
    [
        (State("sensor.a", "5", {"unit_of_measurement": "W"}), ("power",), False),
        (State("sensor.a", "5", {"unit_of_measurement": "BTU/h"}), ("power",), True),
        (State("sensor.a", "5", {"unit_of_measurement": "A"}), ("power", "current"), False),
        (State("sensor.a", "5", {}), ("power",), True),
        (State("sensor.a", "unavailable", {"unit_of_measurement": "BTU/h"}), ("power",), False),
        (None, ("power",), False),
    ],
)
def test_unusable_unit_detection(state: State | None, kinds: tuple[str, ...], unusable: bool) -> None:
    """Only a number with a unit the readers reject counts; a missing reading is another problem."""
    assert has_unusable_unit(state, *kinds) is unusable


async def test_repair_evidence_conflict(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    """A conflicting shared input raises a warning naming the group."""
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("switch.l1", "on")
    coordinator = await setup(hass, entry([grid(), tier(), load()]))
    await _settle(hass, freezer)
    snapshot = replace(coordinator.data, conflict_groups=["g1"])
    issues = desired_issues(
        ENTRY_ID, coordinator.site, snapshot, hass.states.get, fights=set(), house_seen=True, grace_over=True
    )
    issue = issues[f"{ENTRY_ID}_evidence_conflict_g1"]
    assert issue.translation_key == "evidence_conflict"
    assert issue.placeholders == {"name": "g1"}


async def test_repair_house_load_unavailable(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    """A house load sensor that never reports while a cap depends on it is reported, then cleared."""
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("switch.l1", "on")
    options = {"house_load": {"mode": "measured", "entity_id": "sensor.house"}}
    grid_spec = grid(cap={"max_power_w": 1000, "max_current_a": None})
    await setup(hass, entry([grid_spec, tier(), load()], options=options))
    await _settle(hass, freezer)
    assert f"{ENTRY_ID}_house_load_unavailable" in _issues(hass)
    hass.states.async_set("sensor.house", "300", {"unit_of_measurement": "W"})
    await advance(hass, freezer, 1.5)
    assert "house_load_unavailable" not in _keys(hass)


async def test_repair_lockout_and_its_fix_flow(
    hass: HomeAssistant, hass_storage: Storage, freezer: FrozenDateTimeFactory
) -> None:
    """A locked-out load has an issue whose fix flow clears the lockout."""
    _shed_seed(hass_storage, {"lockouts": {"restored": {}, "counts": {}, "locked": ["l1"]}})
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("switch.l1", "off")
    coordinator = await setup(hass, entry([grid(), tier(("battery",)), load(name="Water heater")]))
    await advance(hass, freezer, 1.5)
    issue = _issues(hass)[f"{ENTRY_ID}_lockout_l1"]
    assert issue.is_fixable is True
    assert issue.translation_placeholders == {"name": "Water heater"}
    flow = await async_create_fix_flow(hass, issue.issue_id, issue.data)
    flow.hass = hass
    form = await flow.async_step_init()
    assert form["type"] == "form"
    assert form["step_id"] == "confirm"
    done = await flow.async_step_confirm({})
    assert done["type"] == "create_entry"
    await advance(hass, freezer, 1.5)
    assert not coordinator.engine.is_locked("l1")
    assert "lockout" not in _keys(hass)


async def test_repair_failed_start_cleared_by_the_admin_action(
    hass: HomeAssistant, freezer: FrozenDateTimeFactory
) -> None:
    """A failed generator start is an error issue until an administrator clears it."""
    hass.states.async_set("sensor.gen_status", "off")
    async_mock_service(hass, "switch", "turn_on")
    async_mock_service(hass, "switch", "turn_off")
    coordinator = await setup(hass, entry([gen(fail_start_s=5)]))
    await coordinator.async_generator_request("gen", "start", "admin", None)
    for _ in range(4):
        await advance(hass, freezer, 3)
    issue = _issues(hass)[f"{ENTRY_ID}_failed_start_gen"]
    assert issue.severity is ir.IssueSeverity.ERROR
    assert issue.is_fixable is True
    assert issue.translation_placeholders == {"name": "Gen"}
    await hass.services.async_call(DOMAIN, "clear_failed_start", {"device_id": device_id(hass, "gen")}, blocking=True)
    await advance(hass, freezer, 1.5)
    assert "failed_start" not in _keys(hass)


async def test_repair_failed_start_fix_flow_clears_the_latch(
    hass: HomeAssistant, freezer: FrozenDateTimeFactory
) -> None:
    """The fix flow of a failed start does what the admin action does."""
    hass.states.async_set("sensor.gen_status", "off")
    async_mock_service(hass, "switch", "turn_on")
    async_mock_service(hass, "switch", "turn_off")
    coordinator = await setup(hass, entry([gen(fail_start_s=5)]))
    await coordinator.async_generator_request("gen", "start", "admin", None)
    for _ in range(4):
        await advance(hass, freezer, 3)
    issue = _issues(hass)[f"{ENTRY_ID}_failed_start_gen"]
    flow = await async_create_fix_flow(hass, issue.issue_id, issue.data)
    flow.hass = hass
    await flow.async_step_confirm({})
    await advance(hass, freezer, 1.5)
    assert coordinator.data.generators["gen"].alarm is None
    assert "failed_start" not in _keys(hass)


async def test_repair_fix_flow_of_an_unfixable_issue_is_a_confirmation(hass: HomeAssistant) -> None:
    """Issues without a clear action fall back to the plain confirmation."""
    flow = await async_create_fix_flow(hass, "x", None)
    assert type(flow).__name__ == "ConfirmRepairFlow"


async def test_repair_controller_fight(
    hass: HomeAssistant, hass_storage: Storage, freezer: FrozenDateTimeFactory
) -> None:
    """Repeated reverts by another automation are reported with the load's name."""
    _shed_seed(hass_storage)
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("switch.l1", "off")
    coordinator = await setup(hass, entry([grid(), tier(("battery",)), load(name="Water heater")]))
    for _ in range(3):
        hass.states.async_set("switch.l1", "on", context=Context(user_id=None))
        hass.states.async_set("switch.l1", "off", context=Context(user_id=None))
    await advance(hass, freezer, 1.5)
    assert coordinator.fights == {"l1"}
    issue = _issues(hass)[f"{ENTRY_ID}_controller_fight_l1"]
    assert issue.translation_placeholders == {"name": "Water heater"}
    coordinator.fights.clear()
    await advance(hass, freezer, 11)
    await advance(hass, freezer, 2)
    assert "controller_fight" not in _keys(hass)
    await yield_loop()


async def test_fix_flow_clears_as_the_user_who_confirmed(
    hass: HomeAssistant, hass_storage: Storage, freezer: FrozenDateTimeFactory
) -> None:
    """The person confirming the fix is named on the lockout-cleared event."""
    _shed_seed(hass_storage, {"lockouts": {"restored": {}, "counts": {}, "locked": ["l1"]}})
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("switch.l1", "off")
    events = record_events(hass, EVENT_ACTION)
    await setup(hass, entry([grid(), tier(("battery",)), load()]))
    await advance(hass, freezer, 1.5)
    issue = _issues(hass)[f"{ENTRY_ID}_lockout_l1"]
    flow = await async_create_fix_flow(hass, issue.issue_id, issue.data)
    flow.hass = hass
    token = current_request.set({"hass_user": SimpleNamespace(id="admin-1")})  # type: ignore[arg-type]
    try:
        await flow.async_step_confirm({})
    finally:
        current_request.reset(token)
    cleared = next(event for event in events if event.data["kind"] == "lockout_cleared")
    assert cleared.context.user_id == "admin-1"


async def test_fix_flow_without_a_request_clears_without_a_user(
    hass: HomeAssistant, hass_storage: Storage, freezer: FrozenDateTimeFactory
) -> None:
    """Outside an HTTP request there is no user to name."""
    _shed_seed(hass_storage, {"lockouts": {"restored": {}, "counts": {}, "locked": ["l1"]}})
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("switch.l1", "off")
    events = record_events(hass, EVENT_ACTION)
    await setup(hass, entry([grid(), tier(("battery",)), load()]))
    await advance(hass, freezer, 1.5)
    issue = _issues(hass)[f"{ENTRY_ID}_lockout_l1"]
    flow = await async_create_fix_flow(hass, issue.issue_id, issue.data)
    flow.hass = hass
    await flow.async_step_confirm({})
    cleared = next(event for event in events if event.data["kind"] == "lockout_cleared")
    assert cleared.context.user_id is None


async def test_unmanaged_load_does_not_stop_the_others_from_being_shed(
    hass: HomeAssistant, freezer: FrozenDateTimeFactory
) -> None:
    """Review focus 3: with l1's entity gone, l2 is still shed when its tier must shed."""
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("switch.l1", "on")
    hass.states.async_set("switch.l2", "on")
    turn_off = async_mock_service(hass, "switch", "turn_off")
    coordinator = await setup(hass, entry([grid(), tier(("battery",)), load("l1"), load("l2", order=2)]))
    hass.states.async_remove("switch.l1")
    await _settle(hass, freezer)
    assert coordinator.data.loads["l1"].state == "unmanaged"
    assert coordinator.data.loads["l2"].state == "shed"
    # the mocked service leaves l2 on: it is commanded once, then not again within the minute; l1 is never touched
    assert [call.data["entity_id"] for call in turn_off] == ["switch.l2"]


async def test_repair_group_evidence_entity_missing(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    """A missing input-present or position entity of an input group raises an issue scoped to the group."""
    hass.states.async_set("sensor.grid_status", "connected")
    feed = group(
        "feed",
        ("grid",),
        "binary_sensor.feed_present",
        position={"entity_id": "sensor.feed_position", "role": "position"},
    )
    await setup(hass, entry([grid(), feed, tier(), load()]))
    await _settle(hass, freezer)
    issues = {
        issue.translation_placeholders["entity_id"]: issue
        for issue in _issues(hass).values()
        if issue.translation_key == "evidence_entity_missing"
    }
    assert set(issues) == {"binary_sensor.feed_present", "sensor.feed_position"}
    for issue in issues.values():
        assert issue.translation_placeholders["name"] == "feed"
        assert issue.config_subentry_id == "feed"


async def test_repair_load_not_responding_raised_and_cleared_by_a_state_event(
    hass: HomeAssistant, freezer: FrozenDateTimeFactory
) -> None:
    """A load that ignores three shed commands raises an issue scoped to it; a new state event clears it."""
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("switch.l1", "on")
    turn_off = async_mock_service(hass, "switch", "turn_off")
    await setup(hass, entry([grid(), tier(("battery",)), load(name="Water heater")]))
    await _settle(hass, freezer)
    assert len(turn_off) == 1
    for _ in range(4):
        await advance(hass, freezer, 60)
    assert len(turn_off) == 3  # commanded at most once a minute, never after the third attempt
    assert "load_not_responding" in _keys(hass)
    issue = _issues(hass)[f"{ENTRY_ID}_load_not_responding_l1"]
    assert issue.translation_placeholders == {"name": "Water heater"}
    assert issue.is_fixable is False
    assert issue.severity is ir.IssueSeverity.WARNING
    assert (issue.config_entry_id, issue.config_subentry_id) == (ENTRY_ID, "l1")
    await advance(hass, freezer, 600)
    assert len(turn_off) == 3
    hass.states.async_set("switch.l1", "unavailable")  # the state value changes: a new episode
    hass.states.async_set("switch.l1", "on")
    await advance(hass, freezer, 1.5)
    assert "load_not_responding" not in _keys(hass)
    assert len(turn_off) == 4


def test_every_issue_has_a_translation() -> None:
    """Each key the integration raises has a title and description in the source translations."""
    import json  # noqa: PLC0415
    from pathlib import Path  # noqa: PLC0415

    strings = json.loads(Path("custom_components/load_shedder/translations/en.json").read_text())
    for key in (
        "source_removed_referenced",
        "tier_missing",
        "entity_missing",
        "unit_unusable",
        "evidence_conflict",
        "lockout",
        "failed_start",
        "failed_run",
        "failed_stop",
        "load_not_responding",
        "controller_fight",
        "house_load_unavailable",
    ):
        issue = strings["issues"][key]
        assert issue["title"]
        assert issue.get("description") or issue["fix_flow"]["step"]["confirm"]["description"]


async def test_record_events_fills_the_list_without_yielding_to_an_executor(hass: HomeAssistant) -> None:
    """A plain list.append listener runs in an executor thread; a late append made the lockout test flaky."""
    events = record_events(hass, EVENT_ACTION)
    hass.bus.async_fire(EVENT_ACTION, {"n": 1})
    assert [event.data for event in events] == [{"n": 1}]


async def test_load_that_answered_and_was_turned_back_on_is_shed_again_at_once(
    hass: HomeAssistant, freezer: FrozenDateTimeFactory
) -> None:
    """Reaching the target is an answer: a later turn-on is a new episode, not a retry inside the minute."""
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("switch.l1", "on")
    turn_off = async_mock_service(hass, "switch", "turn_off")
    await setup(hass, entry([grid(), tier(("battery",)), load()]))
    await _settle(hass, freezer)
    assert len(turn_off) == 1
    hass.states.async_set("switch.l1", "off")
    hass.states.async_set("switch.l1", "on", context=Context(user_id=None))
    await advance(hass, freezer, 1.5)
    assert len(turn_off) == 2


async def test_attribute_only_updates_do_not_reset_the_not_responding_counter(
    hass: HomeAssistant, freezer: FrozenDateTimeFactory
) -> None:
    """A stuck plug that reports watts every 5 s still reaches three attempts and is flagged."""
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("switch.l1", "on", {"watts": 0})
    turn_off = async_mock_service(hass, "switch", "turn_off")
    await setup(hass, entry([grid(), tier(("battery",)), load()]))
    await _settle(hass, freezer)
    for step in range(1, 61):  # five minutes of attribute-only updates
        hass.states.async_set("switch.l1", "on", {"watts": step})
        await advance(hass, freezer, 5)
    assert len(turn_off) == 3
    assert "load_not_responding" in _keys(hass)


async def test_own_off_then_quick_foreign_on_is_shed_again_without_the_hold(
    hass: HomeAssistant, freezer: FrozenDateTimeFactory
) -> None:
    """Our own state event that reached the target forgets the command run, so a foreign turn-on is a new episode."""
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("switch.l1", "on")
    turn_off = async_mock_service(hass, "switch", "turn_off")
    await setup(hass, entry([grid(), tier(("battery",)), load()]))
    await _settle(hass, freezer)
    assert len(turn_off) == 1
    hass.states.async_set("switch.l1", "off", context=turn_off[0].context)
    hass.states.async_set("switch.l1", "on", context=Context(user_id=None))
    await advance(hass, freezer, 1.5)
    assert len(turn_off) == 2
