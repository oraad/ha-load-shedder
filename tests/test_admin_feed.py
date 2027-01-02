"""Tests for the admin serializers: overview with "why now" checks, trace records and the export."""

from dataclasses import replace
from datetime import datetime, timedelta
import json
from typing import Any

from freezegun.api import FrozenDateTimeFactory
import pytest
from pytest_homeassistant.common import MockConfigEntry, async_mock_service

from custom_components.load_shedder.coordinator import LoadShedderCoordinator
from custom_components.load_shedder.coordinator.budget import Headroom
from custom_components.load_shedder.coordinator.engine import _Active, _active_headroom
from custom_components.load_shedder.coordinator.engine_types import BatteryLimit
from custom_components.load_shedder.coordinator.evidence import Presence
from custom_components.load_shedder.coordinator.policy import TierDecision
from custom_components.load_shedder.coordinator.reasons import Reason, StatusReason
from custom_components.load_shedder.coordinator.supply import SupplyState
from custom_components.load_shedder.data import CapSpec
from custom_components.load_shedder.utils.admin_feed import build_export, build_overview, trace_records
from custom_components.load_shedder.utils.texts import common_texts, reason_text
from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry as er
from homeassistant.util import dt as dt_util

from .site_builders import ENTRY_ID, advance, capped_grid, entry, gen, grid, load, setup, source, tier_at  # noqa: TID251 - shared test builders


@pytest.fixture(autouse=True)
def _enable_all_entities(entity_registry_enabled_by_default: None) -> None:
    """Enable the disabled-by-default entities."""


async def _site(hass: HomeAssistant, *, monitor_only: bool = False) -> LoadShedderCoordinator:
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("sensor.gen_status", "off")
    hass.states.async_set("sensor.grid_w", 500, {"unit_of_measurement": "W"})
    for load_id in ("l1", "l2", "l3"):
        hass.states.async_set(f"switch.{load_id}", "on")
    async_mock_service(hass, "switch", "turn_off")
    return await setup(
        hass,
        entry(
            [
                capped_grid(),
                gen(),
                tier_at("t2", 2, ("grid",), name="Comfort"),
                tier_at("t1", 1, ("grid",), name="Essentials"),
                load("l1", name="Fridge", order=1, tier_id="t1"),
                load("l2", name="Heater", order=2, tier_id="t2"),
                load("l3", name="Pump", order=1, tier_id="t2"),
            ],
            monitor_only=monitor_only,
        ),
    )


def _config_entry(hass: HomeAssistant) -> Any:
    config_entry = hass.config_entries.async_get_entry(ENTRY_ID)
    assert config_entry is not None
    return config_entry


def _why(hass: HomeAssistant, load_id: str) -> dict[str, dict[str, Any]]:
    overview = build_overview(hass, _config_entry(hass))
    [item] = [item for item in overview["loads"] if item["id"] == load_id]
    return {check["key"]: check for check in item["why"]}


def _set(coordinator: LoadShedderCoordinator, **changes: Any) -> None:
    coordinator.data = replace(coordinator.data, **changes)


def _status(coordinator: LoadShedderCoordinator, load_id: str, **changes: Any) -> None:
    current = coordinator.data.loads[load_id]
    _set(coordinator, loads={**coordinator.data.loads, load_id: replace(current, **changes)})


async def test_overview_lists_sources_tiers_loads(hass: HomeAssistant) -> None:
    """Counts, tier order and the entity ids resolved from the entity registry."""
    await _site(hass)
    overview = build_overview(hass, _config_entry(hass))

    assert overview["entry_id"] == ENTRY_ID
    assert overview["name"] == "Home"
    assert overview["monitor_only"] is False
    assert overview["release_active"] is False
    assert overview["supply"]["state"] == "grid"
    assert overview["supply"]["source"] == "grid"
    assert {item["id"] for item in overview["sources"]} == {"grid", "gen"}
    assert [(item["id"], item["level"]) for item in overview["tiers"]] == [("t1", 1), ("t2", 2)]
    assert [item["id"] for item in overview["loads"]] == ["l1", "l3", "l2"]
    registry = er.async_get(hass)
    for item in overview["loads"]:
        assert item["entity_id"] == registry.async_get_entity_id(
            "sensor", "load_shedder", f"{ENTRY_ID}_{item['id']}_status"
        )
        assert item["entity_id"] is not None
    [generator] = overview["generators"]
    assert generator["id"] == "gen"
    assert generator["entity_id"] is not None
    grid = next(item for item in overview["sources"] if item["id"] == "grid")
    assert grid["headroom"] is not None
    assert grid["update_interval_s"] is None
    assert overview["battery"] is None
    assert all(item["why"] for item in overview["loads"])
    json.dumps(overview)


async def test_load_row_has_override_choices(hass: HomeAssistant) -> None:
    """A load with manual override lists its select and the choices in the select's order."""
    hass.states.async_set("sensor.grid_status", "connected")
    async_mock_service(hass, "switch", "turn_off")
    await setup(
        hass,
        entry(
            [capped_grid(), tier_at("t1", 1, ("grid",)), load("l1", tier_id="t1")],
            options={"override_durations_min": [60, 120]},
        ),
    )
    [item] = build_overview(hass, _config_entry(hass))["loads"]

    assert item["override_allowed"] is True
    assert item["override_entity_id"] == er.async_get(hass).async_get_entity_id(
        "select", "load_shedder", f"{ENTRY_ID}_l1_override"
    )
    assert item["override_entity_id"] is not None
    assert item["override_entity_id"].endswith("_override")
    assert item["override_options"] == [
        {"option": "automatic", "kind": "automatic", "minutes": None},
        {"option": "keep_on_60", "kind": "keep_on", "minutes": 60},
        {"option": "keep_on_120", "kind": "keep_on", "minutes": 120},
        {"option": "keep_off", "kind": "keep_off", "minutes": None},
    ]
    json.dumps(item)


async def test_load_row_without_override(hass: HomeAssistant) -> None:
    """A load that does not allow manual override has no select and no choices."""
    hass.states.async_set("sensor.grid_status", "connected")
    async_mock_service(hass, "switch", "turn_off")
    await setup(
        hass,
        entry([capped_grid(), tier_at("t1", 1, ("grid",)), load("l1", tier_id="t1", override_allowed=False)]),
    )
    [item] = build_overview(hass, _config_entry(hass))["loads"]

    assert item["override_allowed"] is False
    assert item["override_entity_id"] is None
    assert item["override_options"] == []


async def test_load_row_override_off_after_saved_off(hass: HomeAssistant) -> None:
    """Saving override off leaves a stale select in the registry; the feed still offers nothing."""
    hass.states.async_set("sensor.grid_status", "connected")
    async_mock_service(hass, "switch", "turn_off")
    config_entry = entry([capped_grid(), tier_at("t1", 1, ("grid",)), load("l1", tier_id="t1")])
    await setup(hass, config_entry)
    [before] = build_overview(hass, _config_entry(hass))["loads"]
    assert before["override_entity_id"] is not None

    sub = config_entry.subentries["l1"]
    hass.config_entries.async_update_subentry(config_entry, sub, data={**sub.data, "override_allowed": False})
    assert await hass.config_entries.async_reload(config_entry.entry_id)
    await hass.async_block_till_done()
    assert er.async_get(hass).async_get_entity_id("select", "load_shedder", f"{ENTRY_ID}_l1_override") is not None
    [item] = build_overview(hass, _config_entry(hass))["loads"]

    assert item["override_allowed"] is False
    assert item["override_entity_id"] is None
    assert item["override_options"] == []


async def test_overview_battery_and_headroom(hass: HomeAssistant) -> None:
    """A battery source reports its charge and the active headroom is passed on."""
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("sensor.soc", 64, {"unit_of_measurement": "%"})
    hass.states.async_set("switch.l1", "on")
    coordinator = await setup(
        hass,
        entry(
            [
                capped_grid(),
                source("battery", "bat", "Battery", battery={"soc_entity": "sensor.soc"}),
                tier_at("t1", 1, ("grid",)),
                load("l1", tier_id="t1"),
            ]
        ),
    )
    from custom_components.load_shedder.coordinator.engine_types import ActiveHeadroom  # noqa: PLC0415

    _set(coordinator, active_headroom=ActiveHeadroom("grid", 120.0, None, 1000.0))

    overview = build_overview(hass, _config_entry(hass))

    assert overview["battery"] == {"soc": 64.0, "runtime_h": coordinator.data.runtime_h}
    assert overview["active_headroom"] == {
        "source_id": "grid",
        "room_w": 120.0,
        "room_a": None,
        "cap_w": 1000.0,
        "target_a": None,
        "target_w": None,
        "limit_kind": "breaker",
        "binding": None,
        "cap_a": None,
        "target_pct": 100.0,
    }


async def test_overview_source_voltage(hass: HomeAssistant) -> None:
    """A source's voltage sensor is read in whole volts; no sensor or no reading gives None."""
    hass.states.async_set("sensor.gen_status", "off")
    hass.states.async_set("sensor.gen_v", "236.4", {"unit_of_measurement": "V"})
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("sensor.soc", 64, {"unit_of_measurement": "%"})
    hass.states.async_set("sensor.bat_v", "51.6", {"unit_of_measurement": "V"})
    hass.states.async_set("switch.l1", "on")
    generator = gen()
    generator["data"] = {
        **generator["data"],
        "voltage": {"current_entity": None, "voltage_entity": "sensor.gen_v", "nominal_v": 230, "min_v": 200},
    }
    await setup(
        hass,
        entry(
            [
                capped_grid(),
                generator,
                source(
                    "battery",
                    "bat",
                    "Battery",
                    battery={"soc_entity": "sensor.soc", "voltage_entity": "sensor.bat_v"},
                ),
                tier_at("t1", 1, ("grid",)),
                load("l1", tier_id="t1"),
            ]
        ),
    )
    config_entry = _config_entry(hass)

    def voltages() -> dict[str, Any]:
        return {item["id"]: item["voltage_v"] for item in build_overview(hass, config_entry)["sources"]}

    assert voltages() == {"grid": None, "gen": 236, "bat": 52}

    hass.states.async_set("sensor.gen_v", "unavailable")
    assert voltages()["gen"] is None


async def test_overview_active_target(hass: HomeAssistant) -> None:
    """The active limit is the cap times its target; a battery inverter cap is called an inverter limit."""
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("sensor.grid_w", 2200, {"unit_of_measurement": "W"})
    hass.states.async_set("switch.l1", "on")
    coordinator = await setup(
        hass,
        entry(
            [
                grid(
                    flow={"entity_id": "sensor.grid_w", "role": "flow"},
                    cap={"max_current_a": 10, "max_power_w": None, "target_pct": 100},
                    voltage={"current_entity": None, "voltage_entity": None, "nominal_v": 230, "min_v": 207},
                ),
                tier_at("t1", 1, ("grid",)),
                load("l1", tier_id="t1"),
            ]
        ),
    )
    active = build_overview(hass, _config_entry(hass))["active_headroom"]

    assert active is not None
    assert (active["target_a"], active["target_w"], active["limit_kind"]) == (10, 2300, "breaker")

    inverter = _Active(
        "battery",
        CapSpec(max_current_a=None, max_power_w=8000, target_pct=90),
        Headroom(1000.0, None, "w", over_target=False, over_cap=False),
        230.0,
        207.0,
        None,
        0.9,
    )
    _set(coordinator, active_headroom=_active_headroom(inverter))
    active = build_overview(hass, _config_entry(hass))["active_headroom"]

    assert active is not None
    assert (active["target_a"], active["target_w"], active["limit_kind"]) == (None, 7200, "inverter")
    assert active["binding"] == "w"

    both = _Active(
        "grid",
        CapSpec(max_current_a=40, max_power_w=8000, target_pct=100),
        Headroom(None, 3.5, "a", over_target=False, over_cap=False),
        230.0,
        207.0,
        None,
        0.9,
    )
    _set(coordinator, active_headroom=_active_headroom(both))
    active = build_overview(hass, _config_entry(hass))["active_headroom"]

    assert active is not None
    assert (active["target_a"], active["target_w"], active["room_a"], active["binding"]) == (40, 8000, 3.5, "a")


async def test_overview_tier_enabled(hass: HomeAssistant) -> None:
    """A tier whose household switch is off is not enabled."""
    coordinator = await _site(hass)
    assert [item["enabled"] for item in build_overview(hass, _config_entry(hass))["tiers"]] == [True, True]

    await coordinator.async_set_tier_enabled("t2", False, user_id=None)

    assert {item["id"]: item["enabled"] for item in build_overview(hass, _config_entry(hass))["tiers"]} == {
        "t1": True,
        "t2": False,
    }


async def test_overview_tier_state(hass: HomeAssistant) -> None:
    """Each tier carries the state the household tier switch shows: switched off while a load is cut, else by its switch."""
    coordinator = await _site(hass)
    states = {item["id"]: item["state"] for item in build_overview(hass, _config_entry(hass))["tiers"]}
    assert states == {"t1": "on", "t2": "on"}

    await coordinator.async_set_tier_enabled("t2", False, user_id=None)
    states = {item["id"]: item["state"] for item in build_overview(hass, _config_entry(hass))["tiers"]}
    assert states["t2"] == "overload_only"

    load = next(load for load in coordinator.site.loads.values() if load.tier_id == "t1")
    _status(coordinator, load.id, state="shed")
    states = {item["id"]: item["state"] for item in build_overview(hass, _config_entry(hass))["tiers"]}
    assert states["t1"] == "switched_off"
    assert {item["id"]: item["enabled"] for item in build_overview(hass, _config_entry(hass))["tiers"]}["t1"] is True


async def test_why_tier_blocks_on_battery_band(hass: HomeAssistant) -> None:
    """The tier check carries the policy's own reason and values."""
    coordinator = await _site(hass)
    params = {"soc": 20.0, "shed_below": 30.0, "restore_above": 50.0}
    _set(coordinator, tiers={**coordinator.data.tiers, "t2": TierDecision(False, Reason.BATTERY_BAND, params)})

    why = _why(hass, "l2")

    assert why["supply"]["result"] == "ok"
    assert why["tier"]["result"] == "blocks"
    assert why["tier"]["reason"] == "battery_band"
    assert why["tier"]["params"] == params
    assert why["tier"]["text"]
    assert _why(hass, "l1")["tier"]["result"] == "ok"


async def test_why_restore_admission_has_needed_w(hass: HomeAssistant) -> None:
    """A shed load held by admission says how many watts it needs."""
    coordinator = await _site(hass)
    _status(coordinator, "l2", state="shed", reason=StatusReason(Reason.ADMISSION, {"needed_w": 800}))

    restore = _why(hass, "l2")["restore"]

    assert restore["result"] == "blocks"
    assert restore["reason"] == "admission"
    assert restore["params"] == {"needed_w": 800}
    assert "800" in restore["text"]


async def test_why_min_off_has_eta(hass: HomeAssistant) -> None:
    """A minimum-off hold carries its end time."""
    coordinator = await _site(hass)
    until = dt_util.utcnow() + timedelta(minutes=3)
    _status(coordinator, "l2", state="shed", reason=StatusReason(Reason.MIN_OFF, eta=until))

    restore = _why(hass, "l2")["restore"]

    assert (restore["result"], restore["reason"], restore["eta"]) == ("blocks", "min_off", until.isoformat())


async def test_why_restore_ok_for_other_shed_reason(hass: HomeAssistant) -> None:
    """A shed load whose own reason is not a restore wait has an ok restore check."""
    coordinator = await _site(hass)
    _status(coordinator, "l2", state="shed", reason=StatusReason(Reason.OVERLOAD))

    assert _why(hass, "l2")["restore"]["result"] == "ok"
    assert "restore" not in _why(hass, "l1")


async def test_why_guard_blocks_when_over_target(hass: HomeAssistant) -> None:
    """A connected source over its target blocks every load."""
    coordinator = await _site(hass)
    over = Headroom(-50.0, None, "w", over_target=True, over_cap=False)
    _set(coordinator, headroom={"grid": over})

    assert _why(hass, "l1")["guard"]["result"] == "blocks"
    assert _why(hass, "l1")["guard"]["params"] == {"sources": ["grid"]}

    _set(coordinator, headroom={"grid": over}, presences={"grid": Presence(True, False, False, "x", None)})
    assert _why(hass, "l1")["guard"]["result"] == "ok"


async def test_why_supply_unclear_is_information(hass: HomeAssistant) -> None:
    """An unclear supply is information, so a running load shows no blocking check; only off blocks."""
    coordinator = await _site(hass)

    _set(
        coordinator,
        supply=SupplyState("ambiguous", frozenset({"grid", "gen"}), "x"),
        tiers={**coordinator.data.tiers, "t1": TierDecision(True, Reason.ON)},
    )
    why = _why(hass, "l1")
    assert (why["supply"]["result"], why["supply"]["reason"]) == ("info", "ambiguous_supply")
    assert why["supply"]["params"] == {"candidates": ["gen", "grid"]}
    assert coordinator.data.loads["l1"].state == "on"
    assert [key for key, check in why.items() if check["result"] == "blocks"] == []

    _set(coordinator, supply=SupplyState("undetermined", frozenset(), "x"))
    supply = _why(hass, "l1")["supply"]
    assert (supply["result"], supply["reason"]) == ("info", "stale_hold")

    _set(coordinator, supply=SupplyState("off", frozenset(), "x"))
    supply = _why(hass, "l1")["supply"]
    assert (supply["result"], supply["reason"]) == ("blocks", "source_not_allowed")


async def test_why_lockout_and_override(hass: HomeAssistant) -> None:
    """Lockout blocks; a keep-off override blocks, keep-on and a turn-on request inform."""
    coordinator = await _site(hass)
    until = dt_util.utcnow() + timedelta(minutes=10)
    _status(coordinator, "l1", state="locked_out", reason=StatusReason(Reason.LOCKED_OUT))
    _status(
        coordinator,
        "l2",
        state="override",
        reason=StatusReason(Reason.OVERRIDE_OFF),
        override_mode="keep_off",
        override_until=until,
    )
    _status(coordinator, "l3", state="on", reason=StatusReason(Reason.ON), turn_on_requested=True)

    assert _why(hass, "l1")["lockout"]["result"] == "blocks"
    override = _why(hass, "l2")["override"]
    assert (override["result"], override["reason"], override["eta"]) == ("blocks", "override_off", until.isoformat())
    assert override["params"] == {"mode": "keep_off", "until": until.isoformat(), "turn_on_requested": False}
    requested = _why(hass, "l3")["override"]
    assert (requested["result"], requested["reason"], requested["params"]["turn_on_requested"]) == ("info", None, True)

    _status(coordinator, "l3", override_mode="keep_on", override_until=until)
    assert _why(hass, "l3")["override"]["result"] == "info"
    assert _why(hass, "l3")["override"]["reason"] == "override_on"


async def test_why_release_and_monitor_only_info(hass: HomeAssistant) -> None:
    """A release in force and monitor-only mode show as information."""
    coordinator = await _site(hass, monitor_only=True)
    _set(coordinator, released=frozenset({"l1"}), release_all_active=True)

    assert _why(hass, "l1")["release"]["result"] == "info"
    assert "release" not in _why(hass, "l2")
    assert _why(hass, "l1")["monitor_only"]["result"] == "info"
    overview = build_overview(hass, _config_entry(hass))
    assert overview["release_active"] is True
    assert overview["monitor_only"] is True
    assert [item["released"] for item in overview["loads"]] == [True, False, False]


async def test_overview_survives_odd_loads(hass: HomeAssistant) -> None:
    """A removed tier and a missing target entity never raise."""
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("switch.l1", "on")
    await setup(
        hass,
        entry([capped_grid(), tier_at("t1", 1, ("grid",)), load("l1", tier_id="gone"), load("l2", order=2)]),
    )

    overview = build_overview(hass, _config_entry(hass))
    loads = {item["id"]: item for item in overview["loads"]}

    assert loads["l1"]["reason"] == "tier_missing"
    assert loads["l1"]["tier_level"] == 0
    assert _why(hass, "l1")["tier"]["reason"] == "tier_missing"
    assert _why(hass, "l1")["tier"]["result"] == "blocks"
    assert loads["l2"]["state"] == "unmanaged"
    assert loads["l2"]["reason"] == "unmanaged"
    json.dumps(overview)


async def test_release_active_ignores_a_turn_on_request(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    """A household request releases its own load but is not a release in force."""
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("switch.l1", "on")
    async_mock_service(hass, "switch", "turn_off")
    coordinator = await setup(hass, entry([capped_grid(), tier_at("t1", 1, ("battery",)), load("l1", tier_id="t1")]))
    await advance(hass, freezer, 1.5)
    hass.states.async_set("switch.l1", "off")
    await advance(hass, freezer, 1.5)
    assert coordinator.data.loads["l1"].state == "shed"

    assert coordinator.engine.set_override("l1", "keep_on", 600, "user", dt_util.utcnow()) == "granted"
    hass.states.async_set("sensor.grid_status", "connected", {"nudge": "request"})
    await advance(hass, freezer, 1.5)
    overview = build_overview(hass, _config_entry(hass))
    assert overview["release_active"] is False
    assert overview["loads"][0]["released"] is True


async def test_release_active_follows_release_all(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    """The flag is on while a release holds a shed load, and off after it is cancelled."""
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("switch.l1", "on")
    async_mock_service(hass, "switch", "turn_off")
    coordinator = await setup(hass, entry([capped_grid(), tier_at("t1", 1, ("battery",)), load("l1", tier_id="t1")]))
    await advance(hass, freezer, 1.5)
    hass.states.async_set("switch.l1", "off")
    await advance(hass, freezer, 1.5)
    assert coordinator.data.loads["l1"].state == "shed"
    assert build_overview(hass, _config_entry(hass))["release_active"] is False

    coordinator.engine.release_all()
    hass.states.async_set("sensor.grid_status", "connected", {"nudge": "release_all"})
    await advance(hass, freezer, 1.5)
    overview = build_overview(hass, _config_entry(hass))
    assert overview["release_active"] is True
    assert overview["loads"][0]["released"] is True

    coordinator.engine.cancel_release()
    hass.states.async_set("sensor.grid_status", "connected", {"nudge": "cancel_release"})
    await advance(hass, freezer, 1.5)
    assert build_overview(hass, _config_entry(hass))["release_active"] is False


async def test_trace_records_after_seq(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    """Only newer records come back, oldest first, each with a text and the supply."""
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("sensor.grid_w", 1200, {"unit_of_measurement": "W"})
    hass.states.async_set("switch.l1", "on")
    async_mock_service(hass, "switch", "turn_off")
    coordinator = await setup(
        hass, entry([capped_grid(), tier_at("t1", 1, ("grid",)), load("l1", name="Fridge", tier_id="t1")])
    )
    hass.states.async_set("sensor.grid_w", 1300, {"unit_of_measurement": "W"})
    await advance(hass, freezer, 1.5)
    config_entry = _config_entry(hass)

    records = trace_records(hass, config_entry)

    assert records
    assert [item["seq"] for item in records] == sorted(item["seq"] for item in records)
    assert all(item["text"] for item in records)
    assert records[0]["target_name"] == "Fridge"
    assert records[0]["text"].startswith("Fridge: ")
    assert set(records[0]) == {
        "seq",
        "time",
        "action",
        "target",
        "target_name",
        "reason",
        "reason_params",
        "outcome",
        "supply",
        "text",
        "reason_text",
    }
    texts = common_texts(hass)
    for item in records:
        assert item["reason_text"] == reason_text(texts, item["reason"], item["reason_params"])
    first = records[0]["seq"]
    assert trace_records(hass, config_entry, first) == [item for item in records if item["seq"] > first]
    assert trace_records(hass, config_entry, records[-1]["seq"]) == []
    json.dumps(records)

    removed = dict(coordinator.engine.recent_decisions()[-1])
    assert removed["target"] == "l1"
    gone = {**removed, "seq": removed["seq"] + 1, "target": "gone", "action": "forget"}
    coordinator.engine._decisions.append(gone)  # noqa: SLF001 - a record of a target that was removed since
    last = trace_records(hass, config_entry, removed["seq"])[0]
    assert (last["target"], last["target_name"]) == ("gone", "")
    assert last["text"]


async def test_overview_reports_an_open_pause(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    """A pause until resumed has no end time, and the overview says it is open-ended."""
    coordinator = await _site(hass)
    assert build_overview(hass, _config_entry(hass))["paused_open_ended"] is False

    assert await coordinator.async_set_pause("until_resumed") == "granted"
    await advance(hass, freezer, 1.5)
    overview = build_overview(hass, _config_entry(hass))

    assert overview["paused_open_ended"] is True
    assert overview["paused_until"] is None


async def test_export_round_trip_shape(hass: HomeAssistant) -> None:
    """Every subentry has its id, type and data; the entry's options are present; the document is JSON."""
    await _site(hass)
    config_entry: MockConfigEntry = _config_entry(hass)
    hass.config_entries.async_update_entry(config_entry, options={"margin_w": 50})

    export = await build_export(hass, config_entry)

    assert export["format"] == "load_shedder.config"
    assert export["version"] == 1
    assert datetime.fromisoformat(export["exported_at"])
    assert export["integration_version"]
    assert export["entry"] == {
        "title": "Home",
        "version": config_entry.version,
        "minor_version": config_entry.minor_version,
        "data": {"name": "Home", "monitor_only": False},
        "options": {"margin_w": 50},
    }
    assert {item["subentry_id"] for item in export["subentries"]} == set(config_entry.subentries)
    types = [item["subentry_type"] for item in export["subentries"]]
    assert types == sorted(types, key=("source", "input_group", "tier", "load").index)
    for item in export["subentries"]:
        stored = config_entry.subentries[item["subentry_id"]]
        assert item["data"] == dict(stored.data)
        assert item["title"] == stored.title
        assert item["unique_id"] == stored.unique_id
    json.dumps(export)


async def test_trace_names_tier_and_site_records(hass: HomeAssistant) -> None:
    """A tier record carries the tier's name; a record of the whole site carries the site's name."""
    coordinator = await _site(hass)
    await coordinator.async_set_tier_enabled("t2", False, user_id=None)
    coordinator.engine._record("floor_reset", "site", Reason.BATTERY_FLOOR, dt_util.utcnow())  # noqa: SLF001

    records = {item["action"]: item for item in trace_records(hass, _config_entry(hass))}

    assert records["tier_off"]["target_name"] == "Comfort"
    assert records["tier_off"]["text"] == "Comfort: load shedding turned off"
    site_name = coordinator.site.site.name or coordinator.config_entry.title
    assert records["floor_reset"]["target_name"] == site_name
    assert records["floor_reset"]["text"].endswith("tier switches ended")
    assert records["tier_off"]["reason_text"] == "load shedding is off for this tier"


async def test_overview_battery_limit(hass: HomeAssistant) -> None:
    """The battery limit carries the sensor's friendly name; no battery gives None; the cap size and target travel."""
    coordinator = await _site(hass)
    assert build_overview(hass, _config_entry(hass))["battery_limit"] is None

    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("sensor.soc", 64, {"unit_of_measurement": "%"})
    hass.states.async_set("sensor.inv_limit", 12000, {"unit_of_measurement": "W", "friendly_name": "Inverter limit"})
    coordinator = await setup(
        hass,
        entry(
            [
                capped_grid(),
                source(
                    "battery",
                    "bat",
                    "Battery",
                    battery={"soc_entity": "sensor.soc", "inverter_limit_entity": "sensor.inv_limit"},
                ),
                tier_at("t1", 1, ("grid",)),
                load("l1", tier_id="t1"),
            ]
        ),
    )
    overview = build_overview(hass, _config_entry(hass))
    assert overview["battery_limit"] == {
        "state": "sensor",
        "entity_id": "sensor.inv_limit",
        "entity_name": "Inverter limit",
    }
    hass.states.async_remove("sensor.inv_limit")
    _set(coordinator, battery_limit=BatteryLimit("entered", None))
    assert build_overview(hass, _config_entry(hass))["battery_limit"] == {
        "state": "entered",
        "entity_id": None,
        "entity_name": None,
    }
    _set(coordinator, battery_limit=BatteryLimit("unknown", "sensor.inv_limit"))
    assert build_overview(hass, _config_entry(hass))["battery_limit"]["entity_name"] == "sensor.inv_limit"  # type: ignore[index]

    active = _active_headroom(
        _Active(
            "grid",
            CapSpec(max_current_a=10, max_power_w=None, target_pct=90),
            Headroom(None, 1.8, "a", over_target=False, over_cap=False),
            230.0,
            207.0,
            None,
            0.9,
        )
    )
    _set(coordinator, active_headroom=active)
    overview = build_overview(hass, _config_entry(hass))
    assert (overview["active_headroom"]["cap_a"], overview["active_headroom"]["target_pct"]) == (10, 90.0)
