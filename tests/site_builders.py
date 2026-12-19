"""Builders and helpers shared by the Task 17 tests (events, notifications, repairs, diagnostics)."""

import asyncio
from datetime import timedelta
from typing import Any

from freezegun.api import FrozenDateTimeFactory
from pytest_homeassistant.common import MockConfigEntry, async_fire_time_changed

from custom_components.load_shedder.const import DOMAIN
from custom_components.load_shedder.coordinator import LoadShedderCoordinator
from homeassistant.config_entries import ConfigEntryState, ConfigSubentryData
from homeassistant.core import Event, HomeAssistant, callback
from homeassistant.helpers import device_registry as dr
from homeassistant.util import dt as dt_util

ENTRY_ID = "01LOADSHEDDER"
STORE_KEY = f"{DOMAIN}.{ENTRY_ID}"

type Storage = dict[str, Any]


def sub(kind: str, sid: str, data: dict[str, Any]) -> ConfigSubentryData:
    """Build a subentry."""
    return ConfigSubentryData(data=data, subentry_id=sid, subentry_type=kind, title=sid, unique_id=None)


def grid(**extra: Any) -> ConfigSubentryData:
    """A grid source whose status sensor is ``sensor.grid_status``."""
    data = {"kind": "grid", "name": "Grid", "evidence": [{"entity_id": "sensor.grid_status", "role": "status"}]}
    return sub("source", "grid", data | extra)


def capped_grid(max_power_w: int = 1000) -> ConfigSubentryData:
    """A grid with a power cap and a flow sensor, so a reading over the cap sheds."""
    return grid(
        flow={"entity_id": "sensor.grid_w", "role": "flow"}, cap={"max_power_w": max_power_w, "max_current_a": None}
    )


def gen(**spec: Any) -> ConfigSubentryData:
    """A generator source with a hold output."""
    generator = {"starting": None, "output_entity": "switch.gen_out", "min_run_s": 0, "cooldown_s": 0} | spec
    data = {
        "kind": "generator",
        "name": "Gen",
        "evidence": [{"entity_id": "sensor.gen_status", "role": "status"}],
        "generator": generator,
    }
    return sub("source", "gen", data)


def tier(allowed: tuple[str, ...] = ("grid",), **extra: Any) -> ConfigSubentryData:
    """A single tier."""
    return sub("tier", "t1", {"name": "T1", "level": 1, "allowed_sources": list(allowed)} | extra)


def load(
    load_id: str = "l1", *, name: str | None = None, order: int = 1, tier_id: str = "t1", **extra: Any
) -> ConfigSubentryData:
    """A load that is switched off when shed."""
    data = {
        "name": name or load_id,
        "entity_id": f"switch.{load_id}",
        "tier_id": tier_id,
        "order": order,
        "action": {"kind": "turn_off"},
        "power_entity": None,
        "current_entity": None,
        "rated_w": 500,
        "surge_factor": 1,
        "min_on_s": 0,
        "min_off_s": 0,
        "override_allowed": True,
    }
    return sub("load", load_id, data | extra)


def entry(
    subentries: list[ConfigSubentryData], *, monitor_only: bool = False, options: dict[str, Any] | None = None
) -> MockConfigEntry:
    """A config entry with the given subentries."""
    return MockConfigEntry(
        domain=DOMAIN,
        entry_id=ENTRY_ID,
        title="Home",
        data={"name": "Home", "monitor_only": monitor_only},
        options=options or {},
        subentries_data=subentries,
    )


async def setup(hass: HomeAssistant, config_entry: MockConfigEntry) -> LoadShedderCoordinator:
    """Set up the entry and return its coordinator."""
    config_entry.add_to_hass(hass)
    assert await hass.config_entries.async_setup(config_entry.entry_id)
    assert config_entry.state is ConfigEntryState.LOADED
    return config_entry.runtime_data.coordinator


async def yield_loop() -> None:
    """Let started tasks run."""
    for _ in range(100):
        await asyncio.sleep(0)


async def advance(hass: HomeAssistant, freezer: FrozenDateTimeFactory, seconds: float) -> None:
    """Move the clock, fire due timers and let the tasks they start run."""
    freezer.tick(seconds)
    async_fire_time_changed(hass, dt_util.utcnow() + timedelta(seconds=seconds))
    await yield_loop()


def device_id(hass: HomeAssistant, subentry_id: str) -> str:
    """Return the device id of a subentry."""
    device = dr.async_get(hass).async_get_device_by_identifier((DOMAIN, subentry_id), ENTRY_ID)
    assert device is not None
    return device.id


def record_events(hass: HomeAssistant, event_type: str) -> list[Event]:
    """Collect every event of a type."""
    events: list[Event] = []

    @callback
    def _collect(event: Event) -> None:
        events.append(event)

    # A plain list.append would run in an executor thread and may land after the test already looked.
    hass.bus.async_listen(event_type, _collect)
    return events


def tier_at(
    tier_id: str, level: int, allowed: tuple[str, ...], *, name: str | None = None, **extra: Any
) -> ConfigSubentryData:
    """A tier with its own id and level."""
    data = {"name": name or tier_id, "level": level, "allowed_sources": list(allowed)}
    return sub("tier", tier_id, data | extra)


def source(kind: str, source_id: str, name: str, **extra: Any) -> ConfigSubentryData:
    """A source of any kind; the fields default to none."""
    return sub("source", source_id, {"kind": kind, "name": name, "evidence": []} | extra)


def group(
    group_id: str,
    members: tuple[str, ...],
    input_entity: str,
    *,
    role: str = "line_live",
    mode: str = "manual",
    preferred: str | None = None,
    position: dict[str, Any] | None = None,
) -> ConfigSubentryData:
    """A shared input with its input-present signal."""
    data = {
        "name": group_id,
        "input_present": {"entity_id": input_entity, "role": role},
        "members": list(members),
        "mode": mode,
        "preferred": preferred,
        "position": position,
    }
    return sub("input_group", group_id, data)
