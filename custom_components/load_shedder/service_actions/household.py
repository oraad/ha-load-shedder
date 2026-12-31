"""Household actions: keep a load on or off, and pause or resume shedding."""

from datetime import timedelta
from math import ceil
from typing import Any

from custom_components.load_shedder.const import DOMAIN
from custom_components.load_shedder.coordinator.overrides import PauseLength
from homeassistant.core import HomeAssistant, ServiceCall
from homeassistant.exceptions import ServiceValidationError

from .targets import Target, raise_if_refused, resolve_entry, resolve_targets


def _minutes(duration: timedelta) -> int:
    return max(1, ceil(duration.total_seconds() / 60))


def _refuse(result: str) -> None:
    """
    Turn an engine verdict other than success into a translated error.

    Raises:
        ServiceValidationError: The verdict was a refusal; its name is the translation key.

    """
    raise ServiceValidationError(translation_domain=DOMAIN, translation_key=result)


async def _check_duration(hass: HomeAssistant, call: ServiceCall, minutes: int, configured: tuple[int, ...]) -> None:
    """
    Refuse a duration longer than the longest configured one when a person who is not an administrator asks.

    Raises:
        ServiceValidationError: The caller is a non-admin user and the duration is too long.

    """
    user_id = call.context.user_id
    if user_id is None or not configured or minutes <= max(configured):
        return
    user = await hass.auth.async_get_user(user_id)
    if user is None or not user.is_admin:
        _refuse("duration_too_long")


async def async_override(hass: HomeAssistant, call: ServiceCall) -> None:
    """Keep the targeted loads on or off for a while, or until the supply changes."""
    data: dict[str, Any] = call.data
    duration: timedelta | None = data.get("duration")
    until_supply_changes: bool = data["until_supply_changes"]
    if duration is not None and until_supply_changes:
        raise ServiceValidationError(translation_domain=DOMAIN, translation_key="duration_or_until_supply")
    targets = resolve_targets(hass, call, "load")
    if duration is not None:
        for target in targets:
            await _check_duration(hass, call, _minutes(duration), target.coordinator.site.site.override_durations_min)
    refused: list[tuple[Target, str]] = []
    for target in targets:
        if duration is not None:
            minutes: int | None = _minutes(duration)
        elif until_supply_changes or data["mode"] == "keep_off":
            minutes = None
        else:
            durations = target.coordinator.site.site.override_durations_min
            minutes = durations[0] if durations else None
        result = await target.coordinator.async_set_override(
            target.subentry_id, data["mode"], minutes, call.context.user_id, until_supply_changes=until_supply_changes
        )
        if result != "granted":
            refused.append((target, result))
    raise_if_refused(refused, "load", len(targets))


async def async_clear_override(hass: HomeAssistant, call: ServiceCall) -> None:
    """End the override of the targeted loads."""
    for target in resolve_targets(hass, call, "load"):
        await target.coordinator.async_clear_override(target.subentry_id, user_id=call.context.user_id)


async def async_pause(hass: HomeAssistant, call: ServiceCall) -> None:
    """Pause shedding for a while, or until resumed when no duration is given."""
    coordinator = resolve_entry(hass, call.data["config_entry_id"])
    duration: timedelta | None = call.data.get("duration")
    length: PauseLength = "until_resumed"
    if duration is not None:
        length = _minutes(duration)
        await _check_duration(hass, call, length, coordinator.site.site.pause_durations_min)
    result = await coordinator.async_set_pause(length, user_id=call.context.user_id)
    if result != "granted":
        _refuse(result)


async def async_resume(hass: HomeAssistant, call: ServiceCall) -> None:
    """End a pause."""
    await resolve_entry(hass, call.data["config_entry_id"]).async_resume(user_id=call.context.user_id)
