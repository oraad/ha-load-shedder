"""The Edit menu of a load: one page per topic, kept in a draft that only Save writes."""

from collections.abc import Collection, Mapping, Sequence
import copy
from typing import Any

from custom_components.load_shedder.const import RESTORABLE_DOMAINS, SUBENTRY_LOAD, SUBENTRY_TIER
from homeassistant.config_entries import SOURCE_RECONFIGURE, ConfigSubentryFlow, SubentryFlowResult
from homeassistant.const import ATTR_FRIENDLY_NAME
from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.selector import SelectOptionDict

from .handler import async_selector_label
from .live import NO_VALUE, format_number, live_text
from .schemas.load import action_form, action_schema, power_schema, target_schema, tuning_schema
from .site import other_sites_load_entities, subentry_data
from .validators.edit_rule import apply_page
from .validators.load import (
    LOAD_PAGE_OF,
    ON_OFF_KINDS,
    action_kinds,
    build_action,
    build_basics,
    build_power,
    build_tuning,
    check_load,
    load_defaults,
    next_order_in,
)
from .validators.site import load_entities
from .validators.source import SourceInvalid

_POWER_KEYS = ("power_entity", "current_entity")
_POWER_FIELDS = (*_POWER_KEYS, "rated_w")
# Keys older loads may lack, with the value a missing key means; the Advanced page writes one only when it differs.
_TUNING_FIELDS = ("surge_factor", "min_on_s", "min_off_s", "related_entities", "override_allowed")
_ABSENT_DEFAULTS: dict[str, Any] = {"related_entities": [], "override_allowed": True}


def device_suggestions(hass: HomeAssistant, entity_id: str, used: Collection[str]) -> tuple[str | None, list[str]]:
    """
    Propose a power sensor and related entities from the target's device.

    Related entities are only those the actuator can restore, minus every entity in ``used``.

    Returns:
        The device's first power sensor and its restorable siblings in registry order; ``(None, [])`` when the
        target has no device.

    """
    registry = er.async_get(hass)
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
    return power, [
        sibling.entity_id
        for sibling in siblings
        if sibling.domain in RESTORABLE_DOMAINS and sibling.entity_id not in used
    ]


class LoadEditMixin(ConfigSubentryFlow):
    """Edit a load one topic at a time; Save is the only step that writes. Also holds what the add path shares."""

    def __init__(self) -> None:
        """Start with no answers and no draft."""
        super().__init__()
        self._data: dict[str, Any] = {}
        self._draft: dict[str, Any] = {}
        self._stored: dict[str, Any] = {}

    @property
    def _reconfiguring(self) -> bool:
        return self.source == SOURCE_RECONFIGURE

    # --- what the add and edit paths share ---------------------------------------------------------------------------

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
        entry = self._get_entry()
        own = subentry_data(entry, SUBENTRY_LOAD)
        return other_sites_load_entities(self.hass, entry.entry_id) | load_entities(own, skip=self._own_id())

    def _next_order(self, tier_id: str) -> int:
        loads = {sub.subentry_id: sub.data for sub in self._get_entry().get_subentries_of_type(SUBENTRY_LOAD)}
        return next_order_in(loads, tier_id, skip=self._own_id())

    def _entity_now(self, entity_id: str) -> str:
        target = self.hass.states.get(entity_id)
        return NO_VALUE if target is None else target.state

    def _device_suggestions(self, entity_id: str) -> tuple[str | None, list[str]]:
        return device_suggestions(self.hass, entity_id, self._used_entities())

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

    # --- menu --------------------------------------------------------------------------------------------------------

    async def async_step_reconfigure(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """
        Show the pages that can edit this load.

        Returns:
            The menu.

        """
        if not self._draft:
            self._stored = copy.deepcopy(dict(self._get_reconfigure_subentry().data))
            self._draft = copy.deepcopy(self._stored)
        options = ["edit_target"]
        if action_kinds(self._draft["entity_id"]) != list(ON_OFF_KINDS):
            options.append("edit_action")
        return self.async_show_menu(
            step_id="reconfigure",
            menu_options=[*options, "edit_power", "edit_advanced", "save"],
            description_placeholders=await self._menu_placeholders(),
        )

    async def _menu_placeholders(self) -> dict[str, str]:
        """
        Describe the load as the draft has it.

        Returns:
            Texts for the menu description, by name; a dash where there is nothing to say.

        """
        draft = self._draft
        entity_id = draft["entity_id"]
        tier = self._get_entry().subentries.get(draft["tier_id"])
        action = draft.get("action")
        action_text = NO_VALUE
        if action:
            action_text = await async_selector_label(self.hass, "shed_action", action["kind"])
            if action.get("value") is not None:
                action_text += f": {action['value']}"
        rated = draft.get("rated_w")
        return {
            "target": f"{self._default_name(entity_id)} · {self._entity_now(entity_id)}",
            "tier": NO_VALUE if tier is None else f"{tier.data['level']} · {tier.title}",
            "action": action_text,
            "power_now": live_text(self.hass, draft.get("power_entity")),
            "rated_w": NO_VALUE if rated is None else f"{format_number(rated)} W",
            "related": self._names_text(draft.get("related_entities", ())),
        }

    def _show_page(self, page: str, errors: dict[str, str] | None = None) -> SubentryFlowResult:
        """
        Show a page again, filled from the draft, with the error that sent the user back to it.

        Returns:
            The form.

        """
        match page:
            case "edit_target":
                return self._target_form(None, errors)
            case "edit_action":
                return self._action_form(None, errors)
            case "edit_power":
                return self._power_form(None, errors)
            case "edit_advanced":
                return self._tuning_form(errors)
            case _:
                msg = f"No page {page} to show again"
                raise ValueError(msg)

    # --- name, target, tier and order --------------------------------------------------------------------------------

    def _order_unchanged_in_new_tier(self, user_input: Mapping[str, Any]) -> bool:
        """
        Tell whether a load moved to another tier and kept the order it had in the old one.

        Returns:
            True when the order should become the next one in the new tier.

        """
        return user_input.get("tier_id") != self._draft.get("tier_id") and user_input.get("order") in (
            None,
            self._draft.get("order"),
        )

    def _target_form(self, user_input: Mapping[str, Any] | None, errors: dict[str, str] | None) -> SubentryFlowResult:
        return self.async_show_form(
            step_id="edit_target",
            data_schema=target_schema(self._draft if user_input is None else user_input, self._tier_options()),
            errors=errors or {},
        )

    async def async_step_edit_target(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """
        Change the name, target, tier and order; a new target brings its device's sensors and may need an action.

        Returns:
            The form, the action page when the new target cannot run the stored action, or the menu.

        """
        if user_input is None:
            return self._target_form(None, None)
        if self._order_unchanged_in_new_tier(user_input):
            user_input = {key: value for key, value in user_input.items() if key != "order"}
        try:
            basics = build_basics(
                user_input,
                tier_ids={option["value"] for option in self._tier_options()},
                used_entities=self._used_entities(),
                next_order=self._next_order,
                default_name=self._default_name(user_input["entity_id"]),
            )
        except SourceInvalid as err:
            return self._target_form(user_input, {err.field: err.key})
        draft = self._draft
        retargeted = basics["entity_id"] != draft["entity_id"]
        draft.update(basics)
        if not retargeted:
            return await self.async_step_reconfigure()
        for key in _POWER_KEYS:
            draft.pop(key, None)
        power_entity, draft["related_entities"] = self._device_suggestions(basics["entity_id"])
        if power_entity is not None:
            draft["power_entity"] = power_entity
        kinds = action_kinds(basics["entity_id"])
        kept_kind = (draft.get("action") or {}).get("kind")
        if kept_kind in kinds:
            if kept_kind == "turn_off":
                return await self.async_step_reconfigure()
            # The value was chosen for the old entity; the new one may not have it, so ask again, pre-filled.
            return await self.async_step_edit_action()
        if kinds == list(ON_OFF_KINDS):
            draft["action"] = build_action("turn_off", None)
            return await self.async_step_reconfigure()
        draft.pop("action", None)
        return await self.async_step_edit_action()

    # --- shed action -------------------------------------------------------------------------------------------------

    def _action_form(self, user_input: Mapping[str, Any] | None, errors: dict[str, str] | None) -> SubentryFlowResult:
        entity_id = self._draft["entity_id"]
        state = self.hass.states.get(entity_id)
        return self.async_show_form(
            step_id="edit_action",
            data_schema=action_schema(
                action_kinds(entity_id),
                {} if state is None else state.attributes,
                action_form(self._draft.get("action")) if user_input is None else user_input,
            ),
            errors=errors or {},
            description_placeholders={"entity_now": self._entity_now(entity_id)},
        )

    async def async_step_edit_action(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """
        Change the shed action and its value; the choices depend on the target's domain.

        Returns:
            The form, or the menu.

        """
        if user_input is None:
            return self._action_form(None, None)
        kinds = action_kinds(self._draft["entity_id"])
        kind = user_input.get("kind", kinds[0])
        try:
            self._draft["action"] = build_action(kind, user_input.get(kind))
        except SourceInvalid as err:
            return self._action_form(user_input, {err.field: err.key})
        return await self.async_step_reconfigure()

    # --- power -------------------------------------------------------------------------------------------------------

    def _power_form(self, user_input: Mapping[str, Any] | None, errors: dict[str, str] | None) -> SubentryFlowResult:
        current = self._draft if user_input is None else user_input
        return self.async_show_form(
            step_id="edit_power",
            data_schema=power_schema(current, with_current=True),
            errors=errors or {},
            description_placeholders={
                "entity_now": self._entity_now(self._draft["entity_id"]),
                "power_now": live_text(self.hass, current.get("power_entity")),
            },
        )

    async def async_step_edit_power(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """
        Change the power sensor, the current sensor and the rated power; an emptied sensor field removes its key.

        Returns:
            The form, or the menu.

        """
        if user_input is None:
            return self._power_form(None, None)
        try:
            power = build_power(user_input)
        except SourceInvalid as err:
            return self._power_form(user_input, {err.field: err.key})
        self._draft = apply_page(
            self._stored,
            self._draft,
            fields=_POWER_FIELDS,
            shown={key: self._draft[key] for key in _POWER_FIELDS if key in self._draft},
            submitted=power,
        )
        return await self.async_step_reconfigure()

    # --- advanced ----------------------------------------------------------------------------------------------------

    async def async_step_edit_advanced(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """
        Change the surge factor, the timings, the related entities and the override flag.

        Returns:
            The form, or the menu.

        """
        if user_input is not None:
            self._draft = apply_page(
                self._stored,
                self._draft,
                fields=_TUNING_FIELDS,
                shown=load_defaults(self._draft["entity_id"].partition(".")[0]) | self._draft,
                submitted=build_tuning(user_input),
                absent_defaults=_ABSENT_DEFAULTS,
            )
            return await self.async_step_reconfigure()
        return self._tuning_form(None)

    def _tuning_form(self, errors: dict[str, str] | None) -> SubentryFlowResult:
        shown = load_defaults(self._draft["entity_id"].partition(".")[0]) | self._draft
        return self.async_show_form(step_id="edit_advanced", data_schema=tuning_schema(shown), errors=errors or {})

    # --- save --------------------------------------------------------------------------------------------------------

    async def async_step_save(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """
        Check the whole load, then write every change.

        Returns:
            The page that owns the first problem, with its error, or the updated load.

        """
        draft = self._draft
        state = self.hass.states.get(str(draft.get("entity_id")))
        try:
            check_load(
                draft,
                tier_ids={option["value"] for option in self._tier_options()},
                used_entities=self._used_entities(),
                attributes={} if state is None else state.attributes,
            )
        except SourceInvalid as err:
            return self._show_page(LOAD_PAGE_OF[err.field], {err.field: err.key})
        return self.async_update_and_abort(
            self._get_entry(), self._get_reconfigure_subentry(), title=str(draft["name"]), data=draft
        )
