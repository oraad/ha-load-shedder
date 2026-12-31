"""Source subentry flow: add a power source from one pre-filled form; editing one lives in ``source_edit``."""

from typing import Any

from homeassistant.config_entries import ConfigSubentry, SubentryFlowResult
from homeassistant.const import CONF_NAME
from homeassistant.helpers.selector import SelectOptionDict
from homeassistant.util.ulid import ulid_now

from .groups import write_new_shared_source
from .handler import Suggestion, async_suggest_sensors, async_suggested_name
from .schemas.source import (
    SENSORS,
    add_schema,
    generator_control_schema,
    position_map_schema,
    shared_input_schema,
    states_schema,
)
from .site import external_options
from .source_edit import SourceEditMixin
from .source_infer import (
    PositionQuestion,
    SensorAnswer,
    apply_status_answers,
    finish_group,
    generator_section,
    infer_new_sensors,
    needs_input,
    position_question,
    set_position,
    set_shared_input,
    sharing_candidate,
    start_shared,
)
from .validators.source import EXTERNAL_KINDS, SourceInvalid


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

    async def _main(self, kind: str, user_input: dict[str, Any] | None) -> SubentryFlowResult:
        if kind == "battery" and self._battery_exists():
            return self.async_abort(reason="battery_exists")
        if self._suggestion is None:
            self._data = {"kind": kind}
            self._default_name = await async_suggested_name(self.hass, self._get_entry(), kind)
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
        suggestion = self._suggestion or Suggestion((), {}, {})
        shared = None
        if kind in EXTERNAL_KINDS:
            shared = user_input.get("shared_with")
            shared = shared if shared in {option["value"] for option in external_options(self._get_entry())} else None
        answer = infer_new_sensors(
            self.hass,
            self._get_entry(),
            kind,
            name=user_input[CONF_NAME],
            entity_ids=user_input.get(SENSORS, ()),
            signs=suggestion.signs,
            capacity_kwh=suggestion.capacity_kwh,
            breaker_a=user_input.get("breaker_a"),
            shared=shared is not None,
        )
        self._data = answer.data
        self._can_start = kind == "generator" and bool(user_input.get("can_start"))
        self._unmatched = answer.unmatched_states
        self._notes = answer.notes
        self._sensor = None
        self._shared_id = shared
        if (
            kind in EXTERNAL_KINDS
            and shared is None
            and not self._shared_prompted
            and (other := sharing_candidate(self._get_entry(), self._data)) is not None
        ):
            self._offer(other)
        return await self._after_main()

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
        answer = SensorAnswer(self._data, self._unmatched, self._notes)
        plan = start_shared(self._get_entry(), answer, source_id=ulid_now(), other_id=self._shared_id)
        self._shared = plan
        self._other_title = plan.other_title
        self._data = plan.data
        self._unmatched = plan.unmatched_states
        if needs_input(plan):
            other = self._get_entry().subentries[plan.other_id]
            return await self._show("shared_input", shared_input_schema(self._shared_current(other)))
        return await self._after_input()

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
        plan = self._shared
        if plan is None:
            return await self._after_shared()
        try:
            set_shared_input(self.hass, self._get_entry(), plan, user_input.get("entity_id"))
        except SourceInvalid as err:
            return await self._show("shared_input", shared_input_schema(user_input), {err.field: err.key})
        self._data = plan.data
        return await self._after_input()

    async def _after_input(self) -> SubentryFlowResult:
        """
        Continue once the group's input evidence is known: map the position sensor's states, or build the group.

        Returns:
            The next step.

        """
        plan = self._shared
        if plan is None:
            return await self._after_shared()
        if (question := position_question(self.hass, self._get_entry(), plan)) is not None:
            return await self._show("position_map", self._position_schema(question))
        return await self._finish_group()

    @staticmethod
    def _position_schema(question: PositionQuestion) -> Any:
        """
        Build the position form, choosing for each state the member whose kind the state names.

        Returns:
            The schema.

        """
        options = [SelectOptionDict(value=member, label=title) for member, (title, _kind) in question.members.items()]
        return position_map_schema(question.states, options, question.hits)

    async def async_step_position_map(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """
        Ask which source is connected in each state of the shared position sensor.

        Returns:
            The form, or the next step.

        """
        plan = self._shared
        if plan is None:
            return await self._after_shared()
        if user_input is None:
            if (question := position_question(self.hass, self._get_entry(), plan)) is not None:
                return await self._show("position_map", self._position_schema(question))
            return await self._finish_group()
        set_position(plan, str(plan.split.position_entity), user_input)
        return await self._finish_group()

    async def _finish_group(self) -> SubentryFlowResult:
        """
        Build the new group from the shared input evidence.

        Returns:
            The next step.

        """
        plan = self._shared
        if plan is None:
            return await self._after_shared()
        entry = self._get_entry()
        try:
            finish_group(self.hass, entry, plan, name=self._data[CONF_NAME])
        except SourceInvalid as err:
            other = entry.subentries[plan.other_id]
            return await self._show("shared_input", shared_input_schema(self._shared_current(other)), {"base": err.key})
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
        self._data["generator"] = generator_section(None, False)
        return await self.async_step_confirm()

    async def async_step_status_map(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """
        Ask what each unrecognised state of the status sensor means.

        Returns:
            The form, or the next step.

        """
        if user_input is None:
            return await self._show("status_map", states_schema(self._unmatched))
        apply_status_answers(self._data, user_input)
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
        self._data["generator"] = generator_section(
            user_input["output_entity"], user_input.get("household_may_start", False)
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
        plan = self._shared
        if plan is None or plan.group_data is None:
            return await self._finish_group()
        write_new_shared_source(
            self.hass,
            self._get_entry(),
            source_id=plan.source_id,
            source_title=self._data[CONF_NAME],
            source_data=self._data,
            other_id=plan.other_id,
            other_data=plan.other_data,
            group_id=plan.joined_group,
            group_data=plan.group_data,
        )
        return self.async_abort(reason="source_created")
