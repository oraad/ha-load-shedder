"""Tests for shared-input group inference and supply resolution."""

import pytest

from custom_components.load_shedder.coordinator.evidence import Presence
from custom_components.load_shedder.coordinator.supply import GroupResult, infer_group, resolve_supply
from custom_components.load_shedder.data import EvidenceSpec, InputGroupSpec, SiteConfig, SiteSpec, SourceSpec


def _line(live: bool | None) -> Presence:
    """A member known only by its line being live (no flow, no position)."""
    return Presence(live, live, False, "line_live: x")


def _flow(on: bool) -> Presence:
    """A member decided by flow."""
    return Presence(True, on, False, f"flow: {on}")


def _group(mode: str = "manual", preferred: str | None = None) -> InputGroupSpec:
    return InputGroupSpec(
        "g",
        "Input",
        EvidenceSpec("binary_sensor.i", "line_live"),
        ("grid", "gen"),
        mode=mode,  # type: ignore[arg-type]
        preferred=preferred,
    )


@pytest.mark.parametrize(
    ("input_present", "grid", "gen", "mode", "preferred", "position", "connected", "ambiguous", "conflict"),
    [
        (False, True, True, "manual", None, None, None, False, False),
        (True, True, False, "manual", None, None, "grid", False, False),
        (True, False, True, "manual", None, None, "gen", False, False),
        (True, True, True, "manual", None, "gen", "gen", False, False),
        (True, True, True, "ats", "grid", None, "grid", False, False),
        (True, True, True, "manual", None, None, None, True, False),
        (True, False, False, "manual", None, None, None, True, True),
        (True, False, None, "manual", None, None, "gen", False, False),
        (True, None, False, "manual", None, None, "grid", False, False),
        (True, True, None, "ats", "grid", None, "grid", False, False),
        (True, True, None, "ats", "gen", None, None, True, False),
        (True, True, None, "manual", None, None, None, True, False),
        (True, None, True, "manual", None, None, None, True, False),
        (True, None, None, "manual", None, None, None, True, False),
        (None, True, False, "manual", None, None, "grid", False, False),
        (None, False, False, "manual", None, None, None, True, False),
        (None, None, None, "manual", None, None, None, True, False),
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
) -> None:
    """Every row of the shared-input table (spec 2.2)."""
    members = {"grid": _line(grid), "gen": _line(gen)}
    result = infer_group(_group(mode, preferred), input_present, members, position)
    assert result.connected == connected
    assert result.ambiguous is ambiguous
    assert result.conflict is conflict
    if ambiguous:
        assert result.candidates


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
    return Presence(connected, connected, False, "flow: x")


def test_resolve_dedicated_grid() -> None:
    """A dedicated connected grid supplies; grid beats a generator."""
    result = resolve_supply(_config(GEN, GRID, BATT), {"grid": _on(True), "gen": _on(True)}, {})
    assert result.state == "grid"
    assert "grid" in result.evidence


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
    assert resolve_supply(_config(GRID, BATT), {"grid": _on(None)}, {}).state == "unknown"
    assert resolve_supply(_config(GRID, BATT), {}, {}).state == "unknown"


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
