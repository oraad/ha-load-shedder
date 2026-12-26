"""Source subentry flow: add a power source from one pre-filled form, or reconfigure one step by step."""

from collections.abc import Mapping
from typing import Any

from custom_components.load_shedder.const import (
    DEFAULT_CAP_TARGET_PCT,
    DEFAULT_PF_AMPS_FROM_WATTS,
    DEFAULT_SLOW_SENSOR_WARN_S,
    DOMAIN,
    SUBENTRY_INPUT_GROUP,
    SUBENTRY_SOURCE,
)
from custom_components.load_shedder.data import nominal_voltage_for_country
from custom_components.load_shedder.utils.texts import async_load_texts, common_texts
from homeassistant.config_entries import SOURCE_RECONFIGURE, ConfigSubentryFlow, SubentryFlowResult
from homeassistant.const import CONF_NAME
from homeassistant.helpers import translation

from .handler import Suggestion, async_suggest_sensors
from .live import (
    NO_VALUE,
    async_update_interval_s,
    default_flow_threshold,
    describe_entity,
    format_number,
    is_numeric_entity,
    live_text,
    summed_power_text,
)
from .schemas.source import (
    MIN_VOLTAGE_RATIO,
    SENSORS,
    add_schema,
    battery_current,
    battery_schema,
    check_schema,
    external_current,
    external_schema,
    generator_control_schema,
    generator_current,
    generator_schema,
    limits_current,
    limits_schema,
    solar_schema,
    states_schema,
    user_schema,
)
from .site import BATTERY, EXTERNAL_KINDS, external_options, source_of_kind
from .validators.roles import infer_battery, infer_external, infer_solar
from .validators.source import HOLD_DOMAINS, SourceInvalid, build_battery, build_external, build_generator, build_limits

_KIND_LABEL = f"component.{DOMAIN}.selector.source_kind.options."
_BREAKER_TARGET = {"target_pct": DEFAULT_CAP_TARGET_PCT, "profile": "strict", "inverter_enforced": False}


class SourceSubentryFlow(ConfigSubentryFlow):
    """Add or reconfigure a power source: grid, generator, battery or solar."""

    def __init__(self) -> None:
        """Start with no answers."""
        self._data: dict[str, Any] = {}
        self._stored: Mapping[str, Any] = {}
        self._slow_warned = False
        self._suggestion: Suggestion | None = None
        self._default_name = ""
        self._unmatched: tuple[str, ...] = ()
        self._notes: tuple[str, ...] = ()
        self._can_start = False
        self._sensor: str | None = None

    @property
    def _reconfiguring(self) -> bool:
        return self.source == SOURCE_RECONFIGURE

    @property
    def _kind(self) -> str:
        return str(self._data["kind"])

    def _site_option(self, key: str, default: float) -> float:
        return float(self._get_entry().options.get(key, default))

    def _site_nominal_v(self) -> float:
        return self._site_option("nominal_v", nominal_voltage_for_country(self.hass.config.country))

    def _name_of(self, entity_id: str) -> str:
        state = self.hass.states.get(entity_id)
        return entity_id if state is None else state.name

    def _sensor_rows(self) -> list[tuple[str, str, int]]:
        """
        List the sensors chosen so far, each with the role it was taken as and its direction.

        Returns:
            Tuples of entity id, role slug and sign; a sensor appears once, under its first role.

        """
        data = self._data
        battery = data.get("battery") or {}
        voltage = data.get("voltage") or {}
        flow = data.get("flow") or {}
        rows: list[tuple[str | None, str, int]] = [(flow.get("entity_id"), "flow", flow.get("sign", 1))]
        rows += [(item["entity_id"], item["role"], 1) for item in data.get("evidence", ())]
        rows += [(voltage.get("voltage_entity"), "voltage", 1), (voltage.get("current_entity"), "current", 1)]
        rows += [
            (battery.get("soc_entity"), "soc", 1),
            (battery.get("voltage_entity"), "battery_voltage", 1),
            (battery.get("power_entity"), "battery_power", battery.get("power_sign", 1)),
            (battery.get("capacity_entity"), "capacity", 1),
        ]
        rows += [(entity_id, "solar", 1) for entity_id in data.get("solar_entities", ())]
        seen: set[str] = set()
        found: list[tuple[str, str, int]] = []
        for entity_id, role, sign in rows:
            if entity_id and entity_id not in seen:
                seen.add(entity_id)
                found.append((entity_id, role, sign))
        return found

    def _found_text(self, texts: Mapping[str, str]) -> str:
        """
        Describe the suggested sensors with their live readings.

        Returns:
            One line per sensor, or a sentence saying nothing was found.

        """
        if self._suggestion is None:
            return NO_VALUE
        if not self._suggestion.entity_ids:
            return texts.get("found_nothing", NO_VALUE)
        signs = self._suggestion.signs
        return "\n".join(
            f"- {self._name_of(entity_id)}: {live_text(self.hass, entity_id, signs.get(entity_id, 1))}"
            for entity_id in self._suggestion.entity_ids
        )

    def _sensors_text(self, texts: Mapping[str, str]) -> str:
        return "\n".join(
            f"- {self._name_of(entity_id)} — {texts.get(f'role_{role}', role)} — "
            f"{live_text(self.hass, entity_id, sign)}"
            for entity_id, role, sign in self._sensor_rows()
        )

    async def _placeholders(self) -> dict[str, str]:
        """
        Describe the readings of everything chosen so far.

        Returns:
            Texts for the form description, by name; a dash where nothing was chosen or readable.

        """
        data = self._data
        await async_load_texts(self.hass)
        texts = common_texts(self.hass)
        flow = data.get("flow") or {}
        evidence = {item["role"]: item for item in data.get("evidence", ())}
        voltage = data.get("voltage") or {}
        battery = data.get("battery") or {}
        interval = None if not flow else await async_update_interval_s(self.hass, flow["entity_id"])
        interval_text = NO_VALUE if interval is None else format_number(interval)
        return {
            "sensor": NO_VALUE if self._sensor is None else self._name_of(self._sensor),
            "found": self._found_text(texts),
            "sensors": self._sensors_text(texts) or NO_VALUE,
            "notes": " ".join(texts.get(f"note_{note}", note) for note in self._notes),
            "flow_now": live_text(self.hass, flow.get("entity_id"), flow.get("sign", 1)),
            "flow_interval": interval_text,
            "interval_s": interval_text,
            "warn_s": format_number(self._site_option("slow_sensor_warn_s", DEFAULT_SLOW_SENSOR_WARN_S)),
            "line_now": live_text(self.hass, (evidence.get("line_live") or {}).get("entity_id")),
            "status_now": live_text(self.hass, (evidence.get("status") or {}).get("entity_id")),
            "voltage_now": live_text(self.hass, voltage.get("voltage_entity")),
            "current_now": live_text(self.hass, voltage.get("current_entity")),
            "soc_now": live_text(self.hass, battery.get("soc_entity")),
            "battery_voltage_now": live_text(self.hass, battery.get("voltage_entity")),
            "battery_power_now": live_text(self.hass, battery.get("power_entity"), battery.get("power_sign", 1)),
            "solar_now": summed_power_text(self.hass, data.get("solar_entities", ())),
            "battery_unit": self._battery_unit(),
        }

    async def _show(self, step_id: str, schema: Any, errors: dict[str, str] | None = None) -> SubentryFlowResult:
        return self.async_show_form(
            step_id=step_id,
            data_schema=schema,
            errors=errors or {},
            description_placeholders=await self._placeholders(),
        )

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
        labels = await translation.async_get_translations(self.hass, self.hass.config.language, "selector", [DOMAIN])
        label = labels.get(f"{_KIND_LABEL}{kind}") or kind.title()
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
        current = user_input or {CONF_NAME: self._default_name, SENSORS: list(self._suggestion.entity_ids)}
        return await self._show(f"add_{kind}", add_schema(kind, current), errors)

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
        suggestion = self._suggestion
        assert suggestion is not None
        infos = [describe_entity(self.hass, entity_id) for entity_id in user_input.get(SENSORS, ())]
        if kind in EXTERNAL_KINDS:
            inferred = infer_external(infos, nominal_v=self._site_nominal_v(), signs=suggestion.signs)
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
        return await self._after_main()

    async def _after_main(self) -> SubentryFlowResult:
        """
        Continue after the sensors are inferred: ask for unknown status states first.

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

    # --- reconfigure -------------------------------------------------------------------------------------------------

    async def async_step_reconfigure(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """
        Ask for the name of an existing source; its kind cannot change.

        Returns:
            The form, or the first step of the source's kind.

        """
        self._stored = dict(self._get_reconfigure_subentry().data)
        errors: dict[str, str] = {}
        if user_input is not None:
            name = str(user_input[CONF_NAME]).strip()
            kind = self._stored["kind"]
            if not name:
                errors[CONF_NAME] = "name_required"
            else:
                self._data = {"kind": kind, CONF_NAME: name}
                if (group_id := self._live_group_id()) is not None:
                    self._data["group_id"] = group_id
                if kind in EXTERNAL_KINDS:
                    return await self.async_step_external()
                return await (self.async_step_battery() if kind == "battery" else self.async_step_solar())
        name = (user_input or self._stored).get(CONF_NAME)
        return self.async_show_form(
            step_id="reconfigure", data_schema=user_schema(name, with_kind=False), errors=errors
        )

    def _live_group_id(self) -> str | None:
        """
        Find the stored group of the source, if that group still exists and lists it.

        Returns:
            The group id, or None.

        """
        group_id = self._stored.get("group_id")
        group = None if group_id is None else self._get_entry().subentries.get(group_id)
        if group is None or group.subentry_type != SUBENTRY_INPUT_GROUP:
            return None
        return group_id if self._get_reconfigure_subentry().subentry_id in group.data.get("members", ()) else None

    def _battery_exists(self) -> bool:
        return any(
            subentry.data.get("kind") == "battery"
            for subentry in self._get_entry().get_subentries_of_type(SUBENTRY_SOURCE)
        )

    async def async_step_external(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """
        Ask which sensors tell whether the source carries load or is connected.

        Returns:
            The form, or the limits step.

        """
        errors: dict[str, str] = {}
        if user_input is not None:
            try:
                data = build_external(
                    user_input,
                    default_threshold=lambda entity_id: default_flow_threshold(self.hass, entity_id),
                    is_numeric=lambda entity_id: is_numeric_entity(self.hass, entity_id),
                )
            except SourceInvalid as err:
                errors[err.field] = err.key
            else:
                self._data.update(data)
                return await self.async_step_limits()
        current = user_input if user_input is not None else external_current(self._stored)
        return await self._show("external", external_schema(current), errors)

    async def async_step_limits(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """
        Ask for the breaker cap and the voltage settings; warn once about a slow flow sensor under a strict cap.

        Returns:
            The form, or the next step.

        """
        errors: dict[str, str] = {}
        nominal = self._site_nominal_v()
        if user_input is not None:
            try:
                data = build_limits(
                    user_input,
                    nominal_v=nominal,
                    min_v=round(nominal * MIN_VOLTAGE_RATIO, 1),
                    pf=DEFAULT_PF_AMPS_FROM_WATTS,
                )
            except SourceInvalid as err:
                errors[err.field] = err.key
            else:
                if await self._is_slow_sensor(data.get("cap")):
                    errors["base"] = "slow_sensor"
                else:
                    self._data.update(data)
                    return await (
                        self.async_step_generator() if self._kind == "generator" else self.async_step_confirm()
                    )
        current = user_input if user_input is not None else limits_current(self._stored)
        return await self._show("limits", limits_schema(current, nominal_v=nominal), errors)

    async def _is_slow_sensor(self, cap: Mapping[str, Any] | None) -> bool:
        """
        Tell whether the flow sensor is too slow for a strict cap, once per flow.

        Returns:
            True the first time the sensor updates slower than the site's warning limit.

        """
        flow = self._data.get("flow")
        if self._slow_warned or cap is None or cap["profile"] != "strict" or cap["inverter_enforced"] or flow is None:
            return False
        interval = await async_update_interval_s(self.hass, flow["entity_id"])
        warn_s = self._site_option("slow_sensor_warn_s", DEFAULT_SLOW_SENSOR_WARN_S)
        self._slow_warned = interval is not None and interval > warn_s
        return self._slow_warned

    async def async_step_generator(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """
        Ask how the generator is started and stopped.

        Returns:
            The form, or the confirm step.

        """
        errors: dict[str, str] = {}
        if user_input is not None:
            try:
                generator = build_generator(user_input)
            except SourceInvalid as err:
                errors[err.field] = err.key
            else:
                self._data["generator"] = generator
                return await self.async_step_confirm()
        current = user_input if user_input is not None else generator_current(self._stored)
        others = external_options(self._get_entry(), exclude=self._stored_id())
        unit = self._battery_unit()
        schema = generator_schema(current, other_sources=others, battery_unit=unit)
        return await self._show("generator", schema, errors)

    def _battery_unit(self) -> str:
        """
        Pick the unit of the site battery's level.

        Returns:
            "V" when the site battery is known only by its voltage, otherwise "%".

        """
        battery = source_of_kind(self._get_entry(), BATTERY)
        data = {} if battery is None else battery.data.get("battery") or {}
        return "V" if data.get("voltage_entity") and not data.get("soc_entity") else "%"

    def _stored_id(self) -> str | None:
        return self._get_reconfigure_subentry().subentry_id if self._reconfiguring else None

    async def async_step_battery(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """
        Ask for the battery sensors and limits.

        Returns:
            The form, or the confirm step.

        """
        errors: dict[str, str] = {}
        if user_input is not None:
            try:
                data = build_battery(user_input)
            except SourceInvalid as err:
                errors[err.field] = err.key
            else:
                self._data.update(data)
                return await self.async_step_confirm()
        current = user_input if user_input is not None else battery_current(self._stored)
        return await self._show("battery", battery_schema(current), errors)

    async def async_step_solar(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """
        Ask for the solar power sensors.

        Returns:
            The form, or the confirm step.

        """
        if user_input is not None:
            self._data["solar_entities"] = list(user_input["solar_entities"])
            return await self.async_step_confirm()
        return await self._show("solar", solar_schema(self._stored))

    # --- check screen ------------------------------------------------------------------------------------------------

    async def async_step_confirm_reconfigure(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """
        Save a reconfigured source (the same step as ``confirm``, with its own description).

        Returns:
            The form, or the updated source.

        """
        return await self.async_step_confirm(user_input)

    async def _show_check(self, errors: dict[str, str] | None = None) -> SubentryFlowResult:
        step_id = "confirm_reconfigure" if self._reconfiguring else "confirm"
        flow = self._data.get("flow")
        battery = self._data.get("battery") or {}
        schema = check_schema(
            reverse_flow=None if flow is None else flow.get("sign", 1) == -1,
            reverse_battery_power=battery.get("power_sign", 1) == -1 if battery.get("power_entity") else None,
        )
        return await self._show(step_id, schema, errors)

    def _apply_signs(self, user_input: Mapping[str, Any]) -> None:
        """Take the direction the user chose on the check screen."""
        if (flow := self._data.get("flow")) is not None and "reverse_flow" in user_input:
            self._data["flow"] = {**flow, "sign": -1 if user_input["reverse_flow"] else 1}
        battery = self._data.get("battery")
        if battery and battery.get("power_entity") and "reverse_battery_power" in user_input:
            self._data["battery"] = {**battery, "power_sign": -1 if user_input["reverse_battery_power"] else 1}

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
        if self._reconfiguring:
            return self.async_update_and_abort(
                self._get_entry(), self._get_reconfigure_subentry(), title=name, data=self._data
            )
        return self.async_create_entry(title=name, data=self._data)
