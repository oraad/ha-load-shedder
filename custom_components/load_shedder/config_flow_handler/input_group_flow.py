"""The input group subentry flow: a short add form, and an Edit menu of topic pages that only Save writes."""

from collections.abc import Iterable, Mapping
import copy
from typing import Any

from custom_components.load_shedder.const import DEFAULT_EVIDENCE_MAX_AGE_S, SUBENTRY_INPUT_GROUP, SUBENTRY_SOURCE
from custom_components.load_shedder.utils.texts import async_load_texts, common_texts
from homeassistant.config_entries import ConfigEntry, ConfigSubentryFlow, SubentryFlowResult
from homeassistant.const import CONF_NAME
from homeassistant.helpers.selector import SelectOptionDict
from homeassistant.util.ulid import ulid_now

from .groups import apply_writes, joined_member, plan_leaving
from .handler import async_selector_label
from .live import NO_VALUE, is_numeric_entity, live_text, states_of
from .schemas.input_group import (
    group_add_schema,
    group_input_schema,
    group_members_schema,
    group_mode_schema,
    group_position_schema,
)
from .schemas.source import position_map_schema
from .site import external_options, site_nominal_v, subentry_data
from .source_base import has_evidence
from .validators.edit_rule import apply_page, changed_keys, is_blank
from .validators.roles import line_live_threshold, position_hits
from .validators.site import existing_members, taken_members
from .validators.source import SourceInvalid, build_line_live, validate_group

TITLE_SEPARATOR = " / "
_PRESENT_KEYS = ("entity_id", "threshold", "on_states", "max_age_s")
# The page that owns the field a group error names; the position map page shows no field for its error, so it uses base.
_PAGE_OF = {
    "members": "edit_members",
    "preferred": "edit_mode",
    "input_present": "edit_input",
    "position": "edit_position_map",
}


class InputGroupSubentryFlow(ConfigSubentryFlow):
    """Add a group of sources that share one physical input, or reconfigure one."""

    def __init__(self) -> None:
        """Start with no draft."""
        super().__init__()
        self._draft: dict[str, Any] = {}
        self._stored: dict[str, Any] = {}
        self._position_entity: str | None = None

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

    # --- Edit menu ---------------------------------------------------------------------------------------------------

    async def async_step_reconfigure(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """
        Show the pages that can edit this group; the first visit copies the stored group into the draft.

        Returns:
            The menu.

        """
        if not self._draft:
            await async_load_texts(self.hass)
            self._stored = copy.deepcopy(dict(self._get_reconfigure_subentry().data))
            self._draft = copy.deepcopy(self._stored)
        draft = self._draft
        entry = self._get_entry()
        position = (draft.get("position") or {}).get("entity_id")
        return self.async_show_menu(
            step_id="reconfigure",
            menu_options=["edit_members", "edit_input", "edit_mode", "edit_position", "save"],
            description_placeholders={
                "members": ", ".join(self._titles(entry, self._existing_members(entry, draft.get("members", ()))))
                or NO_VALUE,
                "input_now": live_text(self.hass, (draft.get("input_present") or {}).get("entity_id")),
                "mode": await async_selector_label(self.hass, "group_mode", draft.get("mode", "manual")),
                "position": position or NO_VALUE,
            },
        )

    def _validate(self, data: Mapping[str, Any]) -> dict[str, Any]:
        """
        Check a whole group as the draft would have it.

        Returns:
            The stored data of the group, without its name.

        Raises:
            SourceInvalid: The group is invalid.

        """
        return validate_group(
            data,
            is_numeric=lambda entity_id: is_numeric_entity(self.hass, entity_id),
            taken=self._taken(self._get_entry(), self._get_reconfigure_subentry().subentry_id),
        )

    def _check_page(self, data: Mapping[str, Any], field: str) -> None:
        """
        Check the group with a page's answers, raising only the errors of the field that page shows.

        Raises:
            SourceInvalid: The page's field is invalid; problems of other pages show when they are edited or saved.

        """
        try:
            self._validate(data)
        except SourceInvalid as err:
            if err.field == field:
                raise

    @staticmethod
    def _titles(entry: ConfigEntry, member_ids: Any) -> list[str]:
        return [entry.subentries[member].title for member in member_ids if member in entry.subentries]

    # --- name and sources --------------------------------------------------------------------------------------------

    def _members_form(
        self,
        user_input: Mapping[str, Any] | None = None,
        errors: dict[str, str] | None = None,
        placeholders: dict[str, str] | None = None,
    ) -> SubentryFlowResult:
        entry = self._get_entry()
        draft = self._draft
        current = user_input or {
            CONF_NAME: draft.get(CONF_NAME) or self._get_reconfigure_subentry().title,
            "members": self._existing_members(entry, draft.get("members", ())),
        }
        return self.async_show_form(
            step_id="edit_members",
            data_schema=group_members_schema(current, external_options(entry)),
            errors=errors or {},
            description_placeholders=placeholders,
        )

    async def async_step_edit_members(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """
        Change the name and the sources; a blank name is made from the sources' titles.

        Returns:
            The form again, or the menu.

        """
        if user_input is None:
            return self._members_form()
        entry = self._get_entry()
        draft = self._draft
        shown = self._existing_members(entry, draft.get("members", ()))
        submitted = self._existing_members(entry, user_input.get("members", ()))
        try:
            self._check_page({**draft, "members": submitted}, "members")
        except SourceInvalid as err:
            return self._members_form(user_input, {err.field: err.key})
        members = submitted if submitted != shown else list(draft.get("members", ()))
        title = str(user_input.get(CONF_NAME) or "").strip() or TITLE_SEPARATOR.join(self._titles(entry, members))
        new = apply_page(
            self._stored,
            draft,
            fields=(CONF_NAME, "members"),
            shown={
                CONF_NAME: draft.get(CONF_NAME) or self._get_reconfigure_subentry().title,
                "members": shown,
            },
            submitted={CONF_NAME: title, "members": submitted},
        )
        if submitted != shown:
            removed = [member for member in draft.get("members", ()) if member not in members]
            if removed:
                # A leaving preferred source takes the mode with it, as when a source leaves in its own flow.
                union = list(dict.fromkeys([*draft.get("members", ()), *members]))
                _, raw = plan_leaving(entry, group_id="", group={**draft, "members": union}, leaving=removed)
                if raw is not None and "preferred" not in raw:
                    new.pop("preferred", None)
                    new["mode"] = raw["mode"]
        self._draft = new
        return await self.async_step_reconfigure()

    # --- the input sensor --------------------------------------------------------------------------------------------

    def _shown_present(self) -> dict[str, Any]:
        """
        Work out the values the input page shows for the stored input sensor.

        Returns:
            The stored values, the default threshold for a numeric sensor without one, and the defaults of the other
            fields.

        """
        stored = self._draft.get("input_present") or {}
        shown = {key: stored[key] for key in _PRESENT_KEYS if stored.get(key) is not None}
        entity_id = stored.get("entity_id")
        if entity_id and "threshold" not in shown and is_numeric_entity(self.hass, entity_id):
            shown["threshold"] = line_live_threshold(site_nominal_v(self.hass, self._get_entry()))
        shown.setdefault("on_states", ["on"])
        shown.setdefault("max_age_s", DEFAULT_EVIDENCE_MAX_AGE_S)
        return shown

    def _input_form(
        self, user_input: Mapping[str, Any] | None = None, errors: dict[str, str] | None = None
    ) -> SubentryFlowResult:
        current = user_input or {"input_present": self._shown_present()}
        return self.async_show_form(step_id="edit_input", data_schema=group_input_schema(current), errors=errors or {})

    async def async_step_edit_input(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """
        Change the sensor that shows power reaches the shared input.

        A setting is written only when its submitted value differs from the one the page showed.

        Returns:
            The form again, or the menu.

        """
        if user_input is None:
            return self._input_form()
        draft_present = self._draft.get("input_present") or {}
        original_present = self._stored.get("input_present") or {}
        present = apply_page(
            original_present,
            draft_present,
            fields=_PRESENT_KEYS,
            shown=self._shown_present(),
            submitted={
                key: value for key, value in (user_input.get("input_present") or {}).items() if not is_blank(value)
            },
        )
        if present != draft_present:
            try:
                present = build_line_live(
                    present, lambda entity_id: is_numeric_entity(self.hass, entity_id), "input_present"
                )
            except SourceInvalid as err:
                return self._input_form(user_input, {err.field: err.key})
            if present is None:
                return self._input_form(user_input, {"input_present": "evidence_required"})
            # The builder fills in the defaults; one the stored sensor lacked stays absent while it holds its default.
            present = apply_page(
                original_present,
                present,
                fields=("on_states", "max_age_s"),
                shown=present,
                submitted=present,
                absent_defaults={"on_states": ["on"], "max_age_s": DEFAULT_EVIDENCE_MAX_AGE_S},
            )
            self._draft = {**self._draft, "input_present": present}
        return await self.async_step_reconfigure()

    # --- mode and preferred source -----------------------------------------------------------------------------------

    def _with_shown(self, options: list[SelectOptionDict], shown: Iterable[Any]) -> list[SelectOptionDict]:
        """
        Add the values a page shows that are no longer offered, so submitting the page unchanged stays valid.

        Returns:
            The options, then one option per such value: named after its source when it still exists, else "Removed
            source".

        """
        entry = self._get_entry()
        removed = common_texts(self.hass).get("removed_source", "")
        offered = {option["value"] for option in options}
        extra = [
            SelectOptionDict(
                value=value, label=entry.subentries[value].title if value in entry.subentries else removed or value
            )
            for value in dict.fromkeys(shown)
            if value and value not in offered
        ]
        return [*options, *extra]

    def _mode_form(
        self, user_input: Mapping[str, Any] | None = None, errors: dict[str, str] | None = None
    ) -> SubentryFlowResult:
        entry = self._get_entry()
        draft = self._draft
        current = user_input or {"mode": draft.get("mode"), "preferred": draft.get("preferred")}
        options = [option for option in external_options(entry) if option["value"] in draft.get("members", ())]
        options = self._with_shown(options, [current.get("preferred")])
        return self.async_show_form(
            step_id="edit_mode", data_schema=group_mode_schema(current, options), errors=errors or {}
        )

    async def async_step_edit_mode(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """
        Change the mode and, for an automatic transfer switch, the preferred source.

        Returns:
            The form again, or the menu.

        """
        if user_input is None:
            return self._mode_form()
        draft = self._draft
        mode = user_input.get("mode", "manual")
        shown_mode = draft.get("mode", "manual")
        new = apply_page(
            self._stored,
            draft,
            fields=("mode", "preferred") if mode == "ats" or mode != shown_mode else ("mode",),
            shown={"mode": shown_mode, "preferred": draft.get("preferred")},
            submitted={"mode": mode, "preferred": user_input.get("preferred") if mode == "ats" else None},
            absent_defaults={"mode": "manual"},
        )
        if new != draft:
            try:
                self._check_page(new, "preferred")
            except SourceInvalid as err:
                return self._mode_form(user_input, {err.field: err.key})
        self._draft = new
        return await self.async_step_reconfigure()

    # --- the position sensor -----------------------------------------------------------------------------------------

    async def async_step_edit_position(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """
        Choose the sensor that shows which source the switch is on; empty removes it.

        Returns:
            The form, the page that maps the sensor's states, or the menu.

        """
        if user_input is None:
            current = {"entity_id": (self._draft.get("position") or {}).get("entity_id")}
            return self.async_show_form(step_id="edit_position", data_schema=group_position_schema(current))
        entity_id = user_input.get("entity_id")
        if is_blank(entity_id):
            self._draft = {key: value for key, value in self._draft.items() if key != "position"}
            return await self.async_step_reconfigure()
        self._position_entity = str(entity_id)
        return await self.async_step_edit_position_map()

    def _position_page(self, entity_id: str) -> tuple[list[str], dict[str, str], dict[str, Any]]:
        """
        Work out the position map page for a sensor.

        Returns:
            The sensor's states, the map the page shows, and the stored position when it is for the same sensor.

        """
        entry = self._get_entry()
        stored = self._draft.get("position") or {}
        same = stored if stored.get("entity_id") == entity_id else {}
        mapped = same.get("state_map") or {}
        states = states_of(self.hass, entity_id, mapped)
        kinds = {
            member: str(entry.subentries[member].data.get("kind"))
            for member in self._existing_members(entry, self._draft.get("members", ()))
        }
        shown = dict(mapped) if mapped else position_hits(states, kinds)
        return states, shown, dict(same)

    def _position_map_form(
        self, entity_id: str, current: Mapping[str, str] | None = None, errors: dict[str, str] | None = None
    ) -> SubentryFlowResult:
        entry = self._get_entry()
        states, shown, _same = self._position_page(entity_id)
        options = [
            option
            for option in external_options(entry)
            if option["value"] in self._existing_members(entry, self._draft.get("members", ()))
        ]
        chosen = current if current is not None else shown
        return self.async_show_form(
            step_id="edit_position_map",
            data_schema=position_map_schema(states, self._with_shown(options, chosen.values()), chosen),
            errors=errors or {},
        )

    async def async_step_edit_position_map(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """
        Say which source is connected in each state of the position sensor, one dropdown per state.

        Returns:
            The form, or the menu.

        """
        entity_id = self._position_entity or (self._draft.get("position") or {}).get("entity_id")
        if entity_id is None:
            return await self.async_step_reconfigure()
        if user_input is None:
            return self._position_map_form(entity_id)
        _states, shown, same = self._position_page(entity_id)
        chosen = {state: member for state, member in user_input.items() if member}
        position = apply_page(
            same,
            same or {"entity_id": entity_id},
            fields=("state_map",),
            shown={"state_map": shown} if same else {},
            submitted={"state_map": chosen},
        )
        self._draft = {**self._draft, "position": position}
        self._position_entity = None
        return await self.async_step_reconfigure()

    # --- save --------------------------------------------------------------------------------------------------------

    async def async_step_save(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """
        Check the whole group, then write it and the sources that joined or left it.

        Returns:
            The page that owns the first problem, with its error, or the end of the flow.

        """
        entry = self._get_entry()
        subentry = self._get_reconfigure_subentry()
        group_id, stored, draft = subentry.subentry_id, subentry.data, self._draft
        changed = changed_keys(stored, draft)
        if not changed:
            return self.async_abort(reason="reconfigure_successful")
        try:
            validated = self._validate(draft)
        except SourceInvalid as err:
            return self._show_error(err.field, err.key)
        # The stored group with the keys the pages changed; validation only checks, it does not rewrite what was not edited.
        data = copy.deepcopy(dict(draft))
        if "position" in changed and "position" in draft:
            data["position"] = validated["position"]
        stored_members = list(stored.get("members", ()))
        removed = [member for member in stored_members if member not in data["members"]]
        added = [member for member in data["members"] if member not in stored_members]
        sources: dict[str, dict[str, Any]] = {}
        if removed:
            sources, _ = plan_leaving(
                entry,
                group_id=group_id,
                group={**stored, "members": [*stored_members, *added]},
                leaving=removed,
            )
            for member, source in sources.items():
                if not has_evidence(source):
                    return self._members_form(
                        None, {"members": "member_without_sensor"}, {"source": entry.subentries[member].title}
                    )
        for member in added:
            if (source := entry.subentries.get(member)) is not None:
                sources[member] = joined_member(source.data, data, group_id)
        apply_writes(self.hass, entry, sources=sources, groups={group_id: data})
        return self.async_abort(reason="reconfigure_successful")

    def _show_error(self, field: str, key: str) -> SubentryFlowResult:
        """
        Show the page that owns a field, with the error.

        Returns:
            The page's form.

        """
        page = _PAGE_OF.get(field)
        if page == "edit_members":
            return self._members_form(None, {field: key})
        if page == "edit_mode":
            return self._mode_form(None, {field: key})
        if page == "edit_input":
            return self._input_form(None, {field: key})
        entity_id = (self._draft.get("position") or {}).get("entity_id")
        if page == "edit_position_map" and entity_id is not None:
            self._position_entity = entity_id
            return self._position_map_form(entity_id, errors={"base": key})
        return self._members_form(None, {"base": key})

    @staticmethod
    def _existing_members(entry: ConfigEntry, member_ids: Any) -> list[str]:
        """
        Keep the ids that are still grid or generator sources of the site.

        Returns:
            The ids, in their given order.

        """
        return existing_members(member_ids, subentry_data(entry, SUBENTRY_SOURCE))

    @staticmethod
    def _taken(entry: ConfigEntry, own_id: str | None) -> set[str]:
        """
        Find the sources that belong to another group.

        Returns:
            Their ids.

        """
        return taken_members(subentry_data(entry, SUBENTRY_INPUT_GROUP), skip=own_id)
