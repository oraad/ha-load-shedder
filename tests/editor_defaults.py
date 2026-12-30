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
from custom_components.load_shedder.config_flow_handler.schemas.load import power_schema, target_schema, tuning_schema
from custom_components.load_shedder.config_flow_handler.schemas.options import options_schema
from custom_components.load_shedder.config_flow_handler.schemas.tier import tier_advanced_schema, tier_schema
from custom_components.load_shedder.config_flow_handler.validators.limits import BAND_MAX
from custom_components.load_shedder.config_flow_handler.validators.load import LOAD_DOMAINS, load_defaults
from custom_components.load_shedder.config_flow_handler.validators.site import INVALID_ITEM
from custom_components.load_shedder.config_flow_handler.validators.tier import TIER_PRESETS, preset_band
from custom_components.load_shedder.const import DEFAULT_NOMINAL_V, NOMINAL_VOLTAGE_BY_COUNTRY
from custom_components.load_shedder.data import SiteSpec
from homeassistant.data_entry_flow import section
from homeassistant.helpers import selector

JSON_PATH = Path(__file__).parents[1] / "frontend/src/admin/settings/defaults.json"
_VALIDATORS = Path(__file__).parents[1] / "custom_components/load_shedder/config_flow_handler/validators"
_SECTION_PREFIX = {"house_load": "house_load."}
_SITE_SKIPPED = {"name", "nominal_v", "house_load"}

Fields = dict[str, dict[str, Any]]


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
        "load_defaults_by_domain": {domain: load_defaults(domain) for domain in LOAD_DOMAINS},
        "nominal_v_by_country": NOMINAL_VOLTAGE_BY_COUNTRY,
        "nominal_v_default": DEFAULT_NOMINAL_V,
        "presets": {name: list(preset_band(name) or ()) for name in TIER_PRESETS[1:]},
        "band_max": BAND_MAX,
        "error_codes": _error_codes(),
    }


if __name__ == "__main__":
    JSON_PATH.write_text(json.dumps(build(), indent=2, sort_keys=True) + "\n")
