"""Turn what the engine reports into notifications: generator alarms, unknown supply, grid changes, fights."""

from collections.abc import Collection
from datetime import datetime

from custom_components.load_shedder.coordinator.engine_types import EngineSnapshot
from custom_components.load_shedder.coordinator.notify import Notifier
from custom_components.load_shedder.data import SiteConfig

SUPPLY_UNKNOWN_AFTER_S = 600
_GENERATOR_ALARMS = ("failed_start", "failed_run", "failed_stop")


class AlertTracker:
    """Watch successive snapshots and notify when a condition starts, and again when it ends."""

    def __init__(self, notifier: Notifier, site: SiteConfig) -> None:
        """Bind to the notifier and the site's names."""
        self._notifier = notifier
        self._site = site
        self._grid_ids = {sid for sid, source in site.sources.items() if source.kind == "grid"}
        self._grid_up: bool | None = None
        self._unknown_since: datetime | None = None
        self._locked: dict[str, str] = {}
        self._fights: set[str] = set()
        self._generator_state: dict[str, str] = {}

    async def update(self, snapshot: EngineSnapshot, now: datetime, fights: Collection[str]) -> None:
        """Compare a snapshot with the previous ones and send what changed."""
        await self._lockouts(snapshot)
        if not snapshot.overload:
            await self._notifier.resolved("overload_shed")
        await self._generators(snapshot)
        await self._supply(snapshot, now)
        await self._fights_changed(set(fights))

    async def _lockouts(self, snapshot: EngineSnapshot) -> None:
        locked = {
            load_id: self._site.loads[load_id].name
            for load_id, status in snapshot.loads.items()
            if status.state == "locked_out"
        }
        for load_id, name in self._locked.items():
            if load_id not in locked:
                await self._notifier.resolved("lockout", {"name": name}, load_id)
        self._locked = locked

    async def _generators(self, snapshot: EngineSnapshot) -> None:
        for source_id, alarm in snapshot.new_alarms:
            await self._notifier.send(
                alarm, "alarm", alarm, {"name": self._site.sources[source_id].name}, subject=source_id
            )
        for source_id, step in snapshot.generators.items():
            name = self._site.sources[source_id].name
            for alarm in _GENERATOR_ALARMS:
                if step.alarm != alarm:
                    await self._notifier.resolved(alarm, {"name": name}, source_id)
            # Announce the generator when it actually connects, not when the start command goes out.
            before = self._generator_state.get(source_id)
            if step.state == "running" and before is not None and before != "running":
                await self._notifier.send(
                    "generator_started",
                    "info",
                    "generator_started",
                    {"name": name},
                    tag=f"generator_{source_id}",
                    subject=source_id,
                )
            self._generator_state[source_id] = step.state

    async def _supply(self, snapshot: EngineSnapshot, now: datetime) -> None:
        state = snapshot.supply.state
        if state == "undetermined":
            self._unknown_since = self._unknown_since or now
            if (now - self._unknown_since).total_seconds() >= SUPPLY_UNKNOWN_AFTER_S:
                await self._notifier.send("supply_unknown", "alarm", "supply_unknown", {})
        else:
            self._unknown_since = None
            await self._notifier.resolved("supply_unknown")
        up = self._grid_is_up(snapshot)
        if up is None:
            return
        if self._grid_up is not None and up != self._grid_up:
            kind = "grid_back" if up else "grid_lost"
            await self._notifier.send(kind, "info", kind, {}, tag="grid")
        self._grid_up = up

    def _grid_is_up(self, snapshot: EngineSnapshot) -> bool | None:
        """
        Read the grid line itself, never which source supplies the house.

        Returns:
            True when a grid is available, False when every grid is not, None when that is not known.

        """
        readings: list[bool | None] = []
        for sid in self._grid_ids:
            presence = snapshot.presences.get(sid)
            if presence is not None:
                readings.append(presence.available if presence.available is not None else presence.connected)
        if any(reading is True for reading in readings):
            return True
        if readings and all(reading is False for reading in readings):
            return False
        return None

    async def _fights_changed(self, fights: set[str]) -> None:
        for load_id in sorted(fights - self._fights):
            await self._notifier.send(
                "controller_fight",
                "alarm",
                "controller_fight",
                {"name": self._site.loads[load_id].name},
                subject=load_id,
            )
        for load_id in sorted(self._fights - fights):
            await self._notifier.resolved("controller_fight", {"name": self._site.loads[load_id].name}, load_id)
        self._fights = fights
