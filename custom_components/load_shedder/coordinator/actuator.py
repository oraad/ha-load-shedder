"""Shed and restore loads through service calls, with snapshots, and recognise other actors."""

from collections import deque
from collections.abc import Callable, Collection
from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import Any, Literal

from custom_components.load_shedder.const import FIGHT_REVERTS, FIGHT_WINDOW_S, LOGGER, MODE_DOMAINS, VALUE_DOMAINS
from custom_components.load_shedder.coordinator.store import RuntimeData, RuntimeStore, Snapshot
from custom_components.load_shedder.data import LoadSpec
from homeassistant.const import STATE_OFF, STATE_ON, STATE_UNAVAILABLE, STATE_UNKNOWN
from homeassistant.core import Context, HomeAssistant, State
from homeassistant.exceptions import HomeAssistantError
from homeassistant.util import dt as dt_util

OWN_CONTEXTS_KEPT = 200

type Outcome = Literal[
    "applied",
    "would_shed",
    "would_restore",
    "snapshot_unavailable",
    "already_off",
    "no_snapshot",
    "was_off",
    "error",
]

_SNAPSHOT_ATTRIBUTES: dict[str, tuple[str, ...]] = {
    "climate": ("temperature", "target_temp_high", "target_temp_low", "preset_mode", "fan_mode"),
    "water_heater": ("temperature",),
    "fan": ("percentage", "preset_mode"),
    "light": ("brightness",),
}

_DOMAIN_SERVICE: dict[str, tuple[str, str]] = {
    "set_hvac_mode": ("climate", "set_hvac_mode"),
    "set_preset": ("climate", "set_preset_mode"),
    "set_temperature": ("climate", "set_temperature"),
    "set_operation_mode": ("water_heater", "set_operation_mode"),
    "set_water_temperature": ("water_heater", "set_temperature"),
}
_PARAMETER = {
    "set_number": "value",
    "set_option": "option",
    "set_hvac_mode": "hvac_mode",
    "set_preset": "preset_mode",
    "set_temperature": "temperature",
    "set_operation_mode": "operation_mode",
    "set_water_temperature": "temperature",
}


@dataclass(frozen=True, slots=True)
class ActionResult:
    """What a shed or restore did."""

    load_id: str
    kind: Literal["shed", "restore"]
    outcome: Outcome
    error: str | None = None
    context: Context | None = None


def _domain(entity_id: str) -> str:
    return entity_id.partition(".")[0]


def _readable(state: State | None) -> State | None:
    if state is None or state.state in (STATE_UNAVAILABLE, STATE_UNKNOWN):
        return None
    return state


def _was_on(domain: str, state: str) -> bool:
    if domain in VALUE_DOMAINS:
        return True
    if domain in MODE_DOMAINS:
        return state != STATE_OFF
    return state == STATE_ON


def _kept_attributes(domain: str, state: State) -> dict[str, Any]:
    keys = _SNAPSHOT_ATTRIBUTES.get(domain, ())
    return {key: state.attributes[key] for key in keys if state.attributes.get(key) is not None}


def _same_number(left: Any, right: Any) -> bool:
    if not isinstance(left, (int, float, str)) or not isinstance(right, (int, float, str)):
        return False
    try:
        return float(left) == float(right)
    except ValueError:
        return False


def shed_target_reached(load: LoadSpec, state: State | None) -> bool | None:
    """
    Say whether the load sits at its shed target; None when the state cannot tell.

    Returns:
        True when shedding would change nothing, False when the load is back on, None when unreadable.

    """
    if _readable(state) is None or state is None:
        return None
    kind, value = load.action.kind, load.action.value
    if kind == "turn_off":
        return state.state == STATE_OFF
    if kind == "set_number":
        return _same_number(state.state, value)
    if kind in ("set_option", "set_hvac_mode", "set_operation_mode"):
        return state.state == value
    if kind == "set_preset":
        return state.attributes.get("preset_mode") == value
    return _same_number(state.attributes.get("temperature"), value)


def _shed_call(load: LoadSpec) -> tuple[str, str, dict[str, Any]]:
    kind, value = load.action.kind, load.action.value
    data: dict[str, Any] = {"entity_id": load.entity_id}
    if kind == "turn_off":
        return _domain(load.entity_id), "turn_off", data
    data[_PARAMETER[kind]] = value
    if kind in ("set_number", "set_option"):
        service = "set_value" if kind == "set_number" else "select_option"
        return _domain(load.entity_id), service, data
    domain, service = _DOMAIN_SERVICE[kind]
    return domain, service, data


class Actuator:
    """Apply shed and restore to loads; remember every context it creates."""

    def __init__(
        self,
        hass: HomeAssistant,
        store: RuntimeStore,
        monitor_only: bool,
        data: RuntimeData,
        load_targets: Collection[str] = (),
    ) -> None:
        """Bind to Home Assistant, the store, the monitor-only switch and every load's target entity."""
        self._load_targets = frozenset(load_targets)
        self._hass = hass
        self._store = store
        self.monitor_only = monitor_only
        self.data = data
        self._own: deque[str] = deque(maxlen=OWN_CONTEXTS_KEPT)
        self._last_context: Context | None = None

    def new_context(self) -> Context:
        """Create and remember a context for one service call."""
        context = Context()
        self._own.append(context.id)
        return context

    def is_own_context(self, context: Context) -> bool:
        """Say whether a state change was caused by this actuator."""
        return context.id in self._own

    def forget(self, load_id: str) -> None:
        """Drop a load's snapshot without restoring it."""
        if load_id in self.data.snapshots:
            self._clear(load_id)

    async def _call(self, domain: str, service: str, data: dict[str, Any]) -> None:
        context = self.new_context()
        self._last_context = context
        await self._hass.services.async_call(domain, service, data, blocking=True, context=context)

    async def shed(self, load: LoadSpec) -> ActionResult:
        """Shed a load, taking a snapshot first when the episode has none."""
        if self.monitor_only:
            return ActionResult(load.id, "shed", "would_shed")
        state = _readable(self._hass.states.get(load.entity_id))
        if state is None:
            return ActionResult(load.id, "shed", "snapshot_unavailable")
        reached = bool(shed_target_reached(load, state))
        if load.id not in self.data.snapshots:
            self.data.snapshots[load.id] = self._snapshot(load, state, was_on=False if reached else None)
            self._store.async_save(self.data)
        if reached:
            return ActionResult(load.id, "shed", "already_off")
        snapshot = self.data.snapshots[load.id]
        if snapshot.main_restored:
            snapshot.main_restored = False
            self._store.async_save(self.data)
        try:
            await self._call(*_shed_call(load))
        except HomeAssistantError as err:
            return ActionResult(load.id, "shed", "error", str(err))
        return ActionResult(load.id, "shed", "applied", context=self._last_context)

    def _snapshot(self, load: LoadSpec, state: State, *, was_on: bool | None) -> Snapshot:
        domain = _domain(load.entity_id)
        related: dict[str, tuple[str, dict[str, Any]]] = {}
        for entity_id in self._related_of(load):
            rel = _readable(self._hass.states.get(entity_id))
            if rel is not None:
                related[entity_id] = (rel.state, _kept_attributes(_domain(entity_id), rel))
        return Snapshot(
            was_on=_was_on(domain, state.state) if was_on is None else was_on,
            state=state.state,
            attributes=_kept_attributes(domain, state),
            related=related,
            taken=dt_util.utcnow(),
        )

    def _related_of(self, load: LoadSpec) -> list[str]:
        """
        Return the related entities this load may snapshot and restore.

        Another load's target is that load's to restore, so it is always left out here.
        """
        mine = [e for e in load.related_entities if e not in self._load_targets or e == load.entity_id]
        if len(mine) != len(load.related_entities):
            skipped = sorted(set(load.related_entities) - set(mine))
            LOGGER.debug("Load %s lists other loads' targets as related entities, ignored: %s", load.id, skipped)
        return mine

    async def restore(self, load: LoadSpec) -> ActionResult:
        """Put a load back exactly as the snapshot says, then its related entities."""
        if self.monitor_only:
            return ActionResult(load.id, "restore", "would_restore")
        snapshot = self.data.snapshots.get(load.id)
        if snapshot is None:
            return ActionResult(load.id, "restore", "no_snapshot")
        if snapshot.was_on is False:
            self._clear(load.id)
            return ActionResult(load.id, "restore", "was_off")
        failures: list[str] = []
        if not snapshot.main_restored:
            if _readable(self._hass.states.get(load.entity_id)) is None:
                return ActionResult(load.id, "restore", "snapshot_unavailable")
            try:
                await self._apply(load.entity_id, snapshot.state, snapshot.attributes)
            except HomeAssistantError as err:
                return ActionResult(load.id, "restore", "error", f"{load.entity_id}: {err}")
            snapshot.main_restored = True
        allowed = set(self._related_of(load))
        for entity_id, (state, attributes) in list(snapshot.related.items()):
            if entity_id not in allowed:
                del snapshot.related[entity_id]
                continue
            try:
                await self._apply(entity_id, state, attributes)
            except HomeAssistantError as err:
                failures.append(f"{entity_id}: {err}")
            else:
                del snapshot.related[entity_id]
        if failures:
            self._store.async_save(self.data)
            return ActionResult(load.id, "restore", "error", "; ".join(failures))
        self._clear(load.id)
        return ActionResult(load.id, "restore", "applied", context=self._last_context)

    def _clear(self, load_id: str) -> None:
        self.data.snapshots.pop(load_id, None)
        self._store.async_save(self.data)

    async def _apply(self, entity_id: str, state: str, attributes: dict[str, Any]) -> None:
        """Re-apply one entity's snapshot by its domain's rules."""
        domain = _domain(entity_id)
        target = {"entity_id": entity_id}
        if domain == "climate":
            await self._apply_climate(entity_id, state, attributes)
        elif domain == "water_heater":
            if self._current_state(entity_id) != state:
                await self._call(domain, "set_operation_mode", {**target, "operation_mode": state})
            if "temperature" in attributes:
                await self._call(domain, "set_temperature", {**target, "temperature": attributes["temperature"]})
        elif domain in ("number", "input_number"):
            try:
                value = float(str(state))
            except ValueError as err:
                raise HomeAssistantError(f"stored value {state!r} is not a number") from err
            await self._call(domain, "set_value", {**target, "value": value})
        elif domain in ("select", "input_select"):
            await self._call(domain, "select_option", {**target, "option": state})
        elif state == STATE_ON:
            if domain == "fan":
                keys = ("preset_mode",) if "preset_mode" in attributes else ("percentage",)
            else:
                keys = ("brightness",)
            extras = {key: attributes[key] for key in keys if key in attributes}
            await self._call(domain, "turn_on", {**target, **extras})
        elif state == STATE_OFF:
            await self._call(domain, "turn_off", target)

    def _current_state(self, entity_id: str) -> str | None:
        state = self._hass.states.get(entity_id)
        return None if state is None else state.state

    async def _apply_climate(self, entity_id: str, state: str, attributes: dict[str, Any]) -> None:
        target = {"entity_id": entity_id}
        if self._current_state(entity_id) != state:
            await self._call("climate", "set_hvac_mode", {**target, "hvac_mode": state})
        if state == STATE_OFF:
            return
        if "preset_mode" in attributes:
            await self._call("climate", "set_preset_mode", {**target, "preset_mode": attributes["preset_mode"]})
        has_range = "target_temp_high" in attributes and "target_temp_low" in attributes
        if has_range and (state == "heat_cool" or "temperature" not in attributes):
            temps = {key: attributes[key] for key in ("target_temp_high", "target_temp_low")}
            await self._call("climate", "set_temperature", {**target, **temps})
        elif "temperature" in attributes:
            await self._call("climate", "set_temperature", {**target, "temperature": attributes["temperature"]})
        if "fan_mode" in attributes:
            await self._call("climate", "set_fan_mode", {**target, "fan_mode": attributes["fan_mode"]})


class ForeignChangeTracker:
    """Classify state changes that this integration did not cause."""

    def __init__(self, is_own: Callable[[Context], bool]) -> None:
        """Take the actuator's own-context test."""
        self._is_own = is_own
        self._reverts: dict[str, list[datetime]] = {}

    def on_change(
        self,
        load_id: str,
        context: Context,
        user_id: str | None,
        now: datetime,
        *,
        is_shed: bool,
        turned_on: bool,
    ) -> Literal["override_request", "episode_ended", "fight"] | None:
        """Say what a foreign change of a load means."""
        if self._is_own(context):
            return None
        if not is_shed:
            return None if turned_on else "episode_ended"
        if not turned_on:
            return None
        if user_id is not None:
            return "override_request"
        window = timedelta(seconds=FIGHT_WINDOW_S)
        recent = [t for t in self._reverts.get(load_id, []) if now - t < window]
        recent.append(now)
        self._reverts[load_id] = recent
        return "fight" if len(recent) >= FIGHT_REVERTS else None
