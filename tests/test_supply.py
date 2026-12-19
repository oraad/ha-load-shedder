"""Tests for shared-input group inference and supply resolution."""

import pytest

from custom_components.load_shedder.coordinator.evidence import Presence
from custom_components.load_shedder.coordinator.supply import GroupResult, connected_states, infer_group, resolve_supply
from custom_components.load_shedder.data import EvidenceSpec, InputGroupSpec, SiteConfig, SiteSpec, SourceSpec


def _line(live: bool | None) -> Presence:
    """A member known only by its line being live (no flow, no position)."""
    return Presence(live, live, False, "line_live: x", "line_live")


def _flow(on: bool) -> Presence:
    """A member decided by flow."""
    return Presence(True, on, False, f"flow: {on}", "flow")


def _group(mode: str = "manual", preferred: str | None = None) -> InputGroupSpec:
    return InputGroupSpec(
        "g",
        "Input",
        EvidenceSpec("binary_sensor.i", "line_live"),
        ("grid", "gen"),
        mode=mode,  # type: ignore[arg-type]
        preferred=preferred,
    )


_BOTH = frozenset({"grid", "gen"})
_NONE: frozenset[str] = frozenset()


@pytest.mark.parametrize(
    ("input_present", "grid", "gen", "mode", "preferred", "position", "connected", "ambiguous", "conflict", "cands"),
    [
        (False, True, True, "manual", None, None, None, False, False, _NONE),
        (True, True, False, "manual", None, None, "grid", False, False, _NONE),
        (True, False, True, "manual", None, None, "gen", False, False, _NONE),
        (True, True, True, "manual", None, "gen", "gen", False, False, _NONE),
        (True, True, True, "ats", "grid", None, "grid", False, False, _NONE),
        (True, True, True, "manual", None, None, None, True, False, _BOTH),
        (True, False, False, "manual", None, None, None, True, True, _BOTH),
        (True, False, None, "manual", None, None, "gen", False, False, _NONE),
        (True, None, False, "manual", None, None, "grid", False, False, _NONE),
        (True, True, None, "ats", "grid", None, "grid", False, False, _NONE),
        (True, True, None, "ats", "gen", None, None, True, False, _BOTH),
        (True, True, None, "manual", None, None, None, True, False, _BOTH),
        (True, None, True, "manual", None, None, None, True, False, _BOTH),
        (True, None, None, "manual", None, None, None, True, False, _BOTH),
        (None, True, False, "manual", None, None, None, True, False, frozenset({"grid"})),
        (None, False, True, "manual", None, None, None, True, False, frozenset({"gen"})),
        (None, True, True, "ats", "grid", None, None, True, False, frozenset({"grid"})),
        (None, False, None, "manual", None, None, None, True, False, frozenset({"gen"})),
        (None, False, False, "manual", None, None, None, True, False, _BOTH),
        (None, None, None, "manual", None, None, None, True, False, _BOTH),
    ],
)
def test_group_truth_table(
    input_present: bool | None,
    grid: bool | None,
    gen: bool | None,
    mode: str,
    preferred: str | None,
    position: str | None,
    connected: str | None,
    ambiguous: bool,
    conflict: bool,
    cands: frozenset[str],
) -> None:
    """Every row of the shared-input table (spec 2.2)."""
    members = {"grid": _line(grid), "gen": _line(gen)}
    result = infer_group(_group(mode, preferred), input_present, members, position)
    assert result.connected == connected
    assert result.ambiguous is ambiguous
    assert result.conflict is conflict
    assert result.candidates == cands


def test_group_flow_with_input_absent_is_conflict() -> None:
    """Flow on a member while the input reads absent is ambiguous + conflict, never 'no source'."""
    members = {"grid": _line(False), "gen": _flow(True)}
    result = infer_group(_group(), False, members, None)
    assert result.connected is None
    assert result.ambiguous
    assert result.conflict
    assert result.candidates == {"gen"}


def test_group_position_alone_does_not_override_absent_input() -> None:
    """A changeover set to a dead generator is legitimately input absent."""
    result = infer_group(_group(), False, {"grid": _line(True), "gen": _line(False)}, "gen")
    assert result.connected is None
    assert not result.ambiguous


def test_group_flow_decides_over_table() -> None:
    """A member with flow evidence decides even when both lines look live."""
    members = {"grid": _line(True), "gen": _flow(True)}
    assert infer_group(_group(), True, members, None).connected == "gen"


def test_group_flow_disagreement_is_conflict() -> None:
    """Two members both showing flow cannot both be connected."""
    result = infer_group(_group(), True, {"grid": _flow(True), "gen": _flow(True)}, None)
    assert result.ambiguous
    assert result.conflict
    assert result.candidates == {"grid", "gen"}


def test_group_missing_member_presence() -> None:
    """A member without any presence counts as missing."""
    result = infer_group(_group(), True, {"grid": _line(False)}, None)
    assert result.connected == "gen"


def _config(*specs: SourceSpec) -> SiteConfig:
    return SiteConfig(SiteSpec("Home"), {s.id: s for s in specs}, {}, (), {})


GRID = SourceSpec("grid", "grid", "Grid")
GEN = SourceSpec("gen", "generator", "Gen")
GEN2 = SourceSpec("gen2", "generator", "Gen 2")
BATT = SourceSpec("batt", "battery", "Battery")


def _on(connected: bool | None) -> Presence:
    return Presence(connected, connected, False, "flow: x", "flow")


def test_resolve_dedicated_grid() -> None:
    """A dedicated connected grid supplies; grid beats a generator."""
    result = resolve_supply(_config(GEN, GRID, BATT), {"grid": _on(True), "gen": _on(True)}, {})
    assert result.state == "grid"
    assert "grid" in result.evidence


def test_resolve_missing_group_is_unknown() -> None:
    """A source whose group is not in the groups mapping is unknown, never dedicated."""
    grid = SourceSpec("grid", "grid", "Grid", group_id="gone")
    result = resolve_supply(_config(grid, BATT), {"grid": _on(True)}, {})
    assert result.state == "undetermined"
    assert "gone" in result.evidence


def test_resolve_generator_order() -> None:
    """Two generators: the first configured wins."""
    result = resolve_supply(_config(GRID, GEN, GEN2), {"grid": _on(False), "gen": _on(True), "gen2": _on(True)}, {})
    assert result.state == "gen"


def test_resolve_generator_over_grid_on_shared_input() -> None:
    """A generator that feeds the grid input wins when the group says it is connected."""
    grid = SourceSpec("grid", "grid", "Grid", group_id="g")
    gen = SourceSpec("gen", "generator", "Gen", group_id="g")
    group = GroupResult("gen", frozenset(), False, False, "gen decided")
    presences = {"grid": _on(True), "gen": _on(False)}
    result = resolve_supply(_config(grid, gen), presences, {"g": group})
    assert result.state == "gen"


def test_resolve_battery_when_nothing_external() -> None:
    """No external connected, all known False, battery present."""
    result = resolve_supply(_config(GRID, GEN, BATT), {"grid": _on(False), "gen": _on(False)}, {})
    assert result.state == "battery"


def test_resolve_off_without_battery() -> None:
    """No external connected and no battery source is off."""
    assert resolve_supply(_config(GRID, GEN), {"grid": _on(False), "gen": _on(False)}, {}).state == "off"


def test_resolve_unknown_on_missing_presence() -> None:
    """An unknown external presence with nothing connected is unknown, not battery."""
    assert resolve_supply(_config(GRID, BATT), {"grid": _on(None)}, {}).state == "undetermined"
    assert resolve_supply(_config(GRID, BATT), {}, {}).state == "undetermined"


def test_resolve_higher_unknown_with_lower_connected() -> None:
    """An unknown grid above a connected generator is ambiguous with both candidates."""
    result = resolve_supply(_config(GRID, GEN), {"grid": _on(None), "gen": _on(True)}, {})
    assert result.state == "ambiguous"
    assert result.candidates == {"grid", "gen"}


def test_ambiguous_candidates_listed() -> None:
    """A group that cannot tell grid from generator yields ambiguous with both listed."""
    grid = SourceSpec("grid", "grid", "Grid", group_id="g")
    gen = SourceSpec("gen", "generator", "Gen", group_id="g")
    group = GroupResult(None, frozenset({"grid", "gen"}), True, False, "cannot tell")
    result = resolve_supply(_config(grid, gen, BATT), {"grid": _on(True), "gen": _on(True)}, {"g": group})
    assert result.state == "ambiguous"
    assert result.candidates == {"grid", "gen"}
    assert "cannot tell" in result.evidence


def test_resolve_group_input_absent_is_battery() -> None:
    """A group with no input present leaves every member unconnected."""
    grid = SourceSpec("grid", "grid", "Grid", group_id="g")
    gen = SourceSpec("gen", "generator", "Gen", group_id="g")
    group = GroupResult(None, frozenset(), False, False, "input absent")
    assert resolve_supply(_config(grid, gen, BATT), {}, {"g": group}).state == "battery"


def test_resolve_flow_with_input_absent_is_not_battery() -> None:
    """The feeding source keeps protection: ambiguous, not battery."""
    grid = SourceSpec("grid", "grid", "Grid", group_id="g")
    gen = SourceSpec("gen", "generator", "Gen", group_id="g")
    members = {"grid": _line(False), "gen": _flow(True)}
    group = infer_group(_group(), False, members, None)
    result = resolve_supply(_config(grid, gen, BATT), members, {"g": group})
    assert result.state == "ambiguous"
    assert result.candidates == {"gen"}


def test_connected_states_follow_the_group_not_the_member_line() -> None:
    """A member is connected only when its group names it; its own live line does not count."""
    grid = SourceSpec("grid", "grid", "Grid", group_id="g")
    gen = SourceSpec("gen", "generator", "Gen", group_id="g")
    presences = {"grid": _on(True), "gen": _on(True)}
    named = GroupResult("grid", frozenset(), False, False, "grid decided")
    assert connected_states(_config(grid, gen), presences, {"g": named}) == {"grid": True, "gen": False}


def test_connected_states_of_an_ambiguous_group_are_unknown_for_candidates() -> None:
    """Candidates of an ambiguous group read unknown; the members outside it read off."""
    grid = SourceSpec("grid", "grid", "Grid", group_id="g")
    gen = SourceSpec("gen", "generator", "Gen", group_id="g")
    other = SourceSpec("gen2", "generator", "Gen 2", group_id="g")
    group = GroupResult(None, frozenset({"grid", "gen"}), True, False, "cannot tell")
    presences = {sid: _on(True) for sid in ("grid", "gen", "gen2")}
    states = connected_states(_config(grid, gen, other), presences, {"g": group})
    assert states == {"grid": None, "gen": None, "gen2": False}


def test_connected_states_of_a_dedicated_source_use_its_own_evidence() -> None:
    assert connected_states(_config(GRID, GEN), {"grid": _on(True), "gen": _on(False)}, {}) == {
        "grid": True,
        "gen": False,
    }


def _three() -> InputGroupSpec:
    return InputGroupSpec("g", "Input", EvidenceSpec("binary_sensor.i", "line_live"), ("a", "b", "c"))


def test_ats_preferred_dead_other_live_connects_the_other() -> None:
    """An ATS whose preferred member is dead falls back to the member that is live."""
    members = {"grid": _line(False), "gen": _line(True)}
    result = infer_group(_group("ats", "grid"), True, members, None)
    assert result.connected == "gen"
    assert not result.ambiguous
    assert not result.conflict


def test_three_member_group_elimination() -> None:
    """With two dead lines, the one remaining live member is connected."""
    members = {"a": _line(False), "b": _line(False), "c": _line(True)}
    result = infer_group(_three(), True, members, None)
    assert result.connected == "c"
    assert not result.ambiguous


def test_three_member_group_ambiguity_lists_only_the_live_candidates() -> None:
    """Two live members of three cannot be told apart; the dead one is not a candidate."""
    members = {"a": _line(True), "b": _line(True), "c": _line(False)}
    result = infer_group(_three(), True, members, None)
    assert result.connected is None
    assert result.ambiguous
    assert not result.conflict
    assert result.candidates == {"a", "b"}


def test_dedicated_grid_connected_beside_an_ambiguous_generator_group() -> None:
    """A connected dedicated grid supplies even though the generator group cannot tell its members apart."""
    gen = SourceSpec("gen", "generator", "Gen", group_id="g")
    gen2 = SourceSpec("gen2", "generator", "Gen 2", group_id="g")
    group = GroupResult(None, frozenset({"gen", "gen2"}), True, False, "cannot tell")
    presences = {"grid": _on(True), "gen": _on(True), "gen2": _on(True)}
    config = _config(GRID, gen, gen2)
    assert resolve_supply(config, presences, {"g": group}).state == "grid"
    assert connected_states(config, presences, {"g": group}) == {"grid": True, "gen": None, "gen2": None}


def test_dedicated_grid_off_beside_an_ambiguous_generator_group_is_ambiguous() -> None:
    """With the grid known off, the ambiguous generator group makes the supply ambiguous."""
    gen = SourceSpec("gen", "generator", "Gen", group_id="g")
    gen2 = SourceSpec("gen2", "generator", "Gen 2", group_id="g")
    group = GroupResult(None, frozenset({"gen", "gen2"}), True, False, "cannot tell")
    result = resolve_supply(_config(GRID, gen, gen2, BATT), {"grid": _on(False)}, {"g": group})
    assert result.state == "ambiguous"
    assert result.candidates == {"gen", "gen2"}
