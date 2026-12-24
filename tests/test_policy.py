"""Tests for the tier policy."""

from custom_components.load_shedder.coordinator.policy import PolicyInputs, battery_floor_active, evaluate_tiers
from custom_components.load_shedder.coordinator.supply import SupplyState
from custom_components.load_shedder.data import TierSpec

ALL = frozenset({"grid", "gen", "battery"})


def _tier(tid: str = "t", level: int = 1, **kw) -> TierSpec:  # type: ignore[no-untyped-def]
    kw.setdefault("allowed_sources", ALL)
    return TierSpec(tid, tid.upper(), level, **kw)


def _in(state: str = "battery", soc: float | None = 50, cands=frozenset(), **kw) -> PolicyInputs:  # type: ignore[no-untyped-def]
    return PolicyInputs(
        SupplyState(state, frozenset(cands), "x"),
        soc,
        kw.get("permissions", {}),
        kw.get("surplus_w"),
        kw.get("floor"),
        kw.get("latched", False),
    )


def test_band_hysteresis() -> None:
    tier = _tier(shed_below=40, restore_above=55)
    assert not evaluate_tiers([tier], _in(soc=39), {"t": True})["t"].allowed
    d = evaluate_tiers([tier], _in(soc=50), {"t": False})["t"]
    assert not d.allowed and d.reason == "battery_band"
    assert evaluate_tiers([tier], _in(soc=50), {"t": True})["t"].allowed
    assert evaluate_tiers([tier], _in(soc=55), {"t": False})["t"].allowed
    assert evaluate_tiers([tier], _in(soc=None), {"t": True})["t"].reason == "stale_hold"


def test_band_ignored_on_grid() -> None:
    tier = _tier(shed_below=40, restore_above=55)
    assert evaluate_tiers([tier], _in("grid", soc=10), {"t": False})["t"].allowed


def test_source_not_allowed() -> None:
    tier = _tier(allowed_sources=frozenset({"grid"}))
    assert evaluate_tiers([tier], _in("gen"), {})["t"].reason == "source_not_allowed"
    assert evaluate_tiers([tier], _in("off"), {})["t"].reason == "source_not_allowed"


def test_permission_entity_off() -> None:
    tier = _tier(permission_entity="input_boolean.p")
    assert evaluate_tiers([tier], _in(permissions={"input_boolean.p": False}), {})["t"].reason == "permission_off"
    assert evaluate_tiers([tier], _in(permissions={"input_boolean.p": True}), {})["t"].allowed
    assert evaluate_tiers([tier], _in(permissions={"input_boolean.p": None}), {"t": False})["t"].reason == "stale_hold"


def test_surplus_gate() -> None:
    tier = _tier(surplus_min_w=500)
    assert evaluate_tiers([tier], _in(surplus_w=499), {})["t"].reason == "no_surplus"
    assert evaluate_tiers([tier], _in(surplus_w=500), {})["t"].allowed
    assert evaluate_tiers([tier], _in(surplus_w=None), {})["t"].allowed  # hold, previous default True
    unknown = evaluate_tiers([tier], _in(surplus_w=None), {"t": False})["t"]
    assert (unknown.allowed, unknown.reason) == (False, "stale_hold")


def test_unknown_hold_and_shed() -> None:
    hold, shed = _tier("h", 1), _tier("s", 2, stale_policy="shed")
    res = evaluate_tiers([hold, shed], _in("undetermined"), {"h": False})
    assert (res["h"].allowed, res["h"].reason) == (False, "stale_hold")
    assert (res["s"].allowed, res["s"].reason) == (False, "stale_shed")
    assert evaluate_tiers([hold], _in("undetermined"), {"h": True})["h"].allowed


def test_ambiguous_requires_all_candidates() -> None:
    tier = _tier(allowed_sources=frozenset({"grid"}))
    d = evaluate_tiers([tier], _in("ambiguous", cands={"grid", "gen"}), {})["t"]
    assert not d.allowed and d.reason == "ambiguous_supply" and d.params["candidates"] == ["gen", "grid"]
    both = _tier(
        allowed_sources=frozenset({"grid", "gen"}), shed_below=40, restore_above=55, band_applies_on=frozenset({"gen"})
    )
    assert not evaluate_tiers([both], _in("ambiguous", soc=10, cands={"grid", "gen"}), {})["t"].allowed
    assert evaluate_tiers([both], _in("ambiguous", soc=10, cands={"grid", "gen"}), {})["t"].reason == "battery_band"


def test_battery_floor_sheds_all() -> None:
    tiers = [_tier("a", 1), _tier("b", 2)]
    res = evaluate_tiers(tiers, _in(soc=15, floor=20, latched=True), {})
    assert all(not d.allowed and d.reason == "battery_floor" for d in res.values())
    assert res["a"].params == {"soc": 15, "floor": 20}


def test_battery_floor_latch() -> None:
    low = _tier(shed_below=25, restore_above=40)
    bat, grid = SupplyState("battery", frozenset(), ""), SupplyState("grid", frozenset(), "")
    assert battery_floor_active(bat, 19, 20, low, False)
    assert not battery_floor_active(bat, 20, 20, low, False)
    assert not battery_floor_active(grid, 10, 20, low, False)
    assert battery_floor_active(bat, 30, 20, low, True)
    assert not battery_floor_active(bat, 35, 20, low, True)
    assert battery_floor_active(bat, None, 20, low, True)
    assert not battery_floor_active(grid, 10, 20, low, True)
    assert not battery_floor_active(SupplyState("gen", frozenset(), ""), 10, 20, low, True)
    assert not battery_floor_active(SupplyState("ambiguous", frozenset({"grid", "gen"}), ""), 10, 20, low, True)
    assert battery_floor_active(SupplyState("undetermined", frozenset(), ""), 10, 20, low, True)
    assert battery_floor_active(SupplyState("off", frozenset(), ""), 10, 20, low, True)
    assert not battery_floor_active(bat, None, 20, low, False)
    assert not battery_floor_active(bat, 20, 20, None, True)
    assert not battery_floor_active(bat, 5, None, low, True)


def test_monotonic_ladder() -> None:
    tiers = [_tier("a", 1), _tier("b", 2, permission_entity="p"), _tier("c", 3)]
    res = evaluate_tiers(tiers, _in(permissions={"p": False}), {})
    assert res["c"].allowed
    assert res["b"].reason == "permission_off"
    assert not res["a"].allowed and res["a"].reason == "lower_than_shed_tier" and res["a"].params == {"tier": "B"}


def test_band_in_volts_uses_the_volts_reason_and_the_level_key() -> None:
    tier = _tier(shed_below=24.0, restore_above=25.2)
    inputs = _in(soc=23.8)
    inputs.level_unit = "V"
    decision = evaluate_tiers([tier], inputs, {"t": True})["t"]
    assert decision.reason == "battery_band_volts"
    assert decision.params == {"level": 23.8, "shed_below": 24.0, "restore_above": 25.2}
    inputs.soc = 24.6  # inside the hysteresis band while shed
    assert evaluate_tiers([tier], inputs, {"t": False})["t"].reason == "battery_band_volts"
    assert evaluate_tiers([tier], _in(soc=10), {"t": True})["t"].reason == "battery_band"


def test_ambiguous_with_every_candidate_allowed_and_no_band_is_allowed() -> None:
    tier = _tier(allowed_sources=frozenset({"grid", "gen"}))
    decision = evaluate_tiers([tier], _in("ambiguous", cands={"grid", "gen"}), {})["t"]
    assert decision.allowed
    assert decision.reason == "on"


def test_stale_shed_when_the_band_applies_and_soc_is_unknown() -> None:
    tier = _tier(shed_below=40, restore_above=55, stale_policy="shed")
    decision = evaluate_tiers([tier], _in(soc=None), {"t": True})["t"]
    assert (decision.allowed, decision.reason) == (False, "stale_shed")
