"""Serve the committed household card and panel bundles and register them with the Home Assistant frontend."""

import asyncio
import json
from typing import TYPE_CHECKING

from custom_components.load_shedder.const import DOMAIN, LOGGER
from custom_components.load_shedder.utils import websocket
from homeassistant.components import frontend, panel_custom
from homeassistant.components.http import StaticPathConfig
from homeassistant.util.hass_dict import HassKey

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant

STATIC_URL = "/load_shedder_static"
PANEL_URL_PATH = "load-shedder"
PANEL_ELEMENT = "load-shedder-household-panel"
ADMIN_PANEL_URL_PATH = "load-shedder-admin"
ADMIN_PANEL_ELEMENT = "load-shedder-admin-panel"

# Whether the static path is mounted (a route cannot be removed, so a reload must not mount it again), and the card URL
# this integration added, so unregistering removes exactly that one.
_STATIC_MOUNTED: HassKey[bool] = HassKey("load_shedder_static_mounted")
_CARD_URL: HassKey[str] = HassKey("load_shedder_card_url")
_LOCK: HassKey[asyncio.Lock] = HassKey("load_shedder_frontend_lock")

# Bound to a name: pyright 1.1.414 cannot parse the unparenthesised tuple ruff writes for Python 3.14.
_UNREADABLE = (OSError, ValueError, AttributeError)


def _read_bundles() -> tuple[str, str, str | None, str] | None:
    """
    Read the card, panel and admin file names and the build id from the build manifest.

    None when there is no usable build; the admin file name is None when the manifest has no admin bundle.
    """
    try:
        manifest = json.loads(websocket.BUILD_MANIFEST_PATH.read_text(encoding="utf-8"))
        card, panel, build = manifest["card"], manifest["panel"], manifest["build"]
    except (*_UNREADABLE, KeyError, TypeError):
        return None
    admin = manifest.get("admin")
    if not isinstance(card, str) or not isinstance(panel, str) or not isinstance(build, str):
        return None
    return card, panel, admin if isinstance(admin, str) else None, build


async def async_register_frontend(hass: HomeAssistant) -> None:
    """
    Serve the bundles and register the card and the panel; do nothing when they are already registered.

    Entries set up concurrently, so the registration is serialised. A missing or unreadable build logs a warning and
    registers nothing, and a failing panel registration is logged and undone: the integration works without its
    household UI.
    """
    async with hass.data.setdefault(_LOCK, asyncio.Lock()):
        if _CARD_URL in hass.data:
            return
        bundles = await hass.async_add_executor_job(_read_bundles)
        if bundles is None:
            LOGGER.warning(
                "The household card and panel are not available: no frontend build found at %s",
                websocket.BUILD_MANIFEST_PATH,
            )
            return
        card, panel, admin, build = bundles
        if not hass.data.get(_STATIC_MOUNTED):
            await hass.http.async_register_static_paths(
                [StaticPathConfig(STATIC_URL, str(websocket.BUILD_MANIFEST_PATH.parent), cache_headers=True)]
            )
            hass.data[_STATIC_MOUNTED] = True
        card_url = f"{STATIC_URL}/{card}"
        frontend.add_extra_js_url(hass, card_url)
        try:
            await panel_custom.async_register_panel(
                hass,
                frontend_url_path=PANEL_URL_PATH,
                webcomponent_name=PANEL_ELEMENT,
                sidebar_title="Load Shedder",
                sidebar_icon="mdi:transmission-tower-off",
                module_url=f"{STATIC_URL}/{panel}",
                require_admin=False,
                config={},
            )
        except ValueError:
            frontend.remove_extra_js_url(hass, card_url)
            LOGGER.exception("The household panel could not be registered")
            return
        if admin is not None:
            try:
                await panel_custom.async_register_panel(
                    hass,
                    frontend_url_path=ADMIN_PANEL_URL_PATH,
                    webcomponent_name=ADMIN_PANEL_ELEMENT,
                    module_url=f"{STATIC_URL}/{admin}",
                    require_admin=True,
                    config={},
                    # The integration page's Configure button opens this panel (on the site's Overview).
                    config_panel_domain=DOMAIN,
                )
            except ValueError:
                LOGGER.exception("The admin panel could not be registered")
        hass.data[_CARD_URL] = card_url
        hass.data[websocket.BUILD_ID] = build


def async_unregister_frontend(hass: HomeAssistant) -> None:
    """Remove the panels and the card; do nothing when they were never registered."""
    card_url = hass.data.pop(_CARD_URL, None)
    hass.data.pop(websocket.BUILD_ID, None)
    if card_url is None:
        return
    frontend.remove_extra_js_url(hass, card_url)
    frontend.async_remove_panel(hass, PANEL_URL_PATH, warn_if_unknown=False)
    frontend.async_remove_panel(hass, ADMIN_PANEL_URL_PATH, warn_if_unknown=False)
