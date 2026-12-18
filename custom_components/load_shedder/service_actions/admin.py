"""Administrator actions: clear a latch, switch monitor-only, release or keep the shed loads."""

from homeassistant.core import HomeAssistant, ServiceCall

from .targets import resolve_entry, resolve_targets


async def async_clear_lockout(hass: HomeAssistant, call: ServiceCall) -> None:
    """Unlock the targeted loads."""
    for target in resolve_targets(hass, call, "load"):
        await target.coordinator.async_clear_lockout(target.subentry_id, user_id=call.context.user_id)


async def async_clear_failed_start(hass: HomeAssistant, call: ServiceCall) -> None:
    """Release the failed latch of the targeted generators."""
    for target in resolve_targets(hass, call, "generator"):
        await target.coordinator.async_clear_failed_start(target.subentry_id, user_id=call.context.user_id)


async def async_set_monitor_only(hass: HomeAssistant, call: ServiceCall) -> None:
    """Switch monitor-only on or off for a site."""
    coordinator = resolve_entry(hass, call.data["config_entry_id"])
    await coordinator.async_set_monitor_only(call.data["enabled"], user_id=call.context.user_id)


async def async_release_all(hass: HomeAssistant, call: ServiceCall) -> None:
    """Restore every shed load of a site through the normal restore path."""
    await resolve_entry(hass, call.data["config_entry_id"]).async_release_all(user_id=call.context.user_id)


async def async_cancel_release(hass: HomeAssistant, call: ServiceCall) -> None:
    """End a release in force."""
    await resolve_entry(hass, call.data["config_entry_id"]).async_cancel_release(user_id=call.context.user_id)
