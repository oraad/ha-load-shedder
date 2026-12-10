"""Tests for the config models and their parsing."""

import pytest
from pytest_homeassistant.common import MockConfigEntry

from custom_components.load_shedder.const import DOMAIN
from custom_components.load_shedder.data import SiteConfig, nominal_voltage_for_country, parse_entry
from homeassistant.config_entries import ConfigSubentryData


def _subentry(subentry_type: str, subentry_id: str, data: dict) -> ConfigSubentryData:
    return ConfigSubentryData(
        data=data, subentry_id=subentry_id, subentry_type=subentry_type, title=subentry_id, unique_id=None
    )


def test_parse_entry_minimal() -> None:
    """An entry without subentries parses to an empty site with safe defaults."""
    entry = MockConfigEntry(domain=DOMAIN, data={"name": "Home"})
    config = parse_entry(entry)
    assert isinstance(config, SiteConfig)
    assert config.site.name == "Home"
    assert config.sources == {}
    assert config.groups == {}
    assert config.tiers == ()
    assert config.loads == {}
    assert config.site.monitor_only is True
    assert config.site.battery_floor_pct == 20


def test_parse_entry_sorts_tiers_by_level() -> None:
    """Tiers come back ordered by ascending level."""
    entry = MockConfigEntry(
        domain=DOMAIN,
        data={"name": "Home"},
        subentries_data=[
            _subentry("tier", "t3", {"name": "Three", "level": 3, "allowed_sources": ["grid"]}),
            _subentry("tier", "t1", {"name": "One", "level": 1, "allowed_sources": ["grid"]}),
            _subentry("tier", "t2", {"name": "Two", "level": 2, "allowed_sources": ["grid"]}),
        ],
    )
    tiers = parse_entry(entry).tiers
    assert [tier.level for tier in tiers] == [1, 2, 3]
    assert [tier.name for tier in tiers] == ["One", "Two", "Three"]
    assert tiers[0].allowed_sources == frozenset({"grid"})


def test_parse_entry_source_generator() -> None:
    """A generator source keeps its cap and generator defaults, nested specs as dicts."""
    entry = MockConfigEntry(
        domain=DOMAIN,
        data={"name": "Home"},
        subentries_data=[
            _subentry(
                "source",
                "gen1",
                {
                    "kind": "generator",
                    "name": "Genset",
                    "cap": {"max_current_a": 5, "max_power_w": None},
                    "generator": {"starting": {"entity_id": "binary_sensor.start", "role": "status"}},
                    "evidence": [{"entity_id": "sensor.gen_power", "role": "flow", "threshold": 10}],
                },
            )
        ],
    )
    source = parse_entry(entry).sources["gen1"]
    assert source.id == "gen1"
    assert source.cap is not None
    assert source.cap.max_current_a == 5
    assert source.cap.profile == "strict"
    assert source.generator is not None
    assert source.generator.min_run_s == 1800
    assert source.generator.starting is not None
    assert source.generator.starting.entity_id == "binary_sensor.start"
    assert source.evidence[0].threshold == 10


def test_parse_entry_group_load_and_options() -> None:
    """Groups and loads parse, options override entry data, house load is parsed."""
    entry = MockConfigEntry(
        domain=DOMAIN,
        data={"name": "Home", "monitor_only": True},
        options={"monitor_only": False, "house_load": {"mode": "measured", "entity_id": "sensor.house"}},
        subentries_data=[
            _subentry(
                "input_group",
                "g1",
                {
                    "name": "Mains",
                    "input_present": {"entity_id": "binary_sensor.mains", "role": "line_live"},
                    "members": ["grid1"],
                    "mode": "ats",
                },
            ),
            _subentry(
                "load",
                "l1",
                {
                    "name": "AC",
                    "entity_id": "climate.ac",
                    "tier_id": "t1",
                    "order": 1,
                    "action": {"kind": "set_hvac_mode", "value": "off"},
                    "power_entity": None,
                    "current_entity": None,
                    "rated_w": 1500,
                    "surge_factor": 3,
                    "min_on_s": 60,
                    "min_off_s": 300,
                },
            ),
        ],
    )
    config = parse_entry(entry)
    assert config.site.monitor_only is False
    assert config.site.house_load.mode == "measured"
    assert config.site.house_load.entity_id == "sensor.house"
    assert config.groups["g1"].members == ("grid1",)
    assert config.groups["g1"].input_present.role == "line_live"
    assert config.loads["l1"].action.kind == "set_hvac_mode"
    assert config.loads["l1"].override_allowed is True


def test_parse_entry_ignores_unknown_subentry_type() -> None:
    """A subentry of an unknown type is skipped."""
    entry = MockConfigEntry(
        domain=DOMAIN,
        data={"name": "Home"},
        subentries_data=[_subentry("mystery", "x", {})],
    )
    config = parse_entry(entry)
    assert not config.sources
    assert not config.loads


@pytest.mark.parametrize(
    ("country", "expected"),
    [("LB", 220), ("US", 120), ("CA", 120), ("MX", 120), ("JP", 100), ("TW", 110), ("DE", 230), (None, 230)],
)
def test_nominal_voltage_for_country(country: str | None, expected: float) -> None:
    """Nominal voltage follows the country, 230 V otherwise."""
    assert nominal_voltage_for_country(country) == expected
