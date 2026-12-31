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


def _readable_tier_switches(value: dict[str, Any]) -> dict[str, dict[str, Any]]:
    """Keep the tier switch entries that are mappings; an unreadable one is skipped alone."""
    kept: dict[str, dict[str, Any]] = {}
    for tid, entry in value.items():
        if isinstance(entry, dict):
            kept[str(tid)] = dict(entry)
        else:
            _LOGGER.warning("Discarding unreadable tier switch %s: not a mapping", tid)
    return kept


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
    tier_disabled: dict[str, dict[str, Any]] = field(default_factory=dict)
    floor_latched: bool = False
    last_on_change: dict[str, str] = field(default_factory=dict)
    shed: list[str] = field(default_factory=list)
    release: list[str] = field(default_factory=list)
    owned_release: list[str] = field(default_factory=list)
    monitor_only_last: bool | None = None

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
            "tier_disabled": self.tier_disabled,
            "floor_latched": self.floor_latched,
            "last_on_change": self.last_on_change,
            "shed": self.shed,
            "release": self.release,
            "owned_release": self.owned_release,
            "monitor_only_last": self.monitor_only_last,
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
            "tier_disabled": _readable_tier_switches,
            "floor_latched": bool,
            "last_on_change": dict,
            "shed": lambda v: [str(load_id) for load_id in v],
            "release": lambda v: [str(load_id) for load_id in v],
            "owned_release": lambda v: [str(load_id) for load_id in v],
            "monitor_only_last": lambda v: None if v is None else bool(v),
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


DECISIONS_SAVE_DELAY_S = 60

_DECISION_STRINGS = ("time", "action", "target", "reason", "outcome")


def _valid_decision(record: Any) -> bool:
    """Whether a stored decision record has the shape every reader of the log relies on."""
    if not isinstance(record, dict):
        return False
    seq = record.get("seq")
    if not isinstance(seq, int) or isinstance(seq, bool):
        return False
    if not all(isinstance(record.get(field), str) for field in _DECISION_STRINGS):
        return False
    if "reason_params" in record and not isinstance(record["reason_params"], dict):
        return False
    return not ("supply" in record and record["supply"] is not None and not isinstance(record["supply"], str))


class DecisionStore:
    """Persist the decision log of one config entry, apart from the runtime data: it is large and changes rarely."""

    def __init__(self, hass: HomeAssistant, entry_id: str) -> None:
        """Bind the store to the entry."""
        self._store: Store[dict[str, Any]] = Store(hass, STORE_VERSION, f"load_shedder.{entry_id}.decisions")

    async def async_load(self) -> list[dict[str, Any]]:
        """Load the log; missing or unreadable data gives an empty log."""
        raw = await self._store.async_load()
        if raw is None:
            return []
        records = raw.get("decisions") if isinstance(raw, dict) else None
        if not isinstance(records, list):
            _LOGGER.warning("Discarding unreadable decision log for %s", self._store.key)
            return []
        kept = [dict(record) for record in records if _valid_decision(record)]
        if len(kept) != len(records):
            _LOGGER.warning(
                "Discarding %d unreadable decision records for %s", len(records) - len(kept), self._store.key
            )
        return kept

    @callback
    def async_save(self, records: Callable[[], list[dict[str, Any]]]) -> None:
        """Schedule a save a minute from now; later calls within it coalesce and the log is read when it is written."""
        self._store.async_delay_save(lambda: {"decisions": records()}, DECISIONS_SAVE_DELAY_S)

    async def async_save_now(self, records: list[dict[str, Any]]) -> None:
        """Save immediately, for unload."""
        await self._store.async_save({"decisions": records})

    async def async_remove(self) -> None:
        """Delete the stored file, for removal of the entry."""
        await self._store.async_remove()
