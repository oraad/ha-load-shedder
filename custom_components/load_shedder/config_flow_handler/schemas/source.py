"""Schemas of the source subentry flow. ``current`` is form-shaped: sections as nested dicts."""

from collections.abc import Mapping, Sequence
from typing import Any

import probatio

from custom_components.load_shedder.config_flow_handler.validators.source import STATUS_VALUES
from custom_components.load_shedder.const import (
    DEFAULT_CAP_PROFILE,
    DEFAULT_CAP_TARGET_PCT,
    DEFAULT_EVIDENCE_MAX_AGE_S,
    DEFAULT_GENERATOR_COOLDOWN_S,
    DEFAULT_GENERATOR_FAIL_START_S,
    DEFAULT_GENERATOR_FAIL_STOP_S,
    DEFAULT_GENERATOR_MIN_RUN_S,
    DEFAULT_GENERATOR_REST_S,
    DEFAULT_GENERATOR_WARMUP_S,
    DEFAULT_PF_AMPS_FROM_WATTS,
)
from custom_components.load_shedder.utils.duration import s_to_duration
from homeassistant.const import CONF_NAME
from homeassistant.data_entry_flow import section
from homeassistant.helpers import selector

from .fields import choice, defaulted, duration, entity, number, state_map, suggested

SENSORS = "sensors"
SENSOR_DOMAINS = ["sensor", "binary_sensor", "select"]
SOURCE_KINDS = ("grid", "generator", "battery", "solar")
SIGNS = ("normal", "inverted")
PROFILES = ("strict", "tolerant")
OUTPUT_MODES = ("hold", "pulse")
STATUS_DOMAINS = ["sensor", "select", "binary_sensor"]
OUTPUT_DOMAINS = ["switch", "input_boolean", "button", "input_button", "script"]
MIN_VOLTAGE_RATIO = 0.85


def _section(fields: dict[Any, Any], *, collapsed: bool = False) -> section:
    return section(probatio.Schema(fields), {"collapsed": collapsed})


def _max_age(current: Mapping[str, Any]) -> tuple[probatio.Optional, selector.NumberSelector]:
    return defaulted("max_age_s", current.get("max_age_s"), DEFAULT_EVIDENCE_MAX_AGE_S), number(1, 86400, "s")


def user_schema(name: str | None, kind: str | None = None, *, with_kind: bool = True) -> probatio.Schema:
    """
    Build the first form: the source's name and, for a new source, its kind.

    Returns:
        The schema.

    """
    fields: dict[Any, Any] = {
        probatio.Required(CONF_NAME, description={"suggested_value": name} if name else None): selector.TextSelector()
    }
    if with_kind:
        fields[probatio.Required("kind", description={"suggested_value": kind} if kind else None)] = choice(
            list(SOURCE_KINDS), "source_kind"
        )
    return probatio.Schema(fields)


def external_schema(current: Mapping[str, Any]) -> probatio.Schema:
    """
    Build the evidence form of a grid or generator.

    Returns:
        The schema with the flow, line-live, status and hint sections.

    """
    flow = current.get("flow") or {}
    line = current.get("line_live") or {}
    status = current.get("status") or {}
    hint = current.get("hint") or {}
    flow_age, flow_age_selector = _max_age(flow)
    line_age, line_age_selector = _max_age(line)
    status_age, status_age_selector = _max_age(status)
    return probatio.Schema(
        {
            probatio.Required("flow"): _section(
                {
                    suggested("entity_id", flow.get("entity_id")): entity("sensor", ["power", "current"]),
                    suggested("threshold", flow.get("threshold")): number(0, 1000000, step="any"),
                    defaulted("sign", flow.get("sign"), "normal"): choice(list(SIGNS), "sign"),
                    flow_age: flow_age_selector,
                }
            ),
            probatio.Required("line_live"): _section(
                {
                    suggested("entity_id", line.get("entity_id")): entity(["sensor", "binary_sensor"]),
                    suggested("threshold", line.get("threshold")): number(0, 1000000, step="any"),
                    defaulted("on_states", line.get("on_states"), ["on"]): selector.TextSelector(
                        selector.TextSelectorConfig(multiple=True)
                    ),
                    line_age: line_age_selector,
                }
            ),
            probatio.Required("status"): _section(
                {
                    suggested("entity_id", status.get("entity_id")): entity(STATUS_DOMAINS),
                    suggested("state_map", status.get("state_map")): state_map(),
                    status_age: status_age_selector,
                }
            ),
            probatio.Required("hint"): _section(
                {
                    suggested("entity_id", hint.get("entity_id")): entity(STATUS_DOMAINS),
                    suggested("state_map", hint.get("state_map")): state_map(),
                },
                collapsed=True,
            ),
        }
    )


def limits_schema(current: Mapping[str, Any], *, nominal_v: float) -> probatio.Schema:
    """
    Build the limits form: the breaker cap and how amps become watts.

    Returns:
        The schema with the cap and voltage sections.

    """
    cap = current.get("cap") or {}
    voltage = current.get("voltage") or {}
    nominal = voltage.get("nominal_v", nominal_v)
    return probatio.Schema(
        {
            probatio.Required("cap"): _section(
                {
                    probatio.Optional("enabled", default=bool(cap.get("enabled", False))): selector.BooleanSelector(),
                    suggested("max_current_a", cap.get("max_current_a")): number(0.1, 10000, "A", step="any"),
                    suggested("max_power_w", cap.get("max_power_w")): number(1, 10000000, "W", step="any"),
                    defaulted("target_pct", cap.get("target_pct"), DEFAULT_CAP_TARGET_PCT): number(
                        1, 100, "%", mode=selector.NumberSelectorMode.SLIDER
                    ),
                    defaulted("profile", cap.get("profile"), DEFAULT_CAP_PROFILE): choice(
                        list(PROFILES), "cap_profile"
                    ),
                    suggested("tolerant_over_pct", cap.get("tolerant_over_pct")): number(1, 100, "%", step="any"),
                    suggested("tolerant_duration_s", cap.get("tolerant_duration_s")): number(1, 86400, "s", step="any"),
                    probatio.Optional(
                        "inverter_enforced", default=bool(cap.get("inverter_enforced", False))
                    ): selector.BooleanSelector(),
                    suggested("inverter_limit_entity", cap.get("inverter_limit_entity")): entity(["number", "sensor"]),
                }
            ),
            probatio.Required("voltage"): _section(
                {
                    suggested("current_entity", voltage.get("current_entity")): entity("sensor", "current"),
                    suggested("voltage_entity", voltage.get("voltage_entity")): entity("sensor", "voltage"),
                    defaulted("nominal_v", voltage.get("nominal_v"), nominal_v): number(50, 500, "V", step="any"),
                    defaulted("min_v", voltage.get("min_v"), round(nominal * MIN_VOLTAGE_RATIO, 1)): number(
                        10, 500, "V", step="any"
                    ),
                    defaulted("pf_estimate", voltage.get("pf_estimate"), DEFAULT_PF_AMPS_FROM_WATTS): number(
                        0.1, 1, step=0.01
                    ),
                },
                collapsed=True,
            ),
        }
    )


def _timing(key: str, current: Mapping[str, Any], default_s: float | None) -> tuple[probatio.Optional, Any]:
    value = current.get(key)
    if default_s is None:
        return suggested(key, value), duration()
    return defaulted(key, value, s_to_duration(default_s)), duration()


def generator_schema(
    current: Mapping[str, Any], *, other_sources: list[selector.SelectOptionDict], battery_unit: str = "%"
) -> probatio.Schema:
    """
    Build the generator form: output, start and stop conditions, quiet hours and timings.

    Returns:
        The schema.

    """
    output = current.get("output") or {}
    starting = current.get("starting") or {}
    start = current.get("start_conditions") or {}
    stop = current.get("stop_conditions") or {}
    quiet = current.get("quiet_hours") or {}
    timings = current.get("timings") or {}
    stop_fields: dict[Any, Any] = {
        suggested("stop_soc_above", stop.get("stop_soc_above")): number(0, 100, battery_unit, step="any"),
        suggested("stop_load_below_w", stop.get("stop_load_below_w")): number(0, 10000000, "W", step="any"),
    }
    if other_sources:
        stop_fields[suggested("stop_when_source_available", stop.get("stop_when_source_available"))] = (
            selector.SelectSelector(
                selector.SelectSelectorConfig(options=other_sources, mode=selector.SelectSelectorMode.DROPDOWN)
            )
        )
    timing_defaults = {
        "min_run_s": DEFAULT_GENERATOR_MIN_RUN_S,
        "max_run_s": None,
        "cooldown_s": DEFAULT_GENERATOR_COOLDOWN_S,
        "rest_s": DEFAULT_GENERATOR_REST_S,
        "fail_start_s": DEFAULT_GENERATOR_FAIL_START_S,
        "fail_stop_s": DEFAULT_GENERATOR_FAIL_STOP_S,
    }
    timing_fields = dict(_timing(key, timings, default) for key, default in timing_defaults.items())
    warmup_marker, warmup_selector = _timing("warmup_s", starting, DEFAULT_GENERATOR_WARMUP_S)
    return probatio.Schema(
        {
            probatio.Required("output"): _section(
                {
                    suggested("output_entity", output.get("output_entity")): entity(OUTPUT_DOMAINS),
                    defaulted("output_mode", output.get("output_mode"), "hold"): choice(
                        list(OUTPUT_MODES), "output_mode"
                    ),
                }
            ),
            probatio.Required("starting"): _section(
                {
                    suggested("entity_id", starting.get("entity_id")): entity(STATUS_DOMAINS),
                    suggested("state_map", starting.get("state_map")): state_map(),
                    warmup_marker: warmup_selector,
                }
            ),
            probatio.Required("start_conditions"): _section(
                {
                    suggested("start_soc_below", start.get("start_soc_below")): number(
                        0, 100, battery_unit, step="any"
                    ),
                    suggested("start_load_above_w", start.get("start_load_above_w")): number(
                        0, 10000000, "W", step="any"
                    ),
                    suggested("start_permission_entity", start.get("start_permission_entity")): entity(
                        ["binary_sensor", "input_boolean", "switch"]
                    ),
                },
                collapsed=True,
            ),
            probatio.Required("stop_conditions"): _section(stop_fields, collapsed=True),
            probatio.Required("quiet_hours"): _section(
                {
                    suggested("quiet_start", quiet.get("quiet_start")): selector.TimeSelector(),
                    suggested("quiet_end", quiet.get("quiet_end")): selector.TimeSelector(),
                    suggested("quiet_start_soc_below", quiet.get("quiet_start_soc_below")): number(
                        0, 100, battery_unit, step="any"
                    ),
                    suggested("quiet_start_load_above_w", quiet.get("quiet_start_load_above_w")): number(
                        0, 10000000, "W", step="any"
                    ),
                },
                collapsed=True,
            ),
            probatio.Required("timings"): _section(timing_fields, collapsed=True),
            probatio.Optional(
                "household_may_start", default=bool(current.get("household_may_start", False))
            ): selector.BooleanSelector(),
        }
    )


def battery_schema(current: Mapping[str, Any]) -> probatio.Schema:
    """
    Build the battery form.

    Returns:
        The schema; a flat form of sensors, the power sign, the capacity and the inverter limits.

    """
    return probatio.Schema(
        {
            suggested("soc_entity", current.get("soc_entity")): entity("sensor", "battery"),
            suggested("voltage_entity", current.get("voltage_entity")): entity("sensor", "voltage"),
            suggested("power_entity", current.get("power_entity")): entity("sensor", "power"),
            defaulted("power_sign", current.get("power_sign"), "normal"): choice(list(SIGNS), "sign"),
            suggested("capacity_kwh", current.get("capacity_kwh")): number(0.1, 100000, "kWh", step="any"),
            suggested("capacity_entity", current.get("capacity_entity")): entity("sensor"),
            suggested("inverter_limit_w", current.get("inverter_limit_w")): number(1, 10000000, "W", step="any"),
            suggested("inverter_output_entity", current.get("inverter_output_entity")): entity("sensor", "power"),
        }
    )


def solar_schema(current: Mapping[str, Any]) -> probatio.Schema:
    """
    Build the solar form.

    Returns:
        The schema; one or more power sensors.

    """
    entities = current.get("solar_entities")
    marker = probatio.Required("solar_entities", description={"suggested_value": entities} if entities else None)
    return probatio.Schema({marker: entity("sensor", "power", multiple=True)})


def add_schema(
    kind: str, current: Mapping[str, Any], *, shared_options: Sequence[selector.SelectOptionDict] = ()
) -> probatio.Schema:
    """
    Build the one form that adds a source: name, sensors and, for grid and generator, the breaker size.

    ``shared_options`` are the site's other grid and generator sources; with any, the form asks whether the new source
    shares an inverter input with one of them.

    Returns:
        The schema; a generator also asks whether Load Shedder may start it.

    """
    name = current.get(CONF_NAME)
    fields: dict[Any, Any] = {
        probatio.Required(CONF_NAME, description={"suggested_value": name} if name else None): selector.TextSelector(),
        suggested(SENSORS, current.get(SENSORS) or None): entity(SENSOR_DOMAINS, multiple=True),
    }
    if kind in ("grid", "generator"):
        fields[suggested("breaker_a", current.get("breaker_a"))] = number(0.1, 10000, "A", step="any")
    if kind in ("grid", "generator") and shared_options:
        fields[suggested("shared_with", current.get("shared_with"))] = selector.SelectSelector(
            selector.SelectSelectorConfig(options=list(shared_options), mode=selector.SelectSelectorMode.DROPDOWN)
        )
    if kind == "generator":
        fields[probatio.Optional("can_start", default=bool(current.get("can_start", False)))] = (
            selector.BooleanSelector()
        )
    return probatio.Schema(fields)


def shared_input_schema(current: Mapping[str, Any]) -> probatio.Schema:
    """
    Build the form that asks which sensor tells whether the shared inverter input is live.

    Returns:
        The schema: one voltage or presence sensor, which may be left empty so an error can say it is needed.

    """
    return probatio.Schema({suggested("entity_id", current.get("entity_id")): entity(["sensor", "binary_sensor"])})


def position_map_schema(
    states: Sequence[str], members: Sequence[selector.SelectOptionDict], chosen: Mapping[str, str]
) -> probatio.Schema:
    """
    Build the form that says which source is connected in each state of the position sensor.

    Returns:
        The schema; one dropdown of the two members per state, pre-selected from ``chosen``.

    """
    return probatio.Schema(
        {
            probatio.Required(state, description={"suggested_value": chosen.get(state)} if state in chosen else None): (
                selector.SelectSelector(
                    selector.SelectSelectorConfig(options=list(members), mode=selector.SelectSelectorMode.DROPDOWN)
                )
            )
            for state in states
        }
    )


def generator_control_schema(current: Mapping[str, Any]) -> probatio.Schema:
    """
    Build the form that asks how Load Shedder starts the generator.

    Returns:
        The schema: the start output and whether the household may start it.

    """
    output = current.get("output_entity")
    marker = probatio.Required("output_entity", description={"suggested_value": output} if output else None)
    return probatio.Schema(
        {
            marker: entity(OUTPUT_DOMAINS),
            probatio.Optional(
                "household_may_start", default=bool(current.get("household_may_start", False))
            ): selector.BooleanSelector(),
        }
    )


def states_schema(states: Sequence[str]) -> probatio.Schema:
    """
    Build the form that maps each unrecognised state of a status sensor to what it means.

    Returns:
        The schema; one dropdown per state.

    """
    return probatio.Schema({probatio.Required(state): choice(list(STATUS_VALUES), "status_value") for state in states})


def check_schema(*, reverse_flow: bool | None = None, reverse_battery_power: bool | None = None) -> probatio.Schema:
    """
    Build the check screen's form: a reverse toggle per direction-sensitive sensor, defaulting to the inferred sign.

    Returns:
        The schema; each toggle appears only when its sensor exists (not None).

    """
    fields: dict[Any, Any] = {}
    if reverse_flow is not None:
        fields[probatio.Optional("reverse_flow", default=reverse_flow)] = selector.BooleanSelector()
    if reverse_battery_power is not None:
        fields[probatio.Optional("reverse_battery_power", default=reverse_battery_power)] = selector.BooleanSelector()
    return probatio.Schema(fields)


START_KEYS = ("start_soc_below", "start_load_above_w", "start_permission_entity")
STOP_KEYS = ("stop_soc_above", "stop_load_below_w", "stop_when_source_available")
QUIET_KEYS = ("quiet_start", "quiet_end", "quiet_start_soc_below", "quiet_start_load_above_w")
TIMING_KEYS = ("min_run_s", "max_run_s", "cooldown_s", "rest_s", "fail_start_s", "fail_stop_s")


def _sign_name(sign: int) -> str:
    return "inverted" if sign == -1 else "normal"


def _picked(data: Mapping[str, Any], keys: tuple[str, ...]) -> dict[str, Any]:
    return {key: data[key] for key in keys if data.get(key) is not None}


def external_current(data: Mapping[str, Any]) -> dict[str, Any]:
    """
    Turn stored evidence back into the shape of the evidence form.

    Returns:
        The form values, by section.

    """
    current: dict[str, Any] = {}
    if flow := data.get("flow"):
        current["flow"] = {**flow, "sign": _sign_name(flow.get("sign", 1))}
    for item in data.get("evidence", ()):
        current[item["role"]] = dict(item)
    return current


def limits_current(data: Mapping[str, Any]) -> dict[str, Any]:
    """
    Turn the stored cap and voltage back into the shape of the limits form.

    Returns:
        The form values, by section.

    """
    current: dict[str, Any] = {}
    if cap := data.get("cap"):
        current["cap"] = {**cap, "enabled": True}
    if voltage := data.get("voltage"):
        current["voltage"] = dict(voltage)
    return current


def generator_current(data: Mapping[str, Any]) -> dict[str, Any]:
    """
    Turn the stored generator settings back into the shape of the generator form (seconds become durations).

    Returns:
        The form values, by section.

    """
    generator = data.get("generator") or {}
    starting = dict(generator.get("starting") or {})
    if generator.get("warmup_s") is not None:
        starting["warmup_s"] = s_to_duration(generator["warmup_s"])
    return {
        "output": _picked(generator, ("output_entity", "output_mode")),
        "starting": starting,
        "start_conditions": _picked(generator, START_KEYS),
        "stop_conditions": _picked(generator, STOP_KEYS),
        "quiet_hours": _picked(generator, QUIET_KEYS),
        "timings": {key: s_to_duration(generator[key]) for key in TIMING_KEYS if generator.get(key) is not None},
        "household_may_start": generator.get("household_may_start", False),
    }


def battery_current(data: Mapping[str, Any]) -> dict[str, Any]:
    """
    Turn the stored battery back into the shape of the battery form.

    Returns:
        The form values.

    """
    battery = dict(data.get("battery") or {})
    if "power_sign" in battery:
        battery["power_sign"] = _sign_name(battery["power_sign"])
    return battery
