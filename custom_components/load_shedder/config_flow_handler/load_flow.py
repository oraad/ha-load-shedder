"""Subentry flow of a managed load: target entity, shed action, power data, timings and related entities."""

from collections.abc import Mapping
from typing import Any

from custom_components.load_shedder.const import DOMAIN, SUBENTRY_LOAD, SUBENTRY_TIER
from homeassistant.config_entries import SOURCE_RECONFIGURE, ConfigSubentryFlow, SubentryFlowResult
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.selector import SelectOptionDict

from .live import NO_VALUE, live_text
from .schemas.load import action_schema, power_schema, user_schema, value_schema
from .validators.load import action_kinds, build_action, build_basics, build_power, build_tuning
from .validators.source import SourceInvalid


class LoadSubentryFlow(ConfigSubentryFlow):
    """Add or reconfigure a managed load."""

    def __init__(self) -> None:
        """Start with no answers."""
        self._data: dict[str, Any] = {}
        self._stored: Mapping[str, Any] = {}

    @property
    def _reconfiguring(self) -> bool:
        return self.source == SOURCE_RECONFIGURE

    @property
    def _domain(self) -> str:
        return str(self._data["entity_id"]).partition(".")[0]

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """
        Ask for the load's name, target entity, tier and order.

        Returns:
            The form, an abort when the site has no tier, or the action step.

        """
        return await self._basics("user", user_input)

    async def async_step_reconfigure(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """
        Ask again, pre-filled from the stored load.

        Returns:
            The form, an abort when the site has no tier, or the action step.

        """
        self._stored = dict(self._get_reconfigure_subentry().data)
        return await self._basics("reconfigure", user_input)

    def _default_name(self, entity_id: str) -> str:
        """
        Name a load after its target.

        Returns:
            The target's friendly name, or its entity id while it has no state.

        """
        state = self.hass.states.get(entity_id)
        return entity_id if state is None else state.name

    def _own_id(self) -> str | None:
        return self._get_reconfigure_subentry().subentry_id if self._reconfiguring else None

    def _tier_options(self) -> list[SelectOptionDict]:
        tiers = sorted(self._get_entry().get_subentries_of_type(SUBENTRY_TIER), key=lambda sub: int(sub.data["level"]))
        return [
            SelectOptionDict(value=tier.subentry_id, label=f"{tier.data['level']} · {tier.title}") for tier in tiers
        ]

    def _used_entities(self) -> set[str]:
        """
        Find the entities that other loads manage, in this site and in every other Load Shedder site.

        Returns:
            The entity ids.

        """
        own_id = self._own_id()
        return {
            sub.data["entity_id"]
            for entry in self.hass.config_entries.async_entries(DOMAIN)
            for sub in entry.get_subentries_of_type(SUBENTRY_LOAD)
            if sub.subentry_id != own_id
        }

    def _next_order(self, tier_id: str) -> int:
        own_id = self._own_id()
        orders = [
            int(sub.data["order"])
            for sub in self._get_entry().get_subentries_of_type(SUBENTRY_LOAD)
            if sub.data["tier_id"] == tier_id and sub.subentry_id != own_id
        ]
        return max(orders, default=0) + 1

    def _order_unchanged_in_new_tier(self, user_input: Mapping[str, Any]) -> bool:
        """
        Tell whether a load moved to another tier and kept the order it had in the old one.

        Returns:
            True when the order should become the next one in the new tier.

        """
        return user_input.get("tier_id") != self._stored.get("tier_id") and user_input.get("order") in (
            None,
            self._stored.get("order"),
        )

    async def _basics(self, step_id: str, user_input: dict[str, Any] | None) -> SubentryFlowResult:
        tier_options = self._tier_options()
        if not tier_options:
            return self.async_abort(reason="no_tiers")
        errors: dict[str, str] = {}
        if user_input is not None:
            if self._reconfiguring and self._order_unchanged_in_new_tier(user_input):
                user_input = {key: value for key, value in user_input.items() if key != "order"}
            try:
                basics = build_basics(
                    user_input,
                    tier_ids={option["value"] for option in tier_options},
                    used_entities=self._used_entities(),
                    next_order=self._next_order,
                    default_name=self._default_name(user_input["entity_id"]),
                )
            except SourceInvalid as err:
                errors[err.field] = err.key
            else:
                self._data = basics
                return await self.async_step_action()
        return self.async_show_form(
            step_id=step_id,
            data_schema=user_schema(user_input if user_input is not None else self._stored, tier_options),
            errors=errors,
        )

    async def async_step_action(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """
        Ask which shed action to use; the choices depend on the target's domain.

        Returns:
            The form, the value step, or the power step for turn_off.

        """
        if user_input is not None:
            self._data["kind"] = user_input["kind"]
            if user_input["kind"] == "turn_off":
                self._data["action"] = build_action("turn_off", None)
                return await self.async_step_power()
            return await self.async_step_value()
        stored_kind = (self._stored.get("action") or {}).get("kind")
        return self.async_show_form(
            step_id="action", data_schema=action_schema(action_kinds(self._data["entity_id"]), stored_kind)
        )

    async def async_step_value(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """
        Ask for the action's value, offering what the target entity itself reports.

        Returns:
            The form, or the power step.

        """
        kind = self._data["kind"]
        errors: dict[str, str] = {}
        if user_input is not None:
            try:
                self._data["action"] = build_action(kind, user_input.get("value"))
            except SourceInvalid as err:
                errors[err.field] = err.key
            else:
                return await self.async_step_power()
        state = self.hass.states.get(self._data["entity_id"])
        stored = self._stored.get("action") or {}
        current = (user_input or {}).get("value", stored.get("value") if stored.get("kind") == kind else None)
        return self.async_show_form(
            step_id="value",
            data_schema=value_schema(kind, {} if state is None else state.attributes, current),
            errors=errors,
        )

    async def async_step_power(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """
        Ask for the power sensor, rated power, timings and related entities, then save.

        Returns:
            The form, or the created or updated load.

        """
        errors: dict[str, str] = {}
        if user_input is not None:
            try:
                power = build_power(user_input) | build_tuning(user_input)
            except SourceInvalid as err:
                errors[err.field] = err.key
            else:
                self._data.update(power)
                return self._save()
        if user_input is not None:
            current: Mapping[str, Any] = user_input
        elif self._reconfiguring:
            current = self._stored
            if self._stored.get("entity_id") != self._data["entity_id"]:
                suggested = self._suggestions()
                current = {
                    **{
                        key: value
                        for key, value in self._stored.items()
                        if key not in ("power_entity", "related_entities")
                    },
                    **suggested,
                }
        else:
            current = self._suggestions()
        target = self.hass.states.get(self._data["entity_id"])
        return self.async_show_form(
            step_id="power",
            data_schema=power_schema(current, self._domain),
            errors=errors,
            description_placeholders={
                "entity_now": NO_VALUE if target is None else target.state,
                "power_now": live_text(self.hass, current.get("power_entity")),
            },
        )

    def _suggestions(self) -> dict[str, Any]:
        """
        Propose a power sensor and related entities from the target's device.

        Returns:
            The suggested ``power_entity`` and ``related_entities``; empty when the target has no device.

        """
        registry = er.async_get(self.hass)
        target = registry.async_get(self._data["entity_id"])
        if target is None or target.device_id is None:
            return {}
        siblings = [
            sibling
            for sibling in er.async_entries_for_device(registry, target.device_id)
            if sibling.entity_id != target.entity_id
        ]
        suggestions: dict[str, Any] = {"related_entities": [sibling.entity_id for sibling in siblings]}
        power = next(
            (
                sibling.entity_id
                for sibling in siblings
                if sibling.domain == "sensor" and (sibling.device_class or sibling.original_device_class) == "power"
            ),
            None,
        )
        if power is not None:
            suggestions["power_entity"] = power
        return suggestions

    def _save(self) -> SubentryFlowResult:
        data = {key: value for key, value in self._data.items() if key != "kind"}
        if self._reconfiguring:
            return self.async_update_and_abort(
                self._get_entry(), self._get_reconfigure_subentry(), title=data["name"], data=data
            )
        return self.async_create_entry(title=data["name"], data=data)
