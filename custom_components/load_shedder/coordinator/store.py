"""Runtime state that survives a Home Assistant restart."""

from dataclasses import dataclass, field
from datetime import datetime
from typing import Any, Self

from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.storage import Store

STORE_VERSION = 1
SAVE_DELAY_S = 1


@dataclass(slots=True)
class Snapshot:
    """What a load looked like before its first shed of an episode."""

    was_on: bool | None
    state: str
    attributes: dict[str, Any]
    related: dict[str, tuple[str, dict[str, Any]]]
    taken: datetime

    def to_json(self) -> dict[str, Any]:
        """Return a JSON-safe form."""
        return {
            "was_on": self.was_on,
            "state": self.state,
            "attributes": self.attributes,
            "related": {eid: [state, attrs] for eid, (state, attrs) in self.related.items()},
            "taken": self.taken.isoformat(),
        }

    @classmethod
    def from_json(cls, data: dict[str, Any]) -> Self:
        """Rebuild from stored data."""
        return cls(
            was_on=data["was_on"],
            state=data["state"],
            attributes=dict(data["attributes"]),
            related={eid: (item[0], dict(item[1])) for eid, item in data["related"].items()},
            taken=datetime.fromisoformat(data["taken"]),
        )


@dataclass(slots=True)
class RuntimeData:
    """Everything the engine must remember across restarts."""

    snapshots: dict[str, Snapshot] = field(default_factory=dict)
    overrides: dict[str, dict[str, Any]] = field(default_factory=dict)
    pause_until: str | None = None
    lockouts: dict[str, Any] = field(default_factory=dict)
    restore_scheduler: dict[str, Any] = field(default_factory=dict)
    generators: dict[str, dict[str, Any]] = field(default_factory=dict)
    tier_allowed: dict[str, bool] = field(default_factory=dict)
    floor_latched: bool = False
    last_on_change: dict[str, str] = field(default_factory=dict)

    def to_json(self) -> dict[str, Any]:
        """Return a JSON-safe form."""
        return {
            "snapshots": {lid: snap.to_json() for lid, snap in self.snapshots.items()},
            "overrides": self.overrides,
            "pause_until": self.pause_until,
            "lockouts": self.lockouts,
            "restore_scheduler": self.restore_scheduler,
            "generators": self.generators,
            "tier_allowed": self.tier_allowed,
            "floor_latched": self.floor_latched,
            "last_on_change": self.last_on_change,
        }

    @classmethod
    def from_json(cls, data: dict[str, Any]) -> Self:
        """Rebuild from stored data; raises on a malformed document."""
        return cls(
            snapshots={lid: Snapshot.from_json(snap) for lid, snap in data.get("snapshots", {}).items()},
            overrides=dict(data.get("overrides", {})),
            pause_until=data.get("pause_until"),
            lockouts=dict(data.get("lockouts", {})),
            restore_scheduler=dict(data.get("restore_scheduler", {})),
            generators=dict(data.get("generators", {})),
            tier_allowed={tid: bool(v) for tid, v in data.get("tier_allowed", {}).items()},
            floor_latched=bool(data.get("floor_latched", False)),
            last_on_change=dict(data.get("last_on_change", {})),
        )


class RuntimeStore:
    """Persist ``RuntimeData`` of one config entry."""

    def __init__(self, hass: HomeAssistant, entry_id: str) -> None:
        """Bind the store to the entry."""
        self._store: Store[dict[str, Any]] = Store(hass, STORE_VERSION, f"load_shedder.{entry_id}")

    async def async_load(self) -> RuntimeData:
        """Load stored data; missing or unreadable data gives a fresh start."""
        raw = await self._store.async_load()
        if raw is None:
            return RuntimeData()
        try:
            return RuntimeData.from_json(raw)
        except Exception:  # noqa: BLE001  # any malformed document means a fresh start
            return RuntimeData()

    @callback
    def async_save(self, data: RuntimeData) -> None:
        """Schedule a save one second from now; later calls within it coalesce."""
        self._store.async_delay_save(data.to_json, SAVE_DELAY_S)

    async def async_save_now(self, data: RuntimeData) -> None:
        """Save immediately, for unload."""
        await self._store.async_save(data.to_json())
