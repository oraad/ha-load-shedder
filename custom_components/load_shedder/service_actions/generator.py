"""Generator actions: ask a generator to start or stop through its safeties."""

from typing import Literal

from custom_components.load_shedder.const import DOMAIN
from custom_components.load_shedder.coordinator.generator import RequestRole
from homeassistant.core import HomeAssistant, ServiceCall
from homeassistant.exceptions import ServiceValidationError

from .targets import Target, raise_if_refused, resolve_targets


async def _role(hass: HomeAssistant, user_id: str | None) -> RequestRole:
    """Name who asks: no user is an automation, an administrator is an admin, anybody else the household."""
    if user_id is None:
        return "automation"
    user = await hass.auth.async_get_user(user_id)
    return "admin" if user is not None and user.is_admin else "household"


async def _request(hass: HomeAssistant, call: ServiceCall, kind: Literal["start", "stop"]) -> None:
    targets = resolve_targets(hass, call, "generator")
    user_id = call.context.user_id
    role = await _role(hass, user_id)
    if role == "household":
        for target in targets:
            generator = target.coordinator.site.sources[target.subentry_id].generator
            if generator is None or not generator.household_may_start:
                raise ServiceValidationError(translation_domain=DOMAIN, translation_key="household_start_not_allowed")
    refused: list[tuple[Target, str]] = []
    for target in targets:
        result = await target.coordinator.async_generator_request(target.subentry_id, kind, role, user_id)
        if result != "accepted":
            refused.append((target, result))
    raise_if_refused(refused, "generator", len(targets))


async def async_generator_start(hass: HomeAssistant, call: ServiceCall) -> None:
    """Ask the targeted generators to start."""
    await _request(hass, call, "start")


async def async_generator_stop(hass: HomeAssistant, call: ServiceCall) -> None:
    """Ask the targeted generators to stop."""
    await _request(hass, call, "stop")
