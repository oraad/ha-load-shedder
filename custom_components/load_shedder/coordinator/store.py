"""Runtime state that survives a Home Assistant restart."""

from collections.abc import Callable
from dataclasses import dataclass, field
from datetime import datetime
import logging
from typing import Any, Self

from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers.storage import Store

_LOGGER = logging.getLogger(__name__)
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
    main_restored: bool = False

    def to_json(self) -> dict[str, Any]:
        """Return a JSON-safe form."""
        return {
            "was_on": self.was_on,
            "state": self.state,
            "attributes": self.attributes,
            "related": {eid: [state, attrs] for eid, (state, attrs) in self.related.items()},
            "taken": self.taken.isoformat(),
            "main_restored": self.main_restored,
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
            main_restored=bool(data.get("main_restored", False)),
        )


def _decision_records(value: Any) -> list[dict[str, Any]]:
    """Return the stored decision log; anything but a list of mappings is unreadable."""
    if not isinstance(value, list) or not all(isinstance(record, dict) for record in value):
        msg = "decisions must be a list of mappings"
        raise TypeError(msg)
    return [dict(record) for record in value]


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
    shed: list[str] = field(default_factory=list)
    release: list[str] = field(default_factory=list)
    owned_release: list[str] = field(default_factory=list)
    monitor_only_last: bool | None = None
    decisions: list[dict[str, Any]] = field(default_factory=list)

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
            "shed": self.shed,
            "release": self.release,
            "owned_release": self.owned_release,
            "monitor_only_last": self.monitor_only_last,
            "decisions": self.decisions,
        }

    @classmethod
    def from_json(cls, data: dict[str, Any], key: str = "") -> Self:
        """Rebuild from stored data; an unreadable section is logged and left at its default."""
        parsers: dict[str, Callable[[Any], Any]] = {
            "snapshots": lambda v: {lid: Snapshot.from_json(snap) for lid, snap in v.items()},
            "overrides": dict,
            "pause_until": lambda v: None if v is None else str(v),
            "lockouts": dict,
            "restore_scheduler": dict,
            "generators": dict,
            "tier_allowed": lambda v: {tid: bool(flag) for tid, flag in v.items()},
            "floor_latched": bool,
            "last_on_change": dict,
            "shed": lambda v: [str(load_id) for load_id in v],
            "release": lambda v: [str(load_id) for load_id in v],
            "owned_release": lambda v: [str(load_id) for load_id in v],
            "monitor_only_last": lambda v: None if v is None else bool(v),
            "decisions": _decision_records,
        }
        values: dict[str, Any] = {}
        for section, parse in parsers.items():
            if section not in data:
                continue
            try:
                values[section] = parse(data[section])
            except Exception as err:  # a bad section must not wipe the others
                _LOGGER.warning(
                    "Discarding unreadable runtime data for %s: %s", f"{key} ({section})", err, exc_info=True
                )
        return cls(**values)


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
        if not isinstance(raw, dict):
            _LOGGER.warning("Discarding unreadable runtime data for %s: not a mapping", self._store.key)
            return RuntimeData()
        return RuntimeData.from_json(raw, self._store.key)

    @callback
    def async_save(self, data: RuntimeData) -> None:
        """Schedule a save one second from now; later calls within it coalesce."""
        self._store.async_delay_save(data.to_json, SAVE_DELAY_S)

    async def async_remove(self) -> None:
        """Delete the stored file, for removal of the entry."""
        await self._store.async_remove()

    async def async_save_now(self, data: RuntimeData) -> None:
        """Save immediately, for unload."""
        await self._store.async_save(data.to_json())
