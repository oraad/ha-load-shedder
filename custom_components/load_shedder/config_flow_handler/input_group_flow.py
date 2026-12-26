"""The input group subentry flow: a short add form, and (until the Edit menu replaces it) a reconfigure form."""

from collections.abc import Mapping
from typing import Any

from custom_components.load_shedder.const import SUBENTRY_INPUT_GROUP
from homeassistant.config_entries import ConfigEntry, ConfigSubentry, ConfigSubentryFlow, SubentryFlowResult
from homeassistant.const import CONF_NAME
from homeassistant.util.ulid import ulid_now

from .groups import apply_writes, joined_member, link_members
from .live import is_numeric_entity
from .schemas.input_group import group_add_schema, input_group_schema
from .site import external_options, site_nominal_v
from .validators.roles import line_live_threshold
from .validators.source import SourceInvalid, validate_group

TITLE_SEPARATOR = " / "


class InputGroupSubentryFlow(ConfigSubentryFlow):
    """Add a group of sources that share one physical input, or reconfigure one."""

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """
        Ask for the group's name, sources, input sensor and mode.

        Returns:
            The form, or the result of saving it.

        """
        entry = self._get_entry()
        errors: dict[str, str] = {}
        if user_input is not None:
            user_input = {**user_input, "members": self._existing_members(entry, user_input.get("members", ()))}
            try:
                data = self._validated(entry, user_input)
            except SourceInvalid as err:
                # The form shows the input sensor, not the section the validator names.
                errors["input_entity" if err.field == "input_present" else err.field] = err.key
            else:
                name = str(user_input.get(CONF_NAME) or "").strip() or TITLE_SEPARATOR.join(
                    entry.subentries[member].title for member in data["members"]
                )
                return self._create(entry, {CONF_NAME: name, **data})
        return self.async_show_form(
            step_id="user",
            data_schema=group_add_schema(user_input or {}, external_options(entry)),
            errors=errors,
        )

    def _validated(self, entry: ConfigEntry, user_input: Mapping[str, Any]) -> dict[str, Any]:
        """
        Check the answers of the add form.

        Returns:
            The stored data of the group, without its name.

        Raises:
            SourceInvalid: The members, the preferred source or the input sensor is invalid.

        """
        entity_id = user_input.get("input_entity")
        present: dict[str, Any] = {}
        if entity_id:
            present["entity_id"] = entity_id
            if is_numeric_entity(self.hass, entity_id):
                present["threshold"] = line_live_threshold(site_nominal_v(self.hass, entry))
            else:
                present["on_states"] = ["on"]
        return validate_group(
            {**user_input, "input_present": present},
            is_numeric=lambda entity_id: is_numeric_entity(self.hass, entity_id),
            taken=self._taken(entry, None),
        )

    def _create(self, entry: ConfigEntry, data: dict[str, Any]) -> SubentryFlowResult:
        """
        Store the group and move its members onto it, all or nothing; the entry reloads once, debounced.

        A new group is written here rather than through the flow's create result, because the members need its id.

        Returns:
            An abort that tells the user the group was saved.

        """
        group_id = ulid_now()
        apply_writes(
            self.hass,
            entry,
            added={group_id: (data[CONF_NAME], data)},
            sources={
                member: joined_member(entry.subentries[member].data, data, group_id) for member in data["members"]
            },
        )
        return self.async_abort(reason="group_created")

    async def async_step_reconfigure(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """
        Ask again, pre-filled from the stored group.

        Returns:
            The form, or the result of saving it.

        """
        entry = self._get_entry()
        subentry = self._get_reconfigure_subentry()
        stored = subentry.data
        errors: dict[str, str] = {}
        if user_input is not None:
            name = str(user_input[CONF_NAME]).strip()
            user_input = {
                **user_input,
                "members": self._existing_members(entry, user_input.get("members", ())),
                "position": self._kept_position(user_input.get("position") or {}, stored.get("position") or {}),
            }
            if not name:
                errors[CONF_NAME] = "name_required"
            else:
                try:
                    data = validate_group(
                        user_input,
                        is_numeric=lambda entity_id: is_numeric_entity(self.hass, entity_id),
                        taken=self._taken(entry, subentry.subentry_id),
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
            step_id="reconfigure",
            data_schema=input_group_schema(current, external_options(entry)),
            errors=errors,
        )

    @staticmethod
    def _kept_position(position: Mapping[str, Any], stored: Mapping[str, Any]) -> dict[str, Any]:
        """
        Carry the stored position age over when the position sensor stays the same.

        Returns:
            The submitted position, with the stored ``max_age_s`` when there is one for the same sensor.

        """
        if "max_age_s" in stored and position.get("entity_id") == stored.get("entity_id"):
            return {**position, "max_age_s": stored["max_age_s"]}
        return dict(position)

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
        self, entry: ConfigEntry, subentry: ConfigSubentry, data: dict[str, Any], stored: Mapping[str, Any]
    ) -> SubentryFlowResult:
        """
        Store the reconfigured group and point its members at it; the entry reloads once, debounced.

        Returns:
            An abort that tells the user the group was saved.

        """
        link_members(self.hass, entry, subentry.subentry_id, data["members"], tuple(stored.get("members", ())))
        return self.async_update_and_abort(entry, subentry, title=data[CONF_NAME], data=data)
