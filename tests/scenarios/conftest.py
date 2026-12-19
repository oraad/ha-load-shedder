"""Harness of the end-to-end scenarios: real subentries, real states and a clock the test moves."""

from datetime import datetime
from typing import Any

from freezegun.api import FrozenDateTimeFactory
import pytest
from pytest_homeassistant.common import async_mock_service

from custom_components.load_shedder.const import DOMAIN, EVENT_ACTION
from custom_components.load_shedder.coordinator import LoadShedderCoordinator
from custom_components.load_shedder.coordinator.engine_types import LoadStatus
from homeassistant.config_entries import ConfigSubentryData
from homeassistant.core import Context, Event, HomeAssistant, callback
from homeassistant.helpers import entity_registry as er
from homeassistant.util import dt as dt_util

from ..site_builders import ENTRY_ID, advance, entry, record_events, setup  # noqa: TID251, TID252 - shared test builders

_SWITCH_SERVICES = {"turn_on": "on", "turn_off": "off"}
_CHUNK_S = 10.5
_AFTER_CHUNK_S = 1.5
_LATER_S = 0.5


@pytest.fixture(autouse=True)
def _enable_all_entities(entity_registry_enabled_by_default: None) -> None:
    """The scenarios read entities that are disabled by default."""


class Scenario:
    """A house under test: sensors, switches that follow their commands, and a moving clock."""

    def __init__(self, hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> None:
        """Mock the switch services and record what is asked of them."""
        self.hass = hass
        self.freezer = freezer
        self.log: list[tuple[str, str, datetime]] = []
        self.events: list[Event] = record_events(hass, EVENT_ACTION)
        self._live: dict[str, tuple[str, dict[str, Any]]] = {}
        self._coordinator: LoadShedderCoordinator | None = None
        for service in _SWITCH_SERVICES:
            async_mock_service(hass, "switch", service)
        hass.bus.async_listen("call_service", self._follow)

    @callback
    def _follow(self, event: Event) -> None:
        """Make a switch do what it was told, under the context of the caller."""
        data = event.data
        if data["domain"] != "switch" or data["service"] not in _SWITCH_SERVICES:
            return
        targets = data["service_data"]["entity_id"]
        for entity_id in [targets] if isinstance(targets, str) else targets:
            self.log.append((data["service"], entity_id, dt_util.utcnow()))
            current = self.hass.states.get(entity_id)
            attributes = {} if current is None else dict(current.attributes)
            self.hass.states.async_set(entity_id, _SWITCH_SERVICES[data["service"]], attributes, context=event.context)

    @property
    def coordinator(self) -> LoadShedderCoordinator:
        """The coordinator of the started site."""
        assert self._coordinator is not None
        return self._coordinator

    def state(self, entity_id: str, value: str, **attributes: Any) -> None:
        """Set a state that nobody refreshes."""
        self.hass.states.async_set(entity_id, value, attributes)

    def sensor(
        self, entity_id: str, value: float | str, unit: str | None = None, *, live: bool = True, **attributes: Any
    ) -> None:
        """Report a reading; a live one is reported again each time the clock moves, like a steady meter."""
        attrs = dict(attributes) | ({} if unit is None else {"unit_of_measurement": unit})
        self.hass.states.async_set(entity_id, str(value), attrs)
        if live:
            self._live[entity_id] = (str(value), attrs)
        else:
            self._live.pop(entity_id, None)

    def drop(self, entity_id: str) -> None:
        """Stop reporting a sensor and leave its last state as it is."""
        self._live.pop(entity_id, None)

    def _refresh(self) -> None:
        for entity_id, (value, attrs) in self._live.items():
            self.hass.states.async_set(entity_id, value, attrs)

    async def start(
        self,
        subentries: list[ConfigSubentryData],
        *,
        monitor_only: bool = False,
        options: dict[str, Any] | None = None,
    ) -> LoadShedderCoordinator:
        """Set the site up and let the first evaluation run."""
        self._coordinator = await setup(self.hass, entry(subentries, monitor_only=monitor_only, options=options))
        await self.settle()
        return self._coordinator

    async def settle(self) -> None:
        """Let the debounced evaluation that follows a change run; what happens next is later than it."""
        await advance(self.hass, self.freezer, _AFTER_CHUNK_S)
        self.freezer.tick(_LATER_S)

    async def elapse(self, seconds: float, *, step: float = _CHUNK_S + _AFTER_CHUNK_S) -> None:
        """Move the clock by at least ``seconds`` in steps; each step re-reports the live sensors and evaluates."""
        done = 0.0
        while done < seconds:
            self._refresh()
            await advance(self.hass, self.freezer, step - _AFTER_CHUNK_S)
            await advance(self.hass, self.freezer, _AFTER_CHUNK_S)
            done += step
        self.freezer.tick(_LATER_S)

    def commands(self, service: str) -> list[str]:
        """The entities a switch service was called for, oldest first."""
        return [entity_id for name, entity_id, _ in self.log if name == service]

    def command_times(self, service: str) -> list[datetime]:
        """When a switch service was called, oldest first."""
        return [when for name, _, when in self.log if name == service]

    def status(self, load_id: str) -> LoadStatus:
        """What the household sees for a load."""
        return self.coordinator.data.loads[load_id]

    def action_events(self, kind: str) -> list[dict[str, Any]]:
        """The data of every ``load_shedder_action`` event of one kind."""
        return [dict(event.data) for event in self.events if event.data["kind"] == kind]

    def entity(self, platform: str, subentry_id: str | None, key: str) -> str:
        """The state of one of the integration's entities."""
        unique_id = f"{ENTRY_ID}_{subentry_id or 'site'}_{key}"
        entity_id = er.async_get(self.hass).async_get_entity_id(platform, DOMAIN, unique_id)
        assert entity_id is not None, f"no {platform} {unique_id}"
        state = self.hass.states.get(entity_id)
        assert state is not None
        return state.state

    def entity_attributes(self, platform: str, subentry_id: str | None, key: str) -> dict[str, Any]:
        """The attributes of one of the integration's entities."""
        unique_id = f"{ENTRY_ID}_{subentry_id or 'site'}_{key}"
        entity_id = er.async_get(self.hass).async_get_entity_id(platform, DOMAIN, unique_id)
        assert entity_id is not None, f"no {platform} {unique_id}"
        state = self.hass.states.get(entity_id)
        assert state is not None
        return dict(state.attributes)

    def household(self, entity_id: str, value: str) -> None:
        """Someone changes a switch by hand."""
        self.hass.states.async_set(entity_id, value, context=Context(user_id="household"))


@pytest.fixture
def home(hass: HomeAssistant, freezer: FrozenDateTimeFactory) -> Scenario:
    """A fresh house."""
    return Scenario(hass, freezer)
