"""The read-only websocket commands of the household card and panel; none needs an administrator."""

from collections.abc import Callable
import json
from pathlib import Path
from typing import TYPE_CHECKING, Any

import probatio

from custom_components.load_shedder.const import DOMAIN, LOGGER, SIGNAL_SITES_CHANGED
from custom_components.load_shedder.utils.status_feed import build_status
from homeassistant.components import websocket_api
from homeassistant.config_entries import ConfigEntryState
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.debounce import Debouncer
from homeassistant.helpers.dispatcher import async_dispatcher_connect
from homeassistant.loader import async_get_integration

if TYPE_CHECKING:
    from custom_components.load_shedder.coordinator import LoadShedderCoordinator
    from custom_components.load_shedder.data import LoadShedderConfigEntry

BUILD_MANIFEST_PATH = Path(__file__).parent.parent / "frontend" / "build-manifest.json"
PUSH_DEBOUNCE_S = 1.0

# Bound to a name: pyright 1.1.414 cannot parse the unparenthesised tuple ruff writes for Python 3.14.
_UNREADABLE = (OSError, ValueError, AttributeError)
_ENTRY_ID = {probatio.Optional("entry_id"): str}


def _loaded_entries(hass: HomeAssistant, entry_id: str | None) -> list[LoadShedderConfigEntry] | None:
    """
    Return the loaded entries, or the one named; None when that one is not a loaded entry of this integration.

    Returns:
        The entries, or None for an unknown entry id.

    """
    entries = [entry for entry in hass.config_entries.async_entries(DOMAIN) if entry.state is ConfigEntryState.LOADED]
    if entry_id is None:
        return entries
    named = [entry for entry in entries if entry.entry_id == entry_id]
    return named or None


def _payload(hass: HomeAssistant, version: str, entry_id: str | None) -> dict[str, Any]:
    entries = _loaded_entries(hass, entry_id) or []
    return {"version": version, "sites": [build_status(hass, entry) for entry in entries]}


async def _version(hass: HomeAssistant) -> str:
    return str((await async_get_integration(hass, DOMAIN)).version)


def _read_build() -> str:
    """Read the build id of the bundled frontend; empty when there is no build or it cannot be read."""
    try:
        build = json.loads(BUILD_MANIFEST_PATH.read_text(encoding="utf-8")).get("build", "")
    except _UNREADABLE:
        return ""
    return build if isinstance(build, str) else ""


@websocket_api.websocket_command({"type": "load_shedder/status", **_ENTRY_ID})
@websocket_api.async_response
async def ws_status(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Send the status of every loaded site, or of the one named."""
    entry_id = msg.get("entry_id")
    if _loaded_entries(hass, entry_id) is None:
        connection.send_error(msg["id"], websocket_api.ERR_NOT_FOUND, "Unknown entry")
        return
    connection.send_result(msg["id"], _payload(hass, await _version(hass), entry_id))


@websocket_api.websocket_command({"type": "load_shedder/subscribe_status", **_ENTRY_ID})
@websocket_api.async_response
async def ws_subscribe_status(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> None:
    """Send the status now, then again after each update of a site, at most once a second."""
    entry_id = msg.get("entry_id")
    if _loaded_entries(hass, entry_id) is None:
        connection.send_error(msg["id"], websocket_api.ERR_NOT_FOUND, "Unknown entry")
        return
    version = await _version(hass)

    attached: dict[str, tuple[LoadShedderCoordinator, Callable[[], None]]] = {}

    def _sync() -> None:
        """Listen to the coordinators of the loaded sites now: a reload makes a new one, a new site may appear."""
        current = {entry.entry_id: entry.runtime_data.coordinator for entry in _loaded_entries(hass, entry_id) or []}
        for key in [key for key, (coordinator, _) in attached.items() if current.get(key) is not coordinator]:
            attached.pop(key)[1]()
        for key, coordinator in current.items():
            if key not in attached:
                attached[key] = (coordinator, coordinator.async_add_listener(debouncer.async_schedule_call))

    async def _push() -> None:
        _sync()
        connection.send_message(websocket_api.event_message(msg["id"], _payload(hass, version, entry_id)))

    debouncer: Debouncer[Any] = Debouncer(hass, LOGGER, cooldown=PUSH_DEBOUNCE_S, immediate=False, function=_push)
    stop_following = async_dispatcher_connect(hass, SIGNAL_SITES_CHANGED, debouncer.async_schedule_call)

    @callback
    def _unsubscribe() -> None:
        stop_following()
        for _, unsubscribe in attached.values():
            unsubscribe()
        attached.clear()
        debouncer.async_shutdown()

    connection.subscriptions[msg["id"]] = _unsubscribe
    connection.send_result(msg["id"])
    await _push()


@websocket_api.websocket_command({"type": "load_shedder/version"})
@websocket_api.async_response
async def ws_version(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Send the integration version and the build id of its bundled frontend."""
    build = await hass.async_add_executor_job(_read_build)
    connection.send_result(msg["id"], {"version": await _version(hass), "build": build})


@callback
def async_register_commands(hass: HomeAssistant) -> None:
    """Register the household commands."""
    websocket_api.async_register_command(hass, ws_status)
    websocket_api.async_register_command(hass, ws_subscribe_status)
    websocket_api.async_register_command(hass, ws_version)
