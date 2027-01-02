"""Pure rules of the site options: build the stored options from the form, and check them as stored."""

from collections.abc import Iterable, Mapping
from typing import Any

from .limits import OPTION_LIMITS, check_limits, limit_payload
from .source import SourceInvalid

SECTION_HOUSE_LOAD = "house_load"
SECTION_ADVANCED = "advanced"
ADVANCED_KEYS = ("restore_gap_s", "settle_s", "slow_sensor_warn_s", "notify_rate_limit_s")
DURATION_FIELDS = ("override_durations_min", "pause_durations_min")


def _whole(value: Any) -> int:
    """
    Read one whole number of minutes.

    Raises:
        ValueError: The value is a fraction or not a number.

    """
    whole = int(value)  # a non-finite float keeps raising as before
    if isinstance(value, float) and value != whole:
        raise ValueError(value)
    return whole


def minutes(values: Iterable[Any]) -> list[int] | None:
    """
    Convert chosen durations to sorted, unique whole minutes.

    Returns:
        The minutes, or None when one value is not a positive whole number.

    """
    try:
        converted = {_whole(value) for value in values}
    except ValueError:
        return None
    if not converted or min(converted) <= 0:
        return None
    return sorted(converted)


def build_options(user_input: Mapping[str, Any]) -> tuple[dict[str, Any], dict[str, str]]:
    """
    Turn the form input into the flat options the entry stores.

    Returns:
        The options and the form errors.

    """
    options = {key: value for key, value in user_input.items() if key not in {SECTION_HOUSE_LOAD, SECTION_ADVANCED}}
    errors: dict[str, str] = {}
    for key in DURATION_FIELDS:
        chosen = minutes(user_input.get(key, []))
        if chosen is None:
            errors[key] = "invalid_duration"
        else:
            options[key] = chosen
    house = dict(user_input.get(SECTION_HOUSE_LOAD, {}))
    if house.get("mode") == "measured" and not house.get("entity_id"):
        errors[SECTION_HOUSE_LOAD] = "house_load_entity_required"
    options["house_load"] = {key: value for key, value in house.items() if value}
    options.update({key: value for key, value in user_input.get(SECTION_ADVANCED, {}).items() if key in ADVANCED_KEYS})
    return options, errors


def check_options(
    options: Mapping[str, Any], limits: dict[str, dict[str, float | str]] | None = None
) -> dict[str, str]:
    """
    Check the stored options; absent keys pass.

    ``limits``, when given, is filled with the limit of the field whose error was recorded, if it carries one.

    Returns:
        The error key of each invalid field.

    """
    errors: dict[str, str] = {}
    for key in DURATION_FIELDS:
        if key in options and minutes(options[key]) is None:
            errors[key] = "invalid_duration"
    house = options.get(SECTION_HOUSE_LOAD)
    if house is not None and house.get("mode") == "measured" and not house.get("entity_id"):
        errors[SECTION_HOUSE_LOAD] = "house_load_entity_required"
    try:
        check_limits(options, OPTION_LIMITS)
    except SourceInvalid as err:
        if err.field not in errors:
            errors[err.field] = err.key
            if limits is not None and err.limit is not None:
                limits[err.field] = limit_payload(err.limit)
    return errors
