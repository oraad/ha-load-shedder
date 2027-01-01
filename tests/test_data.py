"""Tests for the config models and their parsing."""

from datetime import time

import pytest
from pytest_homeassistant.common import MockConfigEntry

from custom_components.load_shedder.const import DEFAULT_GENERATOR_MAX_RUN_S, DOMAIN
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


def _entry(*subentries: ConfigSubentryData) -> MockConfigEntry:
    return MockConfigEntry(domain=DOMAIN, data={"name": "Home"}, subentries_data=list(subentries))


def _source(data: dict) -> MockConfigEntry:
    return _entry(_subentry("source", "s1", {"kind": "generator", "name": "Gen", **data}))


def test_voltage_parses_with_defaults() -> None:
    """A voltage spec keeps its entities and takes the default power factor."""
    source = parse_entry(
        _source(
            {"voltage": {"current_entity": "sensor.a", "voltage_entity": "sensor.v", "nominal_v": 230, "min_v": 195}}
        )
    ).sources["s1"]
    assert source.voltage is not None
    assert source.voltage.current_entity == "sensor.a"
    assert source.voltage.voltage_entity == "sensor.v"
    assert source.voltage.min_v == 195
    assert source.voltage.pf_estimate == 0.85


def test_battery_parses() -> None:
    """A battery spec parses its measurements and sign."""
    source = parse_entry(
        _source(
            {"battery": {"soc_entity": "sensor.soc", "power_entity": "sensor.p", "power_sign": -1, "capacity_kwh": 10}}
        )
    ).sources["s1"]
    assert source.battery is not None
    assert source.battery.soc_entity == "sensor.soc"
    assert source.battery.voltage_entity is None
    assert source.battery.power_sign == -1
    assert source.battery.capacity_kwh == 10


def test_tolerant_cap_parses() -> None:
    """A tolerant cap keeps both allowance fields."""
    source = parse_entry(
        _source(
            {
                "cap": {
                    "max_current_a": 32,
                    "profile": "tolerant",
                    "tolerant_over_pct": 10,
                    "tolerant_duration_s": 30,
                    "inverter_enforced": True,
                    "inverter_limit_entity": "number.limit",
                }
            }
        )
    ).sources["s1"]
    assert source.cap is not None
    assert source.cap.profile == "tolerant"
    assert source.cap.tolerant_over_pct == 10
    assert source.cap.tolerant_duration_s == 30
    assert source.cap.target_pct == 90
    assert source.cap.inverter_enforced is True
    assert source.cap.inverter_limit_entity == "number.limit"


def test_state_map_parses_to_a_copy() -> None:
    """A status evidence state map is parsed into a plain dict; an empty map is absent."""
    source = parse_entry(
        _source(
            {
                "evidence": [
                    {"entity_id": "sensor.st", "role": "status", "state_map": {"run": "running"}},
                    {"entity_id": "sensor.h", "role": "hint", "state_map": {}},
                ]
            }
        )
    ).sources["s1"]
    assert source.evidence[0].state_map == {"run": "running"}
    assert source.evidence[1].state_map is None


def test_quiet_hours_parse_from_strings() -> None:
    """Quiet hours stored as HH:MM:SS strings become times."""
    source = parse_entry(_source({"generator": {"quiet_start": "22:00:00", "quiet_end": "07:30:00"}})).sources["s1"]
    assert source.generator is not None
    assert source.generator.quiet_start == time(22, 0)
    assert source.generator.quiet_end == time(7, 30)


@pytest.mark.parametrize("field", ["quiet_start", "quiet_end"])
def test_invalid_quiet_time_raises(field: str) -> None:
    """A quiet-hours string that is not a time is an error, not a silent None."""
    with pytest.raises(ValueError, match="time"):
        parse_entry(_source({"generator": {field: "25:99"}}))


def test_generator_max_run_defaults_to_constant() -> None:
    """An absent maximum run is the module default (off)."""
    source = parse_entry(_source({"generator": {}, "flow": {"entity_id": "sensor.f", "role": "flow", "threshold": 1}}))
    assert source.sources["s1"].generator is None
    source = parse_entry(_source({"generator": {"warmup_s": 5}})).sources["s1"]
    assert source.generator is not None
    assert source.generator.max_run_s is DEFAULT_GENERATOR_MAX_RUN_S


def test_empty_dicts_mean_absent() -> None:
    """An empty nested dict is the same as a missing one for every optional spec."""
    source = parse_entry(
        _source({"flow": {}, "cap": {}, "voltage": {}, "generator": {}, "battery": {}, "evidence": []})
    ).sources["s1"]
    assert source.flow is None
    assert source.cap is None
    assert source.voltage is None
    assert source.generator is None
    assert source.battery is None


def test_required_evidence_rejects_empty() -> None:
    """A group without input evidence, or an evidence list holding an empty item, is an error."""
    with pytest.raises(ValueError, match="evidence"):
        parse_entry(_entry(_subentry("input_group", "g1", {"name": "G", "input_present": {}})))
    with pytest.raises(ValueError, match="evidence"):
        parse_entry(_source({"evidence": [{}]}))


@pytest.mark.parametrize("sign", [0, 2, -2, "1", True])
def test_sign_must_be_plus_or_minus_one(sign: object) -> None:
    """Evidence sign and battery power sign accept only 1 and -1."""
    with pytest.raises(ValueError, match="sign"):
        parse_entry(_source({"flow": {"entity_id": "sensor.f", "role": "flow", "sign": sign}}))
    with pytest.raises(ValueError, match="sign"):
        parse_entry(_source({"battery": {"soc_entity": "sensor.s", "power_sign": sign}}))


def _group(subentry_id: str, members: list[str]) -> ConfigSubentryData:
    return _subentry(
        "input_group",
        subentry_id,
        {
            "name": subentry_id,
            "members": members,
            "input_present": {"entity_id": "binary_sensor.m", "role": "line_live"},
        },
    )


def _grid(subentry_id: str, group_id: str | None = None) -> ConfigSubentryData:
    data: dict = {"kind": "grid", "name": subentry_id}
    if group_id is not None:
        data["group_id"] = group_id
    return _subentry("source", subentry_id, data)


def test_group_id_is_derived_from_the_groups() -> None:
    """A source's group is the group that lists it, whatever its stored group_id says."""
    config = parse_entry(_entry(_grid("a", "stale"), _grid("b"), _group("g1", ["a", "b"])))
    assert config.sources["a"].group_id == "g1"
    assert config.sources["b"].group_id == "g1"


def test_deleted_group_leaves_members_ungrouped() -> None:
    """A stored group_id that no existing group backs is ignored."""
    config = parse_entry(_entry(_grid("a", "gone"), _grid("b", "gone")))
    assert config.sources["a"].group_id is None
    assert config.sources["b"].group_id is None


def test_group_not_listing_source_does_not_claim_it() -> None:
    """A group that exists but does not list the source does not keep the stored link alive."""
    config = parse_entry(_entry(_grid("a", "g1"), _group("g1", ["x", "y"])))
    assert config.sources["a"].group_id is None


def test_source_in_two_groups_keeps_the_first_and_warns(caplog: pytest.LogCaptureFixture) -> None:
    """A source listed by two groups belongs to the first; the clash is logged."""
    config = parse_entry(_entry(_grid("a"), _group("g1", ["a", "b"]), _group("g2", ["a", "c"])))
    assert config.sources["a"].group_id == "g1"
    assert "a" in caplog.text
    assert "g2" in caplog.text


def test_parse_battery_inverter_limit_entity() -> None:
    """The optional inverter limit sensor of a battery parses, and is absent by default."""
    source = parse_entry(_source({"battery": {"soc_entity": "sensor.soc", "inverter_limit_entity": "sensor.lim"}}))
    assert source.sources["s1"].battery is not None
    assert source.sources["s1"].battery.inverter_limit_entity == "sensor.lim"
    bare = parse_entry(_source({"battery": {"soc_entity": "sensor.soc"}}))
    assert bare.sources["s1"].battery is not None
    assert bare.sources["s1"].battery.inverter_limit_entity is None
