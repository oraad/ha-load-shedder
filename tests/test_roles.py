"""Role inference: a list of chosen sensors in, the stored source data out."""

from typing import Any

import pytest

from custom_components.load_shedder.config_flow_handler.live import SensorInfo
from custom_components.load_shedder.config_flow_handler.validators.roles import (
    classify,
    entities_of,
    infer_battery,
    infer_external,
    infer_solar,
    match_states,
    source_words,
    split_shared,
)
from custom_components.load_shedder.config_flow_handler.validators.source import SourceInvalid

P, P2, C, V, B, E, SOC = (
    "sensor.power",
    "sensor.power2",
    "sensor.current",
    "sensor.voltage",
    "binary_sensor.live",
    "sensor.status",
    "sensor.soc",
)


def info(
    entity_id: str,
    *,
    device_class: str | None = None,
    unit: str | None = None,
    numeric: bool = True,
    options: tuple[str, ...] = (),
) -> SensorInfo:
    return SensorInfo(entity_id, entity_id.partition(".")[0], device_class, unit, numeric, options, entity_id)


def power(entity_id: str = P) -> SensorInfo:
    return info(entity_id, device_class="power", unit="W")


def current(entity_id: str = C) -> SensorInfo:
    return info(entity_id, device_class="current", unit="A")


def voltage(entity_id: str = V) -> SensorInfo:
    return info(entity_id, device_class="voltage", unit="V")


def binary(entity_id: str = B) -> SensorInfo:
    return info(entity_id, numeric=False)


def status(*options: str) -> SensorInfo:
    return info(E, numeric=False, options=options or ("connected", "off"))


def external(*infos: SensorInfo, **kwargs: Any) -> dict[str, Any]:
    return infer_external(infos, nominal_v=230, signs=kwargs.pop("signs", {}), **kwargs).data


@pytest.mark.parametrize(
    ("sensor", "expected"),
    [
        (info("sensor.a", device_class="power", unit="kW"), "power"),
        (info("sensor.a", unit="A"), "current"),
        (info("sensor.a", unit="mV"), "voltage"),
        (info("binary_sensor.a", numeric=False), "binary"),
        (info("select.a", numeric=False, options=("x", "y")), "enum"),
        (info("sensor.a", numeric=False, options=("x", "y")), "enum"),
        (info("sensor.a", device_class="battery", unit="%"), "percent"),
        (info("sensor.a", device_class="energy", unit="kWh"), "energy"),
        (info("sensor.a"), None),
    ],
)
def test_classify(sensor: SensorInfo, expected: str | None) -> None:
    """A sensor is classified by its domain, unit, device class and options."""
    assert classify(sensor) == expected


def test_grid_power_only() -> None:
    """A single power sensor is the flow evidence."""
    assert external(power()) == {"flow": {"entity_id": P, "role": "flow", "threshold": 50, "sign": 1, "max_age_s": 120}}


def test_flow_sign_from_energy() -> None:
    """The sign found from the energy sensor is stored on the flow."""
    assert external(power(), signs={P: -1})["flow"]["sign"] == -1


def test_current_is_flow_without_power() -> None:
    """A current sensor alone is the flow, with an ampere threshold."""
    flow = external(current())["flow"]
    assert flow["entity_id"] == C
    assert flow["threshold"] == 0.2


def test_current_with_power_goes_to_voltage() -> None:
    """With a power sensor, the current sensor only feeds the amps estimate."""
    data = external(power(), current())
    assert data["flow"]["entity_id"] == P
    assert data["voltage"] == {"current_entity": C, "nominal_v": 230, "min_v": 195.5, "pf_estimate": 0.85}


def test_voltage_is_line_live_and_voltage() -> None:
    """A voltage sensor shows the line is live and gives the live voltage."""
    data = external(voltage())
    assert data["evidence"] == [{"entity_id": V, "role": "line_live", "threshold": 115.0, "max_age_s": 120}]
    assert data["voltage"]["voltage_entity"] == V


def test_binary_wins_line_live_over_voltage() -> None:
    """A binary sensor takes line-live; the voltage sensor only gives the voltage."""
    data = external(voltage(), binary())
    assert data["evidence"] == [{"entity_id": B, "role": "line_live", "max_age_s": 120, "on_states": ["on"]}]
    assert data["voltage"]["voltage_entity"] == V


def test_status_enum_identity_needs_no_map() -> None:
    """States that are already status words need no state map."""
    result = infer_external([status()], nominal_v=230, signs={})
    assert result.data["evidence"] == [{"entity_id": E, "role": "status", "max_age_s": 120}]
    assert result.unmatched_states == ()


def test_status_unmatched_states_reported() -> None:
    """States that cannot be matched are reported for the user to map."""
    result = infer_external([status("Gen", "Util", "Off")], nominal_v=230, signs={})
    assert result.unmatched_states == ("Gen", "Util")


def test_status_case_variant_gets_a_map() -> None:
    """The engine compares raw states, so "Off" needs a map entry."""
    result = infer_external([status("Gen", "Util", "Off")], nominal_v=230, signs={})
    assert result.data["evidence"][0]["state_map"] == {"Off": "off"}


def test_match_states_identity_left_out() -> None:
    """A state that is exactly a status value needs no map entry."""
    assert match_states(["connected", "running", "starting", "off"]) == ({}, ())


def test_match_states_case_variant_of_identity_is_mapped() -> None:
    """A state equal to a status only after normalising must be mapped."""
    assert match_states(["Off", "Running"]) == ({"Off": "off", "Running": "running"}, ())


def test_match_states_words() -> None:
    """Common words map to statuses, with spaces and underscores read as dashes."""
    mapping, unmatched = match_states(["On Grid", "on_grid", "ON", "Stopped", "Warm-up"])
    assert mapping == {
        "On Grid": "connected",
        "on_grid": "connected",
        "ON": "running",
        "Stopped": "off",
        "Warm-up": "starting",
    }
    assert unmatched == ()


def test_match_states_arabic_french() -> None:
    """Arabic and French words are recognised."""
    assert match_states(["متصل", "Arrêt"]) == ({"متصل": "connected", "Arrêt": "off"}, ())


def test_match_states_unmatched_in_order() -> None:
    """States nothing matches are returned in input order."""
    mapping, unmatched = match_states(["Zed", "off", "Abc", "idle"])
    assert mapping == {"idle": "off"}
    assert unmatched == ("Zed", "Abc")


def test_source_words_per_kind() -> None:
    """Each kind names its words, lower-cased."""
    assert {"grid", "mains", "شبكة", "edl"} <= source_words("grid")
    assert {"generator", "gen", "genset", "مولد"} <= source_words("generator")
    assert source_words("battery") == frozenset()


def test_two_power_sensors_role_taken() -> None:
    """A second power sensor names itself as the sensor with no role left."""
    with pytest.raises(SourceInvalid) as err:
        external(power(), power(P2))
    assert (err.value.key, err.value.field, err.value.sensor) == ("role_taken", "sensors", P2)


def test_unusable_sensor_named() -> None:
    """A sensor of no known class is named in the error."""
    with pytest.raises(SourceInvalid) as err:
        external(power(), info("sensor.mystery"))
    assert (err.value.key, err.value.sensor) == ("sensor_unusable", "sensor.mystery")


def test_unavailable_sensor_without_unit_is_unusable() -> None:
    """A sensor with no unit, no class and no readable state cannot be given a role."""
    with pytest.raises(SourceInvalid) as err:
        external(info("sensor.dead", numeric=False))
    assert err.value.key == "sensor_unusable"


def _text(state: str | None, device_class: str | None = None) -> SensorInfo:
    return SensorInfo(E, "sensor", device_class, None, False, (), E, state)


def test_text_status_sensor_takes_its_current_state() -> None:
    """A text sensor without a list of states is a status sensor whose current state is matched."""
    result = infer_external([_text("Running")], nominal_v=230, signs={})
    assert result.data["evidence"] == [
        {"entity_id": E, "role": "status", "state_map": {"Running": "running"}, "max_age_s": 120}
    ]
    assert result.unmatched_states == ()


def test_text_status_sensor_unknown_word_is_asked() -> None:
    """A current state no word matches is asked for like any other unmatched state."""
    assert infer_external([_text("Fault 7")], nominal_v=230, signs={}).unmatched_states == ("Fault 7",)


@pytest.mark.parametrize("state", [None, "unknown", "unavailable", "", "12.5", "nan"])
def test_text_status_needs_a_readable_word(state: str | None) -> None:
    """A missing, unreadable or numeric state does not make a status sensor."""
    assert classify(_text(state)) is None


def test_text_with_another_device_class_is_no_status() -> None:
    """A timestamp or date sensor reports text but no status."""
    assert classify(_text("2026-12-26T10:00:00+00:00", "timestamp")) is None


def test_empty_is_evidence_required() -> None:
    """Nothing chosen is an error for a source on its own."""
    with pytest.raises(SourceInvalid) as err:
        external()
    assert (err.value.key, err.value.field) == ("evidence_required", "sensors")


def test_empty_allowed_for_group_member() -> None:
    """A group member may have no sensors of its own."""
    assert external(allow_empty=True) == {}


def test_stored_entities_keep_their_shape() -> None:
    """A stored entry is kept as it is, whatever its shape."""
    stored = {"flow": {"entity_id": P, "role": "flow", "sign": 1, "max_age_s": 120}}
    assert external(power(), stored=stored) == stored
    live = {"evidence": [{"entity_id": P, "role": "line_live", "threshold": 10, "max_age_s": 60}]}
    assert external(power(), stored=live) == live


def test_stored_plus_new_sensor_inferred() -> None:
    """Only the new sensor is inferred; the stored one is kept."""
    stored = {"flow": {"entity_id": P, "role": "flow", "sign": 1, "max_age_s": 120}}
    data = external(power(), binary(), stored=stored)
    assert data["flow"] == stored["flow"]
    assert data["evidence"][0]["entity_id"] == B


def test_new_sensor_in_a_role_a_stored_one_holds() -> None:
    """A new power sensor cannot take the flow a kept one holds."""
    stored = {"flow": {"entity_id": P, "role": "flow", "sign": 1, "max_age_s": 120}}
    with pytest.raises(SourceInvalid) as err:
        external(power(), power(P2), stored=stored)
    assert (err.value.key, err.value.sensor) == ("role_taken", P2)


def test_removed_sensor_dropped() -> None:
    """A sensor taken out of the list loses its stored entry."""
    stored = {
        "flow": {"entity_id": P, "role": "flow", "sign": 1, "max_age_s": 120},
        "evidence": [{"entity_id": B, "role": "line_live", "max_age_s": 120, "on_states": ["on"]}],
    }
    assert external(power(), stored=stored) == {"flow": stored["flow"]}


def test_battery_soc_power_capacity() -> None:
    """Percent, power and energy sensors fill the SoC, power and capacity."""
    soc = info(SOC, device_class="battery", unit="%")
    energy = info("sensor.cap", device_class="energy", unit="kWh")
    result = infer_battery([soc, power(), energy], signs={P: -1})
    assert result.data == {
        "battery": {"soc_entity": SOC, "power_entity": P, "power_sign": -1, "capacity_entity": "sensor.cap"}
    }
    assert result.notes == ()


def test_battery_soc_and_voltage_keeps_soc() -> None:
    """With both, the state of charge is kept and the voltage dropped, with a note."""
    soc = info(SOC, device_class="battery", unit="%")
    result = infer_battery([soc, voltage()], signs={}, capacity_kwh=10)
    assert result.data == {"battery": {"soc_entity": SOC, "power_sign": 1, "capacity_kwh": 10}}
    assert result.notes == ("battery_voltage_dropped",)


def test_battery_voltage_only() -> None:
    """A voltage sensor alone gives the battery level."""
    assert infer_battery([voltage()], signs={}).data == {"battery": {"voltage_entity": V, "power_sign": 1}}


def test_battery_needs_level() -> None:
    """A battery needs a state of charge or a voltage."""
    with pytest.raises(SourceInvalid) as err:
        infer_battery([power()], signs={})
    assert (err.value.key, err.value.field) == ("battery_level_required", "sensors")


def test_solar_power_sensors() -> None:
    """Solar takes every power sensor."""
    assert infer_solar([power(), power(P2)]).data == {"solar_entities": [P, P2]}
    with pytest.raises(SourceInvalid) as err:
        infer_solar([power(), voltage()])
    assert err.value.key == "sensor_unusable"


def test_entities_of() -> None:
    """Every entity a stored source uses is listed."""
    data = {
        "flow": {"entity_id": P},
        "evidence": [{"entity_id": B}, {"entity_id": E}],
        "voltage": {"current_entity": C, "voltage_entity": V},
        "generator": {"starting": {"entity_id": "sensor.start"}, "output_entity": "switch.gen"},
        "battery": {"soc_entity": SOC},
        "solar_entities": [P2],
    }
    assert entities_of(data) == {P, B, E, C, V, "sensor.start", SOC, P2}
    assert entities_of({}) == frozenset()


# --- shared inverter input ------------------------------------------------------------------------------------------


def _line(entity_id: str, **extra: Any) -> dict[str, Any]:
    return {"entity_id": entity_id, "role": "line_live", "max_age_s": 120, **extra}


def _flow(entity_id: str, threshold: float | None = 50) -> dict[str, Any]:
    flow: dict[str, Any] = {"entity_id": entity_id, "role": "flow", "sign": 1, "max_age_s": 120}
    if threshold is not None:
        flow["threshold"] = threshold
    return flow


def test_split_shared_voltage_moves_to_group() -> None:
    """A shared voltage sensor is the group's input evidence, gone from both sources; the voltage entry stays."""
    live = _line(V, threshold=115)
    new = {"kind": "generator", "evidence": [live], "voltage": {"voltage_entity": V}}
    other = {"kind": "grid", "evidence": [dict(live)], "voltage": {"voltage_entity": V}}

    split = split_shared(new, other)

    assert split.input_present == live
    assert "evidence" not in split.new_data
    assert "evidence" not in split.other_data
    assert split.new_data["voltage"] == {"voltage_entity": V}
    assert split.overlap == {V}


def test_split_shared_binary_on_states() -> None:
    """A shared binary sensor keeps its on-states when it becomes the input evidence."""
    live = _line(B, on_states=["on"])
    split = split_shared({"evidence": [live]}, {"evidence": [dict(live)]})

    assert split.input_present == live


def test_split_shared_power_is_measure_only_on_both() -> None:
    """A shared power sensor stays on both sources without a threshold, so it is never evidence."""
    split = split_shared({"flow": _flow(P)}, {"flow": _flow(P)})

    assert split.new_data["flow"] == _flow(P, None)
    assert split.other_data["flow"] == _flow(P, None)
    assert split.input_present is None


def test_split_shared_status_becomes_position() -> None:
    """A shared status sensor becomes the group's position sensor and leaves both sources' evidence."""
    status_evidence = {"entity_id": E, "role": "status", "max_age_s": 120}
    other_line = _line(B, on_states=["on"])
    split = split_shared({"evidence": [status_evidence]}, {"evidence": [dict(status_evidence), other_line]})

    assert split.position_entity == E
    assert "evidence" not in split.new_data
    assert split.other_data["evidence"] == [other_line]


def test_split_shared_no_overlap() -> None:
    """Sources that share nothing come back unchanged."""
    new = {"flow": _flow(P)}
    other = {"flow": _flow(P2), "evidence": [_line(B, on_states=["on"])]}

    split = split_shared(new, other)

    assert split.new_data == new
    assert split.other_data == other
    assert split.input_present is None
    assert split.position_entity is None
    assert split.overlap == frozenset()
