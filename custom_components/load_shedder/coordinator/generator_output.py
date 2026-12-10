"""Drive a generator's output entity: hold a level, or send one press per start or stop."""

from collections.abc import Callable
from datetime import datetime
from typing import Literal

from custom_components.load_shedder.const import LOGGER
from custom_components.load_shedder.data import GeneratorSpec
from homeassistant.core import Context, HomeAssistant
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers.event import async_call_later

PULSE_S = 1

_PRESS_DOMAINS = frozenset({"button", "input_button"})


class GeneratorOutput:
    """Send start and stop commands to a generator's output entity."""

    def __init__(self, hass: HomeAssistant, new_context: Callable[[], Context]) -> None:
        """Bind to Home Assistant and the actuator's context factory."""
        self._hass = hass
        self._new_context = new_context
        self._pulse_ends: set[Callable[[], None]] = set()

    def cancel(self) -> None:
        """Drop the pending end of every switch pulse; an unload must not leave the output on."""
        for cancel in list(self._pulse_ends):
            cancel()
        self._pulse_ends.clear()

    async def async_send(self, spec: GeneratorSpec, kind: Literal["start", "stop"]) -> None:
        """
        Send one command.

        Raises:
            HomeAssistantError: when the service call fails or the entity cannot be pulsed.

        """
        entity_id = spec.output_entity
        if entity_id is None:
            return
        domain = entity_id.partition(".")[0]
        if spec.output_mode == "hold":
            await self._call(domain, "turn_on" if kind == "start" else "turn_off", entity_id)
        elif domain in _PRESS_DOMAINS:
            await self._call(domain, "press", entity_id)
        elif domain == "script":
            await self._call(domain, "turn_on", entity_id)
        elif domain == "switch":
            await self._call(domain, "turn_on", entity_id)
            self._schedule_pulse_end(domain, entity_id)
        else:
            raise HomeAssistantError(f"{entity_id} cannot be pulsed")

    async def _call(self, domain: str, service: str, entity_id: str) -> None:
        await self._hass.services.async_call(
            domain, service, {"entity_id": entity_id}, blocking=True, context=self._new_context()
        )

    def _schedule_pulse_end(self, domain: str, entity_id: str) -> None:
        async def _end(_now: datetime) -> None:
            self._pulse_ends.discard(cancel)
            try:
                await self._call(domain, "turn_off", entity_id)
            except HomeAssistantError as err:
                LOGGER.warning("Could not end the pulse on %s: %s", entity_id, err)

        cancel = async_call_later(self._hass, PULSE_S, _end)
        self._pulse_ends.add(cancel)
