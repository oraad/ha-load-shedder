"""Tests for the read-only household status serializer."""

from collections.abc import Iterator
from dataclasses import replace
from datetime import timedelta
import json
from typing import Any

from freezegun.api import FrozenDateTimeFactory
import pytest
from pytest_homeassistant.common import async_mock_service

from custom_components.load_shedder.coordinator.engine_types import ActiveHeadroom, BatteryLimit, PlannedAction
from custom_components.load_shedder.coordinator.reasons import Reason, StatusReason
from custom_components.load_shedder.coordinator.supply import SupplyState
from custom_components.load_shedder.utils.status_feed import build_status
from homeassistant.core import HomeAssistant
from homeassistant.util import dt as dt_util

from .site_builders import ENTRY_ID, advance, capped_grid, entry, gen, load, setup, source, tier, tier_at  # noqa: TID251 - shared test builders

FORBIDDEN = (
    "max_current_a",
    "max_power_w",
    "notify",
    "shed_below",
    "restore_above",
    "nominal_v",
    "entity_id",
    "switch.l1",
    "switch.l2",
    "sensor.grid_status",
    "sensor.grid_w",
    "sensor.gen_status",
    "switch.gen_out",
    "allowed_sources",
)


@pytest.fixture(autouse=True)
def _enable_all_entities(entity_registry_enabled_by_default: None) -> None:
    """Enable the disabled-by-default entities."""


def _flatten(value: Any) -> Iterator[str]:
    """Yield every key and every scalar of a nested payload as text."""
    if isinstance(value, dict):
        for key, item in value.items():
            yield str(key)
            yield from _flatten(item)
    elif isinstance(value, list):
        for item in value:
            yield from _flatten(item)
    else:
        yield str(value)


async def _two_tier_site(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> Any:
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("sensor.gen_status", "off")
    hass.states.async_set("sensor.grid_w", 1200, {"unit_of_measurement": "W"})
    hass.states.async_set("switch.l1", "on")
    hass.states.async_set("switch.l2", "on")
    async_mock_service(hass, "switch", "turn_off")
    coordinator = await setup(
        hass,
        entry(
            [
                capped_grid(),
                gen(household_may_start=True),
                tier_at("t1", 1, ("grid",), name="Essentials"),
                tier_at("t2", 2, ("grid",), name="Comfort"),
                load("l1", name="Fridge", order=1, tier_id="t1"),
                load("l2", name="Water heater", order=2, tier_id="t2"),
            ]
        ),
    )
    hass.states.async_set("sensor.grid_w", 1300, {"unit_of_measurement": "W"})
    await advance(hass, freezer, 1.5)
    return coordinator


async def test_build_status_contains_loads_and_recent(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    """Two loads in two tiers and one decision show up with level, reason text and a rendered decision."""
    await _two_tier_site(hass, freezer)
    config_entry = hass.config_entries.async_get_entry(ENTRY_ID)
    assert config_entry is not None

    status = build_status(hass, config_entry)

    assert status["entry_id"] == ENTRY_ID
    assert status["name"] == "Home"
    assert status["monitor_only"] is False
    assert status["supply"]["state"] == "grid"
    assert status["supply"]["source"] == "grid"
    assert status["paused_until"] is None
    assert status["battery_runtime_h"] is None
    loads = {item["id"]: item for item in status["loads"]}
    assert set(loads) == {"l1", "l2"}
    assert (loads["l1"]["tier"], loads["l1"]["tier_level"]) == ("Essentials", 1)
    assert (loads["l2"]["tier"], loads["l2"]["tier_level"]) == ("Comfort", 2)
    shed = [item for item in loads.values() if item["state"] == "shed"]
    assert len(shed) == 1
    assert shed[0]["reason_text"] == "the supply limit was exceeded"
    assert all(item["reason_text"] for item in loads.values() if item["state"] != "on")
    assert loads["l1"]["override_allowed"] is True
    assert all(item["turn_on_requested"] is False for item in loads.values())
    assert status["generators"] == [
        {"id": "gen", "name": "Gen", "state": status["generators"][0]["state"], "household_may_start": True}
    ]
    assert len(status["recent"]) == 1
    assert status["recent"][0]["text"] == f"{shed[0]['name']}: shed: the supply limit was exceeded"
    assert status["recent"][0]["time"].startswith("20")


async def test_status_payload_has_no_configuration(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    """The feed is the non-admin boundary: no limit, notify target, band, voltage or input entity id leaks."""
    await _two_tier_site(hass, freezer)
    config_entry = hass.config_entries.async_get_entry(ENTRY_ID)
    assert config_entry is not None

    flat = list(_flatten(build_status(hass, config_entry)))
    text = json.dumps(flat)

    for forbidden in FORBIDDEN:
        assert all(forbidden not in item for item in flat), f"{forbidden} leaked: {text}"


async def _status_of(hass: HomeAssistant, subentries: list[Any]) -> tuple[Any, dict[str, Any]]:
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("switch.l1", "on")
    hass.states.async_set("switch.l2", "on")
    coordinator = await setup(hass, entry(subentries))
    config_entry = hass.config_entries.async_get_entry(ENTRY_ID)
    assert config_entry is not None
    return coordinator, build_status(hass, config_entry)


async def test_feed_lists_tiers_with_band_text(hass: HomeAssistant) -> None:
    """A tier with a battery band says it in words, with its loads and its state."""
    battery = source("battery", "pack", "Battery", battery={"soc_entity": "sensor.soc", "voltage_entity": None})
    _, status = await _status_of(
        hass,
        [
            capped_grid(),
            battery,
            tier_at(
                "t1", 1, ("grid", "pack"), name="Comfort", shed_below=40, restore_above=60, band_applies_on=["pack"]
            ),
            load(),
        ],
    )

    [item] = status["tiers"]
    assert item["band_text"] == "Off below 40 % battery · back on above 60 %"
    assert (item["state"], item["enabled"], item["load_ids"]) == ("on", True, ["l1"])
    assert (item["id"], item["name"], item["level"]) == ("t1", "Comfort", 1)
    assert item["reason_text"] == ""
    assert item["eta"] is None


async def test_feed_band_text_uses_volts_without_a_soc_entity(hass: HomeAssistant) -> None:
    """Without a charge sensor the band is in volts."""
    battery = source("battery", "pack", "Battery", battery={"soc_entity": None, "voltage_entity": "sensor.bv"})
    _, status = await _status_of(
        hass,
        [
            capped_grid(),
            battery,
            tier_at("t1", 1, ("grid", "pack"), shed_below=48, restore_above=52, band_applies_on=["pack"]),
            load(),
        ],
    )

    assert status["tiers"][0]["band_text"] == "Off below 48 V battery · back on above 52 V"


async def test_feed_band_text_needs_both_levels(hass: HomeAssistant) -> None:
    """The engine applies a band only when both levels are set, so one level alone says nothing about a band."""
    battery = source("battery", "pack", "Battery", battery={"soc_entity": "sensor.soc", "voltage_entity": None})
    _, status = await _status_of(
        hass,
        [
            capped_grid(),
            battery,
            tier_at("t1", 1, ("grid", "pack"), shed_below=40, band_applies_on=["pack"]),
            load(),
        ],
    )

    assert status["tiers"][0]["band_text"] == ""


async def test_feed_band_text_only_where_a_battery_is_named(hass: HomeAssistant) -> None:
    """A band that applies only on the grid has no battery to wait for: the allowed sources are said instead."""
    battery = source("battery", "pack", "Battery", battery={"soc_entity": "sensor.soc", "voltage_entity": None})
    _, status = await _status_of(
        hass,
        [
            capped_grid(),
            battery,
            tier_at("t1", 1, ("grid",), shed_below=40, restore_above=60, band_applies_on=["grid"]),
            load(),
        ],
    )

    assert status["tiers"][0]["band_text"] == "Only on Grid"


async def test_feed_tier_allowed_sources_text(hass: HomeAssistant) -> None:
    """With no band, a tier that allows only some sources names them."""
    _, status = await _status_of(hass, [capped_grid(), gen(), tier_at("t1", 1, ("grid",)), load()])

    assert status["tiers"][0]["band_text"] == "Only on Grid"


async def test_feed_tier_allowed_everywhere_has_no_text(hass: HomeAssistant) -> None:
    """A tier allowed on every source has nothing to say."""
    _, status = await _status_of(hass, [capped_grid(), gen(), tier_at("t1", 1, ("grid", "gen")), load()])

    assert status["tiers"][0]["band_text"] == ""


async def test_feed_tier_switched_off_and_held_off(hass: HomeAssistant) -> None:
    """A tier the policy holds off carries its reason; once its switch is off the household owns it, with no reason."""
    coordinator, status = await _status_of(hass, [capped_grid(), gen(), tier_at("t1", 1, ("gen",)), load()])
    assert status["tiers"][0]["reason_text"]
    await coordinator.async_set_tier_enabled("t1", False, user_id=None)
    config_entry = hass.config_entries.async_get_entry(ENTRY_ID)
    assert config_entry is not None

    [item] = build_status(hass, config_entry)["tiers"]

    assert (item["state"], item["enabled"]) == ("overload_only", False)
    assert item["reason_text"] == ""


async def test_feed_tier_eta_is_the_earliest_of_its_loads(hass: HomeAssistant) -> None:
    """The eta of a tier is the earliest eta among its loads."""
    coordinator, _ = await _status_of(
        hass, [capped_grid(), tier_at("t1", 1, ("grid",)), load("l1"), load("l2", order=2)]
    )
    early, late = dt_util.utcnow() + timedelta(minutes=5), dt_util.utcnow() + timedelta(minutes=9)
    loads = coordinator.data.loads
    coordinator.data = replace(
        coordinator.data,
        loads={
            "l1": replace(loads["l1"], reason=StatusReason(Reason.MIN_OFF, {}, late)),
            "l2": replace(loads["l2"], reason=StatusReason(Reason.MIN_OFF, {}, early)),
        },
    )
    config_entry = hass.config_entries.async_get_entry(ENTRY_ID)
    assert config_entry is not None

    assert build_status(hass, config_entry)["tiers"][0]["eta"] == early.isoformat()


async def test_feed_limit_pct(hass: HomeAssistant) -> None:
    """The load on the limiting source is a whole percent of its cap."""
    coordinator, _ = await _status_of(hass, [capped_grid(), tier_at("t1", 1, ("grid",)), load()])
    coordinator.data = replace(coordinator.data, active_headroom=ActiveHeadroom("grid", 240, 1, 2000, target_w=2000))
    config_entry = hass.config_entries.async_get_entry(ENTRY_ID)
    assert config_entry is not None

    assert build_status(hass, config_entry)["limit_pct"] == 88


async def test_feed_limit_pct_is_measured_in_the_binding_unit(hass: HomeAssistant) -> None:
    """Used is the target less the room in the unit that binds, so both panels show the same percent."""
    coordinator, _ = await _status_of(hass, [capped_grid(), tier_at("t1", 1, ("grid",)), load()])
    config_entry = hass.config_entries.async_get_entry(ENTRY_ID)
    assert config_entry is not None
    watts = ActiveHeadroom("grid", 1000, 4.0, 2300, 2000, 2070, "breaker", "w", 10, 90)
    coordinator.data = replace(coordinator.data, active_headroom=watts)
    assert build_status(hass, config_entry)["limit_pct"] == 47  # (2070 - 1000) / 2300
    amps = ActiveHeadroom("grid", 1000, 1.8, 2300, 9, 2070, "breaker", "a", 10, 90)
    coordinator.data = replace(coordinator.data, active_headroom=amps)
    assert build_status(hass, config_entry)["limit_pct"] == 72  # (9 - 1.8) / 10


async def test_feed_rounds_half_up_like_the_admin_card(hass: HomeAssistant) -> None:
    """62.5 % reads 63, not the 62 Python's round() gives, for the percent and for the mark."""
    coordinator, _ = await _status_of(hass, [capped_grid(), tier_at("t1", 1, ("grid",)), load()])
    config_entry = hass.config_entries.async_get_entry(ENTRY_ID)
    assert config_entry is not None
    half = ActiveHeadroom("grid", 1000, 2.75, 2300, 9, 2070, "breaker", "a", 10, 62.5)
    coordinator.data = replace(coordinator.data, active_headroom=half)
    status = build_status(hass, config_entry)
    assert (status["limit_pct"], status["limit_mark_pct"]) == (63, 63)  # 6.25 A of 10 A; target 62.5 %


async def test_feed_limit_pct_over_cap_is_not_negative(hass: HomeAssistant) -> None:
    """Over the cap reads above 100, and a negative load never goes below 0."""
    coordinator, _ = await _status_of(hass, [capped_grid(), tier_at("t1", 1, ("grid",)), load()])
    config_entry = hass.config_entries.async_get_entry(ENTRY_ID)
    assert config_entry is not None
    coordinator.data = replace(
        coordinator.data, active_headroom=ActiveHeadroom("grid", -200, None, 2000, target_w=2000)
    )
    assert build_status(hass, config_entry)["limit_pct"] == 110
    coordinator.data = replace(
        coordinator.data, active_headroom=ActiveHeadroom("grid", 2500, None, 2000, target_w=2000)
    )
    assert build_status(hass, config_entry)["limit_pct"] == 0


@pytest.mark.parametrize(
    "headroom",
    [
        None,
        ActiveHeadroom("grid", 100, None, None),
        ActiveHeadroom("grid", 100, None, 0),
        ActiveHeadroom("grid", None, 1, 2000),
    ],
)
async def test_feed_limit_pct_unknown(hass: HomeAssistant, headroom: ActiveHeadroom | None) -> None:
    """No active limit, no cap or no room reads null."""
    coordinator, _ = await _status_of(hass, [capped_grid(), tier_at("t1", 1, ("grid",)), load()])
    coordinator.data = replace(coordinator.data, active_headroom=headroom)
    config_entry = hass.config_entries.async_get_entry(ENTRY_ID)
    assert config_entry is not None

    assert build_status(hass, config_entry)["limit_pct"] is None


async def test_feed_open_pause(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    """A pause until resumed has no end time and says so."""
    coordinator, _ = await _status_of(hass, [capped_grid(), tier_at("t1", 1, ("grid",)), load()])
    assert await coordinator.async_set_pause("until_resumed") == "granted"
    await advance(hass, freezer, 1.5)
    config_entry = hass.config_entries.async_get_entry(ENTRY_ID)
    assert config_entry is not None

    status = build_status(hass, config_entry)

    assert status["pause_open_ended"] is True
    assert status["paused_until"] is None


async def test_feed_recent_shows_tier_switch_and_site_reset(hass: HomeAssistant) -> None:
    """A tier switch and a battery-floor reset are named by the tier and by the site."""
    coordinator, _ = await _status_of(hass, [capped_grid(), tier_at("t1", 1, ("grid",), name="Comfort"), load()])
    await coordinator.async_set_tier_enabled("t1", False, user_id=None)
    coordinator.engine._record("floor_reset", "site", Reason.BATTERY_FLOOR, dt_util.utcnow())  # noqa: SLF001
    config_entry = hass.config_entries.async_get_entry(ENTRY_ID)
    assert config_entry is not None

    texts = [item["text"] for item in build_status(hass, config_entry)["recent"]]

    assert "Comfort: load shedding turned off" in texts
    assert any(text.startswith("Home: battery at its floor") for text in texts)


async def test_feed_carries_no_limits(hass: HomeAssistant) -> None:
    """The new fields keep the band, caps and entity ids out: only words and a whole percent."""
    battery = source("battery", "pack", "Battery", battery={"soc_entity": "sensor.soc", "voltage_entity": None})
    coordinator, _ = await _status_of(
        hass,
        [
            capped_grid(),
            battery,
            tier_at("t1", 1, ("grid", "pack"), shed_below=40, restore_above=60, band_applies_on=["pack"]),
            load(),
        ],
    )
    coordinator.data = replace(coordinator.data, active_headroom=ActiveHeadroom("grid", 240, 1, 2000, target_w=2000))
    config_entry = hass.config_entries.async_get_entry(ENTRY_ID)
    assert config_entry is not None
    status = build_status(hass, config_entry)

    flat = list(_flatten(status))
    for forbidden in ("shed_below", "restore_above", "max_current_a", "max_power_w", "cap_w", "room_w", "sensor."):
        assert all(forbidden not in item for item in flat), forbidden

    assert status["tiers"][0]["band_text"] == "Off below 40 % battery · back on above 60 %"
    assert status["limit_pct"] == 88
    for item in status["tiers"]:
        item["band_text"] = ""
    for item in status["recent"]:
        item["time"] = ""
    text = json.dumps(status)
    for number in ("2000", "240", "40", "60"):
        assert number not in text, number


async def test_tier_removed_uses_the_engine_ordering(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    """A load whose tier is gone has an empty tier name and level 0, like the engine's own order."""
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("switch.l1", "on")
    await setup(hass, entry([capped_grid(), tier(), load("l1", tier_id="gone")]))
    config_entry = hass.config_entries.async_get_entry(ENTRY_ID)
    assert config_entry is not None

    [item] = build_status(hass, config_entry)["loads"]

    assert (item["tier"], item["tier_level"]) == ("", 0)


async def test_override_and_pause_are_reported(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    """A keep-on override and a pause carry their end times as ISO text."""
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("switch.l1", "on")
    coordinator = await setup(hass, entry([capped_grid(), tier(), load("l1")]))
    assert await coordinator.async_set_override("l1", "keep_on", 30, None) == "granted"
    await coordinator.async_set_pause(15)
    await advance(hass, freezer, 1.5)
    config_entry = hass.config_entries.async_get_entry(ENTRY_ID)
    assert config_entry is not None

    status = build_status(hass, config_entry)

    [item] = status["loads"]
    assert item["override_mode"] == "keep_on"
    assert item["override_until"] is not None
    assert status["paused_until"] is not None
    assert coordinator.data.paused_until is not None
    assert status["paused_until"] == coordinator.data.paused_until.isoformat()


async def test_recent_is_today_newest_first_and_capped(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    """Only today's decisions appear, newest first, at most 20."""
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("switch.l1", "on")
    coordinator = await setup(hass, entry([capped_grid(), tier(), load("l1", name="Fridge")]))
    engine = coordinator.engine
    base = dt_util.utcnow()
    action = PlannedAction("shed", "l1", StatusReason(Reason.OVERLOAD, {}))
    engine.apply_result(action, "applied", base - timedelta(days=2))
    for index in range(25):
        engine.apply_result(action, "applied", base - timedelta(seconds=30 - index))
    config_entry = hass.config_entries.async_get_entry(ENTRY_ID)
    assert config_entry is not None

    recent = build_status(hass, config_entry)["recent"]

    assert len(recent) == 20
    times = [item["time"] for item in recent]
    assert times == sorted(times, reverse=True)
    assert all(item["text"].startswith("Fridge: ") for item in recent)


async def test_recent_leaves_out_what_never_happened(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    """A failed or no-op command is not an event: only the outcomes the logbook announces are listed."""
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("switch.l1", "on")
    coordinator = await setup(hass, entry([capped_grid(), tier(), load("l1", name="Fridge")]))
    now = dt_util.utcnow()
    shed = PlannedAction("shed", "l1", StatusReason(Reason.OVERLOAD, {}))
    start = PlannedAction("gen_start", "gen", StatusReason(Reason.OVERLOAD, {}))
    for index, outcome in enumerate(("error", "already_off", "was_off", "no_snapshot", "applied", "would_shed")):
        coordinator.engine.apply_result(shed, outcome, now - timedelta(seconds=10 - index))
    coordinator.engine.apply_result(start, "error", now)
    config_entry = hass.config_entries.async_get_entry(ENTRY_ID)
    assert config_entry is not None

    recent = build_status(hass, config_entry)["recent"]

    assert [item["text"] for item in recent] == [
        "Fridge: would shed: the supply limit was exceeded",
        "Fridge: shed: the supply limit was exceeded",
    ]


@pytest.mark.parametrize(
    ("kind", "outcome", "text"),
    [
        ("gen_start", "applied", "Gen: started: the supply limit was exceeded"),
        ("gen_start", "would_start", "Gen: would start: the supply limit was exceeded"),
    ],
)
async def test_recent_keeps_generator_decisions_that_happened(
    hass: HomeAssistant, freezer: FrozenDateTimeFactory, kind: str, outcome: str, text: str
) -> None:
    """A generator start that was applied, or that monitor-only mode would have made, is listed."""
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("sensor.gen_status", "connected")
    hass.states.async_set("switch.l1", "on")
    coordinator = await setup(hass, entry([capped_grid(), gen(), tier(), load("l1")]))
    coordinator.engine.apply_result(
        PlannedAction(kind, "gen", StatusReason(Reason.OVERLOAD, {})), outcome, dt_util.utcnow()
    )
    config_entry = hass.config_entries.async_get_entry(ENTRY_ID)
    assert config_entry is not None

    recent = build_status(hass, config_entry)["recent"]

    assert [item["text"] for item in recent] == [text]


async def test_recent_leaves_out_the_generator_failure_alarm(
    hass: HomeAssistant, freezer: FrozenDateTimeFactory
) -> None:
    """The failure alarm has its own logbook entry: a stop with the generator-failed reason is not listed twice."""
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("sensor.gen_status", "connected")
    hass.states.async_set("switch.l1", "on")
    coordinator = await setup(hass, entry([capped_grid(), gen(), tier(), load("l1")]))
    coordinator.engine.apply_result(
        PlannedAction("gen_stop", "gen", StatusReason(Reason.GENERATOR_FAILED, {})), "applied", dt_util.utcnow()
    )
    config_entry = hass.config_entries.async_get_entry(ENTRY_ID)
    assert config_entry is not None

    assert build_status(hass, config_entry)["recent"] == []


async def test_recent_names_and_status_gaps(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    """A decision of an unknown target has no name prefix; a load without a status is left out."""
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("switch.l1", "on")
    coordinator = await setup(hass, entry([capped_grid(), tier(), load("l1")]))
    coordinator.engine.apply_result(
        PlannedAction("shed", "gone", StatusReason(Reason.OVERLOAD, {})), "applied", dt_util.utcnow()
    )
    del coordinator.data.loads["l1"]
    config_entry = hass.config_entries.async_get_entry(ENTRY_ID)
    assert config_entry is not None

    status = build_status(hass, config_entry)

    assert status["loads"] == []
    assert [item["text"] for item in status["recent"]] == ["shed: the supply limit was exceeded"]


async def test_limit_mark_and_missing(hass: HomeAssistant) -> None:
    """The mark is the target percent; a battery whose limit is unknown is reported only while it supplies the house."""
    coordinator, _ = await _status_of(hass, [capped_grid(), tier_at("t1", 1, ("grid",)), load()])
    config_entry = hass.config_entries.async_get_entry(ENTRY_ID)
    assert config_entry is not None
    known = ActiveHeadroom("grid", 240, 1, 2000, target_w=1800, target_pct=90)
    data = replace(coordinator.data, active_headroom=known, battery_limit=BatteryLimit("sensor", "sensor.lim"))
    coordinator.data = data
    status = build_status(hass, config_entry)
    assert (status["limit_pct"], status["limit_mark_pct"], status["limit_missing"]) == (78, 90, None)

    on_battery = SupplyState("battery", frozenset({"battery"}), "test")
    for state in ("none", "unknown"):
        coordinator.data = replace(
            data,
            supply=on_battery,
            battery_limit=BatteryLimit(state, None),
            active_headroom=None,  # type: ignore[arg-type]
        )
        status = build_status(hass, config_entry)
        assert status["limit_missing"] == "battery"
        assert status["limit_pct"] is None
        assert status["limit_mark_pct"] is None

    coordinator.data = replace(data, battery_limit=BatteryLimit("none", None))
    assert build_status(hass, config_entry)["limit_missing"] is None  # on the grid

    undetermined = SupplyState("undetermined", frozenset(), "test")
    coordinator.data = replace(data, supply=undetermined, battery_limit=BatteryLimit("none", None))
    assert build_status(hass, config_entry)["limit_missing"] is None
