"""Tests for evidence evaluation, debounce and presence ranking."""

from datetime import UTC, datetime, timedelta

from custom_components.load_shedder.coordinator.evidence import DebouncedFlag, evaluate_evidence, source_presence
from custom_components.load_shedder.data import EvidenceSpec
from homeassistant.core import State

NOW = datetime(2026, 12, 10, 12, 0, tzinfo=UTC)


def _state(value: str, unit: str | None = None, age_s: float = 0) -> State:
    attributes = {} if unit is None else {"unit_of_measurement": unit}
    stamp = NOW - timedelta(seconds=age_s)
    return State("sensor.x", value, attributes, last_changed=stamp, last_reported=stamp, last_updated=stamp)


def test_flow_threshold() -> None:
    """Flow is True at or above the threshold, in watts after unit conversion."""
    spec = EvidenceSpec("sensor.x", "flow", threshold=50)
    assert evaluate_evidence(spec, _state("0.06", "kW"), NOW) is True
    assert evaluate_evidence(spec, _state("10", "W"), NOW) is False


def test_flow_sign() -> None:
    """An inverted sensor is corrected by sign."""
    spec = EvidenceSpec("sensor.x", "flow", threshold=50, sign=-1)
    assert evaluate_evidence(spec, _state("-100", "W"), NOW) is True


def test_flow_sign_current() -> None:
    """An inverted current sensor is corrected by sign."""
    spec = EvidenceSpec("sensor.x", "flow", threshold=1, sign=-1)
    assert evaluate_evidence(spec, _state("-5", "A"), NOW) is True


def test_line_live_voltage_threshold() -> None:
    """190 V against a 150 V threshold is live."""
    spec = EvidenceSpec("sensor.x", "line_live", threshold=150)
    assert evaluate_evidence(spec, _state("190", "V"), NOW) is True
    assert evaluate_evidence(spec, _state("100", "V"), NOW) is False


def test_numeric_other_units() -> None:
    """Amps and unit-less values are read; garbage and unknown units are None."""
    spec = EvidenceSpec("sensor.x", "line_live", threshold=1)
    assert evaluate_evidence(spec, _state("2", "A"), NOW) is True
    assert evaluate_evidence(spec, _state("2"), NOW) is True
    assert evaluate_evidence(spec, _state("nan"), NOW) is None
    assert evaluate_evidence(spec, _state("abc"), NOW) is None
    assert evaluate_evidence(spec, _state("2", "bananas"), NOW) is None


def test_binary() -> None:
    """Binary evidence uses on_states, default on."""
    assert evaluate_evidence(EvidenceSpec("binary_sensor.x", "line_live"), _state("on"), NOW) is True
    assert evaluate_evidence(EvidenceSpec("binary_sensor.x", "line_live"), _state("off"), NOW) is False
    spec = EvidenceSpec("sensor.x", "line_live", on_states=("grid",))
    assert evaluate_evidence(spec, _state("grid"), NOW) is True
    assert evaluate_evidence(spec, _state("unavailable"), NOW) is None


def test_position_and_status_maps() -> None:
    """Position and status map states; unmapped is None."""
    pos = EvidenceSpec("sensor.x", "position", state_map={"1": "grid"})
    assert evaluate_evidence(pos, _state("1"), NOW) == "grid"
    assert evaluate_evidence(pos, _state("2"), NOW) is None
    assert evaluate_evidence(EvidenceSpec("sensor.x", "position"), _state("gen"), NOW) == "gen"
    assert evaluate_evidence(EvidenceSpec("sensor.x", "status"), _state("unknown"), NOW) is None
    status = EvidenceSpec("sensor.x", "status", state_map={"run": "running"})
    assert evaluate_evidence(status, _state("run"), NOW) == "running"


def test_status_reads_common_words_its_map_does_not_list() -> None:
    """A state missing from the map is read as a common status word, whatever its case; the map wins."""
    seen_off = EvidenceSpec("sensor.x", "status", state_map={"Off": "off"})
    assert evaluate_evidence(seen_off, _state("Off"), NOW) == "off"
    assert evaluate_evidence(seen_off, _state("Running"), NOW) == "running"
    assert evaluate_evidence(seen_off, _state("RUNNING"), NOW) == "running"
    assert evaluate_evidence(seen_off, _state("on grid"), NOW) == "connected"
    assert evaluate_evidence(seen_off, _state("Fault 42"), NOW) is None
    assert evaluate_evidence(EvidenceSpec("sensor.x", "status"), _state("Running"), NOW) == "running"
    overridden = EvidenceSpec("sensor.x", "status", state_map={"Running": "off"})
    assert evaluate_evidence(overridden, _state("Running"), NOW) == "off"


def test_position_does_not_read_status_words() -> None:
    """Only a status sensor falls back to the word table; a position state names a member."""
    pos = EvidenceSpec("sensor.x", "position", state_map={"1": "grid"})
    assert evaluate_evidence(pos, _state("Running"), NOW) is None


def test_stale_is_none() -> None:
    """A reading older than max age is None; missing state too."""
    spec = EvidenceSpec("sensor.x", "line_live", threshold=150, max_age_s=120)
    assert evaluate_evidence(spec, _state("190", "V", age_s=121), NOW) is None
    assert evaluate_evidence(spec, _state("190", "V", age_s=120), NOW) is True
    assert evaluate_evidence(spec, None, NOW) is None
    flow = EvidenceSpec("sensor.x", "flow", threshold=50, max_age_s=120)
    assert evaluate_evidence(flow, _state("100", "W", age_s=121), NOW) is None


def test_push_only_binary_and_enum_evidence_never_ages_out() -> None:
    """A binary or mapped state that is not re-reported for 10 minutes is still its value."""
    binary = EvidenceSpec("binary_sensor.x", "line_live", max_age_s=120)
    assert evaluate_evidence(binary, _state("on", age_s=600), NOW) is True
    assert evaluate_evidence(binary, _state("off", age_s=600), NOW) is False
    assert evaluate_evidence(binary, _state("unavailable", age_s=1), NOW) is None
    position = EvidenceSpec("sensor.x", "position", state_map={"1": "grid"}, max_age_s=120)
    assert evaluate_evidence(position, _state("1", age_s=600), NOW) == "grid"
    status = EvidenceSpec("sensor.x", "status", max_age_s=120)
    assert evaluate_evidence(status, _state("connected", age_s=600), NOW) == "connected"
    assert evaluate_evidence(status, _state("unknown", age_s=600), NOW) is None


def test_debounce_on_waits_30s() -> None:
    """True shows only after 30 s of raw True."""
    flag = DebouncedFlag()
    assert flag.update(True, NOW) is None
    assert flag.update(True, NOW + timedelta(seconds=29)) is None
    assert flag.update(True, NOW + timedelta(seconds=30)) is True


def test_debounce_off_after_2s() -> None:
    """False shows after 2 s; a blip back to True resets the wait."""
    flag = DebouncedFlag(on_delay_s=0)
    assert flag.update(True, NOW) is True
    assert flag.update(False, NOW + timedelta(seconds=1)) is True
    assert flag.update(True, NOW + timedelta(seconds=2)) is True
    assert flag.update(False, NOW + timedelta(seconds=3)) is True
    assert flag.update(False, NOW + timedelta(seconds=5)) is False


def test_debounce_none_passes_through() -> None:
    """None is immediate; a different value afterwards still has to settle."""
    flag = DebouncedFlag(on_delay_s=10)
    assert flag.update(True, NOW) is None
    assert flag.update(True, NOW + timedelta(seconds=10)) is True
    assert flag.update(None, NOW + timedelta(seconds=11)) is None
    assert flag.update(False, NOW + timedelta(seconds=12)) is True
    assert flag.update(False, NOW + timedelta(seconds=14)) is False


def test_debounce_accepts_the_settled_value_back_at_once_after_a_gap() -> None:
    """One unavailable sample does not restart the presence settle wait."""
    flag = DebouncedFlag()
    assert flag.update(True, NOW) is None
    assert flag.update(True, NOW + timedelta(seconds=30)) is True
    assert flag.update(None, NOW + timedelta(seconds=31)) is None
    assert flag.update(True, NOW + timedelta(seconds=32)) is True


def test_presence_rank_flow_beats_status() -> None:
    """Flow False outranks a status of connected."""
    presence = source_presence({"flow": False, "status": "connected"})
    assert presence.connected is False
    assert "flow" in presence.evidence
    assert presence.decided_by == "flow"


def test_presence_decided_by_roles() -> None:
    """decided_by names the ranked role that set connected; none when no evidence decides."""
    assert source_presence({"position": "grid"}, source_id="grid").decided_by == "position"
    assert source_presence({"line_live": True}).decided_by == "line_live"
    assert source_presence({"status": "off"}).decided_by == "status"
    assert source_presence({"hint": True}).decided_by is None
    assert source_presence({}).decided_by is None


def test_presence_position() -> None:
    """A position string connects only the source with that id."""
    assert source_presence({"position": "grid"}, source_id="grid").connected is True
    assert source_presence({"position": "grid"}, source_id="gen").connected is False
    assert source_presence({"position": True}).connected is True


def test_presence_line_live_and_status() -> None:
    """line_live sets available; status maps starting, off, running."""
    live = source_presence({"line_live": True})
    assert (live.available, live.connected) == (True, True)
    starting = source_presence({"status": "starting"})
    assert (starting.connected, starting.starting, starting.available) == (False, True, False)
    assert source_presence({"status": "running"}).connected is True
    assert source_presence({"status": "off"}).connected is False
    assert source_presence({"flow": True, "line_live": False}).available is False


def test_hint_never_connects() -> None:
    """A hint alone leaves connected unknown but shows in the evidence."""
    presence = source_presence({"hint": True})
    assert presence.connected is None
    assert presence.available is None
    assert "hint" in presence.evidence


def test_status_unknown_value_is_none() -> None:
    """A status outside the known set is unknown, never off."""
    assert evaluate_evidence(EvidenceSpec("sensor.x", "status"), _state("banana"), NOW) is None
    mapped = EvidenceSpec("sensor.x", "status", state_map={"run": "bogus"})
    assert evaluate_evidence(mapped, _state("run"), NOW) is None
    assert evaluate_evidence(EvidenceSpec("sensor.x", "status"), _state("off"), NOW) == "off"


def test_starting_not_with_connected_flow() -> None:
    """A higher-ranked connected signal outweighs a starting status."""
    presence = source_presence({"flow": True, "status": "starting"})
    assert presence.connected is True
    assert presence.starting is False
    assert source_presence({"flow": False, "status": "starting"}).starting is True


def test_fresh_last_reported_is_not_stale() -> None:
    """A value unchanged for 300 s but reported just now is fresh."""
    old = NOW - timedelta(seconds=300)
    state = State("binary_sensor.x", "on", {}, last_changed=old, last_updated=old, last_reported=NOW)
    spec = EvidenceSpec("binary_sensor.x", "line_live", max_age_s=120)
    assert evaluate_evidence(spec, state, NOW) is True


def test_window_override_keeps_slow_reading_fresh() -> None:
    """A learned window wider than the configured age keeps a slow sensor's reading fresh."""
    spec = EvidenceSpec("sensor.x", "line_live", threshold=110, max_age_s=120)
    state = _state("234.3", "V", age_s=150)
    assert evaluate_evidence(spec, state, NOW) is None
    assert evaluate_evidence(spec, state, NOW, max_age_s=450) is True


def test_window_override_can_be_narrower() -> None:
    """A learned window narrower than the configured age makes a reading stale sooner."""
    spec = EvidenceSpec("sensor.x", "line_live", threshold=110, max_age_s=120)
    state = _state("234.3", "V", age_s=10)
    assert evaluate_evidence(spec, state, NOW) is True
    assert evaluate_evidence(spec, state, NOW, max_age_s=5) is None


def test_unavailable_report_is_not_fresh_evidence() -> None:
    """A fresh unavailable write is no reading at all."""
    spec = EvidenceSpec("sensor.x", "line_live", threshold=110)
    assert evaluate_evidence(spec, _state("unavailable", "V"), NOW, max_age_s=450) is None


def test_on_off_evidence_ignores_window() -> None:
    """An on/off line-live input is never stale by age, whatever the window."""
    spec = EvidenceSpec("sensor.x", "line_live", on_states=("on",))
    assert evaluate_evidence(spec, _state("on", age_s=7200), NOW, max_age_s=1) is True
