"""The household switch of a tier: it turns the tier's load shedding off, and back on."""

from typing import Any

from custom_components.load_shedder.const import DOMAIN
from custom_components.load_shedder.coordinator import LoadShedderCoordinator
from custom_components.load_shedder.entity import LoadShedderEntity
from custom_components.load_shedder.entity_utils.tiers import tier_state
from homeassistant.components.switch import SwitchEntity
from homeassistant.exceptions import ServiceValidationError

from .entity import LoadShedderSwitchEntityDescription

TIER_DESCRIPTION = LoadShedderSwitchEntityDescription(
    key="shedding",
    translation_key="tier_shedding",
    exists_fn=lambda config, tier_id: any(tier.id == tier_id for tier in config.tiers),
)


class LoadShedderTierSwitch(SwitchEntity, LoadShedderEntity):
    """On while the tier takes part in load shedding; off while the household keeps it on its own."""

    entity_description: LoadShedderSwitchEntityDescription

    def __init__(self, coordinator: LoadShedderCoordinator, tier_id: str) -> None:
        """Create the switch of one tier."""
        super().__init__(coordinator, TIER_DESCRIPTION, tier_id)
        self._tier_id = tier_id

    @property
    def is_on(self) -> bool:
        """Return whether the tier's load shedding is on."""
        return self._tier_id not in self.coordinator.data.tiers_disabled

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        """Return the tier's state and level, and while it is off, who turned it off and since when."""
        config = self.coordinator.site
        tier = next((item for item in config.tiers if item.id == self._tier_id), None)
        attributes: dict[str, Any] = {
            "tier_state": tier_state(self.coordinator.data, config, self._tier_id),
            "tier_level": None if tier is None else tier.level,
        }
        if (off := self.coordinator.data.tiers_disabled.get(self._tier_id)) is not None:
            attributes |= {"disabled_by": off.user_name, "disabled_since": off.since.isoformat()}
        return attributes

    async def async_turn_on(self, **kwargs: Any) -> None:
        """Turn the tier's load shedding back on."""
        await self._set(enabled=True)

    async def async_turn_off(self, **kwargs: Any) -> None:
        """Turn the tier's load shedding off."""
        await self._set(enabled=False)

    async def _set(self, *, enabled: bool) -> None:
        """
        Ask the coordinator to turn the tier's load shedding on or off.

        Raises:
            ServiceValidationError: The battery floor, or a removed tier, refuses it.

        """
        user_id = self._context.user_id if self._context is not None else None
        result = await self.coordinator.async_set_tier_enabled(self._tier_id, enabled, user_id=user_id)
        if result != "granted":
            raise ServiceValidationError(translation_domain=DOMAIN, translation_key=result)
