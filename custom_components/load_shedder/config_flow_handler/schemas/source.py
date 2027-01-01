"""Schemas of the source subentry flow. ``current`` is form-shaped: sections as nested dicts."""

from collections.abc import Mapping, Sequence
from typing import Any

import probatio

from custom_components.load_shedder.config_flow_handler.validators.limits import SOURCE_LIMITS, band_limit
from custom_components.load_shedder.config_flow_handler.validators.source import (
    GENERATOR_TIMING_DEFAULTS_S,
    STATUS_VALUES,
)
from custom_components.load_shedder.const import (
    DEFAULT_CAP_PROFILE,
    DEFAULT_CAP_TARGET_PCT,
    DEFAULT_EVIDENCE_MAX_AGE_S,
    DEFAULT_MIN_VOLTAGE_PCT,
    DEFAULT_PF_AMPS_FROM_WATTS,
)
from custom_components.load_shedder.utils.duration import s_to_duration
from homeassistant.const import CONF_NAME
from homeassistant.data_entry_flow import section
from homeassistant.helpers import selector

from .fields import choice, defaulted, duration, entity, input_sensor, number_of, state_map, suggested
from .input_group import GROUP_MODES

SENSORS = "sensors"
SENSOR_DOMAINS = ["sensor", "binary_sensor", "select"]
SIGNS = ("normal", "inverted")
PROFILES = ("strict", "tolerant")
OUTPUT_MODES = ("hold", "pulse")
STATUS_DOMAINS = ["sensor", "select", "binary_sensor"]
OUTPUT_DOMAINS = ["switch", "input_boolean", "button", "input_button", "script"]


def _section(fields: dict[Any, Any], *, collapsed: bool = False) -> section:
    return section(probatio.Schema(fields), {"collapsed": collapsed})


def _max_age(current: Mapping[str, Any]) -> tuple[probatio.Optional, selector.NumberSelector]:
    return defaulted("max_age_s", current.get("max_age_s"), DEFAULT_EVIDENCE_MAX_AGE_S), number_of(
        SOURCE_LIMITS["flow.max_age_s"]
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
        suggested("stop_soc_above", stop.get("stop_soc_above")): number_of(band_limit(battery_unit)),
        suggested("stop_load_below_w", stop.get("stop_load_below_w")): number_of(
            SOURCE_LIMITS["generator.stop_load_below_w"]
        ),
    }
    if other_sources:
        stop_fields[suggested("stop_when_source_available", stop.get("stop_when_source_available"))] = (
            selector.SelectSelector(
                selector.SelectSelectorConfig(options=other_sources, mode=selector.SelectSelectorMode.DROPDOWN)
            )
        )
    timing_fields = dict(_timing(key, timings, GENERATOR_TIMING_DEFAULTS_S.get(key)) for key in TIMING_KEYS)
    warmup_marker, warmup_selector = _timing("warmup_s", starting, GENERATOR_TIMING_DEFAULTS_S["warmup_s"])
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
                    suggested("start_soc_below", start.get("start_soc_below")): number_of(band_limit(battery_unit)),
                    suggested("start_load_above_w", start.get("start_load_above_w")): number_of(
                        SOURCE_LIMITS["generator.start_load_above_w"]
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
                    suggested("quiet_start_soc_below", quiet.get("quiet_start_soc_below")): number_of(
                        band_limit(battery_unit)
                    ),
                    suggested("quiet_start_load_above_w", quiet.get("quiet_start_load_above_w")): number_of(
                        SOURCE_LIMITS["generator.quiet_start_load_above_w"]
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
        fields[suggested("breaker_a", current.get("breaker_a"))] = number_of(SOURCE_LIMITS["cap.max_current_a"])
    if kind in ("grid", "generator") and shared_options:
        fields[suggested("shared_with", current.get("shared_with"))] = selector.SelectSelector(
            selector.SelectSelectorConfig(options=list(shared_options), mode=selector.SelectSelectorMode.DROPDOWN)
        )
    if kind == "generator":
        fields[probatio.Optional("can_start", default=bool(current.get("can_start", False)))] = (
            selector.BooleanSelector()
        )
    return probatio.Schema(fields)


def edit_sensors_schema(kind: str, current: Mapping[str, Any]) -> probatio.Schema:
    """
    Build the Edit page that changes a source's name and sensors.

    ``kind`` is the source's kind and ``current`` holds ``name`` and ``sensors``.

    Returns:
        The schema; the sensors may be left empty so an error can say what is missing.

    """
    name = current.get(CONF_NAME)
    domains = ["sensor"] if kind == "solar" else SENSOR_DOMAINS
    return probatio.Schema(
        {
            probatio.Required(
                CONF_NAME, description={"suggested_value": name} if name else None
            ): selector.TextSelector(),
            suggested(SENSORS, current.get(SENSORS) or None): entity(domains, multiple=True),
        }
    )


def cap_schema(current: Mapping[str, Any]) -> probatio.Schema:
    """
    Build the Edit page of the breaker limit: the limit, how close to it to stay, and what happens above it.

    Returns:
        The flat schema of the stored cap.

    """
    return probatio.Schema(
        {
            suggested("max_current_a", current.get("max_current_a")): number_of(SOURCE_LIMITS["cap.max_current_a"]),
            suggested("max_power_w", current.get("max_power_w")): number_of(SOURCE_LIMITS["cap.max_power_w"]),
            defaulted("target_pct", current.get("target_pct"), DEFAULT_CAP_TARGET_PCT): number_of(
                SOURCE_LIMITS["cap.target_pct"], selector.NumberSelectorMode.SLIDER
            ),
            defaulted("profile", current.get("profile"), DEFAULT_CAP_PROFILE): choice(list(PROFILES), "cap_profile"),
            suggested("tolerant_over_pct", current.get("tolerant_over_pct")): number_of(
                SOURCE_LIMITS["cap.tolerant_over_pct"]
            ),
            suggested("tolerant_duration_s", current.get("tolerant_duration_s")): number_of(
                SOURCE_LIMITS["cap.tolerant_duration_s"]
            ),
            probatio.Optional(
                "inverter_enforced", default=bool(current.get("inverter_enforced", False))
            ): selector.BooleanSelector(),
            suggested("inverter_limit_entity", current.get("inverter_limit_entity")): entity(["number", "sensor"]),
        }
    )


def advanced_schema(kind: str, current: Mapping[str, Any], *, line_numeric: bool, nominal_v: float) -> probatio.Schema:
    """
    Build the Edit page of the fine settings, with a section only for each sensor role the source has.

    ``current`` is the source's stored data; ``line_numeric`` says whether its line-live sensor is compared with a
    threshold. A grid or generator always gets the hint and voltage sections; a battery gets a flat form.

    Returns:
        The schema.

    """
    if kind == "battery":
        battery = battery_current(current)
        return probatio.Schema(
            {
                defaulted("power_sign", battery.get("power_sign"), "normal"): choice(list(SIGNS), "sign"),
                suggested("capacity_kwh", battery.get("capacity_kwh")): number_of(
                    SOURCE_LIMITS["battery.capacity_kwh"]
                ),
                suggested("inverter_limit_w", battery.get("inverter_limit_w")): number_of(
                    SOURCE_LIMITS["battery.inverter_limit_w"]
                ),
                suggested("inverter_limit_entity", battery.get("inverter_limit_entity")): entity("sensor", "power"),
                suggested("inverter_output_entity", battery.get("inverter_output_entity")): entity("sensor", "power"),
            }
        )
    values = advanced_current(current, line_numeric=line_numeric, nominal_v=nominal_v)
    sections: dict[Any, Any] = {}
    if flow := values.get("flow"):
        sections[probatio.Required("flow")] = _section(
            {
                suggested("threshold", flow.get("threshold")): number_of(SOURCE_LIMITS["flow.threshold"]),
                defaulted("sign", flow["sign"], "normal"): choice(list(SIGNS), "sign"),
                _max_age(flow)[0]: _max_age(flow)[1],
            }
        )
    if line := values.get("line_live"):
        threshold = (
            {suggested("threshold", line.get("threshold")): number_of(SOURCE_LIMITS["evidence:line_live.threshold"])}
            if line_numeric
            else {
                defaulted("on_states", line["on_states"], ["on"]): selector.TextSelector(
                    selector.TextSelectorConfig(multiple=True)
                )
            }
        )
        sections[probatio.Required("line_live")] = _section({**threshold, _max_age(line)[0]: _max_age(line)[1]})
    sections[probatio.Required("hint")] = _section(
        {suggested("entity_id", values["hint"].get("entity_id")): entity(STATUS_DOMAINS)}, collapsed=True
    )
    voltage = values["voltage"]
    sections[probatio.Required("voltage")] = _section(
        {
            defaulted("nominal_v", voltage["nominal_v"], nominal_v): number_of(SOURCE_LIMITS["voltage.nominal_v"]),
            defaulted("min_v", voltage["min_v"], voltage["min_v"]): number_of(SOURCE_LIMITS["voltage.min_v"]),
            defaulted("pf_estimate", voltage["pf_estimate"], DEFAULT_PF_AMPS_FROM_WATTS): number_of(
                SOURCE_LIMITS["voltage.pf_estimate"]
            ),
        },
        collapsed=True,
    )
    return probatio.Schema(sections)


def edit_states_schema(
    states: Mapping[str, Sequence[str]], current: Mapping[str, Mapping[str, str]]
) -> probatio.Schema:
    """
    Build the Edit page that says what each state of the status and hint sensors means.

    ``states`` lists the states by section name ("status", "hint"); a section without states is left out.

    Returns:
        The schema; one dropdown of the four values per state, pre-selected from ``current``.

    """
    return probatio.Schema(
        {
            probatio.Required(role): _section(
                {
                    suggested(state, (current.get(role) or {}).get(state)): choice(list(STATUS_VALUES), "status_value")
                    for state in names
                }
            )
            for role, names in states.items()
            if names
        }
    )


def edit_shared_schema(
    group_options: Sequence[selector.SelectOptionDict],
    member_options: Sequence[selector.SelectOptionDict],
    current: Mapping[str, Any],
) -> probatio.Schema:
    """
    Build the Edit page of the shared inverter input.

    ``group_options`` are none, the site's groups and the sources that could form a new group; ``member_options`` are
    the sources a preferred one can be chosen from.

    Returns:
        The schema: the group, the input sensor for a new group, and the mode and preferred source of a group.

    """
    return probatio.Schema(
        {
            probatio.Optional("group", default=current.get("group", "none")): selector.SelectSelector(
                selector.SelectSelectorConfig(
                    options=list(group_options),
                    mode=selector.SelectSelectorMode.DROPDOWN,
                    translation_key="shared_group",
                )
            ),
            suggested("input_entity", current.get("input_entity")): input_sensor(),
            defaulted("mode", current.get("mode"), "manual"): choice(list(GROUP_MODES), "group_mode"),
            suggested("preferred", current.get("preferred")): selector.SelectSelector(
                selector.SelectSelectorConfig(options=list(member_options), mode=selector.SelectSelectorMode.DROPDOWN)
            ),
        }
    )


def shared_input_schema(current: Mapping[str, Any]) -> probatio.Schema:
    """
    Build the form that asks which sensor tells whether the shared inverter input is live.

    Returns:
        The schema: one voltage or presence sensor, which may be left empty so an error can say it is needed.

    """
    return probatio.Schema({suggested("entity_id", current.get("entity_id")): input_sensor()})


def position_map_schema(
    states: Sequence[str], members: Sequence[selector.SelectOptionDict], chosen: Mapping[str, str]
) -> probatio.Schema:
    """
    Build the form that says which source is connected in each state of the position sensor.

    Returns:
        The schema; one optional dropdown of the members per state, pre-selected from ``chosen``.

    """
    return probatio.Schema(
        {
            probatio.Optional(state, description={"suggested_value": chosen.get(state)} if state in chosen else None): (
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


def cap_current(cap: Mapping[str, Any] | None) -> dict[str, Any]:
    """
    Turn the stored breaker cap into the values of the Breaker limit form.

    Returns:
        The form values; empty when no cap is stored.

    """
    return dict(cap or {})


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


def advanced_current(data: Mapping[str, Any], *, line_numeric: bool, nominal_v: float) -> dict[str, Any]:
    """
    Turn a stored grid or generator into the values of the Advanced form, by section, as the page shows them.

    ``line_numeric`` says whether the line-live sensor is compared with a threshold; ``nominal_v`` is the site default.

    Returns:
        The form values: ``flow`` (when stored), ``line_live`` (for the first such item), ``hint`` and ``voltage``.

    """
    values: dict[str, Any] = {}
    if flow := data.get("flow"):
        values["flow"] = {
            **_picked(flow, ("threshold",)),
            "sign": _sign_name(flow.get("sign", 1)),
            "max_age_s": flow.get("max_age_s", DEFAULT_EVIDENCE_MAX_AGE_S),
        }
    evidence: dict[str, Any] = {}
    for item in data.get("evidence", ()):
        evidence.setdefault(item["role"], item)
    if line := evidence.get("line_live"):
        shown = _picked(line, ("threshold",)) if line_numeric else {"on_states": list(line.get("on_states") or ["on"])}
        values["line_live"] = {**shown, "max_age_s": line.get("max_age_s", DEFAULT_EVIDENCE_MAX_AGE_S)}
    values["hint"] = _picked(evidence.get("hint") or {}, ("entity_id",))
    voltage = data.get("voltage") or {}
    nominal = voltage.get("nominal_v", nominal_v)
    values["voltage"] = {
        "nominal_v": nominal,
        "min_v": voltage.get("min_v", round(nominal * DEFAULT_MIN_VOLTAGE_PCT / 100, 1)),
        "pf_estimate": voltage.get("pf_estimate", DEFAULT_PF_AMPS_FROM_WATTS),
    }
    return values
