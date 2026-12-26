"""Source subentry flow: add a power source from one pre-filled form; editing one lives in ``source_edit``."""

from typing import Any

from custom_components.load_shedder.const import DEFAULT_CAP_TARGET_PCT, SUBENTRY_INPUT_GROUP, SUBENTRY_SOURCE
from homeassistant.config_entries import ConfigSubentry, SubentryFlowResult
from homeassistant.const import CONF_NAME
from homeassistant.helpers.selector import SelectOptionDict
from homeassistant.util.ulid import ulid_now

from .groups import group_sensors, strip_group_sensors, write_new_shared_source
from .handler import Suggestion, async_kind_label, async_suggest_sensors
from .live import describe_entity, is_numeric_entity
from .schemas.source import (
    SENSORS,
    add_schema,
    generator_control_schema,
    position_map_schema,
    shared_input_schema,
    states_schema,
)
from .site import EXTERNAL_KINDS, external_options
from .source_edit import SourceEditMixin
from .validators.roles import (
    drop_line_live,
    entities_of,
    infer_battery,
    infer_external,
    infer_solar,
    line_live_threshold,
    position_hits,
    restore_status,
    split_shared,
)
from .validators.source import HOLD_DOMAINS, SourceInvalid, build_generator, validate_group

_BREAKER_TARGET = {"target_pct": DEFAULT_CAP_TARGET_PCT, "profile": "strict", "inverter_enforced": False}


class SourceSubentryFlow(SourceEditMixin):
    """Add a power source (grid, generator, battery or solar), or edit one through the Edit menu."""

    # --- add ---------------------------------------------------------------------------------------------------------

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """
        Ask which kind of source to add; the battery is left out when the site has one.

        Returns:
            The menu.

        """
        options = ["add_grid", "add_generator"]
        if not self._battery_exists():
            options.append("add_battery")
        return self.async_show_menu(step_id="user", menu_options=[*options, "add_solar"])

    async def async_step_add_grid(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """
        Add a grid source.

        Returns:
            The main form, or the next step.

        """
        return await self._main("grid", user_input)

    async def async_step_add_generator(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """
        Add a generator source.

        Returns:
            The main form, or the next step.

        """
        return await self._main("generator", user_input)

    async def async_step_add_battery(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """
        Add the battery source.

        Returns:
            The main form, the next step, or an abort when the site already has a battery.

        """
        return await self._main("battery", user_input)

    async def async_step_add_solar(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """
        Add a solar source.

        Returns:
            The main form, or the next step.

        """
        return await self._main("solar", user_input)

    async def _suggested_name(self, kind: str) -> str:
        """
        Name a new source after its kind in the user's language, numbered when the site has one of that name.

        Returns:
            For example "Generator" or "Generator 2".

        """
        label = await async_kind_label(self.hass, kind)
        titles = {subentry.title for subentry in self._get_entry().get_subentries_of_type(SUBENTRY_SOURCE)}
        name, number = label, 1
        while name in titles:
            number += 1
            name = f"{label} {number}"
        return name

    async def _main(self, kind: str, user_input: dict[str, Any] | None) -> SubentryFlowResult:
        if kind == "battery" and self._battery_exists():
            return self.async_abort(reason="battery_exists")
        if self._suggestion is None:
            self._data = {"kind": kind}
            self._default_name = await self._suggested_name(kind)
            self._suggestion = await async_suggest_sensors(self.hass, self._get_entry(), kind)
        errors: dict[str, str] = {}
        if user_input is not None:
            try:
                return await self._submit_main(kind, user_input)
            except SourceInvalid as err:
                errors[err.field] = err.key
                self._sensor = err.sensor
        current = user_input
        if current is None:
            current = {CONF_NAME: self._default_name, SENSORS: list(self._suggestion.entity_ids)}
            if prefill := next(
                (
                    self._suggestion.shared_with[e]
                    for e in self._suggestion.entity_ids
                    if e in self._suggestion.shared_with
                ),
                None,
            ):
                current["shared_with"] = prefill
        elif errors.get("base") == "shared_detected":
            current = {**current, "shared_with": self._shared_prefill}
        options = external_options(self._get_entry()) if kind in EXTERNAL_KINDS else []
        return await self._show(f"add_{kind}", add_schema(kind, current, shared_options=options), errors)

    async def _submit_main(self, kind: str, user_input: dict[str, Any]) -> SubentryFlowResult:
        """
        Infer the roles of the chosen sensors and move on.

        Returns:
            The next step.

        Raises:
            SourceInvalid: The name is blank or the sensors cannot be used.

        """
        name = str(user_input[CONF_NAME]).strip()
        if not name:
            raise SourceInvalid("name_required", CONF_NAME)
        suggestion = self._suggestion or Suggestion((), {}, {})
        infos = [describe_entity(self.hass, entity_id) for entity_id in user_input.get(SENSORS, ())]
        if kind in EXTERNAL_KINDS:
            shared = user_input.get("shared_with")
            shared = shared if shared in {option["value"] for option in external_options(self._get_entry())} else None
            inferred = infer_external(
                infos, nominal_v=self._site_nominal_v(), signs=suggestion.signs, allow_empty=shared is not None
            )
        elif kind == "battery":
            inferred = infer_battery(infos, signs=suggestion.signs, capacity_kwh=suggestion.capacity_kwh)
        else:
            inferred = infer_solar(infos)
        self._data = {"kind": kind, CONF_NAME: name, **inferred.data}
        if kind in EXTERNAL_KINDS and (breaker_a := user_input.get("breaker_a")):
            self._data["cap"] = {"max_current_a": breaker_a, **_BREAKER_TARGET}
        self._can_start = kind == "generator" and bool(user_input.get("can_start"))
        self._unmatched = inferred.unmatched_states
        self._notes = inferred.notes
        self._sensor = None
        self._shared_id = shared if kind in EXTERNAL_KINDS else None
        if kind in EXTERNAL_KINDS and shared is None and not self._shared_prompted:
            self._offer_sharing()
        return await self._after_main()

    def _offer_sharing(self) -> None:
        """
        Ask once whether the new source shares an input with another source.

        The other source is the first one, or the first member of an input group, that reads the same sensors.

        Raises:
            SourceInvalid: A sensor is read by another grid or generator source; the form is shown again with it chosen.

        """
        mine = entities_of(self._data)
        entry = self._get_entry()
        for subentry in entry.get_subentries_of_type(SUBENTRY_SOURCE):
            if subentry.data.get("kind") in EXTERNAL_KINDS and mine & entities_of(subentry.data):
                self._offer(subentry)
        held = group_sensors(entry)
        for entity_id in sorted(mine & held.keys()):
            members = entry.subentries[held[entity_id]].data.get("members", ())
            if member := next((entry.subentries[m] for m in members if self._is_external(m)), None):
                self._offer(member)

    def _is_external(self, subentry_id: str) -> bool:
        subentry = self._get_entry().subentries.get(subentry_id)
        return (
            subentry is not None
            and subentry.subentry_type == SUBENTRY_SOURCE
            and subentry.data.get("kind") in EXTERNAL_KINDS
        )

    def _offer(self, subentry: ConfigSubentry) -> None:
        """
        Remember the source to pre-select and ask the user once.

        Raises:
            SourceInvalid: Always; the form is shown again with the source chosen.

        """
        self._shared_prompted = True
        self._shared_prefill = subentry.subentry_id
        self._other_title = subentry.title
        raise SourceInvalid("shared_detected")

    async def _after_main(self) -> SubentryFlowResult:
        """
        Continue after the sensors are inferred: set up a shared input, then ask for unknown status states.

        Returns:
            The next step.

        """
        if self._shared_id is None:
            return await self._after_shared()
        entry = self._get_entry()
        other = entry.subentries[self._shared_id]
        self._other_title = other.title
        self._source_id = ulid_now()
        original = self._data
        split = split_shared(self._data, other.data)
        self._split = split
        self._data = split.new_data
        self._other_data = split.other_data
        if not any(item["role"] == "status" for item in self._data.get("evidence", ())):
            self._unmatched = ()
        group_id = other.data.get("group_id")
        group = None if group_id is None else entry.subentries.get(group_id)
        if (
            group is not None
            and group.subentry_type == SUBENTRY_INPUT_GROUP
            and other.subentry_id in group.data.get("members", ())
        ):
            return await self._join_group(group, original)
        self._input_present = split.input_present
        if split.input_present is None:
            return await self._show("shared_input", shared_input_schema(self._shared_current(other)))
        return await self._after_input()

    async def _join_group(self, group: ConfigSubentry, original: dict[str, Any]) -> SubentryFlowResult:
        """
        Put the new source in a group that already holds the input: what the group owns leaves the new source.

        The shared status sensor becomes the group's position when it has none; otherwise it stays on the sources.

        Returns:
            The next step.

        """
        split = self._split
        other = self._get_entry().subentries[str(self._shared_id)]
        self._joined_group = group.subentry_id
        self._group_data = {**group.data, "members": [*group.data["members"], self._source_id]}
        self._input_present = group.data["input_present"]
        self._data = strip_group_sensors(self._data, group.data)
        self._other_data = strip_group_sensors(self._other_data, group.data)
        if split is not None and (entity_id := split.position_entity) is not None:
            held = (group.data.get("position") or {}).get("entity_id")
            if held is not None and entity_id != held:
                self._data = restore_status(self._data, original, entity_id)
                self._other_data = restore_status(self._other_data, other.data, entity_id)
            elif held is None:
                return await self._after_input()
        if not any(item["role"] == "status" for item in self._data.get("evidence", ())):
            self._unmatched = ()
        return await self._finish_group()

    @staticmethod
    def _shared_current(other: ConfigSubentry) -> dict[str, Any]:
        """
        Pre-fill the shared input sensor from the other source's line-live evidence.

        Returns:
            The form values.

        """
        live = next((item for item in other.data.get("evidence", ()) if item["role"] == "line_live"), None)
        return {} if live is None else {"entity_id": live["entity_id"]}

    async def async_step_shared_input(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """
        Ask which sensor tells whether the shared inverter input is live.

        Returns:
            The form, or the next step.

        """
        other = self._get_entry().subentries[str(self._shared_id)]
        if user_input is None:
            return await self._show("shared_input", shared_input_schema(self._shared_current(other)))
        if not (entity_id := user_input.get("entity_id")):
            return await self._show("shared_input", shared_input_schema(user_input), {"entity_id": "evidence_required"})
        section: dict[str, Any] = {"entity_id": entity_id}
        if is_numeric_entity(self.hass, entity_id):
            section["threshold"] = line_live_threshold(self._site_nominal_v())
        self._input_present = section
        self._data = drop_line_live(self._data, entity_id)
        self._other_data = drop_line_live(self._other_data, entity_id)
        return await self._after_input()

    async def _after_input(self) -> SubentryFlowResult:
        """
        Continue once the group's input evidence is known: map the position sensor's states, or build the group.

        Returns:
            The next step.

        """
        split = self._split
        if split is None:
            return await self._finish_group()
        if split.position_entity is not None:
            states = describe_entity(self.hass, split.position_entity).options
            if states:
                return await self._show("position_map", self._position_schema(states))
            self._position = {"entity_id": split.position_entity}
        return await self._finish_group()

    def _members(self) -> dict[str, tuple[str, str]]:
        """
        List the members of the group being built: id to title and kind.

        Returns:
            The other source and the new one, or every member of the joined group and the new one.

        """
        entry = self._get_entry()
        ids = (
            list(self._group_data["members"])
            if self._joined_group is not None and self._group_data is not None
            else [str(self._shared_id), self._source_id]
        )
        members: dict[str, tuple[str, str]] = {}
        for member in ids:
            if member == self._source_id:
                members[member] = (str(self._data[CONF_NAME]), self._kind)
            elif (subentry := entry.subentries.get(member)) is not None:
                members[member] = (subentry.title, str(subentry.data.get("kind")))
        return members

    def _member_options(self) -> list[SelectOptionDict]:
        return [SelectOptionDict(value=member, label=title) for member, (title, _kind) in self._members().items()]

    def _position_schema(self, states: tuple[str, ...]) -> Any:
        """
        Build the position form, choosing for each state the member whose kind the state names.

        Returns:
            The schema.

        """
        kinds = {member: kind for member, (_title, kind) in self._members().items()}
        return position_map_schema(states, self._member_options(), position_hits(states, kinds))

    async def async_step_position_map(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """
        Ask which source is connected in each state of the shared position sensor.

        Returns:
            The form, or the next step.

        """
        split = self._split
        if split is None:
            return await self._finish_group()
        entity_id = str(split.position_entity)
        if user_input is None:
            states = describe_entity(self.hass, entity_id).options
            return await self._show("position_map", self._position_schema(states))
        self._position = {"entity_id": entity_id}
        if state_map := {state: member for state, member in user_input.items() if member}:
            self._position["state_map"] = state_map
        return await self._finish_group()

    async def _finish_group(self) -> SubentryFlowResult:
        """
        Build the new group from the shared input evidence.

        Returns:
            The next step.

        """
        other_id = str(self._shared_id)
        entry = self._get_entry()
        joined = self._joined_group
        if joined is not None and self._group_data is not None:
            raw = dict(self._group_data)
        else:
            raw = {"members": [other_id, self._source_id], "mode": "manual", "input_present": self._input_present}
        if self._position is not None:
            raw["position"] = self._position
        taken = {
            member
            for group in entry.get_subentries_of_type(SUBENTRY_INPUT_GROUP)
            if group.subentry_id != joined
            for member in group.data.get("members", ())
        }
        try:
            data = validate_group(
                raw, is_numeric=lambda entity_id: is_numeric_entity(self.hass, entity_id), taken=taken
            )
        except SourceInvalid as err:
            other = entry.subentries[other_id]
            return await self._show("shared_input", shared_input_schema(self._shared_current(other)), {"base": err.key})
        if joined is not None and self._group_data is not None:
            self._group_data = {CONF_NAME: self._group_data[CONF_NAME], **data}
            return await self._after_shared()
        self._group_data = {CONF_NAME: f"{self._other_title} / {self._data[CONF_NAME]}", **data}
        return await self._after_shared()

    async def _after_shared(self) -> SubentryFlowResult:
        """
        Continue once any shared input is settled: ask for unknown status states first.

        Returns:
            The next step.

        """
        if self._unmatched:
            return await self._show("status_map", states_schema(self._unmatched))
        return await self._after_status()

    async def _after_status(self) -> SubentryFlowResult:
        """
        Continue once the status states are settled: ask how a generator is started, or go to the check screen.

        Returns:
            The next step.

        """
        if self._kind != "generator":
            return await self.async_step_confirm()
        if self._can_start:
            return await self._show("generator_control", generator_control_schema({}))
        self._data["generator"] = build_generator({})
        return await self.async_step_confirm()

    async def async_step_status_map(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """
        Ask what each unrecognised state of the status sensor means.

        Returns:
            The form, or the next step.

        """
        if user_input is None:
            return await self._show("status_map", states_schema(self._unmatched))
        for item in self._data["evidence"]:
            if item["role"] == "status":
                item["state_map"] = {**item.get("state_map", {}), **user_input}
        self._unmatched = ()
        return await self._after_status()

    async def async_step_generator_control(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """
        Ask which output starts the generator; everything else is tuned later under Edit.

        Returns:
            The form, or the check screen.

        """
        if user_input is None:
            return await self._show("generator_control", generator_control_schema({}))
        entity_id = user_input["output_entity"]
        mode = "hold" if entity_id.partition(".")[0] in HOLD_DOMAINS else "pulse"
        self._data["generator"] = build_generator(
            {
                "output": {"output_entity": entity_id, "output_mode": mode},
                "household_may_start": user_input.get("household_may_start", False),
            }
        )
        return await self.async_step_confirm()

    async def async_step_confirm(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """
        Show every sensor with what it was taken as and its live reading, let the user reverse a direction, then save.

        Returns:
            The form, or the created or updated source.

        """
        if user_input is None:
            return await self._show_check()
        self._apply_signs(user_input)
        if await self._is_slow_sensor(self._data.get("cap")):
            return await self._show_check({"base": "slow_sensor"})
        name = self._data[CONF_NAME]
        if self._shared_id is not None:
            return await self._save_shared()
        return self.async_create_entry(title=name, data=self._data)

    async def _save_shared(self) -> SubentryFlowResult:
        """
        Write the new source, the other source and the group together, then tell the user.

        Returns:
            An abort that says the source was created.

        """
        group_data = self._group_data
        if group_data is None:
            return await self._finish_group()
        write_new_shared_source(
            self.hass,
            self._get_entry(),
            source_id=self._source_id,
            source_title=self._data[CONF_NAME],
            source_data=self._data,
            other_id=str(self._shared_id),
            other_data=self._other_data,
            group_id=self._joined_group,
            group_data=group_data,
        )
        return self.async_abort(reason="source_created")
