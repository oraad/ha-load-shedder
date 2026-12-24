"""Send rate-limited notifications to the configured targets, or to the persistent notifications."""

from datetime import datetime, timedelta
from typing import Any, Literal

from custom_components.load_shedder.const import LOGGER
from custom_components.load_shedder.data import SiteConfig
from custom_components.load_shedder.utils.texts import async_load_texts, common_texts, reason_text, render
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import HomeAssistantError
from homeassistant.util import dt as dt_util

type Level = Literal["alarm", "info"]
type Slot = tuple[str, str]  # (kind, subject)

SITE = "site"

ALARM_KINDS = (
    "lockout",
    "overload_shed",
    "failed_start",
    "failed_run",
    "failed_stop",
    "supply_unknown",
    "override_refused",
    "controller_fight",
)
INFO_KINDS = ("grid_lost", "grid_back", "generator_started", "generator_stopped")

_ALARM_DATA = {"ttl": 0, "priority": "high"}


class Notifier:
    """Notify the household of alarms and of notable changes, at most once per kind and hour."""

    def __init__(self, hass: HomeAssistant, site: SiteConfig, entry_id: str) -> None:
        """Bind to the site's targets, rate limit and monitor-only switch."""
        self._hass = hass
        self._site = site
        self._entry_id = entry_id
        self._last_sent: dict[Slot, datetime] = {}
        self._open: set[Slot] = set()
        self._tags: dict[Slot, str] = {}
        self._followed_up: set[Slot] = set()
        self._pending: dict[Slot, tuple[Level, str, dict[str, Any], str | None]] = {}

    def _tag(self, name: str) -> str:
        return f"load_shedder_{self._entry_id}_{name}"

    def _window_ended(self, slot: Slot, now: datetime) -> bool:
        last = self._last_sent.get(slot)
        return last is None or now - last >= timedelta(seconds=self._site.site.notify_rate_limit_s)

    async def send(
        self,
        kind: str,
        level: Level,
        key: str,
        params: dict[str, Any],
        tag: str | None = None,
        subject: str = SITE,
    ) -> None:
        """
        Send the text of ``key`` unless this kind was sent for this subject within the rate limit.

        The subject (a load id, a source id or the site) keeps one load's or generator's alarm from hiding
        another's. ``tag`` names the notification on the phone; kinds that undo each other share one. An alarm
        held back after its follow-up said "resolved" waits for the end of the window and is then sent by
        ``flush``. Monitor-only sends nothing.
        """
        if self._site.site.monitor_only:
            return
        slot = (kind, subject)
        if not self._window_ended(slot, dt_util.utcnow()):
            if slot in self._followed_up:
                self._pending[slot] = (level, key, dict(params), tag)
            return
        await self._dispatch(slot, level, key, params, tag)

    async def _dispatch(self, slot: Slot, level: Level, key: str, params: dict[str, Any], tag: str | None) -> None:
        kind, subject = slot
        self._last_sent[slot] = dt_util.utcnow()
        self._open.add(slot)
        self._followed_up.discard(slot)
        self._pending.pop(slot, None)
        self._tags[slot] = tag or (kind if subject == SITE else f"{kind}_{subject}")
        await self._deliver(slot, level, f"notify_{key}", params)

    async def flush(self) -> None:
        """Send the held-back alarms whose window has ended."""
        now = dt_util.utcnow()
        for slot in [slot for slot in self._pending if self._window_ended(slot, now)]:
            level, key, params, tag = self._pending[slot]
            await self._dispatch(slot, level, key, params, tag)

    async def resolved(self, kind: str, params: dict[str, Any] | None = None, subject: str = SITE) -> None:
        """Replace the alarm of this kind and subject with its follow-up; nothing happens when none is open."""
        slot = (kind, subject)
        if self._pending.pop(slot, None) is not None:
            return
        if slot not in self._open:
            return
        self._open.discard(slot)
        if self._site.site.monitor_only:
            return
        self._followed_up.add(slot)
        await self._deliver(slot, "info", f"notify_resolved_{kind}", params or {}, resolved=True)

    async def _deliver(
        self, slot: Slot, level: Level, text_key: str, params: dict[str, Any], *, resolved: bool = False
    ) -> None:
        await async_load_texts(self._hass)
        texts = common_texts(self._hass)
        values = dict(params)
        if "reason" in values:
            values["reason"] = reason_text(texts, values["reason"], {})
        message = render(texts.get(text_key, text_key.removeprefix("notify_")), values)
        title = render(texts.get("notify_title", "{site}"), {"site": self._site.site.name})
        tag = self._tag(self._tags[slot])
        delivered = False
        for target in self._site.site.notify_targets:
            delivered |= await self._send_to(target, title, message, tag, level, resolved=resolved)
        if not delivered:
            await self._persistent(title, message, tag, resolved=resolved)

    async def _send_to(self, target: str, title: str, message: str, tag: str, level: Level, *, resolved: bool) -> bool:
        domain, _, name = target.partition(".")
        hass = self._hass
        try:
            if domain == "notify" and hass.services.has_service("notify", name):
                data: dict[str, Any] = {"tag": tag}
                if level == "alarm" and not resolved:
                    data |= _ALARM_DATA
                await hass.services.async_call(
                    "notify", name, {"title": title, "message": message, "data": data}, blocking=True
                )
            elif hass.states.get(target) is not None and hass.services.has_service("notify", "send_message"):
                await hass.services.async_call(
                    "notify", "send_message", {"entity_id": target, "title": title, "message": message}, blocking=True
                )
            else:
                LOGGER.warning("Notify target %s does not exist", target)
                return False
        except HomeAssistantError as err:
            LOGGER.warning("Could not notify %s: %s", target, err)
            return False
        return True

    async def _persistent(self, title: str, message: str, tag: str, *, resolved: bool) -> None:
        hass = self._hass
        try:
            if resolved:
                await hass.services.async_call(
                    "persistent_notification", "dismiss", {"notification_id": tag}, blocking=True
                )
            else:
                await hass.services.async_call(
                    "persistent_notification",
                    "create",
                    {"title": title, "message": message, "notification_id": tag},
                    blocking=True,
                )
        except HomeAssistantError as err:
            LOGGER.warning("Could not create the notification: %s", err)
