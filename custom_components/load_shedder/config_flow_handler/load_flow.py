"""Subentry flow of a managed load: add it from two short forms; the Edit menu lives in ``load_edit``."""

from collections.abc import Mapping
from typing import Any

from homeassistant.config_entries import SubentryFlowResult

from .live import live_text
from .load_edit import LoadEditMixin
from .schemas.load import action_schema, power_schema, target_schema
from .validators.load import ON_OFF_KINDS, action_kinds, build_action, build_basics, build_power, load_defaults
from .validators.source import SourceInvalid


class LoadSubentryFlow(LoadEditMixin):
    """Add a managed load, or edit one through the menu."""

    @property
    def _domain(self) -> str:
        return str(self._data["entity_id"]).partition(".")[0]

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """
        Ask for the load's name, target entity, tier and order.

        Returns:
            The form, an abort when the site has no tier, or the action or power step.

        """
        tier_options = self._tier_options()
        if not tier_options:
            return self.async_abort(reason="no_tiers")
        errors: dict[str, str] = {}
        if user_input is not None:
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
                if action_kinds(basics["entity_id"]) == list(ON_OFF_KINDS):
                    self._data["action"] = build_action("turn_off", None)
                    return await self.async_step_power()
                return await self.async_step_action()
        only_tier = {"tier_id": tier_options[0]["value"]} if len(tier_options) == 1 else {}
        schema = target_schema(user_input if user_input is not None else only_tier, tier_options)
        return self.async_show_form(step_id="user", data_schema=schema, errors=errors)

    async def async_step_action(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """
        Ask which shed action to use, and its value; the choices depend on the target's domain.

        Returns:
            The form, or the power step.

        """
        entity_id = self._data["entity_id"]
        kinds = action_kinds(entity_id)
        errors: dict[str, str] = {}
        if user_input is not None:
            kind = user_input.get("kind", kinds[0])
            try:
                self._data["action"] = build_action(kind, user_input.get(kind))
            except SourceInvalid as err:
                errors[err.field] = err.key
            else:
                return await self.async_step_power()
        state = self.hass.states.get(entity_id)
        return self.async_show_form(
            step_id="action",
            data_schema=action_schema(kinds, {} if state is None else state.attributes, user_input or {}),
            errors=errors,
            description_placeholders={"entity_now": self._entity_now(entity_id)},
        )

    async def async_step_power(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """
        Ask for the power sensor and rated power, then save.

        Returns:
            The form, or the created load.

        """
        entity_id = self._data["entity_id"]
        power_entity, related = self._device_suggestions(entity_id)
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
                "entity_now": self._entity_now(entity_id),
                "power_now": live_text(self.hass, current.get("power_entity")),
                "related": self._names_text(related),
            },
        )
