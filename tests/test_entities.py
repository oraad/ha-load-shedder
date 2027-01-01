"""Tests for the site, source and load entities: which exist, what they show and what they ask the coordinator."""

import asyncio
from datetime import timedelta
from typing import Any
from unittest.mock import AsyncMock, patch

from freezegun.api import FrozenDateTimeFactory
import pytest
from pytest_homeassistant.common import MockConfigEntry, async_fire_time_changed

from custom_components.load_shedder.const import DOMAIN
from custom_components.load_shedder.coordinator import LoadShedderCoordinator
from custom_components.load_shedder.coordinator.reasons import Reason, StatusReason
from custom_components.load_shedder.coordinator.supply import SupplyState
from custom_components.load_shedder.sensor.source import SOURCE_DESCRIPTIONS
from custom_components.load_shedder.utils.status_feed import build_status
from homeassistant.components.button import DOMAIN as BUTTON_DOMAIN, SERVICE_PRESS
from homeassistant.components.select import ATTR_OPTION, DOMAIN as SELECT_DOMAIN, SERVICE_SELECT_OPTION
from homeassistant.config_entries import ConfigEntryState, ConfigSubentryData
from homeassistant.const import ATTR_ENTITY_ID, EntityCategory
from homeassistant.core import Context, HomeAssistant
from homeassistant.exceptions import ServiceValidationError, Unauthorized
from homeassistant.helpers import device_registry as dr, entity_registry as er
from homeassistant.util import dt as dt_util

ENTRY_ID = "01LOADSHEDDER"


@pytest.fixture(autouse=True)
def _enable_all_entities(request: pytest.FixtureRequest) -> None:
    """Enable the disabled-by-default entities, except in the test that checks the defaults."""
    if "disabled_by_default" not in request.node.name:
        request.getfixturevalue("entity_registry_enabled_by_default")


def _sub(kind: str, sid: str, data: dict[str, Any], title: str | None = None) -> ConfigSubentryData:
    return ConfigSubentryData(data=data, subentry_id=sid, subentry_type=kind, title=title or sid, unique_id=None)


def _grid(**extra: Any) -> ConfigSubentryData:
    data = {"kind": "grid", "name": "Grid", "evidence": [{"entity_id": "sensor.grid_status", "role": "status"}]}
    return _sub("source", "grid", data | extra, "Mains")


def _gen(**spec: Any) -> ConfigSubentryData:
    generator = {"starting": None, "output_entity": "switch.gen_out", "min_run_s": 0, "cooldown_s": 0} | spec
    data = {
        "kind": "generator",
        "name": "Gen",
        "evidence": [{"entity_id": "sensor.gen_status", "role": "status"}],
        "generator": generator,
    }
    return _sub("source", "gen", data, "Generator")


def _tier() -> ConfigSubentryData:
    return _sub("tier", "t1", {"name": "T1", "level": 1, "allowed_sources": ["grid"]}, "Essentials")


def _load(load_id: str = "l1", **extra: Any) -> ConfigSubentryData:
    data = {
        "name": load_id,
        "entity_id": "switch.heater",
        "tier_id": "t1",
        "order": 1,
        "action": {"kind": "turn_off"},
        "power_entity": None,
        "current_entity": None,
        "rated_w": 500,
        "surge_factor": 1,
        "min_on_s": 0,
        "min_off_s": 0,
    }
    return _sub("load", load_id, data | extra, "Heater")


def _entry(subentries: list[ConfigSubentryData], **data: Any) -> MockConfigEntry:
    return MockConfigEntry(
        domain=DOMAIN,
        entry_id=ENTRY_ID,
        title="Home",
        data={"name": "Home", "monitor_only": False} | data,
        subentries_data=subentries,
    )


async def _setup(hass: HomeAssistant, entry: MockConfigEntry) -> LoadShedderCoordinator:
    hass.states.async_set("switch.heater", "on")
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    assert entry.state is ConfigEntryState.LOADED
    return entry.runtime_data.coordinator


async def _yield() -> None:
    for _ in range(100):
        await asyncio.sleep(0)


async def _evaluate(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    """Let the debounced evaluation run."""
    freezer.tick(2)
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=2))
    await _yield()


def _entity_id(hass: HomeAssistant, platform: str, subentry_id: str | None, key: str) -> str | None:
    return er.async_get(hass).async_get_entity_id(platform, DOMAIN, f"{ENTRY_ID}_{subentry_id or 'site'}_{key}")


def _entity(hass: HomeAssistant, platform: str, subentry_id: str | None, key: str) -> str:
    entity_id = _entity_id(hass, platform, subentry_id, key)
    assert entity_id is not None, f"no {platform} {subentry_id or 'site'}_{key}"
    return entity_id


def _site_keys(hass: HomeAssistant) -> set[str]:
    prefix = f"{ENTRY_ID}_site_"
    return {
        entry.unique_id.removeprefix(prefix)
        for entry in er.async_entries_for_config_entry(er.async_get(hass), ENTRY_ID)
        if entry.unique_id.startswith(prefix)
    }


async def _select(
    hass: HomeAssistant, entity_id: str, option: str, user_id: str | None = None, *, blocking: bool = True
) -> None:
    await hass.services.async_call(
        SELECT_DOMAIN,
        SERVICE_SELECT_OPTION,
        {ATTR_ENTITY_ID: entity_id, ATTR_OPTION: option},
        blocking=blocking,
        context=Context(user_id=user_id),
    )


# --- which entities exist --------------------------------------------------------------------------------------------


async def test_site_entities_only_for_configured_sources(hass: HomeAssistant) -> None:
    """A grid without a cap, battery or solar gets no headroom, runtime or surplus sensor."""
    await _setup(hass, _entry([_grid(), _tier(), _load()]))

    assert _site_keys(hass) == {"supply_state", "supply_source", "shed_level", "overload", "pause"}


async def test_site_entities_for_caps_battery_and_solar(hass: HomeAssistant) -> None:
    """Caps, a battery with a capacity and a house load, and solar each add their site entities."""
    sources = [
        _grid(cap={"max_current_a": 40, "max_power_w": None}),
        _sub(
            "source",
            "bat",
            {"kind": "battery", "name": "Bat", "battery": {"soc_entity": "sensor.soc", "capacity_kwh": 10}},
        ),
        _sub("source", "pv", {"kind": "solar", "name": "PV", "solar_entities": ["sensor.pv"]}),
    ]
    await _setup(
        hass, _entry([*sources, _tier(), _load()], house_load={"mode": "measured", "entity_id": "sensor.house"})
    )

    assert _site_keys(hass) == {
        "supply_state",
        "supply_source",
        "shed_level",
        "overload",
        "pause",
        "headroom_power",
        "headroom_current",
        "active_cap",
        "battery_runtime",
        "solar_surplus",
    }


async def test_battery_without_load_measurement_has_no_runtime(hass: HomeAssistant) -> None:
    """The runtime needs a load measurement as well as a capacity."""
    battery = _sub(
        "source", "bat", {"kind": "battery", "name": "Bat", "battery": {"soc_entity": "sensor.soc", "capacity_kwh": 10}}
    )
    await _setup(hass, _entry([_grid(), battery, _tier(), _load()]))

    assert "battery_runtime" not in _site_keys(hass)


async def test_supply_state_options_are_the_source_types(hass: HomeAssistant) -> None:
    """The supply options are the source types the site has plus the fixed ones; names ride along."""
    await _setup(hass, _entry([_grid(), _gen(), _tier(), _load()]))

    state = hass.states.get(_entity(hass, "sensor", None, "supply_state"))
    assert state is not None
    assert state.attributes["options"] == ["grid", "generator", "battery", "off", "undetermined", "ambiguous"]
    assert state.attributes["source_names"] == {"grid": "Mains", "gen": "Generator"}
    assert "evidence" in state.attributes
    assert "candidates" in state.attributes


async def test_supply_state_skips_a_removed_source_before_the_reload(
    hass: HomeAssistant, caplog: pytest.LogCaptureFixture
) -> None:
    """A state write between a source's removal and the debounced reload names only the sources left."""
    entry = _entry([_grid(), _gen(), _tier(), _load()])
    await _setup(hass, entry)
    entity_id = _entity(hass, "sensor", None, "supply_state")
    coordinator = entry.runtime_data.coordinator

    hass.config_entries.async_remove_subentry(entry, "gen")
    assert "gen" in coordinator.site.sources
    coordinator.async_update_listeners()
    await asyncio.sleep(0)

    state = hass.states.get(entity_id)
    assert state is not None
    assert state.attributes["source_names"] == {"grid": "Mains"}
    assert "KeyError" not in caplog.text


async def test_supply_state_options_skip_types_the_site_lacks(hass: HomeAssistant) -> None:
    """A site without a generator offers no generator option."""
    await _setup(hass, _entry([_grid(), _tier(), _load()]))

    state = hass.states.get(_entity(hass, "sensor", None, "supply_state"))
    assert state is not None
    assert state.attributes["options"] == ["grid", "battery", "off", "undetermined", "ambiguous"]


@pytest.mark.parametrize(
    ("engine_state", "state", "source_id", "source"),
    [
        ("grid", "grid", "grid", "Mains"),
        ("gen", "generator", "gen", "Generator"),
        ("gen2", "generator", "gen2", "Backup"),
        ("battery", "battery", None, None),
        ("off", "off", None, None),
        ("undetermined", "undetermined", None, None),
        ("ambiguous", "ambiguous", None, None),
    ],
)
async def test_supply_state_is_the_source_type(
    hass: HomeAssistant, engine_state: str, state: str, source_id: str | None, source: str | None
) -> None:
    """The state is the source's type, never its id; the attributes name the active source."""
    gen2 = _sub("source", "gen2", {"kind": "generator", "name": "Gen2", "evidence": []}, "Backup")
    coordinator = await _setup(hass, _entry([_grid(), _gen(), gen2, _tier(), _load()]))
    entity_id = _entity(hass, "sensor", None, "supply_state")

    coordinator.data.supply = SupplyState(engine_state, frozenset(), "")
    coordinator.async_update_listeners()
    await hass.async_block_till_done()

    current = hass.states.get(entity_id)
    assert current is not None
    assert current.state == state
    assert current.attributes["source_id"] == source_id
    assert current.attributes["source"] == source


async def test_entity_states_follow_the_evaluation(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    """The entities show the coordinator's newest snapshot after an evaluation."""
    await _setup(hass, _entry([_grid(), _tier(), _load()]))
    entity_id = _entity(hass, "sensor", None, "supply_state")

    hass.states.async_set("sensor.grid_status", "connected")
    await _evaluate(hass, freezer)

    assert hass.states.get(entity_id).state == "grid"  # type: ignore[union-attr]


async def test_supply_source_reads_in_words(hass: HomeAssistant) -> None:
    """The supply source sensor shows the source title, the translated word for a fixed state, or the candidates."""
    coordinator = await _setup(hass, _entry([_grid(), _gen(), _tier(), _load()]))
    entity_id = _entity(hass, "sensor", None, "supply_source")

    for state, candidates, expected in (
        ("grid", frozenset(), "Mains"),
        ("gen", frozenset(), "Generator"),
        ("battery", frozenset(), "Battery"),
        ("off", frozenset(), "Off"),
        ("undetermined", frozenset(), "Undetermined"),
        ("ambiguous", frozenset({"gen", "grid"}), "Mains / Generator"),
        ("ambiguous", frozenset(), "Ambiguous"),
    ):
        coordinator.data.supply = SupplyState(state, candidates, "")
        coordinator.async_update_listeners()
        assert hass.states.get(entity_id).state == expected  # type: ignore[union-attr]


async def test_supply_source_entity_id_for_a_site_named_home(hass: HomeAssistant) -> None:
    """The documented dashboard entity id follows from the English name."""
    await _setup(hass, _entry([_grid(), _tier(), _load()]))

    entry = er.async_get(hass).async_get(_entity(hass, "sensor", None, "supply_source"))
    assert entry is not None
    assert entry.entity_id == "sensor.home_supply_source"


async def test_status_reason_text_is_plain_language(hass: HomeAssistant) -> None:
    """The status sensor carries the reason in words, filled with its parameters, next to the key."""
    coordinator = await _setup(hass, _entry([_grid(), _tier(), _load()]))
    entity_id = _entity(hass, "sensor", "l1", "status")

    coordinator.data.loads["l1"].reason = StatusReason(Reason.BATTERY_BAND, {"soc": 38, "shed_below": 40})
    coordinator.async_update_listeners()
    attributes = hass.states.get(entity_id).attributes  # type: ignore[union-attr]
    assert attributes["reason"] == "battery_band"
    assert attributes["reason_text"] == "battery 38 %, below 40 %"

    coordinator.data.loads["l1"].reason = StatusReason(Reason.BATTERY_BAND_VOLTS, {"level": 23.8, "shed_below": 24})
    coordinator.async_update_listeners()
    attributes = hass.states.get(entity_id).attributes  # type: ignore[union-attr]
    assert attributes["reason"] == "battery_band_volts"
    assert attributes["reason_text"] == "battery 23.8 V, below 24 V"

    coordinator.data.loads["l1"].reason = StatusReason(Reason.PAUSED)
    coordinator.async_update_listeners()
    assert hass.states.get(entity_id).attributes["reason_text"] == "shedding is paused"  # type: ignore[union-attr]


# --- site sensors ------------------------------------------------------------------------------------------------------


async def test_headroom_sensors_read_the_tightest_source(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    """Headroom and the active cap come from the capped source with the least room."""
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("sensor.grid_w", "1000", {"unit_of_measurement": "W"})
    grid = _grid(
        flow={"entity_id": "sensor.grid_w", "role": "flow"},
        cap={"max_current_a": None, "max_power_w": 4000, "target_pct": 90},
    )
    await _setup(hass, _entry([grid, _tier(), _load()]))
    await _evaluate(hass, freezer)

    assert float(hass.states.get(_entity(hass, "sensor", None, "headroom_power")).state) == pytest.approx(2600)  # type: ignore[union-attr]
    assert float(hass.states.get(_entity(hass, "sensor", None, "active_cap")).state) == pytest.approx(4000)  # type: ignore[union-attr]
    assert hass.states.get(_entity(hass, "sensor", None, "headroom_current")) is not None


async def _states(hass: HomeAssistant, *keys: str) -> list[float | str]:
    out: list[float | str] = []
    for key in keys:
        state = hass.states.get(_entity(hass, "sensor", None, key))
        assert state is not None
        out.append(state.state if state.state in {"unknown", "unavailable"} else float(state.state))
    return out


async def test_headroom_sensors_with_a_battery_inverter_cap_only(
    hass: HomeAssistant, freezer: FrozenDateTimeFactory
) -> None:
    """During an outage the inverter limit is the only cap and the sensors show its room."""
    hass.states.async_set("sensor.grid_status", "off")
    hass.states.async_set("sensor.inv_w", "1000", {"unit_of_measurement": "W"})
    battery = _sub(
        "source",
        "bat",
        {
            "kind": "battery",
            "name": "Bat",
            "battery": {"soc_entity": "sensor.soc", "inverter_limit_w": 3000, "inverter_output_entity": "sensor.inv_w"},
        },
    )
    await _setup(hass, _entry([_grid(), battery, _tier(), _load()]))
    await _evaluate(hass, freezer)

    assert hass.states.get(_entity(hass, "sensor", None, "supply_state")).state == "battery"  # type: ignore[union-attr]
    power, current, cap = await _states(hass, "headroom_power", "headroom_current", "active_cap")
    assert power == pytest.approx(1700)
    assert cap == pytest.approx(3000)
    assert current == pytest.approx(1700 / 230)


async def test_headroom_sensors_amps_only_cap(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    """An amps-only cap gives its room in amps and, converted at the nominal voltage, in watts."""
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("sensor.grid_w", "1000", {"unit_of_measurement": "W"})
    grid = _grid(flow={"entity_id": "sensor.grid_w", "role": "flow"}, cap={"max_current_a": 40, "max_power_w": None})
    await _setup(hass, _entry([grid, _tier(), _load()]))
    await _evaluate(hass, freezer)

    room_a = 40 * 0.9 - 1000 / (230 * 0.85 * 0.85)
    power, current, cap = await _states(hass, "headroom_power", "headroom_current", "active_cap")
    assert current == pytest.approx(room_a)
    assert power == pytest.approx(room_a * 230 * 0.85 * 0.85)
    assert cap == pytest.approx(40 * 230)


async def test_headroom_sensors_show_the_binding_room(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    """With both caps, the sensors show the room of the cap that binds first, in both units."""
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("sensor.grid_w", "1000", {"unit_of_measurement": "W"})
    grid = _grid(flow={"entity_id": "sensor.grid_w", "role": "flow"}, cap={"max_current_a": 10, "max_power_w": 10000})
    await _setup(hass, _entry([grid, _tier(), _load()]))
    await _evaluate(hass, freezer)

    room_a = 10 * 0.9 - 1000 / (230 * 0.85 * 0.85)
    power, current, cap = await _states(hass, "headroom_power", "headroom_current", "active_cap")
    assert current == pytest.approx(room_a)
    assert power == pytest.approx(room_a * 230 * 0.85 * 0.85)
    assert cap == pytest.approx(10000)


async def test_headroom_current_from_a_power_cap(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    """A power-only cap gives a current room converted conservatively at the nominal voltage."""
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("sensor.grid_w", "1000", {"unit_of_measurement": "W"})
    grid = _grid(flow={"entity_id": "sensor.grid_w", "role": "flow"}, cap={"max_current_a": None, "max_power_w": 4000})
    await _setup(hass, _entry([grid, _tier(), _load()]))
    await _evaluate(hass, freezer)

    assert (await _states(hass, "headroom_current"))[0] == pytest.approx(2600 / 230)


async def test_flow_sensor_unknown_when_stale(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    """A flow estimate older than its maximum age is shown as unknown."""
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("sensor.grid_w", "750", {"unit_of_measurement": "W"})
    grid = _grid(flow={"entity_id": "sensor.grid_w", "role": "flow"})
    await _setup(hass, _entry([grid, _tier(), _load()]))
    await _evaluate(hass, freezer)
    entity_id = _entity(hass, "sensor", "grid", "flow")
    assert hass.states.get(entity_id).state == "750.0"  # type: ignore[union-attr]

    freezer.tick(200)
    async_fire_time_changed(hass, dt_util.utcnow())  # the 10 s timer schedules an evaluation
    await _yield()
    await _evaluate(hass, freezer)

    assert hass.states.get(entity_id).state == "unknown"  # type: ignore[union-attr]


async def test_override_select_shows_a_stored_override(hass: HomeAssistant, hass_storage: dict[str, Any]) -> None:
    """The select reads the override mode of the snapshot and buckets the time left."""
    until = dt_util.utcnow() + timedelta(minutes=90)
    hass_storage[f"{DOMAIN}.{ENTRY_ID}"] = {
        "version": 1,
        "minor_version": 1,
        "key": f"{DOMAIN}.{ENTRY_ID}",
        "data": {
            "overrides": {
                "l1": {"mode": "keep_on", "until": until.isoformat(), "user_id": None, "until_supply_changes": False}
            }
        },
    }
    coordinator = await _setup(hass, _entry([_grid(), _tier(), _load()]))

    assert coordinator.data.loads["l1"].override_mode == "keep_on"
    assert hass.states.get(_entity(hass, "select", "l1", "override")).state == "keep_on_120"  # type: ignore[union-attr]


# --- sources -----------------------------------------------------------------------------------------------------------


async def test_source_entities(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    """A generator with an output gets presence flags, a state sensor and a hidden button; a grid has no 'starting'."""
    hass.states.async_set("sensor.gen_status", "connected")
    await _setup(hass, _entry([_grid(), _gen(), _tier(), _load()]))
    await _evaluate(hass, freezer)

    for key in ("available", "connected"):
        assert _entity_id(hass, "binary_sensor", "grid", key)
    assert _entity_id(hass, "binary_sensor", "grid", "starting") is None
    assert _entity_id(hass, "binary_sensor", "gen", "starting")
    assert _entity_id(hass, "sensor", "grid", "flow") is None
    assert _entity_id(hass, "sensor", "grid", "generator_state") is None
    state = hass.states.get(_entity(hass, "sensor", "gen", "generator_state"))
    assert state is not None
    assert state.attributes["options"] == ["idle", "start_requested", "starting", "running", "cooldown", "failed"]
    assert "alarm" in state.attributes
    registry = er.async_get(hass)
    button = registry.async_get(_entity(hass, "button", "gen", "clear_failed_start"))
    assert button is not None
    assert button.entity_category is EntityCategory.CONFIG


async def test_status_reports_tier_level(hass: HomeAssistant) -> None:
    """The load status sensor carries the level of its tier as an integer."""
    tier = _sub("tier", "t1", {"name": "T2", "level": 2, "allowed_sources": ["grid"]}, "Comfort")
    await _setup(hass, _entry([_grid(), tier, _load()]))

    state = hass.states.get(_entity(hass, "sensor", "l1", "status"))
    assert state is not None
    assert state.attributes["tier_level"] == 2


async def test_status_tier_level_is_none_when_the_tier_is_gone(hass: HomeAssistant) -> None:
    """A load whose tier no longer exists has no tier name and no tier level."""
    await _setup(hass, _entry([_grid(), _tier(), _load(tier_id="gone")]))

    state = hass.states.get(_entity(hass, "sensor", "l1", "status"))
    assert state is not None
    assert state.attributes["tier"] is None
    assert state.attributes["tier_level"] is None


async def test_generator_attributes_survive_a_missing_source(hass: HomeAssistant) -> None:
    """A source that is gone from the site gives no household permission and no alarm, and does not raise."""
    coordinator = await _setup(hass, _entry([_grid(), _gen(), _tier(), _load()]))
    description = next(item for item in SOURCE_DESCRIPTIONS if item.key == "generator_state")
    assert description.attrs_fn is not None
    del coordinator.site.sources["gen"]

    attributes = description.attrs_fn(coordinator, "gen")

    assert attributes["household_may_start"] is False
    assert attributes["alarm"] is None


@pytest.mark.parametrize("allowed", [True, False])
async def test_generator_state_reports_household_may_start(hass: HomeAssistant, allowed: bool) -> None:
    """The generator state sensor says whether the household may start the generator."""
    await _setup(hass, _entry([_grid(), _gen(household_may_start=allowed), _tier(), _load()]))

    state = hass.states.get(_entity(hass, "sensor", "gen", "generator_state"))
    assert state is not None
    assert state.attributes["household_may_start"] is allowed


@pytest.mark.parametrize("monitor_only", [True, False])
async def test_supply_source_reports_monitor_only(hass: HomeAssistant, monitor_only: bool) -> None:
    """The supply source sensor says whether the site only watches."""
    await _setup(hass, _entry([_grid(), _tier(), _load()], monitor_only=monitor_only))

    state = hass.states.get(_entity(hass, "sensor", None, "supply_source"))
    assert state is not None
    assert state.attributes["monitor_only"] is monitor_only


async def test_flow_sensor_only_with_a_flow_sensor(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    """The flow sensor exists when the source has a flow entity and shows its estimate."""
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("sensor.grid_w", "750", {"unit_of_measurement": "W"})
    grid = _grid(flow={"entity_id": "sensor.grid_w", "role": "flow"})
    await _setup(hass, _entry([grid, _tier(), _load()]))
    await _evaluate(hass, freezer)

    state = hass.states.get(_entity(hass, "sensor", "grid", "flow"))
    assert state is not None
    assert float(state.state) == pytest.approx(750)
    assert hass.states.get(_entity(hass, "binary_sensor", "grid", "connected")).state == "on"  # type: ignore[union-attr]


# --- loads -------------------------------------------------------------------------------------------------------------


async def test_load_status_reason_attributes(hass: HomeAssistant, hass_storage: dict[str, Any]) -> None:
    """The status sensor carries the reason key, its parameters, the override end and the tier title."""
    until = dt_util.utcnow() + timedelta(hours=1)
    hass_storage[f"{DOMAIN}.{ENTRY_ID}"] = {
        "version": 1,
        "minor_version": 1,
        "key": f"{DOMAIN}.{ENTRY_ID}",
        "data": {
            "overrides": {
                "l1": {"mode": "keep_off", "until": until.isoformat(), "user_id": None, "until_supply_changes": False}
            }
        },
    }
    coordinator = await _setup(hass, _entry([_grid(), _tier(), _load()]))

    status = coordinator.data.loads["l1"]
    state = hass.states.get(_entity(hass, "sensor", "l1", "status"))
    assert state is not None
    assert state.state == status.state
    assert state.attributes["options"] == [
        "on",
        "shed",
        "restoring",
        "override",
        "locked_out",
        "unmanaged",
        "undetermined",
    ]
    assert state.attributes["reason"] == status.reason.key.value
    assert state.attributes["reason_params"] == status.reason.params
    assert state.attributes["override_until"] == until.isoformat()
    assert state.attributes["tier"] == "Essentials"
    assert state.attributes["eta"] is None
    assert state.attributes["turn_on_requested"] is False


async def test_status_sensor_reports_a_pending_turn_on_request(
    hass: HomeAssistant, hass_storage: dict[str, Any], freezer: FrozenDateTimeFactory
) -> None:
    """``turn_on_requested`` is true exactly while a keep-on request waits to restore the shed load."""
    now = dt_util.utcnow()
    hass_storage[f"{DOMAIN}.{ENTRY_ID}"] = {
        "version": 1,
        "minor_version": 1,
        "key": f"{DOMAIN}.{ENTRY_ID}",
        "data": {"shed": ["l1"], "last_on_change": {"l1": now.isoformat()}},
    }
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("switch.heater", "off")
    held = _sub("tier", "t1", {"name": "T1", "level": 1, "allowed_sources": ["battery"]}, "Essentials")
    entry = _entry([_grid(), held, _load(min_off_s=3600)])
    entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(entry.entry_id)
    coordinator = entry.runtime_data.coordinator
    status_id = _entity(hass, "sensor", "l1", "status")
    await _evaluate(hass, freezer)
    assert hass.states.get(status_id).attributes["turn_on_requested"] is False  # type: ignore[union-attr]

    assert await coordinator.async_set_override("l1", "keep_on", 30, None) == "granted"
    await _evaluate(hass, freezer)
    state = hass.states.get(status_id)
    assert state is not None
    assert state.state == "shed"
    assert state.attributes["reason"] == "min_off"
    assert state.attributes["turn_on_requested"] is True
    assert [item["turn_on_requested"] for item in build_status(hass, entry)["loads"]] == [True]

    await coordinator.async_clear_override("l1")
    await _evaluate(hass, freezer)
    assert hass.states.get(status_id).attributes["turn_on_requested"] is False  # type: ignore[union-attr]


async def test_override_select_absent_when_not_allowed(hass: HomeAssistant) -> None:
    """A load whose admin forbids overrides has no override select."""
    await _setup(
        hass, _entry([_grid(), _tier(), _load("l1", override_allowed=False), _load("l2", entity_id="switch.b")])
    )

    assert _entity_id(hass, "select", "l1", "override") is None
    assert _entity_id(hass, "select", "l2", "override")


async def test_override_select_sets_override_with_user(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    """Picking an option asks the coordinator for the override and passes the calling user."""
    user = await hass.auth.async_create_user("Household", group_ids=["system-users"])
    coordinator = await _setup(hass, _entry([_grid(), _tier(), _load()]))
    entity_id = _entity(hass, "select", "l1", "override")
    state = hass.states.get(entity_id)
    assert state is not None
    assert state.attributes["options"] == ["automatic", "keep_on_60", "keep_on_120", "keep_off"]
    assert state.state == "automatic"

    await _select(hass, entity_id, "keep_on_60", user.id)
    override = coordinator.runtime.overrides["l1"]
    assert override["mode"] == "keep_on"
    assert override["user_id"] == user.id
    await _evaluate(hass, freezer)
    assert hass.states.get(entity_id).state == "keep_on_60"  # type: ignore[union-attr]

    await _select(hass, entity_id, "keep_off")
    assert coordinator.runtime.overrides["l1"]["mode"] == "keep_off"
    assert coordinator.runtime.overrides["l1"]["until"] is None
    await _evaluate(hass, freezer)
    assert hass.states.get(entity_id).state == "keep_off"  # type: ignore[union-attr]

    await _select(hass, entity_id, "automatic")
    assert "l1" not in coordinator.runtime.overrides


@pytest.mark.parametrize("result", ["refused_locked", "refused_not_allowed", "refused_floor"])
async def test_override_refusal_raises_translated_error(hass: HomeAssistant, result: str) -> None:
    """A refused override raises a service validation error with a translation key per result."""
    coordinator = await _setup(hass, _entry([_grid(), _tier(), _load()]))
    entity_id = _entity(hass, "select", "l1", "override")

    with (
        patch.object(coordinator, "async_set_override", AsyncMock(return_value=result)),
        pytest.raises(ServiceValidationError) as err,
    ):
        await _select(hass, entity_id, "keep_on_60")

    assert err.value.translation_domain == DOMAIN
    assert err.value.translation_key == result


# --- pause -------------------------------------------------------------------------------------------------------------


async def test_pause_select(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    """The pause select offers the configured durations and starts or ends the pause."""
    coordinator = await _setup(hass, _entry([_grid(), _tier(), _load()]))
    entity_id = _entity(hass, "select", None, "pause")
    state = hass.states.get(entity_id)
    assert state is not None
    assert state.attributes["options"] == ["automatic", "pause_60", "pause_120", "pause_until_resumed"]
    assert state.state == "automatic"

    await _select(hass, entity_id, "pause_120")
    assert coordinator.runtime.pause_until is not None
    await _evaluate(hass, freezer)
    state = hass.states.get(entity_id)
    assert state is not None
    assert state.state == "pause_120"
    assert state.attributes["paused_until"] == coordinator.runtime.pause_until

    await _select(hass, entity_id, "automatic")
    assert coordinator.runtime.pause_until is None
    await _evaluate(hass, freezer)
    assert hass.states.get(entity_id).state == "automatic"  # type: ignore[union-attr]


async def test_pause_select_offers_until_resumed(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
    """The last pause option lasts until resumed and shows no end time."""
    coordinator = await _setup(hass, _entry([_grid(), _tier(), _load()]))
    entity_id = _entity(hass, "select", None, "pause")
    await _select(hass, entity_id, "pause_until_resumed")
    assert coordinator.runtime.pause_until == "open"
    await _evaluate(hass, freezer)
    state = hass.states.get(entity_id)
    assert state is not None
    assert state.state == "pause_until_resumed"
    assert state.attributes["paused_until"] is None
    assert state.attributes["paused_open_ended"] is True

    await _select(hass, entity_id, "automatic")
    await _evaluate(hass, freezer)
    state = hass.states.get(entity_id)
    assert state is not None
    assert state.state == "automatic"
    assert state.attributes["paused_open_ended"] is False


async def test_pause_refusal_raises_translated_error(hass: HomeAssistant) -> None:
    """A pause refused by the battery floor raises a service validation error."""
    coordinator = await _setup(hass, _entry([_grid(), _tier(), _load()]))
    with (
        patch.object(coordinator, "async_set_pause", AsyncMock(return_value="refused_floor")),
        pytest.raises(ServiceValidationError) as err,
    ):
        await _select(hass, _entity(hass, "select", None, "pause"), "pause_60")

    assert err.value.translation_key == "refused_floor"


async def test_selects_pass_the_user_to_the_coordinator(hass: HomeAssistant) -> None:
    """The pause and override selects hand the calling user over so the logbook shows the person."""
    user = await hass.auth.async_create_user("Household", group_ids=["system-users"])
    coordinator = await _setup(hass, _entry([_grid(), _tier(), _load()]))
    pause = _entity(hass, "select", None, "pause")
    override = _entity(hass, "select", "l1", "override")
    with (
        patch.object(coordinator, "async_set_pause", AsyncMock(return_value="granted")) as set_pause,
        patch.object(coordinator, "async_clear_override", AsyncMock()) as clear_override,
    ):
        await _select(hass, pause, "pause_60", user.id)
        await _select(hass, override, "automatic", user.id)
    set_pause.assert_awaited_once_with(60, user_id=user.id)
    clear_override.assert_awaited_once_with("l1", user_id=user.id)


# --- devices -----------------------------------------------------------------------------------------------------------


async def test_devices_via_site(hass: HomeAssistant) -> None:
    """Sources, tiers and loads are devices reached through the site device."""
    await _setup(hass, _entry([_grid(), _gen(), _tier(), _load()]))
    registry = dr.async_get(hass)

    site = registry.async_get_device_by_identifier((DOMAIN, ENTRY_ID), ENTRY_ID)
    assert site is not None
    assert site.name == "Home"
    assert site.entry_type is dr.DeviceEntryType.SERVICE
    for subentry_id, name in (("grid", "Mains"), ("gen", "Generator"), ("t1", "Essentials"), ("l1", "Heater")):
        device = registry.async_get_device_by_identifier((DOMAIN, subentry_id), ENTRY_ID)
        assert device is not None
        assert device.name == name
        assert device.via_device_id == site.id


async def test_entities_attached_to_subentries(hass: HomeAssistant) -> None:
    """Entities of a source or load belong to its subentry; site entities to none."""
    await _setup(hass, _entry([_grid(), _tier(), _load()]))
    registry = er.async_get(hass)

    status = registry.async_get(_entity(hass, "sensor", "l1", "status"))
    connected = registry.async_get(_entity(hass, "binary_sensor", "grid", "connected"))
    supply = registry.async_get(_entity(hass, "sensor", None, "supply_state"))
    assert status is not None
    assert connected is not None
    assert supply is not None
    assert status.config_subentry_id == "l1"
    assert connected.config_subentry_id == "grid"
    assert supply.config_subentry_id is None


# --- admin buttons -----------------------------------------------------------------------------------------------------


async def _press(hass: HomeAssistant, entity_id: str, user_id: str | None) -> None:
    await hass.services.async_call(
        BUTTON_DOMAIN, SERVICE_PRESS, {ATTR_ENTITY_ID: entity_id}, blocking=True, context=Context(user_id=user_id)
    )


async def test_admin_buttons(hass: HomeAssistant, hass_admin_user: Any) -> None:
    """The admin buttons accept an admin and an automation and reject another user."""
    household = await hass.auth.async_create_user("Household", group_ids=["system-users"])
    coordinator = await _setup(hass, _entry([_grid(), _gen(), _tier(), _load()]))
    lockout = _entity(hass, "button", "l1", "clear_lockout")
    failed = _entity(hass, "button", "gen", "clear_failed_start")
    registry = er.async_get(hass)
    for entity_id in (lockout, failed):
        entry = registry.async_get(entity_id)
        assert entry is not None
        assert entry.entity_category is EntityCategory.CONFIG

    with (
        patch.object(coordinator, "async_clear_lockout", AsyncMock()) as clear_lockout,
        patch.object(coordinator, "async_clear_failed_start", AsyncMock()) as clear_failed,
    ):
        with pytest.raises(Unauthorized):
            await _press(hass, lockout, household.id)
        with pytest.raises(Unauthorized):
            await _press(hass, failed, household.id)
        clear_lockout.assert_not_awaited()
        clear_failed.assert_not_awaited()

        await _press(hass, lockout, hass_admin_user.id)
        await _press(hass, failed, None)

        clear_lockout.assert_awaited_once_with("l1", user_id=hass_admin_user.id)
        clear_failed.assert_awaited_once_with("gen", user_id=None)


async def test_admin_buttons_disabled_by_default(hass: HomeAssistant) -> None:
    """Both admin buttons are registered but disabled by the integration."""
    await _setup(hass, _entry([_grid(), _gen(), _tier(), _load()]))
    registry = er.async_get(hass)

    for uid in (f"{ENTRY_ID}_l1_clear_lockout", f"{ENTRY_ID}_gen_clear_failed_start"):
        entity_id = registry.async_get_entity_id("button", DOMAIN, uid)
        assert entity_id is not None
        entry = registry.async_get(entity_id)
        assert entry is not None
        assert entry.disabled_by is er.RegistryEntryDisabler.INTEGRATION


# --- the tier switch --------------------------------------------------------------------------------------------------


async def test_tier_switch_turns_shedding_off_and_back_on(hass: HomeAssistant) -> None:
    """The switch of a tier turns its load shedding off for the household, and back on."""
    user = await hass.auth.async_create_user("Household", group_ids=["system-users"])
    entry = _entry([_grid(), _tier(), _load()])
    await _setup(hass, entry)
    entity_id = _entity(hass, "switch", "t1", "shedding")
    state = hass.states.get(entity_id)
    assert state is not None
    assert state.state == "on"
    assert state.attributes["tier_state"] == "on"
    assert state.attributes["tier_level"] == 1
    assert "disabled_by" not in state.attributes

    await hass.services.async_call(
        "switch", "turn_off", {ATTR_ENTITY_ID: entity_id}, blocking=True, context=Context(user_id=user.id)
    )

    state = hass.states.get(entity_id)
    assert state is not None
    assert state.state == "off"
    assert state.attributes["tier_state"] == "overload_only"
    assert state.attributes["disabled_by"] == user.name
    assert state.attributes["disabled_since"]
    device = dr.async_get(hass).async_get_device_by_identifier((DOMAIN, "t1"), entry.entry_id)
    assert device is not None
    assert device.via_device_id is not None

    await hass.services.async_call("switch", "turn_on", {ATTR_ENTITY_ID: entity_id}, blocking=True)
    state = hass.states.get(entity_id)
    assert state is not None
    assert state.state == "on"
    assert "disabled_by" not in state.attributes


@pytest.mark.parametrize("result", ["refused_floor", "refused_unknown_tier"])
async def test_tier_switch_refusal_raises_translated_error(hass: HomeAssistant, result: str) -> None:
    """A refused turn-off raises a service validation error with the result as translation key."""
    coordinator = await _setup(hass, _entry([_grid(), _tier(), _load()]))
    entity_id = _entity(hass, "switch", "t1", "shedding")

    with (
        patch.object(coordinator, "async_set_tier_enabled", AsyncMock(return_value=result)),
        pytest.raises(ServiceValidationError) as err,
    ):
        await hass.services.async_call("switch", "turn_off", {ATTR_ENTITY_ID: entity_id}, blocking=True)

    assert err.value.translation_domain == DOMAIN
    assert err.value.translation_key == result


async def test_tier_switch_refused_at_the_battery_floor(hass: HomeAssistant) -> None:
    """The engine's floor refuses the switch and the switch stays on."""
    coordinator = await _setup(hass, _entry([_grid(), _tier(), _load()]))
    entity_id = _entity(hass, "switch", "t1", "shedding")

    with (
        patch.object(coordinator.engine, "set_tier_enabled", return_value="refused_floor"),
        pytest.raises(ServiceValidationError) as err,
    ):
        await hass.services.async_call("switch", "turn_off", {ATTR_ENTITY_ID: entity_id}, blocking=True)

    assert err.value.translation_key == "refused_floor"
    assert hass.states.get(entity_id).state == "on"  # type: ignore[union-attr]


async def test_tier_state_reads_shed_loads_first(hass: HomeAssistant) -> None:
    """A tier with a shed load reads switched_off, whatever its switch says."""
    from custom_components.load_shedder.entity_utils.tiers import tier_state  # noqa: PLC0415

    coordinator = await _setup(hass, _entry([_grid(), _tier(), _load()]))
    snapshot = coordinator.data
    assert tier_state(snapshot, coordinator.site, "t1") == "on"
    snapshot.loads["l1"].state = "shed"
    assert tier_state(snapshot, coordinator.site, "t1") == "switched_off"
    snapshot.loads["l1"].state = "locked_out"
    assert tier_state(snapshot, coordinator.site, "t1") == "switched_off"
