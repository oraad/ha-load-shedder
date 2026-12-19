"""Service actions of load_shedder, registered once in ``async_setup()``."""

from functools import partial

import probatio

from custom_components.load_shedder.const import DOMAIN
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.service import async_register_admin_service

from . import admin, generator, household

ENTRY = {probatio.Required("config_entry_id"): cv.string}

OVERRIDE_SCHEMA = cv.make_entity_service_schema(
    {
        probatio.Required("mode"): probatio.In(["keep_on", "keep_off"]),
        probatio.Optional("duration"): cv.positive_time_period,
        probatio.Optional("until_supply_changes", default=False): cv.boolean,
    }
)
TARGET_SCHEMA = cv.make_entity_service_schema({})
PAUSE_SCHEMA = probatio.Schema({**ENTRY, probatio.Required("duration"): cv.positive_time_period})
ENTRY_SCHEMA = probatio.Schema(ENTRY)
MONITOR_ONLY_SCHEMA = probatio.Schema({**ENTRY, probatio.Required("enabled"): cv.boolean})


@callback
def async_setup_services(hass: HomeAssistant) -> None:
    """Register the household, generator and admin actions."""
    for name, handler, schema in (
        ("override", household.async_override, OVERRIDE_SCHEMA),
        ("clear_override", household.async_clear_override, TARGET_SCHEMA),
        ("pause", household.async_pause, PAUSE_SCHEMA),
        ("resume", household.async_resume, ENTRY_SCHEMA),
        ("generator_start", generator.async_generator_start, TARGET_SCHEMA),
        ("generator_stop", generator.async_generator_stop, TARGET_SCHEMA),
    ):
        hass.services.async_register(DOMAIN, name, partial(handler, hass), schema)
    for name, handler, schema in (
        ("clear_lockout", admin.async_clear_lockout, TARGET_SCHEMA),
        ("clear_failed_start", admin.async_clear_failed_start, TARGET_SCHEMA),
        ("set_monitor_only", admin.async_set_monitor_only, MONITOR_ONLY_SCHEMA),
        ("release_all", admin.async_release_all, ENTRY_SCHEMA),
        ("cancel_release", admin.async_cancel_release, ENTRY_SCHEMA),
    ):
        async_register_admin_service(hass, DOMAIN, name, partial(handler, hass), schema)
