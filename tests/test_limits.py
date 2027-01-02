"""The limits table: the form selectors and the whole-site check read the same numbers."""

from typing import Any

import pytest

from custom_components.load_shedder.config_flow_handler.schemas.input_group import group_input_schema
from custom_components.load_shedder.config_flow_handler.schemas.load import (
    power_schema,
    target_schema,
    tuning_schema,
    value_spec,
)
from custom_components.load_shedder.config_flow_handler.schemas.options import options_schema
from custom_components.load_shedder.config_flow_handler.schemas.source import (
    add_schema,
    advanced_schema,
    cap_schema,
    generator_schema,
)
from custom_components.load_shedder.config_flow_handler.schemas.tier import tier_advanced_schema, tier_schema
from custom_components.load_shedder.config_flow_handler.validators.limits import (
    GROUP_LIMITS,
    LOAD_LIMITS,
    OPTION_LIMITS,
    SOURCE_BAND_KEYS,
    SOURCE_LIMITS,
    TIER_LIMITS,
    Limit,
    band_limit,
    check_limits,
    limit_payload,
    value_at,
)
from custom_components.load_shedder.config_flow_handler.validators.load import value_limits
from custom_components.load_shedder.config_flow_handler.validators.source import SourceInvalid
from homeassistant.helpers import selector

TABLES = {**OPTION_LIMITS, **TIER_LIMITS, **LOAD_LIMITS}
BAND_KEYS = ("shed_below", "restore_above")


def _numbers(schema: Any, found: dict[str, selector.NumberSelector]) -> None:
    for marker, validator in schema.schema.items():
        if isinstance(validator, selector.NumberSelector):
            found[str(marker)] = validator
        elif hasattr(validator, "schema") and hasattr(validator.schema, "schema"):
            _numbers(validator.schema, found)


def _selectors(band_unit: str) -> dict[str, selector.NumberSelector]:
    found: dict[str, selector.NumberSelector] = {}
    schemas = (
        options_schema({}, has_battery=True, default_nominal_v=230),
        tier_schema({}, source_options=[], level_default=1, presets=None),
        tier_advanced_schema({}, source_options=[], band_unit=band_unit, has_solar=True),
        target_schema({}, []),
        power_schema({}, with_current=True),
        tuning_schema({}),
    )
    for schema in schemas:
        _numbers(schema, found)
    return found


@pytest.mark.parametrize("unit", ["%", "V"])
def test_selectors_use_the_limits_table(unit: str) -> None:
    """Each number selector equals its table entry; every table key but the duration lists has a selector."""
    found = _selectors(unit)
    for key, selected in found.items():
        limit = band_limit(unit) if key in BAND_KEYS else TABLES[key]
        config = selected.config
        assert config["min"] == limit.min, key
        assert config["max"] == limit.max, key
        assert config["step"] == limit.step, key
        assert config.get("unit_of_measurement") == limit.unit, key
    assert set(TABLES) - found.keys() == {"override_durations_min", "pause_durations_min"}
    assert set(BAND_KEYS) <= found.keys()


@pytest.mark.parametrize("unit", ["%", "V"])
@pytest.mark.parametrize("key", [*TABLES, *BAND_KEYS])
def test_limits_refuse_outside_accept_bounds(key: str, unit: str) -> None:
    """Just outside a bound is out_of_range, the bounds pass, and a bool or a string is invalid_format."""
    limit = band_limit(unit) if key in BAND_KEYS else TABLES[key]
    limits = {key: limit}
    scalar: Any = lambda value: [value] if key.endswith("durations_min") else value  # noqa: E731
    with pytest.raises(SourceInvalid) as low:
        check_limits({key: scalar(limit.min - 0.001)}, limits)
    assert (low.value.key, low.value.field) == ("out_of_range", key)
    if limit.max is not None:
        with pytest.raises(SourceInvalid) as high:
            check_limits({key: scalar(limit.max + 0.001)}, limits)
        assert (high.value.key, high.value.field) == ("out_of_range", key)
        check_limits({key: scalar(limit.max)}, limits)
    check_limits({key: scalar(limit.min)}, limits)
    for odd in (True, "5"):
        with pytest.raises(SourceInvalid) as err:
            check_limits({key: scalar(odd)}, limits)
        assert err.value.key == "invalid_format"


def test_list_elements_checked() -> None:
    """A list is checked element by element."""
    with pytest.raises(SourceInvalid) as err:
        check_limits({"override_durations_min": [60, 0]}, {"override_durations_min": Limit(1, None)})
    assert err.value.key == "out_of_range"


def test_list_where_a_number_belongs_is_invalid_format() -> None:
    """A scalar field refuses a list."""
    with pytest.raises(SourceInvalid) as err:
        check_limits({"margin_w": [5]}, OPTION_LIMITS)
    assert (err.value.key, err.value.field) == ("invalid_format", "margin_w")


def test_blank_values_are_skipped() -> None:
    """None, empty text and an empty list are not checked."""
    check_limits({"margin_w": None, "nominal_v": "", "override_durations_min": []}, OPTION_LIMITS)


@pytest.mark.parametrize(
    ("kind", "attributes"),
    [
        ("set_temperature", {"min_temp": 16, "max_temp": 30}),
        ("set_number", {}),
        ("set_number", {"min": 0, "max": 10, "step": 0.5}),
        ("set_number", {"min": "x", "max": True, "step": -1}),
    ],
)
def test_value_limits_match_value_spec(kind: str, attributes: dict[str, Any]) -> None:
    """The form's value input and the server's value check share one rule, whatever the entity reports."""
    spec = value_spec(kind, attributes)
    limit = value_limits(kind, attributes)
    assert (spec["min"], spec["max"], spec["step"]) == (limit.min, limit.max, limit.step)


def _source_with(path: str, value: Any) -> dict[str, Any]:
    """A stored generator with one number set."""
    head, _, key = path.partition(".")
    if head.startswith("evidence:"):
        return {"kind": "generator", "evidence": [{"role": head.partition(":")[2], key: value}]}
    return {"kind": "generator", head: {key: value}}


@pytest.mark.parametrize(
    ("path", "value"),
    [
        ("cap.target_pct", 0),
        ("evidence:line_live.max_age_s", 0),
        ("voltage.pf_estimate", 1.5),
        ("generator.min_run_s", -1),
    ],
)
def test_source_value_out_of_range(path: str, value: float) -> None:
    """A stored source number outside its row is out_of_range, keyed by its path."""
    with pytest.raises(SourceInvalid) as err:
        check_limits(_source_with(path, value), SOURCE_LIMITS)
    assert (err.value.key, err.value.field) == ("out_of_range", path)


@pytest.mark.parametrize("path", [*SOURCE_LIMITS, *GROUP_LIMITS])
def test_source_and_group_bounds(path: str) -> None:
    """Bounds pass, just outside fails, a bool is invalid_format."""
    limits = {**SOURCE_LIMITS, **GROUP_LIMITS}
    limit = limits[path]
    build = (
        (lambda v: {"input_present": {path.partition(".")[2]: v}})
        if path in GROUP_LIMITS
        else (lambda v: _source_with(path, v))
    )
    check_limits(build(limit.min), {path: limit})
    check_limits(build(limit.max), {path: limit})
    for bad in (limit.min - 0.001, limit.max + 0.001):
        with pytest.raises(SourceInvalid) as err:
            check_limits(build(bad), {path: limit})
        assert (err.value.key, err.value.field) == ("out_of_range", path)
    with pytest.raises(SourceInvalid) as err:
        check_limits(build(True), {path: limit})
    assert err.value.key == "invalid_format"


def test_value_at_reads_first_evidence_item_of_role() -> None:
    """The first evidence item of the role is read; a missing role or shape gives None."""
    item = {
        "evidence": [{"role": "status"}, {"role": "line_live", "threshold": 115}, {"role": "line_live", "threshold": 1}]
    }
    assert value_at(item, "evidence:line_live.threshold") == 115
    assert value_at(item, "evidence:hint.max_age_s") is None
    assert value_at({"evidence": "x", "cap": 3}, "evidence:status.max_age_s") is None
    assert value_at({"cap": 3}, "cap.target_pct") is None
    assert value_at({"evidence": ["x"]}, "evidence:status.max_age_s") is None
    assert value_at({"name": "a"}, "name") == "a"


def _source_selectors(unit: str) -> dict[str, selector.NumberSelector]:
    found: dict[str, selector.NumberSelector] = {}
    nested = {
        "flow": "flow",
        "line_live": "evidence:line_live",
        "voltage": "voltage",
        "start_conditions": "generator",
        "stop_conditions": "generator",
        "quiet_hours": "generator",
        "input_present": "input_present",
    }

    def walk(schema: Any, prefix: str | None) -> None:
        for marker, validator in schema.schema.items():
            key = str(marker)
            if isinstance(validator, selector.NumberSelector):
                found[f"{prefix}.{key}" if prefix else key] = validator
            elif hasattr(validator, "schema") and hasattr(validator.schema, "schema"):
                walk(validator.schema, nested.get(key, prefix))

    walk(cap_schema({}), "cap")
    walk(add_schema("grid", {}), "cap")
    walk(generator_schema({}, other_sources=[], battery_unit=unit), "generator")
    walk(advanced_schema("grid", {"flow": {}, "line_live": {}}, line_numeric=True, nominal_v=230), None)
    walk(advanced_schema("battery", {}, line_numeric=True, nominal_v=230), "battery")
    walk(group_input_schema({}), None)
    return found


@pytest.mark.parametrize("unit", ["%", "V"])
def test_source_and_group_selectors_use_the_table(unit: str) -> None:
    """Each number selector of the source and group schemas equals its table row."""
    found = _source_selectors(unit)
    limits = {**SOURCE_LIMITS, **GROUP_LIMITS}
    for path, selected in found.items():
        key = "cap.max_current_a" if path == "cap.breaker_a" else path
        limit = band_limit(unit) if key in SOURCE_BAND_KEYS else limits[key]
        config = selected.config
        assert (config["min"], config["max"], config["step"]) == (limit.min, limit.max, limit.step), path
        assert config.get("unit_of_measurement") == limit.unit, path
    assert {"cap.breaker_a", "voltage.pf_estimate", "input_present.threshold", *SOURCE_BAND_KEYS} <= found.keys()


def test_out_of_range_carries_the_limit() -> None:
    """The error of a number outside its limit names the limit; the payload carries only what is set."""
    with pytest.raises(SourceInvalid) as raised:
        check_limits({"margin_w": -1}, OPTION_LIMITS)
    assert raised.value.key == "out_of_range"
    assert raised.value.limit == OPTION_LIMITS["margin_w"]
    assert limit_payload(OPTION_LIMITS["margin_w"]) == {"min": 0, "max": 100000, "unit": "W"}
    assert limit_payload(OPTION_LIMITS["override_durations_min"]) == {"min": 1}
    assert limit_payload(LOAD_LIMITS["surge_factor"]) == {"min": 1, "max": 20}
