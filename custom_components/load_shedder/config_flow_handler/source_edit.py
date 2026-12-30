"""The Edit menu of a power source: one page per topic, kept in a draft that only Save writes."""

from collections.abc import Callable, Mapping
import copy
from typing import Any

from custom_components.load_shedder.const import (
    DEFAULT_CAP_PROFILE,
    DEFAULT_CAP_TARGET_PCT,
    DEFAULT_EVIDENCE_MAX_AGE_S,
    DEFAULT_MIN_VOLTAGE_PCT,
    DEFAULT_PF_AMPS_FROM_WATTS,
    SUBENTRY_INPUT_GROUP,
)
from homeassistant.config_entries import SubentryFlowResult
from homeassistant.const import CONF_NAME
from homeassistant.helpers.selector import SelectOptionDict

from .groups import GroupChange, GroupPlan, apply_group_change, plan_group_change, strip_group_sensors
from .live import default_flow_threshold, describe_entity, is_numeric_entity, states_of
from .schemas.source import (
    SENSORS,
    advanced_current,
    advanced_schema,
    battery_current,
    cap_current,
    cap_schema,
    edit_sensors_schema,
    edit_shared_schema,
    edit_states_schema,
    generator_current,
    generator_schema,
)
from .site import external_options, subentry_data
from .source_base import BATTERY_SENSORS, SourceFlowBase
from .validators.edit_rule import apply_page, put_section
from .validators.roles import infer_battery, infer_external, infer_solar
from .validators.site import live_group_id, taken_members
from .validators.source import (
    EXTERNAL_KINDS,
    GENERATOR_TIMING_DEFAULTS_S,
    LINE_LIVE_DEFAULTS,
    SourceInvalid,
    build_cap,
    build_generator,
    build_line_live,
    build_voltage,
    check_name,
    edit_battery,
    edit_flow,
    edit_hint,
    has_evidence,
)

_NONE = "none"
_CAP_DEFAULTS = {"target_pct": DEFAULT_CAP_TARGET_PCT, "profile": DEFAULT_CAP_PROFILE, "inverter_enforced": False}
_GENERATOR_DEFAULTS = {**GENERATOR_TIMING_DEFAULTS_S, "household_may_start": False}
_FLOW_DEFAULTS = {"sign": 1, "max_age_s": DEFAULT_EVIDENCE_MAX_AGE_S}
_FIELD_OF = {"members": "group", "position": "group", "input_present": "input_entity"}


def _changed_section(
    stored: Mapping[str, Any] | None,
    user_input: Mapping[str, Any],
    form_values: Mapping[str, Any],
    build: Callable[[Mapping[str, Any], Mapping[str, Any]], Mapping[str, Any] | None],
    *,
    original: Mapping[str, Any],
    absent_defaults: Mapping[str, Any],
) -> dict[str, Any] | None:
    """
    Apply one page to a nested section: only the keys the user changed against what the page showed are written.

    ``form_values`` is the section as the page pre-fills it. A stored section the form cannot represent (its shown
    build is refused) takes the whole submitted build, as before. ``original`` is the section as stored before this
    Edit: a key it lacks that ends at its default in ``absent_defaults`` stays absent.

    Returns:
        The new section, or None when the page removes it.

    Raises:
        SourceInvalid: The submitted values are invalid.

    """
    section = stored or {}
    submitted = build(user_input, section)
    if submitted is None:
        return None
    try:
        shown = build(form_values, section) or {}
    except SourceInvalid:
        return dict(submitted)
    return apply_page(
        original,
        section,
        fields=set(shown) | set(submitted),
        shown=shown,
        submitted=submitted,
        absent_defaults=absent_defaults if original else None,
    )


def _first_index(items: list[dict[str, Any]], role: str) -> int | None:
    """Find the position of the first evidence item with ``role``, or None."""
    return next((index for index, item in enumerate(items) if item["role"] == role), None)


def _first_item(data: Mapping[str, Any], role: str) -> dict[str, Any]:
    """Pick the first evidence item with ``role`` from built data; empty when there is none."""
    return next((item for item in data.get("evidence", ()) if item["role"] == role), {})


class SourceEditMixin(SourceFlowBase):
    """Edit a power source one topic at a time; Save is the only step that writes."""

    def __init__(self) -> None:
        """Start with no draft."""
        super().__init__()
        self._draft: dict[str, Any] = {}
        self._group_change = GroupChange()
        self._group_choice = _NONE

    def _commit(self, draft: dict[str, Any]) -> None:
        """Make ``draft`` the source as edited so far; the check screen and the descriptions read it as ``_data``."""
        self._draft = self._data = draft

    def _live_group_id(self, data: dict[str, Any]) -> str | None:
        """
        Find the stored group of the source, if that group still exists and lists it.

        Returns:
            The group id, or None.

        """
        groups = subentry_data(self._get_entry(), SUBENTRY_INPUT_GROUP)
        return live_group_id(self._get_reconfigure_subentry().subentry_id, data, groups)

    # --- menu --------------------------------------------------------------------------------------------------------

    async def async_step_reconfigure(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """
        Show the pages that can edit this source; a kind cannot change.

        Returns:
            The menu.

        """
        if not self._draft:
            self._stored = copy.deepcopy(dict(self._get_reconfigure_subentry().data))
            draft = copy.deepcopy(self._stored)
            if self._live_group_id(draft) is None:
                draft.pop("group_id", None)
            self._commit(draft)
            self._group_choice = draft.get("group_id", _NONE)
        kind = self._kind
        options = ["edit_sensors"]
        if kind in EXTERNAL_KINDS:
            options += ["edit_shared_input", "edit_limit"]
        if kind == "generator":
            options.append("edit_generator")
        if kind != "solar":
            options.append("edit_advanced")
        return self.async_show_menu(
            step_id="reconfigure", menu_options=[*options, "save"], description_placeholders=await self._placeholders()
        )

    # --- name and sensors --------------------------------------------------------------------------------------------

    async def async_step_edit_sensors(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """
        Change the name and the sensors; sensors that were already used keep their role and settings.

        Returns:
            The form, the page for unknown status states, or the menu.

        """
        if user_input is None:
            return await self._show_sensors()
        try:
            return await self._submit_sensors(user_input)
        except SourceInvalid as err:
            self._sensor = err.sensor
            return await self._show_sensors({err.field: err.key}, user_input)

    async def _show_sensors(
        self, errors: dict[str, str] | None = None, current: dict[str, Any] | None = None
    ) -> SubentryFlowResult:
        current = current or {CONF_NAME: self._draft[CONF_NAME], SENSORS: [row[0] for row in self._sensor_rows()]}
        return await self._show("edit_sensors", edit_sensors_schema(self._kind, current), errors)

    async def _submit_sensors(self, user_input: dict[str, Any]) -> SubentryFlowResult:
        """
        Infer the roles of the chosen sensors into the draft.

        Returns:
            The page for unknown status states, or the menu.

        Raises:
            SourceInvalid: The name is blank or the sensors cannot be used.

        """
        name = check_name(user_input[CONF_NAME], CONF_NAME)
        draft, kind = self._draft, self._kind
        infos = [describe_entity(self.hass, entity_id) for entity_id in user_input.get(SENSORS) or ()]
        if kind in EXTERNAL_KINDS:
            change = self._group_change
            member = self._live_group_id(draft) is not None or bool(change.join or change.form_with)
            inferred = infer_external(
                infos, nominal_v=self._site_nominal_v(), signs={}, stored=draft, allow_empty=member
            )
            new = {key: value for key, value in draft.items() if key not in ("flow", "evidence", "voltage")}
            new |= inferred.data
            if (group_id := self._live_group_id(draft)) is not None:
                new = strip_group_sensors(new, self._get_entry().subentries[group_id].data)
            self._keep_voltage_settings(new, draft)
            order = [item["role"] for item in draft.get("evidence", ())]
            if "evidence" in new:
                new["evidence"].sort(
                    key=lambda item: order.index(item["role"]) if item["role"] in order else len(order)
                )
        elif kind == "battery":
            inferred = infer_battery(infos, signs={}, stored=draft)
            new = {**draft, **inferred.data}
        else:
            inferred = infer_solar(infos)
            new = {**draft, **inferred.data}
        new[CONF_NAME] = name
        self._commit(new)
        self._notes = inferred.notes
        self._sensor = None
        if inferred.unmatched_states:
            return await self.async_step_edit_states()
        return await self.async_step_reconfigure()

    def _keep_voltage_settings(self, new: dict[str, Any], draft: dict[str, Any]) -> None:
        """Keep the voltage settings the user changed when no voltage sensor is left to carry them."""
        if "voltage" in new:
            return
        stored = draft.get("voltage") or {}
        settings = {key: stored[key] for key in ("nominal_v", "min_v", "pf_estimate") if key in stored}
        nominal = self._site_nominal_v()
        kept = build_voltage(
            settings,
            None,
            nominal_v=nominal,
            min_v=round(nominal * DEFAULT_MIN_VOLTAGE_PCT / 100, 1),
            pf=DEFAULT_PF_AMPS_FROM_WATTS,
        )
        if kept is not None:
            new["voltage"] = kept

    # --- breaker limit -----------------------------------------------------------------------------------------------

    async def async_step_edit_limit(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """
        Set or clear the breaker cap; warn once about a flow sensor too slow for a strict cap.

        Returns:
            The form, or the menu.

        """
        errors: dict[str, str] = {}
        stored = self._draft.get("cap")
        if user_input is not None:
            try:
                cap = build_cap(user_input, stored)
                section = _changed_section(
                    stored,
                    user_input,
                    cap_current(stored),
                    build_cap,
                    original=self._stored.get("cap") or {},
                    absent_defaults=_CAP_DEFAULTS,
                )
            except SourceInvalid as err:
                errors[err.field] = err.key
            else:
                if await self._is_slow_sensor(cap):
                    errors["base"] = "slow_sensor"
                else:
                    self._commit(put_section(self._draft, "cap", section))
                    return await self.async_step_reconfigure()
        current = user_input if user_input is not None else cap_current(stored)
        return await self._show("edit_limit", cap_schema(current), errors)

    # --- generator control -------------------------------------------------------------------------------------------

    async def async_step_edit_generator(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """
        Change how the generator is started and stopped.

        Returns:
            The form, or the menu.

        """
        errors: dict[str, str] = {}
        if user_input is not None:
            try:
                section = _changed_section(
                    self._draft.get("generator"),
                    user_input,
                    generator_current(self._draft),
                    build_generator,
                    original=self._stored.get("generator") or {},
                    absent_defaults=_GENERATOR_DEFAULTS,
                )
                self._commit(put_section(self._draft, "generator", section))
            except SourceInvalid as err:
                errors[err.field] = err.key
            else:
                return await self.async_step_reconfigure()
        current = user_input if user_input is not None else generator_current(self._draft)
        others = external_options(self._get_entry(), exclude=self._get_reconfigure_subentry().subentry_id)
        schema = generator_schema(current, other_sources=others, battery_unit=self._battery_unit())
        return await self._show("edit_generator", schema, errors)

    # --- advanced ----------------------------------------------------------------------------------------------------

    async def async_step_edit_advanced(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """
        Change the fine settings: thresholds, directions, ages, the hint sensor and the voltage.

        Returns:
            The form, the page for the states of a status or hint sensor, or the menu.

        """
        errors: dict[str, str] = {}
        if user_input is not None:
            try:
                new = self._changed_advanced(user_input)
            except SourceInvalid as err:
                errors[err.field] = err.key
            else:
                self._commit(new)
                if any(item["role"] in ("status", "hint") for item in new.get("evidence", ())):
                    return await self.async_step_edit_states()
                return await self.async_step_reconfigure()
        draft = self._overlay(user_input) if user_input is not None else self._draft
        numeric = self._line_numeric(draft)
        schema = advanced_schema(self._kind, draft, line_numeric=numeric, nominal_v=self._site_nominal_v())
        return await self._show("edit_advanced", schema, errors)

    def _line_numeric(self, data: Mapping[str, Any]) -> bool:
        """
        Tell whether the first line-live sensor of ``data`` is compared with a threshold.

        Returns:
            True for a numeric line sensor; False for none or an on/off one.

        """
        line = next((item for item in data.get("evidence", ()) if item["role"] == "line_live"), None)
        return line is not None and is_numeric_entity(self.hass, line["entity_id"])

    def _changed_advanced(self, user_input: dict[str, Any]) -> dict[str, Any]:
        """
        Build the draft with only what the advanced page changed against what it showed.

        A stored source the form cannot represent (its shown build is refused) takes the whole built page, as before.

        Returns:
            The new draft.

        Raises:
            SourceInvalid: The submitted values are invalid.

        """
        built = self._advanced(user_input)
        draft = self._draft
        if self._kind == "battery":
            return built
        current = advanced_current(draft, line_numeric=self._line_numeric(draft), nominal_v=self._site_nominal_v())
        try:
            shown = self._advanced(current)
        except SourceInvalid:
            return built
        new = copy.deepcopy(draft)
        if flow := draft.get("flow"):
            section = apply_page(
                self._original("flow", ("entity_id",)),
                flow,
                fields=set(shown["flow"]) | set(built["flow"]),
                shown=shown["flow"],
                submitted=built["flow"],
                absent_defaults=_FLOW_DEFAULTS,
            )
            new = put_section(new, "flow", section)
        evidence = list(new.get("evidence", ()))
        if (position := _first_index(evidence, "line_live")) is not None:
            item = evidence[position]
            shown_line, built_line = _first_item(shown, "line_live"), _first_item(built, "line_live")
            original = next(
                (
                    stored
                    for stored in self._stored.get("evidence", ())
                    if stored["role"] == "line_live" and stored["entity_id"] == item["entity_id"]
                ),
                item,
            )
            evidence[position] = apply_page(
                original,
                item,
                fields=set(shown_line) | set(built_line),
                shown=shown_line,
                submitted=built_line,
                absent_defaults=LINE_LIVE_DEFAULTS,
            )
        built_hint, shown_hint = _first_item(built, "hint"), _first_item(shown, "hint")
        if built_hint.get("entity_id") != shown_hint.get("entity_id"):
            evidence = [item for item in evidence if item["role"] != "hint"]
            if built_hint:
                evidence.append(built_hint)
        if evidence:
            new["evidence"] = evidence
        else:
            new.pop("evidence", None)
        stored_voltage = draft.get("voltage") or {}
        shown_voltage, built_voltage = shown.get("voltage") or {}, built.get("voltage") or {}
        voltage = apply_page(
            stored_voltage,
            stored_voltage,
            fields=set(shown_voltage) | set(built_voltage),
            shown=shown_voltage,
            submitted=built_voltage,
        )
        return put_section(new, "voltage", voltage)

    def _overlay(self, user_input: dict[str, Any]) -> dict[str, Any]:
        """
        Lay the submitted advanced page over a copy of the draft, so a form with an error shows what was typed.

        Returns:
            The draft as the page would pre-fill it.

        """
        new = copy.deepcopy(self._draft)

        def merge(stored: dict[str, Any], section: dict[str, Any], keys: tuple[str, ...]) -> dict[str, Any]:
            merged = {key: value for key, value in stored.items() if key not in keys}
            merged |= {key: value for key, value in section.items() if value is not None}
            if "sign" in section:
                merged["sign"] = -1 if section["sign"] == "inverted" else 1
            return merged

        if self._kind == "battery":
            keys = ("power_sign", "capacity_kwh", "inverter_limit_w", "inverter_output_entity")
            battery = {key: value for key, value in (new.get("battery") or {}).items() if key not in keys}
            battery |= {key: value for key, value in user_input.items() if key != "power_sign" and value is not None}
            battery["power_sign"] = -1 if user_input.get("power_sign") == "inverted" else 1
            new["battery"] = battery
            return new
        if "flow" in new:
            new["flow"] = merge(new["flow"], user_input.get("flow") or {}, ("threshold", "sign", "max_age_s"))
        seen: set[str] = set()
        for item in new.get("evidence", ()):
            role = item["role"]
            if role in seen or role not in ("line_live", "hint"):
                continue
            seen.add(role)
            keys = {
                "line_live": ("threshold", "on_states", "max_age_s"),
                "hint": ("entity_id",),
            }
            merged = merge(item, user_input.get(role) or {}, keys[role])
            item.clear()
            item.update(merged)
        new["voltage"] = merge(
            new.get("voltage") or {}, user_input.get("voltage") or {}, ("nominal_v", "min_v", "pf_estimate")
        )
        return new

    def _advanced(self, user_input: dict[str, Any]) -> dict[str, Any]:
        """
        Build the draft with the advanced page applied.

        Returns:
            The new draft.

        Raises:
            SourceInvalid: A numeric line sensor has no threshold, or the lowest voltage is above the nominal one.

        """
        draft = self._draft
        if self._kind == "battery":
            section = _changed_section(
                draft.get("battery"),
                user_input,
                battery_current(draft),
                edit_battery,
                original=self._original("battery", BATTERY_SENSORS),
                absent_defaults={"power_sign": 1},
            )
            return put_section(draft, "battery", section)
        new = {key: value for key, value in draft.items() if key not in ("flow", "evidence", "voltage")}
        if flow := draft.get("flow"):
            new["flow"] = edit_flow(
                user_input.get("flow") or {}, flow, lambda entity_id: default_flow_threshold(self.hass, entity_id)
            )
        items: list[dict[str, Any]] = []
        stored_hint = None
        line_done = False
        for item in draft.get("evidence", ()):
            if item["role"] == "line_live" and not line_done:
                line_done = True
                section = {**(user_input.get("line_live") or {}), "entity_id": item["entity_id"]}
                built = build_line_live(section, lambda entity_id: is_numeric_entity(self.hass, entity_id))
                items.append(built or item)
            elif item["role"] == "hint":
                stored_hint = item
            else:
                items.append(item)
        if (hint := edit_hint(user_input.get("hint") or {}, stored_hint)) is not None:
            items.append(hint)
        if items:
            new["evidence"] = items
        nominal = self._site_nominal_v()
        voltage = build_voltage(
            user_input.get("voltage") or {},
            draft.get("voltage"),
            nominal_v=nominal,
            min_v=round(nominal * DEFAULT_MIN_VOLTAGE_PCT / 100, 1),
            pf=DEFAULT_PF_AMPS_FROM_WATTS,
        )
        if voltage is not None:
            new["voltage"] = voltage
        return new

    async def async_step_edit_states(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """
        Say what each state of the status and hint sensors means, one dropdown per state.

        Returns:
            The form, or the menu when there is no state to map.

        """
        items = {item["role"]: item for item in self._draft.get("evidence", ()) if item["role"] in ("status", "hint")}
        stored = {item["role"]: item for item in self._stored.get("evidence", ()) if item["role"] in items}
        states = {role: self._states_of(item) for role, item in items.items()}
        if user_input is not None:
            for role, names in states.items():
                if not names:
                    continue
                chosen = {state: value for state, value in (user_input.get(role) or {}).items() if value}
                new = apply_page(
                    stored.get(role, {}),
                    items[role],
                    fields=("state_map",),
                    shown=items[role],
                    submitted={"state_map": chosen or None},
                )
                items[role].clear()
                items[role].update(new)
            return await self.async_step_reconfigure()
        if not any(states.values()):
            return await self.async_step_reconfigure()
        current = {role: item.get("state_map") or {} for role, item in items.items()}
        return await self._show("edit_states", edit_states_schema(states, current))

    def _states_of(self, item: dict[str, Any]) -> list[str]:
        """
        List the states of a status or hint sensor, then the mapped states it no longer reports.

        Returns:
            The state names, without repeats.

        """
        return states_of(self.hass, item["entity_id"], item.get("state_map") or {})

    # --- shared input ------------------------------------------------------------------------------------------------

    def _group_options(self) -> tuple[list[SelectOptionDict], set[str], set[str]]:
        """
        List what the source can share an input with.

        Returns:
            The select options (none, the groups, the sources in no group), and the ids of the groups and sources.

        """
        entry = self._get_entry()
        own_id = self._get_reconfigure_subentry().subentry_id
        groups = entry.get_subentries_of_type(SUBENTRY_INPUT_GROUP)
        grouped = taken_members(subentry_data(entry, SUBENTRY_INPUT_GROUP))
        options = [SelectOptionDict(value=_NONE, label=_NONE)]
        options += [SelectOptionDict(value=group.subentry_id, label=group.title) for group in groups]
        others = [option for option in external_options(entry, exclude=own_id) if option["value"] not in grouped]
        return [*options, *others], {group.subentry_id for group in groups}, {option["value"] for option in others}

    async def async_step_edit_shared_input(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """
        Choose the group whose inverter input the source shares, or none.

        Returns:
            The form, or the menu.

        """
        entry = self._get_entry()
        options, group_ids, source_ids = self._group_options()
        current_id = self._live_group_id(self._draft)
        group = {} if current_id is None else dict(entry.subentries[current_id].data)
        errors: dict[str, str] = {}
        if user_input is not None:
            choice = user_input.get("group", _NONE)
            change = self._change_for(choice, user_input, current_id, group, group_ids, source_ids)
            try:
                self._plan(change)
            except SourceInvalid as err:
                errors[_FIELD_OF.get(err.field, err.field)] = err.key
            else:
                self._group_change, self._group_choice = change, choice
                return await self.async_step_reconfigure()
        current = {
            "group": self._group_choice,
            "input_entity": self._group_change.input_entity,
            "mode": group.get("mode"),
            "preferred": group.get("preferred"),
        }
        if user_input is not None:
            current = {**current, **user_input}
        member_options = external_options(entry)
        schema = edit_shared_schema(options, member_options, current)
        return await self._show("edit_shared_input", schema, errors)

    @staticmethod
    def _change_for(
        choice: str,
        user_input: dict[str, Any],
        current_id: str | None,
        group: dict[str, Any],
        group_ids: set[str],
        source_ids: set[str],
    ) -> GroupChange:
        """
        Turn the page's answers into the change Save will make.

        Returns:
            The change; mode and preferred count only for the group the source stays in or a new one.

        """
        mode, preferred = user_input.get("mode"), user_input.get("preferred")
        if choice == current_id and current_id is not None:
            return GroupChange(
                mode=mode if mode != group.get("mode") else None,
                preferred=preferred if preferred not in (None, group.get("preferred")) else None,
            )
        leave = current_id is not None
        if choice in group_ids:
            return GroupChange(leave=leave, join=choice)
        if choice in source_ids:
            return GroupChange(
                leave=leave,
                form_with=choice,
                input_entity=user_input.get("input_entity"),
                mode=mode,
                preferred=preferred,
            )
        return GroupChange(leave=leave)

    def _plan(self, change: GroupChange) -> GroupPlan:
        """
        Work out what the group change would write, without writing.

        Returns:
            The plan.

        Raises:
            SourceInvalid: A group would be invalid.

        """
        subentry = self._get_reconfigure_subentry()
        return plan_group_change(
            self._get_entry(),
            source_id=subentry.subentry_id,
            source_title=str(self._draft[CONF_NAME]),
            source_data=self._draft,
            change=change,
            is_numeric=lambda entity_id: is_numeric_entity(self.hass, entity_id),
            nominal_v=self._site_nominal_v(),
            states_of=lambda entity_id: describe_entity(self.hass, entity_id).options,
        )

    # --- save --------------------------------------------------------------------------------------------------------

    async def async_step_save(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """
        Check the draft, then show the sensors and their readings before writing.

        Returns:
            The check screen, or a page with the error to fix.

        """
        change = self._group_change
        try:
            plan = self._plan(change)
        except SourceInvalid as err:
            return await self._show(
                "edit_shared_input", self._shared_schema(), {_FIELD_OF.get(err.field, err.field): err.key}
            )
        if change.leave and not (change.join or change.form_with) and not has_evidence(plan.source):
            return await self._show_sensors({SENSORS: "evidence_required"})
        return await self.async_step_confirm_reconfigure()

    def _check_data(self) -> dict[str, Any]:
        """
        Pick what Save writes: the answers, or the source as the group change leaves it.

        Returns:
            The data; the answers when the group change cannot be planned (Save then shows that error).

        """
        if not self._reconfiguring or not self._group_change.active:
            return self._data
        try:
            return self._plan(self._group_change).source
        except SourceInvalid:
            return self._data

    def _shared_schema(self) -> Any:
        options, _, _ = self._group_options()
        current = {"group": self._group_choice, "input_entity": self._group_change.input_entity}
        return edit_shared_schema(options, external_options(self._get_entry()), current)

    async def async_step_confirm_reconfigure(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """
        Show every sensor with what it was taken as, let the user reverse a direction, then write all the edits.

        Returns:
            The form, or the updated source.

        """
        if user_input is None:
            return await self._show_check()
        self._apply_signs(user_input)
        if await self._is_slow_sensor(self._draft.get("cap")):
            return await self._show_check({"base": "slow_sensor"})
        subentry = self._get_reconfigure_subentry()
        entry = self._get_entry()
        name = str(self._draft[CONF_NAME])
        data = self._draft
        if self._group_change.active:
            try:
                plan = self._plan(self._group_change)
            except SourceInvalid as err:
                return await self._show(
                    "edit_shared_input", self._shared_schema(), {_FIELD_OF.get(err.field, err.field): err.key}
                )
            apply_group_change(self.hass, entry, source_id=subentry.subentry_id, source_title=name, plan=plan)
            data = plan.source
        return self.async_update_and_abort(entry, subentry, title=name, data=data)
