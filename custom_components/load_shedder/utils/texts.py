"""Plain-language texts from the translations, for the logbook, notifications and refusal messages."""

from collections import defaultdict
from collections.abc import Mapping
from typing import Any

from custom_components.load_shedder.const import DOMAIN
from homeassistant.core import HomeAssistant
from homeassistant.helpers import translation

type Texts = Mapping[str, str]

_COMMON = f"component.{DOMAIN}.common."
_EXCEPTIONS = f"component.{DOMAIN}.exceptions."


async def async_load_texts(hass: HomeAssistant) -> None:
    """Fill the translation cache with this integration's texts (English too) so the synchronous readers find them."""
    for language in dict.fromkeys(("en", hass.config.language)):
        for category in ("common", "exceptions"):
            await translation.async_get_translations(hass, language, category, [DOMAIN])


def _cached(hass: HomeAssistant, category: str, prefix: str) -> dict[str, str]:
    """Return the cached texts of a category by key, English filling what the current language lacks."""
    texts: dict[str, str] = {}
    for language in dict.fromkeys(("en", hass.config.language)):
        cached = translation.async_get_cached_translations(hass, language, category, DOMAIN)
        texts |= {key.removeprefix(prefix): text for key, text in cached.items() if key.startswith(prefix)}
    return texts


def common_texts(hass: HomeAssistant) -> dict[str, str]:
    """
    Return the cached ``common`` texts of this integration by slug.

    Returns:
        The texts in the Home Assistant language, English for what is not translated.

    """
    return _cached(hass, "common", _COMMON)


def exception_text(hass: HomeAssistant, key: str, placeholders: Mapping[str, Any] | None = None) -> str:
    """
    Return the translated message of one of this integration's exceptions.

    Returns:
        The message, or the key itself when it is not translated.

    """
    text = _cached(hass, "exceptions", _EXCEPTIONS).get(f"{key}.message")
    return key if text is None else render(text, placeholders or {})


def _plain(value: Any) -> Any:
    if isinstance(value, float):
        return int(value) if value.is_integer() else round(value, 1)
    return value


def render(template: str, params: Mapping[str, Any]) -> str:
    """
    Fill a template; a missing value reads ``?`` and a whole float reads as an integer.

    Returns:
        The text.

    """
    values: defaultdict[str, Any] = defaultdict(lambda: "?", {key: _plain(value) for key, value in params.items()})
    return template.format_map(values)


def reason_text(texts: Texts, reason: str | None, params: Mapping[str, Any]) -> str:
    """
    Describe a reason key and its values.

    Returns:
        The sentence part, or an empty string when there is no reason.

    """
    if not reason:
        return ""
    values = dict(params)
    if (alarm := values.get("alarm")) is not None:
        values["alarm"] = texts.get(f"alarm_{alarm}", str(alarm))
    return render(texts.get(f"reason_{reason}", reason), values)


def action_message(texts: Texts, data: Mapping[str, Any]) -> str:
    """
    Describe one action event.

    Returns:
        The message; monitor-only entries say what Load Shedder would do.

    """
    kind = data["kind"]
    params = data.get("reason_params") or {}
    if kind == "monitor_only":
        return texts.get(f"logbook_monitor_only_{'on' if params.get('enabled') else 'off'}", kind)
    template = None
    if kind == "generator_request":
        kind = f"{kind}_{params.get('command')}"
    if data.get("monitor_only"):
        template = texts.get(f"logbook_{kind}_would")
    template = template or texts.get(f"logbook_{kind}", kind)
    return render(template, {"reason": reason_text(texts, data.get("reason"), params)})
