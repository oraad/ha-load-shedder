"""
Export the parser defaults, the form limits and the error codes the admin editors read.

Run ``.venv/bin/python -m tests.editor_defaults`` to rewrite ``frontend/src/admin/settings/defaults.json``;
``tests/test_editor_defaults.py`` fails while the file is stale. The JSON is formatted here, never by prettier.
"""

from collections.abc import Mapping
import dataclasses
import json
from pathlib import Path
import re
from typing import Any

from custom_components.load_shedder.config_flow_handler import load_edit, tier_flow
from custom_components.load_shedder.config_flow_handler.schemas.input_group import (
    group_input_schema,
    group_members_schema,
    group_mode_schema,
    group_position_schema,
)
from custom_components.load_shedder.config_flow_handler.schemas.load import power_schema, target_schema, tuning_schema
from custom_components.load_shedder.config_flow_handler.schemas.options import options_schema
from custom_components.load_shedder.config_flow_handler.schemas.source import (
    add_schema,
    advanced_schema,
    cap_schema,
    generator_schema,
)
from custom_components.load_shedder.config_flow_handler.schemas.tier import tier_advanced_schema, tier_schema
from custom_components.load_shedder.config_flow_handler.validators.limits import (
    BAND_MAX,
    GROUP_LIMITS,
    SOURCE_LIMITS,
    Limit,
)
from custom_components.load_shedder.config_flow_handler.validators.load import LOAD_DOMAINS, load_defaults
from custom_components.load_shedder.config_flow_handler.validators.site import INVALID_ITEM
from custom_components.load_shedder.config_flow_handler.validators.source import (
    GENERATOR_TIMING_DEFAULTS_S,
    LINE_LIVE_DEFAULTS,
    SIGN_VALUES,
)
from custom_components.load_shedder.config_flow_handler.validators.tier import TIER_PRESETS, preset_band
from custom_components.load_shedder.const import (
    DEFAULT_CAP_PROFILE,
    DEFAULT_CAP_TARGET_PCT,
    DEFAULT_NOMINAL_V,
    DEFAULT_PF_AMPS_FROM_WATTS,
    NOMINAL_VOLTAGE_BY_COUNTRY,
)
from custom_components.load_shedder.data import SiteSpec
from homeassistant.data_entry_flow import section
from homeassistant.helpers import selector

JSON_PATH = Path(__file__).parents[1] / "frontend/src/admin/settings/defaults.json"
_VALIDATORS = Path(__file__).parents[1] / "custom_components/load_shedder/config_flow_handler/validators"
_SECTION_PREFIX = {"house_load": "house_load."}
_SITE_SKIPPED = {"name", "nominal_v", "house_load"}

Fields = dict[str, dict[str, Any]]

_SKIP = None
_OPTION = [{"value": "x", "label": "x"}]
_SOURCE_PATHS: dict[str, str | None] = {
    "name": "name",
    "sensors": "sensors",
    "breaker_a": _SKIP,
    "shared_with": _SKIP,
    "can_start": _SKIP,
    **{
        key: f"cap.{key}"
        for key in (
            "max_current_a",
            "max_power_w",
            "target_pct",
            "profile",
            "tolerant_over_pct",
            "tolerant_duration_s",
            "inverter_enforced",
            "inverter_limit_entity",
        )
    },
    "output.output_entity": "generator.output_entity",
    "output.output_mode": "generator.output_mode",
    "starting.entity_id": "generator.starting",
    "starting.state_map": "generator.starting",
    "starting.warmup_s": "generator.warmup_s",
    **{
        f"start_conditions.{key}": f"generator.{key}"
        for key in ("start_soc_below", "start_load_above_w", "start_permission_entity")
    },
    **{
        f"stop_conditions.{key}": f"generator.{key}"
        for key in ("stop_soc_above", "stop_load_below_w", "stop_when_source_available")
    },
    **{
        f"quiet_hours.{key}": f"generator.{key}"
        for key in ("quiet_start", "quiet_end", "quiet_start_soc_below", "quiet_start_load_above_w")
    },
    **{
        f"timings.{key}": f"generator.{key}"
        for key in ("min_run_s", "max_run_s", "cooldown_s", "rest_s", "fail_start_s", "fail_stop_s")
    },
    "household_may_start": "generator.household_may_start",
    "flow.threshold": "flow.threshold",
    "flow.sign": "flow.sign",
    "flow.max_age_s": "flow.max_age_s",
    "line_live.threshold": "evidence:line_live.threshold",
    "line_live.on_states": "evidence:line_live.on_states",
    "line_live.max_age_s": "evidence:line_live.max_age_s",
    "hint.entity_id": "evidence:hint.entity_id",
    "voltage.nominal_v": "voltage.nominal_v",
    "voltage.min_v": "voltage.min_v",
    "voltage.pf_estimate": "voltage.pf_estimate",
    "power_sign": "battery.power_sign",
    "capacity_kwh": "battery.capacity_kwh",
    "inverter_limit_w": "battery.inverter_limit_w",
    "inverter_output_entity": "battery.inverter_output_entity",
}
# The battery page has its own field of the same name as the breaker-limit one.
_BATTERY_PATHS: dict[str, str | None] = {
    **_SOURCE_PATHS,
    "inverter_limit_entity": "battery.inverter_limit_entity",
}
_GROUP_PATHS: dict[str, str | None] = {
    "name": "name",
    "members": "members",
    "mode": "mode",
    "preferred": "preferred",
    "input_present.entity_id": "input_present.entity_id",
    "input_present.threshold": "input_present.threshold",
    "input_present.on_states": "input_present.on_states",
    "input_present.max_age_s": "input_present.max_age_s",
    "entity_id": "position.entity_id",
}
_DYNAMIC_CHOICES = (
    "generator.stop_when_source_available",
    "members",
    "preferred",
)
NOT_DEFAULTED = {
    "voltage.nominal_v": "the site's nominal voltage, which the editor shows from the stored value",
    "voltage.min_v": "85 % of the stored nominal voltage",
    "flow.threshold": "50 W for a power sensor, 0.2 A for a current sensor; inference always writes it",
    "evidence:line_live.threshold": "a share of the nominal voltage; inference always writes it",
    "input_present.threshold": "a share of the nominal voltage; inference always writes it",
}


def _plain(value: Any) -> Any:
    """
    Turn tuples into lists and whole floats into ints, so the JSON reads like the source.

    Returns:
        The value in JSON shape.

    """
    if isinstance(value, tuple | list):
        return [_plain(item) for item in value]
    if isinstance(value, float) and value.is_integer():
        return int(value)
    return value


def _describe(chooser: Any) -> dict[str, Any]:
    """
    Read the limits and filters off one selector.

    Returns:
        The ``Fields`` entry, without a default.

    """
    config = chooser.config
    out: dict[str, Any] = {}
    if isinstance(chooser, selector.NumberSelector):
        for key, name in (("min", "min"), ("max", "max"), ("step", "step"), ("unit_of_measurement", "unit")):
            if config.get(key) is not None:
                out[name] = _plain(config[key])
    elif isinstance(chooser, selector.EntitySelector):
        if config.get("domain"):
            out["domains"] = list(config["domain"])
        if config.get("device_class"):
            out["device_class"] = list(config["device_class"])
        if config.get("multiple"):
            out["multiple"] = True
    elif isinstance(chooser, selector.SelectSelector):
        if config.get("options"):
            out["choices"] = [item if isinstance(item, str) else item["value"] for item in config["options"]]
        if config.get("multiple"):
            out["multiple"] = True
    return out


def _walk(schema: Any, prefix: str = "") -> Fields:
    """
    Walk a schema into ``Fields``, entering sections with their stored prefix.

    Returns:
        One entry per field, keyed by its stored path.

    """
    fields: Fields = {}
    for marker, value in schema.schema.items():
        key = str(marker.schema)
        if isinstance(value, section):
            fields.update(_walk(value.schema, prefix if key == "advanced" else prefix + _SECTION_PREFIX[key]))
        else:
            fields[prefix + key] = _describe(value)
    return fields


def _merge(fields: Fields, defaults: Mapping[str, Any]) -> Fields:
    for key, value in defaults.items():
        fields.setdefault(key, {})["default"] = _plain(value)
    return fields


def _options() -> Fields:
    fields = _walk(options_schema({}, has_battery=True, default_nominal_v=DEFAULT_NOMINAL_V))
    defaults = {
        field.name: field.default
        for field in dataclasses.fields(SiteSpec)
        if field.name not in _SITE_SKIPPED and field.default is not dataclasses.MISSING
    }
    return _merge(fields, {**defaults, "house_load.mode": "none"})


def _tier() -> Fields:
    fields = _walk(tier_schema({}, source_options=[], level_default=1, presets=list(TIER_PRESETS)))
    fields.update(_walk(tier_advanced_schema({}, source_options=[], band_unit="%", has_solar=True)))
    return _merge(fields, tier_flow._SHOWN_DEFAULTS)  # noqa: SLF001


def _load() -> Fields:
    fields = _walk(target_schema({}, []))
    fields.update(_walk(power_schema({}, with_current=True)))
    fields.update(_walk(tuning_schema({})))
    return _merge(fields, load_edit._ABSENT_DEFAULTS)  # noqa: SLF001


def _form_paths(schema: Any, paths: Mapping[str, str | None]) -> Fields:
    """
    Walk a schema whose form keys are mapped to stored paths by an explicit table.

    Raises:
        KeyError: A form key has no entry in ``paths``, so a new form field cannot be missed.

    Returns:
        One entry per stored path; form keys that share a path are merged.

    """
    fields: Fields = {}
    for marker, value in schema.schema.items():
        key = str(marker.schema)
        if isinstance(value, section):
            nested = {f"{key}.{inner}": described for inner, described in _form_paths_raw(value.schema).items()}
        else:
            nested = {key: _describe(value)}
        for form_key, described in nested.items():
            if form_key not in paths:
                raise KeyError(f"form field {form_key!r} has no stored path")
            if (stored := paths[form_key]) is not None:
                fields.setdefault(stored, {}).update(described)
    return fields


def _form_paths_raw(schema: Any) -> Fields:
    return {str(marker.schema): _describe(value) for marker, value in schema.schema.items()}


def _limits(fields: Fields, limits: Mapping[str, Limit]) -> None:
    """Set the limits of the table on the fields the forms have, so a duration carries its stored seconds."""
    for path, limit in limits.items():
        if path in fields:
            fields[path].update(
                {
                    key: _plain(value)
                    for key, value in (
                        ("min", limit.min),
                        ("max", limit.max),
                        ("step", limit.step),
                        ("unit", limit.unit),
                    )
                    if value is not None
                }
            )


def _finish(fields: Fields, defaults: Mapping[str, Any]) -> Fields:
    for path in _DYNAMIC_CHOICES:
        if path in fields:
            fields[path].pop("choices", None)
    return _merge(fields, defaults)


def _source() -> Fields:
    fields = _form_paths(add_schema("grid", {}, shared_options=_OPTION), _SOURCE_PATHS)
    fields.update(_form_paths(cap_schema({}), _SOURCE_PATHS))
    fields.update(_form_paths(generator_schema({}, other_sources=_OPTION), _SOURCE_PATHS))
    grid = {"flow": {"entity_id": "sensor.p"}, "evidence": [{"role": "line_live", "entity_id": "sensor.v"}]}
    for numeric in (True, False):
        for path, described in _form_paths(
            advanced_schema("grid", grid, line_numeric=numeric, nominal_v=DEFAULT_NOMINAL_V), _SOURCE_PATHS
        ).items():
            fields.setdefault(path, {}).update(described)
    fields.update(_form_paths(advanced_schema("battery", {}, line_numeric=False, nominal_v=0), _BATTERY_PATHS))
    _limits(fields, SOURCE_LIMITS)
    for path in ("flow.sign", "battery.power_sign"):
        fields[path]["choices"] = list(SIGN_VALUES.values())
    defaults = {
        "cap.target_pct": DEFAULT_CAP_TARGET_PCT,
        "cap.profile": DEFAULT_CAP_PROFILE,
        "cap.inverter_enforced": False,
        "flow.sign": SIGN_VALUES["normal"],
        "flow.max_age_s": LINE_LIVE_DEFAULTS["max_age_s"],
        "evidence:line_live.max_age_s": LINE_LIVE_DEFAULTS["max_age_s"],
        "evidence:line_live.on_states": LINE_LIVE_DEFAULTS["on_states"],
        "voltage.pf_estimate": DEFAULT_PF_AMPS_FROM_WATTS,
        "generator.output_mode": "hold",
        "generator.household_may_start": False,
        "battery.power_sign": SIGN_VALUES["normal"],
        **{f"generator.{key}": value for key, value in GENERATOR_TIMING_DEFAULTS_S.items()},
    }
    return _finish(fields, defaults)


def _group() -> Fields:
    options = _OPTION
    fields = _form_paths(group_members_schema({}, options), _GROUP_PATHS)
    fields.update(_form_paths(group_input_schema({}), _GROUP_PATHS))
    fields.update(_form_paths(group_mode_schema({}, options), _GROUP_PATHS))
    fields.update(_form_paths(group_position_schema({}), _GROUP_PATHS))
    _limits(fields, GROUP_LIMITS)
    defaults = {
        "mode": "manual",
        "input_present.on_states": LINE_LIVE_DEFAULTS["on_states"],
        "input_present.max_age_s": LINE_LIVE_DEFAULTS["max_age_s"],
    }
    return _finish(fields, defaults)


def _error_codes() -> list[str]:
    codes = {"battery_exists", INVALID_ITEM}
    for path in _VALIDATORS.glob("*.py"):
        text = path.read_text()
        codes.update(re.findall(r'SourceInvalid\(\s*"(\w+)"', text))
        codes.update(re.findall(r'_checked_map\([^\n]*?,\s*"(\w+)",\s*[\w"]+\)', text))
        if path.name == "options.py":
            codes.update(re.findall(r'errors\[[^\]]+\]\s*=\s*"(\w+)"', text))
    return sorted(codes)


def build() -> dict[str, Any]:
    """
    Build the JSON document the editors import.

    Returns:
        The field lists with their defaults and limits, the per-domain load tuning, the nominal voltages, the band
        presets, the largest band and the error codes.

    """
    return {
        "options": _options(),
        "tier": _tier(),
        "load": _load(),
        "source": _source(),
        "input_group": _group(),
        "load_defaults_by_domain": {domain: load_defaults(domain) for domain in LOAD_DOMAINS},
        "nominal_v_by_country": NOMINAL_VOLTAGE_BY_COUNTRY,
        "nominal_v_default": DEFAULT_NOMINAL_V,
        "presets": {name: list(preset_band(name) or ()) for name in TIER_PRESETS[1:]},
        "band_max": BAND_MAX,
        "error_codes": _error_codes(),
    }


if __name__ == "__main__":
    JSON_PATH.write_text(json.dumps(build(), indent=2, sort_keys=True) + "\n")
