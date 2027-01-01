"""The state of a tier's load shedding, as the household switch and the status feed show it."""

from typing import TYPE_CHECKING, Literal

if TYPE_CHECKING:
    from custom_components.load_shedder.coordinator.engine_types import EngineSnapshot
    from custom_components.load_shedder.data import SiteConfig

type TierState = Literal["on", "switched_off", "overload_only"]

_CUT = ("shed", "locked_out")


def tier_state(snapshot: EngineSnapshot, config: SiteConfig, tier_id: str) -> TierState:
    """
    Say what load shedding does to a tier right now.

    Returns:
        ``switched_off`` while any load of the tier is shed or locked out, else ``overload_only`` while the tier's
        switch is off, else ``on``.

    """
    loads = (load.id for load in config.loads.values() if load.tier_id == tier_id)
    if any(snapshot.loads[load_id].state in _CUT for load_id in loads if load_id in snapshot.loads):
        return "switched_off"
    return "overload_only" if tier_id in snapshot.tiers_disabled else "on"
