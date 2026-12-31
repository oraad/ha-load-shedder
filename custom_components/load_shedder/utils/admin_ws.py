"""The administrator websocket commands of the admin panel: sites, overview and trace feeds, and the export."""

from collections.abc import Callable
from typing import TYPE_CHECKING, Any

import probatio

from custom_components.load_shedder.config_flow_handler.site_save import revision_of
from custom_components.load_shedder.const import LOGGER, SIGNAL_SITES_CHANGED
from custom_components.load_shedder.utils.admin_feed import build_export, build_overview, trace_records
from custom_components.load_shedder.utils.entries import loaded_entries
from custom_components.load_shedder.utils.websocket import PUSH_DEBOUNCE_S
from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.debounce import Debouncer
from homeassistant.helpers.dispatcher import async_dispatcher_connect

if TYPE_CHECKING:
    from custom_components.load_shedder.coordinator import LoadShedderCoordinator
    from custom_components.load_shedder.data import LoadShedderConfigEntry

_ENTRY = {probatio.Required("entry_id"): str}

# Builds the next event of a subscription from the loaded entry; None sends nothing.
_Producer = Callable[["LoadShedderConfigEntry"], dict[str, Any] | None]


def entry_or_error(
    hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]
) -> LoadShedderConfigEntry | None:
    """
    Return the loaded entry the message names, or answer not_found.

    Returns:
        The entry, or None after the error was sent.

    """
    found = loaded_entries(hass, msg["entry_id"])
    if found is None:
        connection.send_error(msg["id"], websocket_api.ERR_NOT_FOUND, "Unknown entry")
        return None
    return found[0]


@websocket_api.websocket_command({"type": "load_shedder/admin/sites"})
@websocket_api.require_admin
@callback
def ws_sites(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Send the loaded sites, by name."""
    sites = [
        {"entry_id": entry.entry_id, "name": entry.runtime_data.coordinator.site.site.name or entry.title}
        for entry in loaded_entries(hass, None) or []
    ]
    connection.send_result(msg["id"], {"sites": sorted(sites, key=lambda site: (site["name"], site["entry_id"]))})


@websocket_api.websocket_command({"type": "load_shedder/admin/export", **_ENTRY})
@websocket_api.require_admin
@websocket_api.async_response
async def ws_export(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Send the export document of a site."""
    if (entry := entry_or_error(hass, connection, msg)) is not None:
        connection.send_result(msg["id"], await build_export(hass, entry))


@callback
def _follow(
    hass: HomeAssistant,
    connection: websocket_api.ActiveConnection,
    msg: dict[str, Any],
    producer: Callable[[LoadShedderConfigEntry, LoadShedderCoordinator], dict[str, Any] | None],
    removed_event: dict[str, Any],
) -> None:
    """
    Answer a subscription to one site, then push what ``producer`` builds after each update, at most once a second.

    The subscription follows entry reloads (the coordinator is a new one each time) and ends after the event that
    reports the entry removed. A reload that is under way sends nothing: the setup signals again when it is done.
    """
    entry_id: str = msg["entry_id"]
    attached: list[tuple[LoadShedderCoordinator, Callable[[], None]]] = []
    stopped = False

    @callback
    def _unsubscribe() -> None:
        """Release everything; safe to call again, as the push that ends the subscription does before the client does."""
        nonlocal stopped
        if stopped:
            return
        stopped = True
        stop_following()
        for _, unsubscribe in attached:
            unsubscribe()
        attached.clear()
        debouncer.async_shutdown()

    async def _push() -> None:
        if stopped:
            return
        if hass.config_entries.async_get_entry(entry_id) is None:
            connection.send_message(websocket_api.event_message(msg["id"], removed_event))
            _unsubscribe()
            return
        found = loaded_entries(hass, entry_id)
        if found is None:
            return
        coordinator = found[0].runtime_data.coordinator
        if not attached or attached[0][0] is not coordinator:
            for _, unsubscribe in attached:
                unsubscribe()
            attached[:] = [(coordinator, coordinator.async_add_listener(debouncer.async_schedule_call))]
        if (event := producer(found[0], coordinator)) is not None:
            connection.send_message(websocket_api.event_message(msg["id"], event))

    debouncer: Debouncer[Any] = Debouncer(hass, LOGGER, cooldown=PUSH_DEBOUNCE_S, immediate=False, function=_push)

    @callback
    def _on_sites_changed(changed: str) -> None:
        if changed == entry_id:
            debouncer.async_schedule_call()

    stop_following = async_dispatcher_connect(hass, SIGNAL_SITES_CHANGED, _on_sites_changed)
    connection.subscriptions[msg["id"]] = _unsubscribe
    connection.send_result(msg["id"])
    hass.async_create_task(_push(), eager_start=True)


@websocket_api.websocket_command({"type": "load_shedder/admin/subscribe_overview", **_ENTRY})
@websocket_api.require_admin
@callback
def ws_subscribe_overview(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Send the overview of a site now, then again after each update of it."""
    if entry_or_error(hass, connection, msg) is None:
        return
    _follow(
        hass,
        connection,
        msg,
        lambda entry, _: {**build_overview(hass, entry), "revision": revision_of(entry)},
        {"removed": True},
    )


@websocket_api.websocket_command({"type": "load_shedder/admin/subscribe_trace", **_ENTRY})
@websocket_api.require_admin
@callback
def ws_subscribe_trace(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """
    Send the whole decision log of a site, then only the records newer than the last one sent.

    The first event of a subscription is marked ``reset``, so a client that resubscribes replaces what it has. The
    sequence number can also go back after a reload when the stored log was unreadable and restarted at 1; then the
    whole log is sent again, likewise marked ``reset``.
    """
    if entry_or_error(hass, connection, msg) is None:
        return
    cursor: int | None = None
    last: LoadShedderCoordinator | None = None

    def _produce(entry: LoadShedderConfigEntry, coordinator: LoadShedderCoordinator) -> dict[str, Any] | None:
        nonlocal cursor, last
        reset = False
        if last is not None and last is not coordinator and cursor is not None:
            newest = max((record["seq"] for record in coordinator.engine.recent_decisions()), default=0)
            reset = newest < cursor
        first = last is None
        last = coordinator
        records = trace_records(hass, entry, None if reset else cursor)
        if reset or first:
            cursor = records[-1]["seq"] if records else None
            return {"records": records, "reset": True}
        if records:
            cursor = records[-1]["seq"]
        return {"records": records} if records else None

    _follow(hass, connection, msg, _produce, {"records": [], "removed": True})


@callback
def async_register_admin_commands(hass: HomeAssistant) -> None:
    """Register the administrator commands."""
    websocket_api.async_register_command(hass, ws_sites)
    websocket_api.async_register_command(hass, ws_export)
    websocket_api.async_register_command(hass, ws_subscribe_overview)
    websocket_api.async_register_command(hass, ws_subscribe_trace)
