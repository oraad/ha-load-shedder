"""Subentry flow of a managed load: target entity, shed action, power data, timings and related entities."""

from collections.abc import Mapping, Sequence
from typing import Any

from custom_components.load_shedder.const import DOMAIN, SUBENTRY_LOAD, SUBENTRY_TIER
from homeassistant.config_entries import SOURCE_RECONFIGURE, ConfigSubentryFlow, SubentryFlowResult
from homeassistant.const import ATTR_FRIENDLY_NAME
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.selector import SelectOptionDict

from .live import NO_VALUE, live_text
from .schemas.load import (
    action_schema,
    legacy_action_schema,
    legacy_power_schema,
    legacy_user_schema,
    legacy_value_schema,
    power_schema,
    target_schema,
)
from .validators.load import (
    ON_OFF_KINDS,
    action_kinds,
    build_action,
    build_basics,
    build_power,
    build_tuning,
    load_defaults,
)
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
                kinds = action_kinds(basics["entity_id"])
                if not self._reconfiguring and kinds == list(ON_OFF_KINDS):
                    self._data["action"] = build_action("turn_off", None)
                    return await self.async_step_power()
                return await self.async_step_action()
        if self._reconfiguring:
            schema = legacy_user_schema(user_input if user_input is not None else self._stored, tier_options)
        else:
            only_tier = {"tier_id": tier_options[0]["value"]} if len(tier_options) == 1 else {}
            schema = target_schema(user_input if user_input is not None else only_tier, tier_options)
        return self.async_show_form(step_id=step_id, data_schema=schema, errors=errors)

    def _entity_now(self) -> str:
        target = self.hass.states.get(self._data["entity_id"])
        return NO_VALUE if target is None else target.state

    async def async_step_action(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """
        Ask which shed action to use, and its value; the choices depend on the target's domain.

        Returns:
            The form, or the power step.

        """
        if self._reconfiguring:
            return await self._legacy_action(user_input)
        kinds = action_kinds(self._data["entity_id"])
        errors: dict[str, str] = {}
        if user_input is not None:
            kind = user_input.get("kind", kinds[0])
            try:
                self._data["action"] = build_action(kind, user_input.get(kind))
            except SourceInvalid as err:
                errors[err.field] = err.key
            else:
                return await self.async_step_power()
        state = self.hass.states.get(self._data["entity_id"])
        return self.async_show_form(
            step_id="action",
            data_schema=action_schema(kinds, {} if state is None else state.attributes, user_input or {}),
            errors=errors,
            description_placeholders={"entity_now": self._entity_now()},
        )

    async def _legacy_action(self, user_input: dict[str, Any] | None) -> SubentryFlowResult:
        if user_input is not None:
            self._data["kind"] = user_input["kind"]
            if user_input["kind"] == "turn_off":
                self._data["action"] = build_action("turn_off", None)
                return await self.async_step_power()
            return await self.async_step_value()
        stored_kind = (self._stored.get("action") or {}).get("kind")
        return self.async_show_form(
            step_id="action",
            data_schema=legacy_action_schema(action_kinds(self._data["entity_id"]), stored_kind),
            description_placeholders={"entity_now": self._entity_now()},
        )

    async def async_step_value(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """
        Ask for the action's value of a load being edited, offering what the target entity itself reports.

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
            data_schema=legacy_value_schema(kind, {} if state is None else state.attributes, current),
            errors=errors,
        )

    async def async_step_power(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """
        Ask for the power sensor and rated power, then save.

        Returns:
            The form, or the created or updated load.

        """
        if self._reconfiguring:
            return await self._legacy_power(user_input)
        power_entity, related = self._device_suggestions(self._data["entity_id"])
        errors: dict[str, str] = {}
        if user_input is not None:
            try:
                power = build_power(user_input)
            except SourceInvalid as err:
                errors[err.field] = err.key
            else:
                data = self._data | power | load_defaults(self._domain) | {"related_entities": related}
                return self.async_create_entry(title=str(data["name"]), data=data)
        current: Mapping[str, Any] = (
            user_input if user_input is not None else {} if power_entity is None else {"power_entity": power_entity}
        )
        return self.async_show_form(
            step_id="power",
            data_schema=power_schema(current, with_current=False),
            errors=errors,
            description_placeholders={
                "entity_now": self._entity_now(),
                "power_now": live_text(self.hass, current.get("power_entity")),
                "related": self._names_text(related),
            },
        )

    async def _legacy_power(self, user_input: dict[str, Any] | None) -> SubentryFlowResult:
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
        else:
            current = self._stored
            if self._stored.get("entity_id") != self._data["entity_id"]:
                power_entity, related = self._device_suggestions(self._data["entity_id"])
                current = {
                    **{
                        key: value
                        for key, value in self._stored.items()
                        if key not in ("power_entity", "related_entities")
                    },
                    **({"related_entities": related} if related else {}),
                    **({"power_entity": power_entity} if power_entity else {}),
                }
        return self.async_show_form(
            step_id="power",
            data_schema=legacy_power_schema(current, self._domain),
            errors=errors,
            description_placeholders={
                "entity_now": self._entity_now(),
                "power_now": live_text(self.hass, current.get("power_entity")),
                "related": self._names_text(current.get("related_entities") or ()),
            },
        )

    def _device_suggestions(self, entity_id: str) -> tuple[str | None, list[str]]:
        """
        Propose a power sensor and related entities from the target's device.

        Returns:
            The device's first power sensor and every other entity of the device in registry order; ``(None, [])``
            when the target has no device.

        """
        registry = er.async_get(self.hass)
        target = registry.async_get(entity_id)
        if target is None or target.device_id is None:
            return None, []
        siblings = [
            sibling
            for sibling in er.async_entries_for_device(registry, target.device_id)
            if sibling.entity_id != target.entity_id
        ]
        power = next(
            (
                sibling.entity_id
                for sibling in siblings
                if sibling.domain == "sensor" and (sibling.device_class or sibling.original_device_class) == "power"
            ),
            None,
        )
        return power, [sibling.entity_id for sibling in siblings]

    def _names_text(self, entity_ids: Sequence[str]) -> str:
        """
        Name entities for a description.

        Returns:
            Their friendly names, or their ids while they have none, joined with ", "; a dash when there are none.

        """
        names = []
        for entity_id in entity_ids:
            state = self.hass.states.get(entity_id)
            names.append(str(state.attributes.get(ATTR_FRIENDLY_NAME) or entity_id) if state else entity_id)
        return ", ".join(names) or NO_VALUE

    def _save(self) -> SubentryFlowResult:
        data = {key: value for key, value in self._data.items() if key != "kind"}
        return self.async_update_and_abort(
            self._get_entry(), self._get_reconfigure_subentry(), title=data["name"], data=data
        )
