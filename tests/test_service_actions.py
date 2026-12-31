"""Tests for the household, generator and admin actions."""

import asyncio
from datetime import timedelta
from typing import Any
from unittest.mock import AsyncMock, patch

from freezegun.api import FrozenDateTimeFactory
import probatio as vol
import pytest
from pytest_homeassistant.common import MockConfigEntry, async_fire_time_changed, async_mock_service

from custom_components.load_shedder.const import DOMAIN
from custom_components.load_shedder.coordinator import LoadShedderCoordinator
from homeassistant.config_entries import ConfigEntryState, ConfigSubentryData
from homeassistant.core import Context, HomeAssistant
from homeassistant.exceptions import ServiceValidationError, Unauthorized
from homeassistant.helpers import area_registry as ar, device_registry as dr, entity_registry as er
from homeassistant.util import dt as dt_util

ENTRY_ID = "01LOADSHEDDER"
STORE_KEY = f"{DOMAIN}.{ENTRY_ID}"

type Storage = dict[str, Any]


@pytest.fixture(autouse=True)
def _enable_all_entities(entity_registry_enabled_by_default: None) -> None:
    """Enable the disabled-by-default entities."""


def _sub(kind: str, sid: str, data: dict[str, Any]) -> ConfigSubentryData:
    return ConfigSubentryData(data=data, subentry_id=sid, subentry_type=kind, title=sid, unique_id=None)


def _grid() -> ConfigSubentryData:
    data = {"kind": "grid", "name": "Grid", "evidence": [{"entity_id": "sensor.grid_status", "role": "status"}]}
    return _sub("source", "grid", data)


def _gen(*, household: bool = False, output: str | None = "switch.gen_out") -> ConfigSubentryData:
    generator = {
        "starting": None,
        "output_entity": output,
        "min_run_s": 0,
        "cooldown_s": 0,
        "household_may_start": household,
    }
    data = {
        "kind": "generator",
        "name": "Gen",
        "evidence": [{"entity_id": "sensor.gen_status", "role": "status"}],
        "generator": generator,
    }
    return _sub("source", "gen", data)


def _tier(allowed: tuple[str, ...] = ("grid",)) -> ConfigSubentryData:
    return _sub("tier", "t1", {"name": "T1", "level": 1, "allowed_sources": list(allowed)})


def _load(load_id: str = "l1", *, order: int = 1, override_allowed: bool = True) -> ConfigSubentryData:
    data = {
        "name": load_id,
        "entity_id": f"switch.{load_id}",
        "tier_id": "t1",
        "order": order,
        "action": {"kind": "turn_off"},
        "power_entity": None,
        "current_entity": None,
        "rated_w": 500,
        "surge_factor": 1,
        "min_on_s": 0,
        "min_off_s": 0,
        "override_allowed": override_allowed,
    }
    return _sub("load", load_id, data)


def _entry(subentries: list[ConfigSubentryData], entry_id: str = ENTRY_ID) -> MockConfigEntry:
    return MockConfigEntry(
        domain=DOMAIN,
        entry_id=entry_id,
        title="Home",
        data={"name": "Home", "monitor_only": False},
        subentries_data=subentries,
    )


async def _setup(hass: HomeAssistant, entry: MockConfigEntry) -> LoadShedderCoordinator:
    for load_id in ("l1", "l2", "l3"):
        hass.states.async_set(f"switch.{load_id}", "on")
    hass.states.async_set("sensor.grid_status", "connected")
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    assert entry.state is ConfigEntryState.LOADED
    return entry.runtime_data.coordinator


async def _yield() -> None:
    for _ in range(100):
        await asyncio.sleep(0)


def _device_id(hass: HomeAssistant, subentry_id: str) -> str:
    device = dr.async_get(hass).async_get_device_by_identifier((DOMAIN, subentry_id), ENTRY_ID)
    assert device is not None
    return device.id


async def _call(
    hass: HomeAssistant,
    action: str,
    data: dict[str, Any] | None = None,
    user_id: str | None = None,
) -> None:
    await hass.services.async_call(DOMAIN, action, data or {}, blocking=True, context=Context(user_id=user_id))


async def _household_user(hass: HomeAssistant) -> Any:
    """Create a plain user; Home Assistant makes the first real user an owner, so an owner comes first."""
    if all(user.system_generated for user in await hass.auth.async_get_users()):
        await hass.auth.async_create_user("Owner", group_ids=["system-admin"])
    return await hass.auth.async_create_user("Household", group_ids=["system-users"])


# --- household actions -----------------------------------------------------------------------------------------------


async def test_override_action_records_user(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    """The caller's user id and the site's first override duration land on the override."""
    freezer.move_to("2026-12-18 12:00:00+00:00")
    coordinator = await _setup(hass, _entry([_grid(), _tier(), _load()]))
    user = await _household_user(hass)
    await _call(hass, "override", {"device_id": _device_id(hass, "l1"), "mode": "keep_on"}, user.id)
    stored = coordinator.runtime.overrides["l1"]
    assert stored["mode"] == "keep_on"
    assert stored["user_id"] == user.id
    first = coordinator.site.site.override_durations_min[0]
    assert stored["until"] == (dt_util.utcnow() + timedelta(minutes=first)).isoformat()
    assert stored["until_supply_changes"] is False


async def test_override_action_accepts_an_entity_target_and_a_duration(hass: HomeAssistant) -> None:
    """An entity of the load resolves to its load; the duration is taken in minutes."""
    coordinator = await _setup(hass, _entry([_grid(), _tier(), _load()]))
    entity_id = er.async_get(hass).async_get_entity_id("select", DOMAIN, f"{ENTRY_ID}_l1_override")
    assert entity_id is not None
    with patch.object(coordinator, "async_set_override", AsyncMock(return_value="granted")) as set_override:
        await _call(hass, "override", {"entity_id": entity_id, "mode": "keep_off", "duration": {"hours": 2}})
    set_override.assert_awaited_once_with("l1", "keep_off", 120, None, until_supply_changes=False)


async def test_override_keep_off_without_duration_lasts_until_cleared(hass: HomeAssistant) -> None:
    """Keep-off with no duration has no end, like the select; keep-on keeps the first configured duration."""
    coordinator = await _setup(hass, _entry([_grid(), _tier(), _load()]))
    await _call(hass, "override", {"device_id": _device_id(hass, "l1"), "mode": "keep_off"})
    stored = coordinator.runtime.overrides["l1"]
    assert stored["mode"] == "keep_off"
    assert stored["until"] is None
    assert stored["until_supply_changes"] is False


async def test_override_too_long_refused_for_non_admin(hass: HomeAssistant, hass_admin_user: Any) -> None:
    """A household user may not exceed the longest configured override; admins and automations may."""
    coordinator = await _setup(hass, _entry([_grid(), _tier(), _load()]))
    user = await _household_user(hass)
    longest = max(coordinator.site.site.override_durations_min)
    too_long = {"device_id": _device_id(hass, "l1"), "mode": "keep_on", "duration": {"minutes": longest + 1}}
    with pytest.raises(ServiceValidationError) as raised:
        await _call(hass, "override", too_long, user.id)
    assert raised.value.translation_key == "duration_too_long"
    assert coordinator.runtime.overrides == {}
    within = {**too_long, "duration": {"minutes": longest}}
    await _call(hass, "override", within, user.id)
    assert "l1" in coordinator.runtime.overrides
    await _call(hass, "override", too_long, hass_admin_user.id)
    await _call(hass, "override", too_long)
    assert coordinator.runtime.overrides["l1"]["user_id"] is None


async def test_pause_too_long_refused_for_non_admin(hass: HomeAssistant, hass_admin_user: Any) -> None:
    """A household user may not pause longer than the longest configured pause; admins and automations may."""
    coordinator = await _setup(hass, _entry([_grid(), _tier(), _load()]))
    user = await _household_user(hass)
    longest = max(coordinator.site.site.pause_durations_min)
    long_call = {"config_entry_id": ENTRY_ID, "duration": {"minutes": longest + 1}}
    with pytest.raises(ServiceValidationError) as raised:
        await _call(hass, "pause", long_call, user.id)
    assert raised.value.translation_key == "duration_too_long"
    assert coordinator.runtime.pause_until is None
    await _call(hass, "pause", {**long_call, "duration": {"minutes": longest}}, user.id)
    assert coordinator.runtime.pause_until is not None
    await _call(hass, "pause", long_call, hass_admin_user.id)
    await _call(hass, "pause", long_call)


async def test_override_action_until_supply_changes(hass: HomeAssistant) -> None:
    """Until-supply-changes passes no duration and sets the flag."""
    coordinator = await _setup(hass, _entry([_grid(), _tier(), _load()]))
    await _call(
        hass, "override", {"device_id": _device_id(hass, "l1"), "mode": "keep_on", "until_supply_changes": True}
    )
    stored = coordinator.runtime.overrides["l1"]
    assert stored["until"] is None
    assert stored["until_supply_changes"] is True


async def test_override_action_refusal_is_translated(hass: HomeAssistant) -> None:
    """A load that forbids overrides is refused with the engine's reason as translation key."""
    coordinator = await _setup(hass, _entry([_grid(), _tier(), _load(override_allowed=False)]))
    with pytest.raises(ServiceValidationError) as raised:
        await _call(hass, "override", {"device_id": _device_id(hass, "l1"), "mode": "keep_on"})
    assert raised.value.translation_domain == DOMAIN
    assert raised.value.translation_key == "refused_not_allowed"
    assert raised.value.translation_placeholders is None
    assert coordinator.runtime.overrides == {}


async def test_clear_override_action(hass: HomeAssistant) -> None:
    """Clearing ends the override of every targeted load."""
    coordinator = await _setup(hass, _entry([_grid(), _tier(), _load()]))
    await _call(hass, "override", {"device_id": _device_id(hass, "l1"), "mode": "keep_off"})
    assert "l1" in coordinator.runtime.overrides
    await _call(hass, "clear_override", {"device_id": _device_id(hass, "l1")})
    assert coordinator.runtime.overrides == {}


async def test_actions_reject_invalid_targets(hass: HomeAssistant) -> None:
    """The site device, a generator device and a foreign entity are not loads."""
    await _setup(hass, _entry([_grid(), _gen(), _tier(), _load()]))
    hass.states.async_set("light.other", "on")
    site_device = dr.async_get(hass).async_get_device_by_identifier((DOMAIN, ENTRY_ID), ENTRY_ID)
    assert site_device is not None
    for target in (
        {"device_id": site_device.id},
        {"device_id": _device_id(hass, "gen")},
        {"entity_id": "light.other"},
    ):
        with pytest.raises(ServiceValidationError) as raised:
            await _call(hass, "override", {**target, "mode": "keep_on"})
        assert raised.value.translation_key == "invalid_target"
    with pytest.raises(ServiceValidationError) as raised:
        await _call(hass, "generator_start", {"device_id": _device_id(hass, "l1")})
    assert raised.value.translation_key == "invalid_target"
    with pytest.raises(vol.Invalid):
        await _call(hass, "override", {"mode": "keep_on"})


async def test_pause_and_resume_actions(hass: HomeAssistant) -> None:
    """Pause sets the end time from the duration; resume clears it; the floor refuses a pause."""
    coordinator = await _setup(hass, _entry([_grid(), _tier(), _load()]))
    await _call(hass, "pause", {"config_entry_id": ENTRY_ID, "duration": {"minutes": 45}})
    assert coordinator.runtime.pause_until is not None
    await _call(hass, "resume", {"config_entry_id": ENTRY_ID})
    assert coordinator.runtime.pause_until is None
    with (
        patch.object(coordinator, "async_set_pause", AsyncMock(return_value="refused_floor")) as set_pause,
        pytest.raises(ServiceValidationError) as raised,
    ):
        await _call(hass, "pause", {"config_entry_id": ENTRY_ID, "duration": {"hours": 1}})
    set_pause.assert_awaited_once_with(60, user_id=None)
    assert raised.value.translation_key == "refused_floor"


async def test_pause_without_duration_is_until_resumed(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    """A pause with no duration lasts until it is resumed, and a household user may ask for it."""
    coordinator = await _setup(hass, _entry([_grid(), _tier(), _load()]))
    user = await _household_user(hass)
    await _call(hass, "pause", {"config_entry_id": ENTRY_ID}, user.id)
    freezer.tick(2)
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=2))
    await _yield()
    assert coordinator.data.paused_open_ended is True
    assert coordinator.data.paused_until is None
    assert coordinator.runtime.pause_until == "open"
    await _call(hass, "resume", {"config_entry_id": ENTRY_ID})
    assert coordinator.runtime.pause_until is None


async def test_site_actions_need_a_loaded_entry(hass: HomeAssistant) -> None:
    """A not-loaded entry gives entry_not_loaded; an unknown one gives invalid_target."""
    await _setup(hass, _entry([_grid(), _tier(), _load()]))
    other = _entry([_grid()], entry_id="01OTHER")
    other.add_to_hass(hass)
    assert other.state is ConfigEntryState.NOT_LOADED
    with pytest.raises(ServiceValidationError) as raised:
        await _call(hass, "resume", {"config_entry_id": "01OTHER"})
    assert raised.value.translation_key == "entry_not_loaded"
    with pytest.raises(ServiceValidationError) as raised:
        await _call(hass, "resume", {"config_entry_id": "missing"})
    assert raised.value.translation_key == "invalid_target"


# --- generator actions -----------------------------------------------------------------------------------------------


async def test_generator_start_refused_for_non_admin(hass: HomeAssistant) -> None:
    """A household user may not start a generator unless the admin allowed it."""
    coordinator = await _setup(hass, _entry([_grid(), _gen(household=False), _tier(), _load()]))
    user = await _household_user(hass)
    with (
        patch.object(coordinator, "async_generator_request", AsyncMock(return_value="accepted")) as request,
        pytest.raises(ServiceValidationError) as raised,
    ):
        await _call(hass, "generator_start", {"device_id": _device_id(hass, "gen")}, user.id)
    assert raised.value.translation_key == "household_start_not_allowed"
    request.assert_not_awaited()


async def test_generator_start_allowed_when_household_may_start(hass: HomeAssistant, hass_admin_user: Any) -> None:
    """With household_may_start a household user asks as household; an admin always asks as admin."""
    coordinator = await _setup(hass, _entry([_grid(), _gen(household=True), _tier(), _load()]))
    user = await _household_user(hass)
    with patch.object(coordinator, "async_generator_request", AsyncMock(return_value="accepted")) as request:
        await _call(hass, "generator_start", {"device_id": _device_id(hass, "gen")}, user.id)
        await _call(hass, "generator_stop", {"device_id": _device_id(hass, "gen")}, hass_admin_user.id)
    assert [call.args for call in request.await_args_list] == [
        ("gen", "start", "household", user.id),
        ("gen", "stop", "admin", hass_admin_user.id),
    ]


async def test_generator_start_allowed_from_automation_context(hass: HomeAssistant) -> None:
    """A call without a user is an automation and is allowed even when the household may not start."""
    coordinator = await _setup(hass, _entry([_grid(), _gen(household=False), _tier(), _load()]))
    with patch.object(coordinator, "async_generator_request", AsyncMock(return_value="accepted")) as request:
        await _call(hass, "generator_start", {"device_id": _device_id(hass, "gen")})
    request.assert_awaited_once_with("gen", "start", "automation", None)


async def test_generator_start_refusal_is_translated(hass: HomeAssistant) -> None:
    """The controller's refusal reason becomes the translation key."""
    coordinator = await _setup(hass, _entry([_grid(), _gen(), _tier(), _load()]))
    with (
        patch.object(coordinator, "async_generator_request", AsyncMock(return_value="refused_rest")),
        pytest.raises(ServiceValidationError) as raised,
    ):
        await _call(hass, "generator_start", {"device_id": _device_id(hass, "gen")})
    assert raised.value.translation_key == "refused_rest"
    assert raised.value.translation_placeholders is None


async def test_generator_without_output_is_refused(hass: HomeAssistant) -> None:
    """A generator that has no output entity cannot be started or stopped by hand."""
    await _setup(hass, _entry([_grid(), _gen(output=None), _tier(), _load()]))
    with pytest.raises(ServiceValidationError) as raised:
        await _call(hass, "generator_start", {"device_id": _device_id(hass, "gen")})
    assert raised.value.translation_key == "refused_no_output"
    assert raised.value.translation_placeholders is None


# --- admin actions ---------------------------------------------------------------------------------------------------


async def test_admin_actions_reject_non_admin(hass: HomeAssistant, hass_admin_user: Any) -> None:
    """Admins and automations may run the admin actions; other users get Unauthorized before anything happens."""
    coordinator = await _setup(hass, _entry([_grid(), _gen(), _tier(), _load()]))
    user = await _household_user(hass)
    load = {"device_id": _device_id(hass, "l1")}
    gen = {"device_id": _device_id(hass, "gen")}
    site = {"config_entry_id": ENTRY_ID}
    cases: list[tuple[str, dict[str, Any], str, tuple[Any, ...]]] = [
        ("clear_lockout", load, "async_clear_lockout", ("l1",)),
        ("clear_failed_start", gen, "async_clear_failed_start", ("gen",)),
        ("set_monitor_only", {**site, "enabled": True}, "async_set_monitor_only", (True,)),
        ("release_all", site, "async_release_all", ()),
        ("cancel_release", site, "async_cancel_release", ()),
    ]
    admin_id = hass_admin_user.id
    for action, data, method, args in cases:
        with patch.object(coordinator, method, AsyncMock()) as mocked:
            with pytest.raises(Unauthorized):
                await _call(hass, action, data, user.id)
            mocked.assert_not_awaited()
            await _call(hass, action, data, hass_admin_user.id)
            await _call(hass, action, data)
            assert [(call.args, call.kwargs) for call in mocked.await_args_list] == [
                (args, {"user_id": admin_id}),
                (args, {"user_id": None}),
            ]


async def test_release_all_staggers(hass: HomeAssistant, hass_storage: Storage, freezer: FrozenDateTimeFactory) -> None:
    """Three shed loads come back one at a time, spaced by the scheduler, never two in one evaluation."""
    snapshot = {
        "was_on": True,
        "state": "on",
        "attributes": {},
        "related": {},
        "taken": "2026-12-10T10:00:00+00:00",
        "main_restored": False,
    }
    hass_storage[STORE_KEY] = {
        "version": 1,
        "minor_version": 1,
        "key": STORE_KEY,
        "data": {"shed": ["l1", "l2", "l3"], "snapshots": dict.fromkeys(("l1", "l2", "l3"), snapshot)},
    }
    turn_on = async_mock_service(hass, "switch", "turn_on")
    entry = _entry([_grid(), _tier(("battery",)), _load("l1"), _load("l2", order=2), _load("l3", order=3)])
    coordinator = await _setup(hass, entry)
    for load_id in ("l1", "l2", "l3"):
        hass.states.async_set(f"switch.{load_id}", "off")
    await _yield()
    assert turn_on == []
    await _call(hass, "release_all", {"config_entry_id": ENTRY_ID})
    seen: list[int] = []
    for _ in range(12):
        freezer.tick(10)
        async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=10))
        await _yield()
        for call in turn_on[len(seen) :]:
            hass.states.async_set(call.data["entity_id"], "on")
        seen.append(len(turn_on))
    assert sorted(call.data["entity_id"] for call in turn_on) == ["switch.l1", "switch.l2", "switch.l3"]
    assert all(later - earlier <= 1 for earlier, later in zip([0, *seen], seen, strict=False))
    assert coordinator.runtime.shed == []


async def test_household_actions_pass_the_caller(hass: HomeAssistant) -> None:
    """Clear override, pause and resume hand the caller's user id to the coordinator."""
    coordinator = await _setup(hass, _entry([_grid(), _tier(), _load()]))
    user = await _household_user(hass)
    with (
        patch.object(coordinator, "async_clear_override", AsyncMock()) as clear,
        patch.object(coordinator, "async_set_pause", AsyncMock(return_value="granted")) as pause,
        patch.object(coordinator, "async_resume", AsyncMock()) as resume,
    ):
        await _call(hass, "clear_override", {"device_id": _device_id(hass, "l1")}, user.id)
        await _call(hass, "pause", {"config_entry_id": ENTRY_ID, "duration": {"minutes": 10}}, user.id)
        await _call(hass, "resume", {"config_entry_id": ENTRY_ID}, user.id)
    clear.assert_awaited_once_with("l1", user_id=user.id)
    pause.assert_awaited_once_with(10, user_id=user.id)
    resume.assert_awaited_once_with(user_id=user.id)


async def test_coordinator_requests_accept_the_caller(hass: HomeAssistant) -> None:
    """Every coordinator request takes the caller's user id."""
    coordinator = await _setup(hass, _entry([_grid(), _gen(), _tier(), _load()]))
    await coordinator.async_clear_override("l1", user_id="u1")
    await coordinator.async_set_pause("until_resumed", user_id="u1")
    await coordinator.async_resume(user_id="u1")
    await coordinator.async_clear_lockout("l1", user_id="u1")
    await coordinator.async_clear_failed_start("gen", user_id="u1")
    await coordinator.async_release_all(user_id="u1")
    await coordinator.async_cancel_release(user_id="u1")
    with patch.object(hass.config_entries, "async_reload", new=AsyncMock(return_value=True)):
        await coordinator.async_set_monitor_only(False, user_id="u1")


async def test_multi_target_calls_apply_to_every_load_and_report_refusals(hass: HomeAssistant) -> None:
    """One refusing load does not stop the others; one error names every refused target."""
    coordinator = await _setup(
        hass,
        _entry([_grid(), _tier(), _load("l1"), _load("l2", order=2, override_allowed=False), _load("l3", order=3)]),
    )
    ids = [_device_id(hass, load_id) for load_id in ("l1", "l2", "l3")]
    with pytest.raises(ServiceValidationError) as raised:
        await _call(hass, "override", {"device_id": ids, "mode": "keep_off"})
    assert raised.value.translation_key == "refused_targets"
    assert raised.value.translation_placeholders == {"targets": "l2 (Overrides are not allowed for this load.)"}
    assert set(coordinator.runtime.overrides) == {"l1", "l3"}
    assert "The others were done" not in str(raised.value)


async def test_every_target_refused_does_not_claim_others_were_done(hass: HomeAssistant) -> None:
    """When several targets are all refused the message lists them and says nothing was done for others."""
    await _setup(
        hass,
        _entry([_grid(), _tier(), _load("l1", override_allowed=False), _load("l2", order=2, override_allowed=False)]),
    )
    ids = [_device_id(hass, load_id) for load_id in ("l1", "l2")]
    with pytest.raises(ServiceValidationError) as raised:
        await _call(hass, "override", {"device_id": ids, "mode": "keep_off"})
    assert raised.value.translation_key == "refused_targets"
    message = str(raised.value)
    assert message.startswith("Some targets were refused: ")
    assert message.count("(Overrides are not allowed for this load.)") == 2
    assert message.endswith("Targets that are not listed were done")
    assert "The others were done" not in message


async def test_duration_and_until_supply_changes_conflict(hass: HomeAssistant) -> None:
    """Giving both a duration and until-supply-changes is rejected."""
    coordinator = await _setup(hass, _entry([_grid(), _tier(), _load()]))
    with pytest.raises(ServiceValidationError) as raised:
        await _call(
            hass,
            "override",
            {
                "device_id": _device_id(hass, "l1"),
                "mode": "keep_on",
                "duration": {"hours": 1},
                "until_supply_changes": True,
            },
        )
    assert raised.value.translation_key == "duration_or_until_supply"
    assert coordinator.runtime.overrides == {}


async def test_area_target_skips_foreign_devices(hass: HomeAssistant) -> None:
    """Devices that came in through an area and are not loads are skipped; named ones are refused."""
    coordinator = await _setup(hass, _entry([_grid(), _gen(), _tier(), _load()]))
    area = ar.async_get(hass).async_create("Kitchen")
    device_registry = dr.async_get(hass)
    device_registry.async_update_device(_device_id(hass, "l1"), area_id=area.id)
    device_registry.async_update_device(_device_id(hass, "gen"), area_id=area.id)
    other = MockConfigEntry(domain="other")
    other.add_to_hass(hass)
    foreign = device_registry.async_get_or_create(config_entry_id=other.entry_id, identifiers={("other", "x")})
    device_registry.async_update_device(foreign.id, area_id=area.id)
    await _call(hass, "override", {"area_id": area.id, "mode": "keep_off"})
    assert set(coordinator.runtime.overrides) == {"l1"}
    with pytest.raises(ServiceValidationError) as raised:
        await _call(hass, "override", {"device_id": foreign.id, "mode": "keep_off"})
    assert raised.value.translation_key == "invalid_target"
    other_area = ar.async_get(hass).async_create("Empty")
    with pytest.raises(ServiceValidationError) as raised:
        await _call(hass, "override", {"area_id": other_area.id, "mode": "keep_off"})
    assert raised.value.translation_key == "invalid_target"
