"""Pure validation of the tier form: form input in, stored data out, or ``SourceInvalid``."""

from collections.abc import Collection, Mapping, Sequence
from typing import Any

from custom_components.load_shedder.config_flow_handler.site import BATTERY
from custom_components.load_shedder.const import TIER_PRESET_BANDS_PCT

from .source import SourceInvalid

# Key of the nested band in the form-shaped input of ``build_tier``; no form field has this name.
BAND_INPUT = "battery_band"
TIER_PRESETS = ("none", "conservative", "balanced", "aggressive")
STALE_POLICIES = ("hold", "shed")
PRESET_CUSTOM = "custom"
_PRESET_BANDS: dict[str, tuple[float, float]] = dict(zip(TIER_PRESETS[1:], TIER_PRESET_BANDS_PCT, strict=True))


def preset_of(data: Mapping[str, Any]) -> str:
    """
    Name the preset a stored tier's thresholds match.

    Returns:
        ``none`` without thresholds, the preset whose pair equals them, otherwise ``custom``.

    """
    shed = data.get("shed_below")
    restore = data.get("restore_above")
    if shed is None and restore is None:
        return "none"
    for name, band in _PRESET_BANDS.items():
        if (shed, restore) == band:
            return name
    return PRESET_CUSTOM


def preset_band(preset: str) -> tuple[float, float] | None:
    """
    Look up the thresholds of a band preset.

    Returns:
        The (shed below, restore above) pair, or None for ``none``, ``custom`` and unknown names.

    """
    return _PRESET_BANDS.get(preset)


def tier_form(data: Mapping[str, Any]) -> dict[str, Any]:
    """
    Turn stored tier data into the input shape of ``build_tier`` (the band keys gathered under ``BAND_INPUT``).

    Returns:
        The form values.

    """
    band = {key: data[key] for key in ("shed_below", "restore_above", "band_applies_on") if key in data}
    return {**data, BAND_INPUT: band}


def allowed_with_preset(
    submitted: Sequence[str], *, default: Sequence[str], preset: str, battery_offered: bool
) -> list[str]:
    """
    Add the battery to the allowed sources when a band preset is picked and the list was left as pre-filled.

    A hand-picked list keeps the choice; the caller warns about it instead.

    Returns:
        The allowed sources to store.

    """
    if (
        battery_offered
        and preset_band(preset) is not None
        and BATTERY not in submitted
        and set(submitted) == set(default)
    ):
        return [*submitted, BATTERY]
    return list(submitted)


def band_without_battery(allowed: Collection[str], preset: str) -> bool:
    """
    Tell whether a band preset sits on a tier that may not run on the battery, so the band would never count.

    Returns:
        True for a band preset and a list without the battery.

    """
    return preset_band(preset) is not None and BATTERY not in allowed


def _band(band: Mapping[str, Any], applies_choices: Collection[str], band_unit: str) -> dict[str, Any]:
    """
    Read the battery band: fill it from a preset when empty and check it.

    Returns:
        The thresholds (both or neither) and the sources the band applies on.

    Raises:
        SourceInvalid: A percent preset on a volt band, only one threshold, or restore not above shed.

    """
    if band_unit != "%" and band.get("preset", "none") != "none":
        raise SourceInvalid("preset_needs_percent", "preset")
    shed = band.get("shed_below")
    restore = band.get("restore_above")
    preset = _PRESET_BANDS.get(band.get("preset", "none"))
    if shed is None and restore is None and preset is not None:
        shed, restore = preset
    if (shed is None) != (restore is None):
        raise SourceInvalid("band_incomplete", "restore_above")
    result: dict[str, Any] = {}
    if shed is not None and restore is not None:
        if restore <= shed:
            raise SourceInvalid("band_hysteresis", "restore_above")
        result["shed_below"] = shed
        result["restore_above"] = restore
    applies = [source for source in band.get("band_applies_on", ()) if source in applies_choices]
    result["band_applies_on"] = applies or ["battery"]
    return result


def build_tier(
    user_input: Mapping[str, Any],
    *,
    taken_levels: Collection[int],
    allowed_choices: Collection[str],
    has_battery: bool,
    has_solar: bool,
    band_unit: str = "%",
) -> dict[str, Any]:
    """
    Check the tier form and build the stored data.

    ``allowed_choices`` are the source ids a tier may allow (grid and generator ids, ``battery`` when there is one).
    ``band_unit`` is the unit of the battery band, "%" or "V"; presets are percent only.

    Returns:
        The stored tier, under the ``TierSpec`` field names.

    Raises:
        SourceInvalid: The name is empty, the level is taken, no source is allowed, or the band is wrong.

    """
    name = str(user_input["name"]).strip()
    if not name:
        raise SourceInvalid("name_required", "name")
    level = int(user_input["level"])
    if level in taken_levels:
        raise SourceInvalid("level_in_use", "level")
    allowed = [source for source in user_input.get("allowed_sources", ()) if source in allowed_choices]
    if not allowed:
        raise SourceInvalid("allowed_sources_required", "allowed_sources")
    data: dict[str, Any] = {"name": name, "level": level, "allowed_sources": allowed}
    if has_battery:
        data.update(_band(user_input.get(BAND_INPUT) or {}, allowed_choices, band_unit))
    if user_input.get("permission_entity"):
        data["permission_entity"] = user_input["permission_entity"]
    if has_solar and user_input.get("surplus_min_w") is not None:
        data["surplus_min_w"] = user_input["surplus_min_w"]
    data["stale_policy"] = user_input.get("stale_policy", "hold")
    return data
