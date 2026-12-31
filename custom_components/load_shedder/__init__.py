"""
Custom integration to integrate load_shedder with Home Assistant.

For more details about this integration, please refer to:
https://github.com/oraad/ha-load-shedder
"""

import asyncio
from collections.abc import Coroutine
from typing import TYPE_CHECKING, Any

from homeassistant.config_entries import ConfigEntryState
from homeassistant.const import EVENT_CORE_CONFIG_UPDATE, Platform
from homeassistant.core import Event, callback
from homeassistant.exceptions import ConfigEntryError
import homeassistant.helpers.config_validation as cv
from homeassistant.helpers.debounce import Debouncer
from homeassistant.helpers.dispatcher import async_dispatcher_send

from .const import DOMAIN, LOGGER, SIGNAL_SITES_CHANGED, SUBENTRY_INPUT_GROUP
from .coordinator import LoadShedderCoordinator
from .coordinator.freshness import forget_report_log
from .coordinator.still_shed import async_dismiss_still_shed, async_notify_still_shed
from .coordinator.store import DecisionStore, RuntimeStore
from .data import LoadShedderRuntime, parse_entry
from .entity_utils.setup import register_site_device
from .service_actions import async_setup_services
from .utils.admin_config_ws import async_register_admin_config_commands
from .utils.admin_ws import async_register_admin_commands
from .utils.frontend import async_register_frontend, async_unregister_frontend
from .utils.group_members import give_back_group_sensors
from .utils.texts import async_load_texts
from .utils.websocket import async_register_commands

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant

    from .data import LoadShedderConfigEntry

PLATFORMS: list[Platform] = [
    Platform.BINARY_SENSOR,
    Platform.BUTTON,
    Platform.SELECT,
    Platform.SENSOR,
    Platform.SWITCH,
]

RELOAD_DEBOUNCE_S = 2.0

# Bound to a name: pyright 1.1.414 cannot parse the unparenthesised tuple ruff writes for Python 3.14.
_SETUP_FAILURES = (Exception, asyncio.CancelledError)
_KEEPS_PANEL = (ConfigEntryState.LOADED, ConfigEntryState.SETUP_IN_PROGRESS)

CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)


async def async_setup(hass: HomeAssistant, config: dict) -> bool:
    """
    Set up the integration and register its service actions and websocket commands.

    Returns:
        True always.

    """
    async_setup_services(hass)
    async_register_commands(hass)
    async_register_admin_commands(hass)
    async_register_admin_config_commands(hass)
    return True


async def async_setup_entry(
    hass: HomeAssistant,
    entry: LoadShedderConfigEntry,
) -> bool:
    """
    Set up a config entry: load the stored runtime data, evaluate once, then start listening.

    A reload keeps the panel between its unload and its setup, so a setup that fails here (a retry may follow later)
    takes the panel away unless another entry still serves it; a later successful setup registers it again.

    Returns:
        True once the entry is set up.

    """
    try:
        return await _async_setup_entry(hass, entry)
    except _SETUP_FAILURES:
        # Cancellation is a BaseException: a cancelled setup must not leave the panel pointing at nothing either.
        _async_unregister_frontend_if_unused(hass, entry)
        raise


async def _async_setup_entry(
    hass: HomeAssistant,
    entry: LoadShedderConfigEntry,
) -> bool:
    """Set up a config entry (see async_setup_entry)."""
    store = RuntimeStore(hass, entry.entry_id)
    try:
        site = parse_entry(entry)
    except (KeyError, ValueError, TypeError) as err:
        raise ConfigEntryError(
            translation_domain=DOMAIN,
            translation_key="invalid_configuration",
            translation_placeholders={"error": f"{type(err).__name__}: {err}"},
        ) from err
    await async_load_texts(hass)
    coordinator = LoadShedderCoordinator(
        hass, entry, site, store, await store.async_load(), await DecisionStore(hass, entry.entry_id).async_load()
    )
    await coordinator.async_config_entry_first_refresh()
    entry.runtime_data = LoadShedderRuntime(coordinator=coordinator)

    register_site_device(hass, entry)
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    await async_register_frontend(hass)
    coordinator.async_start()
    await async_dismiss_still_shed(hass, entry.entry_id)

    async def _reload() -> None:
        LOGGER.debug("Reloading %s after its configuration changed", entry.title)
        await hass.config_entries.async_reload(entry.entry_id)

    reload_debouncer: Debouncer[Coroutine[Any, Any, None]] = Debouncer(
        hass, LOGGER, cooldown=RELOAD_DEBOUNCE_S, immediate=False, function=_reload
    )

    groups = {group.subentry_id: dict(group.data) for group in entry.get_subentries_of_type(SUBENTRY_INPUT_GROUP)}

    async def _async_entry_updated(_hass: HomeAssistant, _entry: LoadShedderConfigEntry) -> None:
        # A group deleted with Home Assistant's own subentry delete never ran the leave rule: do it from the last data
        # this listener saw. The snapshot follows every change, since the reload is debounced.
        current = {group.subentry_id: dict(group.data) for group in entry.get_subentries_of_type(SUBENTRY_INPUT_GROUP)}
        gone = {group_id: data for group_id, data in groups.items() if group_id not in current}
        # Replace it before writing: each write below runs this listener again at once.
        groups.clear()
        groups.update(current)
        if gone:
            give_back_group_sensors(hass, entry, gone)
        reload_debouncer.async_schedule_call()

    @callback
    def _async_config_updated(event: Event) -> None:
        if "language" in event.data:
            entry.async_create_background_task(hass, async_load_texts(hass), "load_shedder_texts")

    entry.async_on_unload(hass.bus.async_listen(EVENT_CORE_CONFIG_UPDATE, _async_config_updated))
    entry.async_on_unload(reload_debouncer.async_shutdown)
    entry.async_on_unload(entry.add_update_listener(_async_entry_updated))
    async_dispatcher_send(hass, SIGNAL_SITES_CHANGED, entry.entry_id)
    return True


async def async_unload_entry(
    hass: HomeAssistant,
    entry: LoadShedderConfigEntry,
) -> bool:
    """
    Unload a config entry: stop everything, save the runtime data and leave the loads as they are.

    Returns:
        True once the entry is unloaded.

    """
    await hass.config_entries.async_unload_platforms_or_raise(entry, PLATFORMS)
    coordinator = entry.runtime_data.coordinator
    await coordinator.async_shutdown()
    await coordinator.async_save_now()
    # A reload (every options or subentry edit) unloads and sets up again at once: the panel stays registered, or a
    # viewer would see a not-found page and lose the selected site. It goes when the entry is disabled, and when the
    # last entry is removed (async_remove_entry). Home Assistant does not unload entries on shutdown.
    if entry.disabled_by is not None:
        _async_unregister_frontend_if_unused(hass, entry)
    if entry.disabled_by is not None:
        await async_notify_still_shed(hass, entry, coordinator.runtime)
    async_dispatcher_send(hass, SIGNAL_SITES_CHANGED, entry.entry_id)
    return True


def _async_unregister_frontend_if_unused(hass: HomeAssistant, entry: LoadShedderConfigEntry) -> None:
    """Remove the panel and the card when no other entry is loaded or setting up (it may have registered them)."""
    others = hass.config_entries.async_entries(DOMAIN)
    if not any(other is not entry and other.state in _KEEPS_PANEL for other in others):
        async_unregister_frontend(hass)


async def async_remove_entry(hass: HomeAssistant, entry: LoadShedderConfigEntry) -> None:
    """Report the loads still shed, then delete the runtime store; no load is written."""
    _async_unregister_frontend_if_unused(hass, entry)
    async_dispatcher_send(hass, SIGNAL_SITES_CHANGED, entry.entry_id)
    forget_report_log(hass, entry.entry_id)
    store = RuntimeStore(hass, entry.entry_id)
    await async_notify_still_shed(hass, entry, await store.async_load())
    await store.async_remove()
    await DecisionStore(hass, entry.entry_id).async_remove()
