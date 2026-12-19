"""Pure validation of the tier form: form input in, stored data out, or ``SourceInvalid``."""

from collections.abc import Collection, Mapping
from typing import Any

from custom_components.load_shedder.const import TIER_PRESET_BANDS_PCT

from .source import SourceInvalid

BAND = "battery_band"
TIER_PRESETS = ("none", "conservative", "balanced", "aggressive")
STALE_POLICIES = ("hold", "shed")
_PRESET_BANDS = dict(zip(TIER_PRESETS[1:], TIER_PRESET_BANDS_PCT, strict=True))


def _band(band: Mapping[str, Any], applies_choices: Collection[str], band_unit: str) -> dict[str, Any]:
    """
    Read the battery band: fill it from a preset when empty and check it.

    Returns:
        The thresholds (both or neither) and the sources the band applies on.

    Raises:
        SourceInvalid: A percent preset on a volt band, only one threshold, or restore not above shed.

    """
    if band_unit != "%" and band.get("preset", "none") != "none":
        raise SourceInvalid("preset_needs_percent", BAND)
    shed = band.get("shed_below")
    restore = band.get("restore_above")
    preset = _PRESET_BANDS.get(band.get("preset", "none"))
    if shed is None and restore is None and preset is not None:
        shed, restore = preset
    if (shed is None) != (restore is None):
        raise SourceInvalid("band_incomplete", BAND)
    result: dict[str, Any] = {}
    if shed is not None and restore is not None:
        if restore <= shed:
            raise SourceInvalid("band_hysteresis", BAND)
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
        data.update(_band(user_input.get(BAND) or {}, allowed_choices, band_unit))
    if user_input.get("permission_entity"):
        data["permission_entity"] = user_input["permission_entity"]
    if has_solar and user_input.get("surplus_min_w") is not None:
        data["surplus_min_w"] = user_input["surplus_min_w"]
    data["stale_policy"] = user_input.get("stale_policy", "hold")
    return data
