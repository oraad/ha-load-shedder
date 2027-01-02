"""Coordinator: listens to states, runs the engine, carries out its actions and publishes the snapshot."""

import asyncio
from collections.abc import Coroutine, Iterable, Sequence
from datetime import datetime, timedelta
from typing import TYPE_CHECKING, Any, Literal

from custom_components.load_shedder.const import (
    DOMAIN,
    EVAL_DEBOUNCE_S,
    EVENT_ACTION,
    LOGGER,
    STARTUP_GRACE_S,
    TIMER_TICK_S,
)
from custom_components.load_shedder.coordinator.actuator import Actuator, ForeignChangeTracker, shed_target_reached
from custom_components.load_shedder.coordinator.alerts import AlertTracker
from custom_components.load_shedder.coordinator.engine import Engine
from custom_components.load_shedder.coordinator.engine_types import EngineSnapshot, PlannedAction
from custom_components.load_shedder.coordinator.freshness import report_log
from custom_components.load_shedder.coordinator.generator import RequestRole
from custom_components.load_shedder.coordinator.generator_output import GeneratorOutput
from custom_components.load_shedder.coordinator.notify import SITE, Level, Notifier
from custom_components.load_shedder.coordinator.overrides import OverrideMode, PauseLength
from custom_components.load_shedder.coordinator.reasons import Reason
from custom_components.load_shedder.coordinator.store import DecisionStore, RuntimeData, RuntimeStore
from custom_components.load_shedder.data import SiteConfig
from custom_components.load_shedder.repairs import async_reconcile_issues, async_sync_issues, desired_issues
from homeassistant.const import EVENT_HOMEASSISTANT_STOP
from homeassistant.core import (
    CALLBACK_TYPE,
    Context,
    Event,
    EventStateChangedData,
    EventStateReportedData,
    HomeAssistant,
    callback,
)
from homeassistant.exceptions import HomeAssistantError
from homeassistant.helpers.debounce import Debouncer
from homeassistant.helpers.event import (
    async_track_state_change_event,
    async_track_state_report_event,
    async_track_time_interval,
)
from homeassistant.helpers.start import async_at_started
from homeassistant.helpers.update_coordinator import DataUpdateCoordinator
from homeassistant.util import dt as dt_util

if TYPE_CHECKING:
    from custom_components.load_shedder.data import LoadShedderConfigEntry


def referenced_entities(config: SiteConfig) -> set[str]:
    """
    Collect every entity the engine reads or the loads it manages.

    Returns:
        The entity ids a state change of which can change a decision.

    """
    found: set[str] = set()

    def add(*entity_ids: str | None) -> None:
        found.update(entity_id for entity_id in entity_ids if entity_id)

    add(config.site.house_load.entity_id)
    for source in config.sources.values():
        add(*(spec.entity_id for spec in source.evidence), *source.solar_entities)
        if source.flow is not None:
            add(source.flow.entity_id)
        if source.cap is not None:
            add(source.cap.inverter_limit_entity)
        if source.voltage is not None:
            add(source.voltage.current_entity, source.voltage.voltage_entity)
        if source.battery is not None:
            battery = source.battery
            add(
                battery.soc_entity,
                battery.voltage_entity,
                battery.power_entity,
                battery.capacity_entity,
                battery.inverter_limit_entity,
                battery.inverter_output_entity,
            )
        if source.generator is not None:
            generator = source.generator
            add(generator.output_entity, generator.start_permission_entity)
            if generator.starting is not None:
                add(generator.starting.entity_id)
    for group in config.groups.values():
        add(group.input_present.entity_id)
        if group.position is not None:
            add(group.position.entity_id)
    for tier in config.tiers:
        add(tier.permission_entity)
    for load in config.loads.values():
        add(load.entity_id, load.power_entity, load.current_entity, *load.related_entities)
    return found


_GENERATOR_KINDS = ("gen_start", "gen_stop")
_CARRIED = (*_GENERATOR_KINDS, "forget")
ANNOUNCED_OUTCOMES = frozenset({"applied", "would_shed", "would_restore"})


class LoadShedderCoordinator(DataUpdateCoordinator[EngineSnapshot]):
    """Own the engine of one site; nothing is polled from a device."""

    config_entry: LoadShedderConfigEntry

    def __init__(
        self,
        hass: HomeAssistant,
        config_entry: LoadShedderConfigEntry,
        config: SiteConfig,
        store: RuntimeStore,
        data: RuntimeData,
        decisions: Sequence[dict[str, Any]] = (),
    ) -> None:
        """Build the engine, actuator and tracker from the parsed config and the stored runtime data."""
        super().__init__(
            hass,
            LOGGER,
            name=DOMAIN,
            config_entry=config_entry,
            update_interval=None,
            always_update=False,
        )
        self.site = config
        self.store = store
        self.runtime = data
        self.engine = Engine(config, data, decisions, reports=report_log(hass, config_entry.entry_id))
        self.decision_store = DecisionStore(hass, config_entry.entry_id)
        self._decisions_saved = self.engine.decisions_version
        self.actuator = Actuator(
            hass, store, config.site.monitor_only, data, [load.entity_id for load in config.loads.values()]
        )
        self.fights: set[str] = set()
        self.notifier = Notifier(hass, config, config_entry.entry_id)
        self._alerts = AlertTracker(self.notifier, config)
        self._notices: list[tuple[str, Level, str, dict[str, Any], str | None, str]] = []
        self._issues: set[str] = set()
        self._issues_reconciled = False
        self._house_seen = False
        self._foreign = ForeignChangeTracker(self.actuator.is_own_context)
        self._output = GeneratorOutput(hass, self.actuator.new_context)
        self._debouncer: Debouncer[Coroutine[Any, Any, None]] = Debouncer(
            hass, LOGGER, cooldown=EVAL_DEBOUNCE_S, immediate=False, function=self._async_evaluate
        )
        self._lock = asyncio.Lock()
        self._loads_by_entity = {load.entity_id: load.id for load in config.loads.values()}
        self._watching_sources = [
            sid
            for sid, source in config.sources.items()
            if source.evidence
            or (source.flow is not None and source.flow.threshold is not None)
            or (source.generator is not None and source.generator.starting is not None)
        ]
        self._unsubs: list[CALLBACK_TYPE] = []
        self._unsub_stop: CALLBACK_TYPE | None = None
        self._carried: list[PlannedAction] = []
        self._started_at: datetime | None = None
        self._hass_started = False
        self._grace_over = False
        self._evaluated = False
        self._first_refresh_done = False
        self._stopped = False
        self._last_errors: dict[str, str] = {}

    # ---------------------------------------------------------------------------------------------------------------
    # Lifecycle
    # ---------------------------------------------------------------------------------------------------------------

    async def _async_update_data(self) -> EngineSnapshot:
        """
        Run one evaluation without executing anything; only the first refresh does.

        Later refreshes schedule the normal debounced evaluation, which holds the lock and carries out actions.

        Returns:
            The snapshot of that evaluation, or the current one.

        """
        if self._first_refresh_done:
            self._debouncer.async_schedule_call()
            return self.data
        self._first_refresh_done = True
        snapshot, actions = self.engine.evaluate(self.hass.states.get, dt_util.utcnow(), dt_util.now())
        self._evaluated = True
        # Neither a generator command nor a forget is planned again once the engine moved on: keep them.
        self._carried = [action for action in actions if action.kind in _CARRIED]
        return snapshot

    @callback
    def async_start(self) -> None:
        """Subscribe to every referenced entity, start the 10 s timer and wait for Home Assistant to start."""
        self._started_at = dt_util.utcnow()
        self._unsubs = [
            async_track_state_change_event(
                self.hass, sorted(referenced_entities(self.site)), self._async_state_changed
            ),
            async_track_state_report_event(self.hass, self.engine.freshness_entities(), self._async_state_reported),
            async_track_time_interval(self.hass, self._async_tick, timedelta(seconds=TIMER_TICK_S)),
            async_at_started(self.hass, self._async_hass_started),
        ]
        self._unsub_stop = self.hass.bus.async_listen_once(EVENT_HOMEASSISTANT_STOP, self._async_hass_stopping)

    async def async_shutdown(self) -> None:
        """Stop every listener and timer and wait for an evaluation in flight."""
        self._stopped = True
        for unsub in self._unsubs:
            unsub()
        self._unsubs.clear()
        if self._unsub_stop is not None:
            self._unsub_stop()
            self._unsub_stop = None
        self._debouncer.async_shutdown()
        self._output.cancel()
        async with self._lock:
            await super().async_shutdown()

    async def async_save_now(self) -> None:
        """Write the runtime data to storage at once, for unload."""
        self.engine.dump_runtime()
        await self.store.async_save_now(self.runtime)
        await self.decision_store.async_save_now(list(self.engine.recent_decisions()))

    async def _async_hass_stopping(self, _event: Event) -> None:
        self._unsub_stop = None
        await self.async_shutdown()

    @callback
    def _async_hass_started(self, _hass: HomeAssistant) -> None:
        self._hass_started = True
        self._debouncer.async_schedule_call()

    @callback
    def _async_tick(self, _now: datetime) -> None:
        self._debouncer.async_schedule_call()

    # ---------------------------------------------------------------------------------------------------------------
    # State changes
    # ---------------------------------------------------------------------------------------------------------------

    @callback
    def _async_state_changed(self, event: Event[EventStateChangedData]) -> None:
        new_state = event.data["new_state"]
        if new_state is not None:
            self.engine.note_report(event.data["entity_id"], new_state.last_reported)
        load_id = self._loads_by_entity.get(event.data["entity_id"])
        if load_id is not None:
            self._note_state_event(load_id, event)
            self._route_foreign_change(load_id, event)
        self._debouncer.async_schedule_call()

    @callback
    def _async_state_reported(self, event: Event[EventStateReportedData]) -> None:
        """Learn a sensor's report rate from an unchanged report; the 10 s timer picks the reading up."""
        self.engine.note_report(event.data["entity_id"], event.data["last_reported"])

    def _note_state_event(self, load_id: str, event: Event[EventStateChangedData]) -> None:
        """
        Tell the engine a load's state value or target-reached value changed.

        Our own event that reached the target only forgets the command run; an attribute-only update is not news.
        """
        new_state = event.data["new_state"]
        if new_state is None:
            return
        load = self.site.loads[load_id]
        reached = shed_target_reached(load, new_state)
        if self.actuator.is_own_context(new_state.context):
            if reached:
                self.engine.load_state_event(load_id, reached=True)
            return
        old_state = event.data["old_state"]
        if old_state is None or old_state.state != new_state.state or shed_target_reached(load, old_state) != reached:
            self.engine.load_state_event(load_id, reached=reached)

    def _route_foreign_change(self, load_id: str, event: Event[EventStateChangedData]) -> None:
        """Tell the engine what another actor did to a load; only a real change of its target counts."""
        new_state = event.data["new_state"]
        old_state = event.data["old_state"]
        if self.actuator.monitor_only or new_state is None or old_state is None:
            return
        load = self.site.loads[load_id]
        reached = shed_target_reached(load, new_state)
        before = shed_target_reached(load, old_state)
        context = new_state.context
        if reached is None or before is None or reached == before or self.actuator.is_own_context(context):
            return
        now = dt_util.utcnow()
        verdict = self._foreign.on_change(
            load_id,
            context,
            context.user_id,
            now,
            is_shed=load_id in self.runtime.shed,
            turned_on=reached is False,
        )
        if verdict is None:
            return
        result = self.engine.on_foreign_change(load_id, verdict, context.user_id, now)
        if verdict == "override_request":
            result = result or "refused_unknown_load"
            self._announce_override(load_id, "keep_on", result, context.user_id)
            if result != "granted":
                self._notify(
                    "override_refused",
                    "alarm",
                    "override_refused",
                    {"name": load.name, "reason": result},
                    subject=load_id,
                )
        if verdict == "episode_ended":
            self.actuator.forget(load_id)
        elif verdict == "fight":
            self.fights.add(load_id)
        self._persist()

    # ---------------------------------------------------------------------------------------------------------------
    # Evaluation
    # ---------------------------------------------------------------------------------------------------------------

    def _persist(self) -> None:
        self.engine.dump_runtime()
        self.store.async_save(self.runtime)
        if self.engine.decisions_version != self._decisions_saved:
            self._decisions_saved = self.engine.decisions_version
            self.decision_store.async_save(lambda: list(self.engine.recent_decisions()))

    def _presences_known(self, snapshot: EngineSnapshot) -> bool:
        for sid in self._watching_sources:
            presence = snapshot.presences.get(sid)
            if presence is None or (presence.connected is None and presence.available is None):
                return False
        return True

    def _may_act(self, snapshot: EngineSnapshot, now: datetime) -> bool:
        """Say whether loads may be written: Home Assistant is up and the sources reported, or the grace ran out."""
        if not self._hass_started:
            return False
        if not self._grace_over:
            waited = self._started_at is None or (now - self._started_at).total_seconds() >= STARTUP_GRACE_S
            self._grace_over = waited or self._presences_known(snapshot)
        return self._grace_over

    async def _async_evaluate(self) -> None:
        """Evaluate once, carry out the planned actions, save and publish."""
        async with self._lock:
            if self._stopped:
                return
            now = dt_util.utcnow()
            if not (self._hass_started and self._grace_over):
                # Commands cannot be sent yet, so a failure timeout must not run while they wait.
                self.engine.reanchor_generators()
            snapshot, actions = self.engine.evaluate(self.hass.states.get, now, dt_util.now())
            self._evaluated = True
            waiting = {id(action) for action in self._carried}
            actions = [*self._carried, *actions]
            self._carried = []
            await self._async_execute(actions, snapshot, now, waiting)
            for source_id, alarm in snapshot.new_alarms:
                self._fire(
                    "generator_failed", source_id=source_id, reason=Reason.GENERATOR_FAILED, params={"alarm": alarm}
                )
            snapshot.decisions = self.engine.recent_decisions()
            self._persist()
            self.fights.intersection_update(self.runtime.shed)
            self._sync_issues(snapshot)
            self.async_set_updated_data(snapshot)
        await self._async_send_notices(snapshot, now)

    def _sync_issues(self, snapshot: EngineSnapshot) -> None:
        self._house_seen = self._house_seen or snapshot.house_w is not None
        desired = desired_issues(
            self.config_entry.entry_id,
            self.site,
            snapshot,
            self.hass.states.get,
            fights=self.fights,
            house_seen=self._house_seen,
            grace_over=self._grace_over,
        )
        if not self._grace_over:
            return
        entry_id = self.config_entry.entry_id
        if self._issues_reconciled:
            self._issues = async_sync_issues(self.hass, entry_id, self._issues, desired)
        else:
            self._issues = async_reconcile_issues(self.hass, entry_id, desired)
            self._issues_reconciled = True

    def _notify(
        self, kind: str, level: Level, key: str, params: dict[str, Any], tag: str | None = None, subject: str = SITE
    ) -> None:
        """Queue a notification; it is sent once the evaluation released its lock."""
        self._notices.append((kind, level, key, params, tag, subject))

    async def _async_send_notices(self, snapshot: EngineSnapshot, now: datetime) -> None:
        notices, self._notices = self._notices, []
        for kind, level, key, params, tag, subject in notices:
            await self.notifier.send(kind, level, key, params, tag, subject)
        await self._alerts.update(snapshot, now, self.fights)
        await self.notifier.flush()

    async def _async_execute(
        self, actions: Iterable[PlannedAction], snapshot: EngineSnapshot, now: datetime, waiting: set[int]
    ) -> None:
        acting = self._may_act(snapshot, now)
        deferred: dict[str, PlannedAction] = {}
        for action in actions:
            if action.kind == "forget":
                self.actuator.forget(action.target_id)
            elif action.kind in _GENERATOR_KINDS:
                if acting:
                    kind = "start" if action.kind == "gen_start" else "stop"
                    if id(action) in waiting and not self.engine.generator_command_still_wanted(action.target_id, kind):
                        LOGGER.debug("Dropping stale %s command for generator %s", kind, action.target_id)
                        continue
                    await self._async_run_generator_action(action, snapshot)
                else:
                    deferred[action.target_id] = action  # the newest command per generator wins
            elif acting:
                await self._async_run_load_action(action)
        self._carried = list(deferred.values())

    async def _async_run_load_action(self, action: PlannedAction) -> None:
        load = self.site.loads[action.target_id]
        if action.kind == "shed":
            result = await self.actuator.shed(load)
        else:
            result = await self.actuator.restore(load)
        key = f"{action.kind}:{load.id}"
        if result.error is None:
            self._last_errors.pop(key, None)
        elif self._last_errors.get(key) != result.error:
            self._last_errors[key] = result.error
            LOGGER.warning("Could not %s %s: %s", action.kind, load.name, result.error)
        was_locked = self.engine.is_locked(load.id)
        self.engine.apply_result(action, result.outcome, dt_util.utcnow())
        if result.outcome in ANNOUNCED_OUTCOMES:
            self._fire(
                action.kind,
                load_id=load.id,
                reason=action.reason.key,
                params=action.reason.params,
                context=result.context,
            )
        if action.kind == "shed" and action.reason.key == Reason.OVERLOAD and result.outcome == "applied":
            self._notify("overload_shed", "alarm", "overload_shed", {"name": load.name})
        if not was_locked and self.engine.is_locked(load.id):
            self._fire("lockout", load_id=load.id, reason=Reason.LOCKED_OUT, context=result.context)
            self._notify("lockout", "alarm", "lockout", {"name": load.name}, subject=load.id)

    async def _async_run_generator_action(self, action: PlannedAction, snapshot: EngineSnapshot) -> None:
        spec = self.site.sources[action.target_id].generator
        if spec is None or spec.output_entity is None:
            return
        starting = action.kind == "gen_start"
        outcome = "applied"
        context: Context | None = None
        if self.actuator.monitor_only:
            outcome = "would_start" if starting else "would_stop"
        else:
            try:
                context = await self._output.async_send(spec, "start" if starting else "stop")
            except HomeAssistantError as err:
                outcome = "error"
                LOGGER.warning("Could not %s generator %s: %s", action.kind, action.target_id, err)
                snapshot.warnings.append(f"generator_command_failed:{action.target_id}")
        self.engine.apply_result(action, outcome, dt_util.utcnow())
        # A failure is announced by its alarm; the person's request was announced when it was accepted.
        if outcome != "error" and action.reason.key != Reason.GENERATOR_FAILED:
            kind = "generator_start" if starting else "generator_stop"
            self._fire(
                kind,
                source_id=action.target_id,
                reason=action.reason.key,
                params=action.reason.params,
                context=context,
            )
            if not starting:  # a start is announced once the generator connects, see AlertTracker
                name = self.site.sources[action.target_id].name
                self._notify(
                    "generator_stopped",
                    "info",
                    "generator_stopped",
                    {"name": name},
                    f"generator_{action.target_id}",
                    action.target_id,
                )

    # ---------------------------------------------------------------------------------------------------------------
    # Requests from entities and actions
    # ---------------------------------------------------------------------------------------------------------------

    def _changed(self) -> None:
        self._persist()
        self._debouncer.async_schedule_call()

    def _fire(
        self,
        kind: str,
        *,
        load_id: str | None = None,
        source_id: str | None = None,
        tier_id: str | None = None,
        reason: str | None = None,
        params: dict[str, Any] | None = None,
        user_id: str | None = None,
        context: Context | None = None,
    ) -> None:
        """Announce an action on the event bus; the context names the person who asked or links the switch it caused."""
        data: dict[str, Any] = {"entry_id": self.config_entry.entry_id, "kind": kind}
        if load_id is not None:
            if (load := self.site.loads.get(load_id)) is None:
                return
            data |= {"load_id": load_id, "name": load.name, "tier_id": load.tier_id}
        elif source_id is not None:
            if (source := self.site.sources.get(source_id)) is None:
                return
            data |= {"source_id": source_id, "name": source.name}
        elif tier_id is not None:
            if (tier := next((item for item in self.site.tiers if item.id == tier_id), None)) is None:
                return
            data |= {"tier_id": tier_id, "name": tier.name}
        else:
            data["name"] = self.site.site.name or self.config_entry.title
        if reason is not None:
            data["reason"] = str(reason)
        data["reason_params"] = dict(params or {})
        data["monitor_only"] = self.actuator.monitor_only
        self.hass.bus.async_fire(EVENT_ACTION, data, context=context or Context(user_id=user_id))

    def _announce_override(self, load_id: str, mode: OverrideMode, result: str, user_id: str | None) -> None:
        if result == "granted":
            reason = Reason.OVERRIDE_OFF if mode == "keep_off" else Reason.OVERRIDE_ON
            self._fire("override", load_id=load_id, reason=reason, user_id=user_id)
        else:
            self._fire("override_refused", load_id=load_id, reason=result, user_id=user_id)

    async def async_set_override(
        self,
        load_id: str,
        mode: OverrideMode,
        minutes: int | None,
        user_id: str | None,
        *,
        until_supply_changes: bool = False,
    ) -> str:
        """
        Grant or refuse a household override.

        Returns:
            The engine's verdict, ``granted`` or a ``refused_*`` reason.

        """
        result = self.engine.set_override(
            load_id, mode, minutes, user_id, dt_util.utcnow(), until_supply_changes=until_supply_changes
        )
        self._announce_override(load_id, mode, result, user_id)
        self._changed()
        return result

    async def async_clear_override(self, load_id: str, *, user_id: str | None = None) -> None:
        """End a load's override."""
        LOGGER.debug("Override of %s cleared by user %s", load_id, user_id)
        self.engine.clear_override(load_id)
        self._fire("override_cleared", load_id=load_id, user_id=user_id)
        self._changed()

    async def async_set_pause(self, length: PauseLength, *, user_id: str | None = None) -> str:
        """
        Pause shedding for some minutes, or until resumed.

        Returns:
            ``granted`` or ``refused_floor``.

        """
        LOGGER.debug("Pause set to %s by user %s", length, user_id)
        result = self.engine.set_pause(length, dt_util.utcnow())
        if result == "granted":
            self._fire("pause", user_id=user_id)
        self._changed()
        return result

    def _last_decision_seq(self) -> int | None:
        decisions = self.engine.recent_decisions()
        return decisions[-1]["seq"] if decisions else None

    async def async_set_tier_enabled(self, tier_id: str, enabled: bool, *, user_id: str | None = None) -> str:
        """
        Turn the load shedding of one tier off or on.

        Returns:
            `granted`, `refused_floor` or `refused_unknown_tier`.

        """
        LOGGER.debug("Tier %s turned %s by user %s", tier_id, "on" if enabled else "off", user_id)
        user = await self.hass.auth.async_get_user(user_id) if user_id else None
        before = self._last_decision_seq()
        result = self.engine.set_tier_enabled(
            tier_id, enabled, user_id, None if user is None else user.name, dt_util.utcnow()
        )
        if result == "granted" and self._last_decision_seq() != before:
            self._fire("tier_on" if enabled else "tier_off", tier_id=tier_id, user_id=user_id)
            await self._async_evaluate()
        else:
            self._changed()
        return result

    async def async_resume(self, *, user_id: str | None = None) -> None:
        """End the household pause."""
        LOGGER.debug("Pause ended by user %s", user_id)
        self.engine.resume()
        self._fire("resume", user_id=user_id)
        self._changed()

    async def async_generator_request(
        self, source_id: str, kind: Literal["start", "stop"], role: RequestRole, user_id: str | None
    ) -> str:
        """
        Ask a generator to start or stop.

        Returns:
            ``accepted`` or a ``refused_*`` reason.

        """
        if not self._evaluated:
            await self._async_evaluate()
        LOGGER.info("Generator %s: %s requested by %s (user %s)", source_id, kind, role, user_id)
        result = self.engine.generator_request(source_id, kind, role, dt_util.utcnow())
        if result == "accepted":
            self._fire(
                "generator_request",
                source_id=source_id,
                reason=Reason.GENERATOR_MANUAL,
                params={"command": kind},
                user_id=user_id,
            )
        self._changed()
        return result

    async def async_clear_lockout(self, load_id: str, *, user_id: str | None = None) -> None:
        """Unlock a load."""
        LOGGER.debug("Lockout of %s cleared by user %s", load_id, user_id)
        self.engine.clear_lockout(load_id)
        self._fire("lockout_cleared", load_id=load_id, user_id=user_id)
        self._changed()

    async def async_clear_failed_start(self, source_id: str, *, user_id: str | None = None) -> None:
        """Release a generator's failed latch."""
        LOGGER.debug("Failed start of %s cleared by user %s", source_id, user_id)
        self.engine.clear_failed_start(source_id)
        self._fire("failed_cleared", source_id=source_id, user_id=user_id)
        self._changed()

    async def async_set_monitor_only(self, enabled: bool, *, user_id: str | None = None) -> None:
        """Switch monitor-only on or off; the entry reloads to apply it."""
        LOGGER.debug("Monitor-only set to %s by user %s", enabled, user_id)
        self._fire("monitor_only", params={"enabled": enabled}, user_id=user_id)
        self.hass.config_entries.async_update_entry(
            self.config_entry, options={**self.config_entry.options, "monitor_only": enabled}
        )

    async def async_release_all(self, *, user_id: str | None = None) -> None:
        """Ask every shed load to come back through the normal restore path."""
        LOGGER.debug("Release of all shed loads requested by user %s", user_id)
        self.engine.release_all()
        self._fire("release_all", user_id=user_id)
        self._changed()

    async def async_cancel_release(self, *, user_id: str | None = None) -> None:
        """End a release in force."""
        LOGGER.debug("Release cancelled by user %s", user_id)
        self.engine.cancel_release()
        self._fire("cancel_release", user_id=user_id)
        self._changed()
