"""Serve the committed household card and panel bundles and register them with the Home Assistant frontend."""

import json
from typing import TYPE_CHECKING

from custom_components.load_shedder.const import LOGGER
from custom_components.load_shedder.utils import websocket
from homeassistant.components import frontend, panel_custom
from homeassistant.components.http import StaticPathConfig
from homeassistant.util.hass_dict import HassKey

if TYPE_CHECKING:
    from homeassistant.core import HomeAssistant

STATIC_URL = "/load_shedder_static"
PANEL_URL_PATH = "load-shedder"
PANEL_ELEMENT = "load-shedder-household-panel"

# Whether the static path is mounted (a route cannot be removed, so a reload must not mount it again), and the card URL
# this integration added, so unregistering removes exactly that one.
_STATIC_MOUNTED: HassKey[bool] = HassKey("load_shedder_static_mounted")
_CARD_URL: HassKey[str] = HassKey("load_shedder_card_url")

# Bound to a name: pyright 1.1.414 cannot parse the unparenthesised tuple ruff writes for Python 3.14.
_UNREADABLE = (OSError, ValueError, AttributeError)


def _read_bundles() -> tuple[str, str] | None:
    """Read the card and panel file names from the build manifest; None when there is no usable build."""
    try:
        manifest = json.loads(websocket.BUILD_MANIFEST_PATH.read_text(encoding="utf-8"))
        card, panel = manifest["card"], manifest["panel"]
    except (*_UNREADABLE, KeyError, TypeError):
        return None
    if not isinstance(card, str) or not isinstance(panel, str):
        return None
    return card, panel


async def async_register_frontend(hass: HomeAssistant) -> None:
    """
    Serve the bundles and register the card and the panel; do nothing when they are already registered.

    A missing or unreadable build logs a warning and registers nothing: the integration works without its household UI.
    """
    if _CARD_URL in hass.data:
        return
    bundles = await hass.async_add_executor_job(_read_bundles)
    if bundles is None:
        LOGGER.warning(
            "The household card and panel are not available: no frontend build found at %s",
            websocket.BUILD_MANIFEST_PATH,
        )
        return
    card, panel = bundles
    if not hass.data.get(_STATIC_MOUNTED):
        await hass.http.async_register_static_paths(
            [StaticPathConfig(STATIC_URL, str(websocket.BUILD_MANIFEST_PATH.parent), cache_headers=True)]
        )
        hass.data[_STATIC_MOUNTED] = True
    card_url = f"{STATIC_URL}/{card}"
    frontend.add_extra_js_url(hass, card_url)
    hass.data[_CARD_URL] = card_url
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


def async_unregister_frontend(hass: HomeAssistant) -> None:
    """Remove the panel and the card; do nothing when they were never registered."""
    card_url = hass.data.pop(_CARD_URL, None)
    if card_url is None:
        return
    frontend.remove_extra_js_url(hass, card_url)
    frontend.async_remove_panel(hass, PANEL_URL_PATH, warn_if_unknown=False)
