"""Subentry flows: input groups, and the registry of every subentry flow (sources, tiers and loads have their own)."""

from collections.abc import Mapping
from types import MappingProxyType
from typing import Any

from custom_components.load_shedder.const import SUBENTRY_INPUT_GROUP, SUBENTRY_LOAD, SUBENTRY_SOURCE, SUBENTRY_TIER
from homeassistant.config_entries import ConfigEntry, ConfigSubentry, ConfigSubentryFlow, SubentryFlowResult
from homeassistant.const import CONF_NAME
from homeassistant.core import callback
from homeassistant.util.ulid import ulid_now

from .live import is_numeric_entity
from .load_flow import LoadSubentryFlow
from .schemas.input_group import input_group_schema
from .site import external_options
from .source_flow import SourceSubentryFlow
from .tier_flow import TierSubentryFlow
from .validators.source import SourceInvalid, validate_group


class InputGroupSubentryFlow(ConfigSubentryFlow):
    """Add or reconfigure a group of sources that share one physical input."""

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """
        Ask for the group's members and input evidence.

        Returns:
            The form, or the result of saving it.

        """
        return await self._form("user", user_input, {}, None)

    async def async_step_reconfigure(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """
        Ask again, pre-filled from the stored group.

        Returns:
            The form, or the result of saving it.

        """
        subentry = self._get_reconfigure_subentry()
        return await self._form("reconfigure", user_input, subentry.data, subentry)

    async def _form(
        self,
        step_id: str,
        user_input: dict[str, Any] | None,
        stored: Mapping[str, Any],
        subentry: ConfigSubentry | None,
    ) -> SubentryFlowResult:
        entry = self._get_entry()
        errors: dict[str, str] = {}
        if user_input is not None:
            name = str(user_input[CONF_NAME]).strip()
            user_input = {**user_input, "members": self._existing_members(entry, user_input.get("members", ()))}
            if not name:
                errors[CONF_NAME] = "name_required"
            else:
                try:
                    data = validate_group(
                        user_input,
                        is_numeric=lambda entity_id: is_numeric_entity(self.hass, entity_id),
                        taken=self._taken(entry, None if subentry is None else subentry.subentry_id),
                    )
                except SourceInvalid as err:
                    errors[err.field] = err.key
                else:
                    return self._save(entry, subentry, {CONF_NAME: name, **data}, stored)
        if user_input is not None:
            current = user_input
        else:
            current = {**stored, "members": self._existing_members(entry, stored.get("members", ()))}
        return self.async_show_form(
            step_id=step_id,
            data_schema=input_group_schema(current, external_options(entry)),
            errors=errors,
        )

    @staticmethod
    def _existing_members(entry: ConfigEntry, member_ids: Any) -> list[str]:
        """
        Keep the ids that are still grid or generator sources of the site.

        Returns:
            The ids, in their given order.

        """
        valid = {option["value"] for option in external_options(entry)}
        return [source_id for source_id in member_ids if source_id in valid]

    @staticmethod
    def _taken(entry: ConfigEntry, own_id: str | None) -> set[str]:
        """
        Find the sources that belong to another group.

        Returns:
            Their ids.

        """
        return {
            member
            for subentry in entry.get_subentries_of_type(SUBENTRY_INPUT_GROUP)
            if subentry.subentry_id != own_id
            for member in subentry.data.get("members", ())
        }

    def _save(
        self, entry: ConfigEntry, subentry: ConfigSubentry | None, data: dict[str, Any], stored: Mapping[str, Any]
    ) -> SubentryFlowResult:
        """
        Store the group and point its members at it; the entry reloads once, debounced.

        A new group is added here rather than through the flow's create result, because the members need its id.

        Returns:
            An abort that tells the user the group was saved.

        """
        previous = tuple(stored.get("members", ()))
        if subentry is None:
            group_id = ulid_now()
            self.hass.config_entries.async_add_subentry(
                entry,
                ConfigSubentry(
                    data=MappingProxyType(data),
                    subentry_type=SUBENTRY_INPUT_GROUP,
                    title=data[CONF_NAME],
                    unique_id=None,
                    subentry_id=group_id,
                ),
            )
            self._link(entry, group_id, data["members"], previous)
            return self.async_abort(reason="group_created")
        self._link(entry, subentry.subentry_id, data["members"], previous)
        return self.async_update_and_abort(entry, subentry, title=data[CONF_NAME], data=data)

    def _link(self, entry: ConfigEntry, group_id: str, members: list[str], previous: tuple[str, ...]) -> None:
        """Set ``group_id`` on the members and clear it on the sources that left the group."""
        for source_id in previous:
            source = entry.subentries.get(source_id)
            if source_id not in members and source is not None and source.data.get("group_id") == group_id:
                rest = {key: value for key, value in source.data.items() if key != "group_id"}
                self.hass.config_entries.async_update_subentry(entry, source, data=rest)
        for source_id in members:
            source = entry.subentries.get(source_id)
            if source is not None and source.data.get("group_id") != group_id:
                self.hass.config_entries.async_update_subentry(
                    entry, source, data={**source.data, "group_id": group_id}
                )


@callback
def supported_subentry_types() -> dict[str, type[ConfigSubentryFlow]]:
    """
    Return the subentry flows of a site.

    Returns:
        The flow class by subentry type.

    """
    return {
        SUBENTRY_SOURCE: SourceSubentryFlow,
        SUBENTRY_INPUT_GROUP: InputGroupSubentryFlow,
        SUBENTRY_TIER: TierSubentryFlow,
        SUBENTRY_LOAD: LoadSubentryFlow,
    }
