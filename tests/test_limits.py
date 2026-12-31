"""The limits table: the form selectors and the whole-site check read the same numbers."""

from typing import Any

import pytest

from custom_components.load_shedder.config_flow_handler.schemas.load import (
    power_schema,
    target_schema,
    tuning_schema,
    value_spec,
)
from custom_components.load_shedder.config_flow_handler.schemas.options import options_schema
from custom_components.load_shedder.config_flow_handler.schemas.tier import tier_advanced_schema, tier_schema
from custom_components.load_shedder.config_flow_handler.validators.limits import (
    LOAD_LIMITS,
    OPTION_LIMITS,
    TIER_LIMITS,
    Limit,
    band_limit,
    check_limits,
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
