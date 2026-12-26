"""Builders and helpers shared by the subentry flow tests."""

from types import MappingProxyType
from typing import Any

from pytest_homeassistant.common import MockConfigEntry

from custom_components.load_shedder.const import DOMAIN, SUBENTRY_LOAD, SUBENTRY_SOURCE, SUBENTRY_TIER
from homeassistant.config_entries import ConfigSubentry, ConfigSubentryData
from homeassistant.const import CONF_NAME
from homeassistant.core import HomeAssistant

GRID_POWER = "sensor.grid_power"
MAINS = "binary_sensor.mains"


def power_state(hass: HomeAssistant, entity_id: str, value: str, unit: str = "W", device_class: str = "power") -> None:
    hass.states.async_set(entity_id, value, {"unit_of_measurement": unit, "device_class": device_class})


async def begin(hass: HomeAssistant, entry: MockConfigEntry, subentry_type: str = SUBENTRY_SOURCE) -> dict[str, Any]:
    return await hass.config_entries.subentries.async_init((entry.entry_id, subentry_type), context={"source": "user"})


async def reconfigure(hass: HomeAssistant, entry: MockConfigEntry, subentry_id: str) -> dict[str, Any]:
    return await hass.config_entries.subentries.async_init(
        (entry.entry_id, entry.subentries[subentry_id].subentry_type),
        context={"source": "reconfigure", "subentry_id": subentry_id},
    )


async def submit(hass: HomeAssistant, result: dict[str, Any], user_input: dict[str, Any]) -> dict[str, Any]:
    return await hass.config_entries.subentries.async_configure(result["flow_id"], user_input)


def source_entry(*sources: tuple[str, str, str], extra: dict[str, Any] | None = None) -> MockConfigEntry:
    return MockConfigEntry(
        domain=DOMAIN,
        title="Home",
        data={CONF_NAME: "Home"},
        subentries_data=[
            ConfigSubentryData(
                subentry_id=sid,
                subentry_type=SUBENTRY_SOURCE,
                title=name,
                unique_id=None,
                data={"kind": kind, "name": name, **(extra or {})},
            )
            for sid, kind, name in sources
        ],
    )


GROUP_PRESENT = {"entity_id": "binary_sensor.input_live"}


def make_subentry(subentry_id: str, kind: str) -> Any:
    return ConfigSubentry(
        subentry_id=subentry_id,
        subentry_type=SUBENTRY_SOURCE,
        title=kind,
        unique_id=None,
        data=MappingProxyType(
            {
                "kind": kind,
                "name": kind,
                "evidence": [{"entity_id": MAINS, "role": "line_live", "on_states": ["on"], "max_age_s": 120}],
            }
        ),
    )


def position_fields(result: dict[str, Any]) -> set[str]:
    position = next(key for key in result["data_schema"].schema if key == "position")
    return {str(key) for key in result["data_schema"].schema[position].schema.schema}


def subentry_data(subentry_id: str, subentry_type: str, title: str, data: dict[str, Any]) -> ConfigSubentryData:
    return ConfigSubentryData(
        subentry_id=subentry_id, subentry_type=subentry_type, title=title, unique_id=None, data={"name": title, **data}
    )


def flow_site(
    *extra: ConfigSubentryData, battery: bool = True, solar: bool = True, soc: bool = True, entry_id: str = "site1"
) -> MockConfigEntry:
    """Build a site with a grid and a generator, optionally a battery and solar, plus ``extra`` subentries."""
    subentries = [
        subentry_data("grid1", SUBENTRY_SOURCE, "Mains", {"kind": "grid"}),
        subentry_data("gen1", SUBENTRY_SOURCE, "Genset", {"kind": "generator"}),
    ]
    if battery:
        data = {"soc_entity": "sensor.soc"} if soc else {"voltage_entity": "sensor.bat_v"}
        subentries.append(subentry_data("bat1", SUBENTRY_SOURCE, "Pack", {"kind": "battery", "battery": data}))
    if solar:
        subentries.append(
            subentry_data("sol1", SUBENTRY_SOURCE, "Roof", {"kind": "solar", "solar_entities": ["sensor.pv"]})
        )
    return MockConfigEntry(
        domain=DOMAIN, title="Home", data={CONF_NAME: "Home"}, subentries_data=[*subentries, *extra], entry_id=entry_id
    )


def fields_of(schema: Any) -> dict[str, Any]:
    return {str(key): key for key in schema.schema}


def section_fields(result: dict[str, Any], name: str) -> dict[str, Any]:
    schema = result["data_schema"].schema
    return fields_of(schema[next(key for key in schema if key == name)].schema)


def tier_sub(subentry_id: str = "tier1", level: int = 1, name: str = "Comfort") -> ConfigSubentryData:
    return subentry_data(
        subentry_id,
        SUBENTRY_TIER,
        name,
        {"level": level, "allowed_sources": ["grid1", "gen1"], "stale_policy": "hold"},
    )


def legacy_tier_input(**changes: Any) -> dict[str, Any]:
    return {
        "name": "Essentials",
        "level": 2,
        "allowed_sources": ["grid1"],
        "battery_band": {},
        "stale_policy": "hold",
        **changes,
    }


def tier_add_input(**changes: Any) -> dict[str, Any]:
    return {"name": "Essentials", "level": 2, "allowed_sources": ["grid1"], **changes}


async def submit_tier_add(hass: HomeAssistant, entry: MockConfigEntry, **changes: Any) -> dict[str, Any]:
    result = await begin(hass, entry, SUBENTRY_TIER)
    assert result["step_id"] == "user"
    return await submit(hass, result, tier_add_input(**changes))


def options_of(result: dict[str, Any], name: str) -> list[Any]:
    schema = result["data_schema"].schema
    return list(schema[next(key for key in schema if key == name)].config["options"])


HEATER = "switch.heater"
AC = "climate.ac"


def load_sub(subentry_id: str = "load1", entity_id: str = HEATER, **data: Any) -> ConfigSubentryData:
    return subentry_data(
        subentry_id,
        SUBENTRY_LOAD,
        "Heater",
        {
            "entity_id": entity_id,
            "tier_id": "tier1",
            "order": 1,
            "action": {"kind": "turn_off"},
            "rated_w": 1500,
            "surge_factor": 1.0,
            "min_on_s": 0,
            "min_off_s": 0,
            **data,
        },
    )


def load_site(*extra: ConfigSubentryData) -> MockConfigEntry:
    return flow_site(tier_sub(), *extra)


async def load_to_action(
    hass: HomeAssistant, entry: MockConfigEntry, entity_id: str = HEATER, **changes: Any
) -> dict[str, Any]:
    """Submit the add form for a load; the result is the action step, or the power step for a turn-off-only target."""
    result = await begin(hass, entry, SUBENTRY_LOAD)
    assert result["step_id"] == "user"
    result = await submit(hass, result, {"entity_id": entity_id, "tier_id": "tier1", **changes})
    assert result["step_id"] in ("action", "power"), result
    return result


async def create_load(hass: HomeAssistant, entry: MockConfigEntry, power: dict[str, Any] | None = None) -> Any:
    """Add a heater load through the two forms."""
    result = await load_to_action(hass, entry)
    assert result["step_id"] == "power", result
    return await submit(hass, result, {"rated_w": 1500, **(power or {})})
