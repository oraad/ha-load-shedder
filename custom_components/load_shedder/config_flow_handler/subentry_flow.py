"""Subentry flows: sources and input groups (tiers and loads have their own modules). Forms show live readings."""

from collections.abc import Mapping
from types import MappingProxyType
from typing import Any

from custom_components.load_shedder.const import (
    DEFAULT_PF_AMPS_FROM_WATTS,
    DEFAULT_SLOW_SENSOR_WARN_S,
    SUBENTRY_INPUT_GROUP,
    SUBENTRY_LOAD,
    SUBENTRY_SOURCE,
    SUBENTRY_TIER,
)
from custom_components.load_shedder.data import nominal_voltage_for_country
from homeassistant.config_entries import (
    SOURCE_RECONFIGURE,
    ConfigEntry,
    ConfigSubentry,
    ConfigSubentryFlow,
    SubentryFlowResult,
)
from homeassistant.const import CONF_NAME
from homeassistant.core import callback
from homeassistant.util.ulid import ulid_now

from .live import (
    NO_VALUE,
    async_update_interval_s,
    default_flow_threshold,
    format_number,
    is_numeric_entity,
    live_text,
    summed_power_text,
)
from .load_flow import LoadSubentryFlow
from .schemas.input_group import input_group_schema
from .schemas.source import (
    MIN_VOLTAGE_RATIO,
    battery_current,
    battery_schema,
    confirm_schema,
    external_current,
    external_schema,
    generator_current,
    generator_schema,
    limits_current,
    limits_schema,
    solar_schema,
    user_schema,
)
from .site import BATTERY, EXTERNAL_KINDS, external_options, source_of_kind
from .tier_flow import TierSubentryFlow
from .validators.source import (
    SourceInvalid,
    build_battery,
    build_external,
    build_generator,
    build_limits,
    validate_group,
)


class SourceSubentryFlow(ConfigSubentryFlow):
    """Add or reconfigure a power source: grid, generator, battery or solar."""

    def __init__(self) -> None:
        """Start with no answers."""
        self._data: dict[str, Any] = {}
        self._stored: Mapping[str, Any] = {}
        self._slow_warned = False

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

    async def _placeholders(self) -> dict[str, str]:
        """
        Describe the readings of everything chosen so far.

        Returns:
            Texts for the form description, by name; a dash where nothing was chosen or readable.

        """
        data = self._data
        flow = data.get("flow") or {}
        evidence = {item["role"]: item for item in data.get("evidence", ())}
        voltage = data.get("voltage") or {}
        battery = data.get("battery") or {}
        interval = None if not flow else await async_update_interval_s(self.hass, flow["entity_id"])
        interval_text = NO_VALUE if interval is None else format_number(interval)
        return {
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

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """
        Ask for the name and kind of a new source.

        Returns:
            The form, the first step of the chosen kind, or an abort when the site already has a battery.

        """
        return await self._basics("user", user_input)

    async def async_step_reconfigure(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """
        Ask for the name of an existing source; its kind cannot change.

        Returns:
            The form, or the first step of the source's kind.

        """
        self._stored = dict(self._get_reconfigure_subentry().data)
        return await self._basics("reconfigure", user_input)

    async def _basics(self, step_id: str, user_input: dict[str, Any] | None) -> SubentryFlowResult:
        errors: dict[str, str] = {}
        if user_input is not None:
            name = str(user_input[CONF_NAME]).strip()
            kind = self._stored["kind"] if self._reconfiguring else user_input["kind"]
            if not name:
                errors[CONF_NAME] = "name_required"
            elif kind == "battery" and not self._reconfiguring and self._battery_exists():
                return self.async_abort(reason="battery_exists")
            else:
                self._data = {"kind": kind, CONF_NAME: name}
                if (group_id := self._live_group_id()) is not None:
                    self._data["group_id"] = group_id
                if kind in EXTERNAL_KINDS:
                    return await self.async_step_external()
                return await (self.async_step_battery() if kind == "battery" else self.async_step_solar())
        name = (user_input or self._stored).get(CONF_NAME)
        kind = (user_input or {}).get("kind")
        return self.async_show_form(
            step_id=step_id,
            data_schema=user_schema(name, kind, with_kind=not self._reconfiguring),
            errors=errors,
        )

    def _live_group_id(self) -> str | None:
        """
        Find the stored group of the source, if that group still exists and lists it.

        Returns:
            The group id, or None.

        """
        if not self._reconfiguring:
            return None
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
                if await self._is_slow_sensor(data):
                    errors["base"] = "slow_sensor"
                else:
                    self._data.update(data)
                    return await (
                        self.async_step_generator() if self._kind == "generator" else self.async_step_confirm()
                    )
        current = user_input if user_input is not None else limits_current(self._stored)
        return await self._show("limits", limits_schema(current, nominal_v=nominal), errors)

    async def _is_slow_sensor(self, limits: Mapping[str, Any]) -> bool:
        """
        Tell whether the flow sensor is too slow for a strict cap, once per flow.

        Returns:
            True the first time the sensor updates slower than the site's warning limit.

        """
        cap = limits.get("cap")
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

    async def async_step_confirm_reconfigure(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """
        Save a reconfigured source (the same step as ``confirm``, with its own description).

        Returns:
            The form, or the updated source.

        """
        return await self.async_step_confirm(user_input)

    async def async_step_confirm(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """
        Show the live readings of everything chosen, then save.

        Returns:
            The form, or the created or updated source.

        """
        if user_input is None:
            step_id = "confirm_reconfigure" if self._reconfiguring else "confirm"
            return await self._show(step_id, confirm_schema())
        name = self._data[CONF_NAME]
        if self._reconfiguring:
            return self.async_update_and_abort(
                self._get_entry(), self._get_reconfigure_subentry(), title=name, data=self._data
            )
        return self.async_create_entry(title=name, data=self._data)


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
