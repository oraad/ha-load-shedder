"""Pure tests of the flow validators: no Home Assistant, just form input in and stored data or an error out."""

import copy
from typing import Any

import pytest

from custom_components.load_shedder.config_flow_handler.validators.edit_rule import (
    apply_page,
    changed_keys,
    is_blank,
    put_section,
)
from custom_components.load_shedder.config_flow_handler.validators.load import (
    KINDS_BY_DOMAIN,
    build_action,
    build_basics,
    build_power,
    build_tuning,
    check_load,
    load_defaults,
    next_order_in,
    value_kinds,
)
from custom_components.load_shedder.config_flow_handler.validators.source import SourceInvalid
from custom_components.load_shedder.config_flow_handler.validators.tier import (
    allowed_with_preset,
    band_without_battery,
    build_tier,
    preset_band,
    preset_of,
)
from custom_components.load_shedder.const import RESTORABLE_DOMAINS

TIERS = {"tier1"}


def _basics(user_input: dict[str, Any], **kwargs: Any) -> dict[str, Any]:
    options: dict[str, Any] = {
        "tier_ids": TIERS,
        "used_entities": set(),
        "next_order": lambda _tier_id: 1,
        "default_name": "Water heater",
    }
    return build_basics(user_input, **(options | kwargs))


def _load(entity_id: str = "switch.a", **overrides: Any) -> dict[str, Any]:
    return {
        "name": "A",
        "entity_id": entity_id,
        "tier_id": "tier1",
        "order": 1,
        "action": {"kind": "turn_off"},
        "rated_w": 900,
        "surge_factor": 1.0,
        "min_on_s": 0,
        "min_off_s": 0,
        **overrides,
    }


@pytest.mark.parametrize(
    ("domain", "surge_factor", "min_off_s"),
    [("climate", 3.0, 300), ("humidifier", 3.0, 0), ("water_heater", 1.0, 300), ("switch", 1.0, 0)],
)
def test_load_defaults_by_domain(domain: str, surge_factor: float, min_off_s: int) -> None:
    """The defaults follow the kind of load; related entities are filled by the flow, not here."""
    result = load_defaults(domain)

    assert result["surge_factor"] == surge_factor
    assert result["min_off_s"] == min_off_s
    assert result["min_on_s"] == 0
    assert result["override_allowed"] is True
    assert "related_entities" not in result


def test_value_kinds() -> None:
    """Every kind but turn_off needs a value."""
    assert value_kinds(["turn_off", "set_hvac_mode", "set_preset"]) == ["set_hvac_mode", "set_preset"]


def test_build_basics_blank_name_uses_default() -> None:
    """A blank or missing name becomes the default one."""
    blank = _basics({"name": " ", "entity_id": "water_heater.tank", "tier_id": "tier1"})
    missing = _basics({"entity_id": "water_heater.tank", "tier_id": "tier1"})

    assert blank["name"] == "Water heater"
    assert missing["name"] == "Water heater"


def test_build_action_value_error_names_the_kind() -> None:
    """A missing value is reported on the field of its kind."""
    with pytest.raises(SourceInvalid) as err:
        build_action("set_preset", None)

    assert (err.value.key, err.value.field) == ("value_required", "set_preset")


def test_build_power_only_power_fields() -> None:
    """The power form stores the rated power and the optional sensors, nothing else."""
    assert build_power({"rated_w": 900, "power_entity": "sensor.p"}) == {"rated_w": 900, "power_entity": "sensor.p"}
    with pytest.raises(SourceInvalid) as err:
        build_power({"rated_w": 0})
    assert (err.value.key, err.value.field) == ("rated_required", "rated_w")


def test_build_tuning() -> None:
    """The tuning keys round-trip; related entities become a list."""
    tuning = {"surge_factor": 2.0, "min_on_s": 5, "min_off_s": 10, "override_allowed": False}

    assert build_tuning({**tuning, "related_entities": ("sensor.a", "sensor.b")}) == {
        **tuning,
        "related_entities": ["sensor.a", "sensor.b"],
    }
    assert build_tuning(tuning)["related_entities"] == []


def test_check_load_action_must_suit_domain() -> None:
    """The stored action must be one the target's domain can run."""
    with pytest.raises(SourceInvalid) as wrong:
        check_load(_load(action={"kind": "set_preset", "value": "eco"}), tier_ids=TIERS, used_entities=set())
    assert (wrong.value.key, wrong.value.field) == ("action_required", "base")

    without = _load()
    del without["action"]
    with pytest.raises(SourceInvalid) as missing:
        check_load(without, tier_ids=TIERS, used_entities=set())
    assert (missing.value.key, missing.value.field) == ("action_required", "base")

    check_load(_load(), tier_ids=TIERS, used_entities=set())


def test_check_load_entity_tier_and_power() -> None:
    """A taken entity, a gone tier and a missing rated power are refused."""
    with pytest.raises(SourceInvalid) as used:
        check_load(_load(), tier_ids=TIERS, used_entities={"switch.a"})
    with pytest.raises(SourceInvalid) as tier:
        check_load(_load(), tier_ids=set(), used_entities=set())
    with pytest.raises(SourceInvalid) as rated:
        check_load(_load(rated_w=None), tier_ids=TIERS, used_entities=set())

    assert (used.value.key, used.value.field) == ("entity_in_use", "entity_id")
    assert (tier.value.key, tier.value.field) == ("tier_missing", "tier_id")
    assert (rated.value.key, rated.value.field) == ("rated_required", "rated_w")


def test_tier_and_load_validators_are_pure() -> None:
    """The validators raise an error key and field without Home Assistant."""
    with pytest.raises(SourceInvalid) as err:
        build_basics(
            {"name": "x", "entity_id": "switch.heater", "tier_id": "gone"},
            tier_ids={"tier1"},
            used_entities=set(),
            next_order=lambda _tier_id: 1,
            default_name="X",
        )

    assert (err.value.key, err.value.field) == ("tier_missing", "tier_id")


# --- tiers ----------------------------------------------------------------------------------------------------------


@pytest.mark.parametrize(
    ("data", "expected"),
    [
        ({}, "none"),
        ({"shed_below": 25, "restore_above": 40}, "conservative"),
        ({"shed_below": 35, "restore_above": 50}, "balanced"),
        ({"shed_below": 45, "restore_above": 60}, "aggressive"),
        ({"shed_below": 30, "restore_above": 45}, "custom"),
    ],
)
def test_preset_of(data: dict[str, Any], expected: str) -> None:
    """The preset is read back from the stored thresholds; unmatched thresholds are custom."""
    assert preset_of(data) == expected


def test_preset_band() -> None:
    """A band preset has a threshold pair; none, custom and unknown names have none."""
    assert preset_band("balanced") == (35, 50)
    assert preset_band("none") is None
    assert preset_band("custom") is None


@pytest.mark.parametrize(
    ("submitted", "preset", "offered", "expected"),
    [
        (["grid1", "gen1"], "balanced", True, ["grid1", "gen1", "battery"]),
        (["gen1", "grid1"], "balanced", True, ["gen1", "grid1", "battery"]),
        (["grid1", "gen1"], "none", True, ["grid1", "gen1"]),
        (["grid1", "gen1"], "custom", True, ["grid1", "gen1"]),
        (["grid1"], "balanced", True, ["grid1"]),
        (["grid1", "gen1"], "balanced", False, ["grid1", "gen1"]),
        (["grid1", "battery"], "balanced", True, ["grid1", "battery"]),
    ],
)
def test_allowed_with_preset(submitted: list[str], preset: str, offered: bool, expected: list[str]) -> None:
    """A band preset adds the battery only to the list that was left as pre-filled."""
    result = allowed_with_preset(submitted, default=["grid1", "gen1"], preset=preset, battery_offered=offered)

    assert result == expected


def test_band_without_battery() -> None:
    """A band preset on a list without the battery is the case that warns."""
    assert band_without_battery(["grid1"], "balanced")
    assert not band_without_battery(["grid1", "battery"], "balanced")
    assert not band_without_battery(["grid1"], "none")
    assert not band_without_battery(["grid1"], "custom")


def test_tier_preset_refused_for_voltage_band() -> None:
    """The validator refuses a % preset when the band is in volts, and still takes typed volts."""

    def build(band: dict[str, Any]) -> dict[str, Any]:
        return build_tier(
            {"name": "T", "level": 1, "allowed_sources": ["battery"], "battery_band": band},
            taken_levels=[],
            allowed_choices={"battery"},
            has_battery=True,
            has_solar=False,
            band_unit="V",
        )

    with pytest.raises(SourceInvalid) as err:
        build({"preset": "balanced"})
    assert (err.value.key, err.value.field) == ("preset_needs_percent", "preset")
    assert build({"preset": "none", "shed_below": 48, "restore_above": 51})["shed_below"] == 48


def test_restorable_domains_are_the_loadable_domains() -> None:
    """The domains the actuator restores and the domains a load can target are one set, kept in two places."""
    assert set(KINDS_BY_DOMAIN) == RESTORABLE_DOMAINS


def test_apply_page_unchanged_writes_nothing() -> None:
    """A page whose submitted values equal the shown ones leaves the draft as it was, ghost ids included."""
    draft = {"a": 1, "ids": ["x", "gone"], "other": 5}
    shown = {"a": 1, "ids": ["x"]}
    assert apply_page(draft, draft, fields=("a", "ids"), shown=shown, submitted=dict(shown)) == draft


def test_apply_page_writes_only_changed_keys() -> None:
    """Only a key whose submitted value differs from the shown one is written; keys outside the fields stay."""
    draft = {"a": 1, "ids": ["x", "gone"], "other": 5}
    result = apply_page(
        draft,
        draft,
        fields=("a", "ids"),
        shown={"a": 1, "ids": ["x"]},
        submitted={"a": 2, "ids": ["x"], "other": 9},
    )
    assert result == {"a": 2, "ids": ["x", "gone"], "other": 5}


@pytest.mark.parametrize("submitted", [{"a": None}, {"a": ""}, {"a": []}, {}])
def test_apply_page_blank_removes(submitted: dict[str, Any]) -> None:
    """A blank submitted value (or none) removes a shown key."""
    assert apply_page({"a": 5}, {"a": 5}, fields=("a",), shown={"a": 5}, submitted=submitted) == {}


def test_apply_page_zero_is_a_value() -> None:
    """Zero is a value, never blank."""
    assert apply_page({"a": 5}, {"a": 5}, fields=("a",), shown={"a": 5}, submitted={"a": 0}) == {"a": 0}


def test_apply_page_blank_on_both_sides_is_untouched() -> None:
    """A stored blank that is shown as nothing and submitted as nothing stays as stored."""
    draft = {"a": []}
    assert apply_page(draft, draft, fields=("a",), shown={}, submitted={"a": None}) == {"a": []}


def test_apply_page_absent_key_back_to_default() -> None:
    """A key the stored item lacks is removed again when its new value equals the default."""
    kwargs: dict[str, Any] = {
        "fields": ("p",),
        "shown": {"p": "shed"},
        "submitted": {"p": "hold"},
        "absent_defaults": {"p": "hold"},
    }
    assert apply_page({}, {"p": "shed"}, **kwargs) == {}
    assert apply_page({"p": "shed"}, {"p": "shed"}, **kwargs) == {"p": "hold"}


def test_apply_page_does_not_mutate() -> None:
    """The inputs are left as they were."""
    stored = {"a": 1, "ids": ["x"]}
    draft = {"a": 1, "ids": ["x"]}
    shown = {"a": 1}
    submitted = {"a": 2, "ids": ["y"]}
    snapshot = copy.deepcopy((stored, draft, shown, submitted))
    result = apply_page(stored, draft, fields=("a", "ids"), shown=shown, submitted=submitted)
    assert result["a"] == 2
    assert (stored, draft, shown, submitted) == snapshot
    result["ids"].append("z")
    assert submitted["ids"] == ["y"]


def test_put_section() -> None:
    """A section is set as a copy, or removed when it is None or empty."""
    data = {"k": {"x": 1}, "o": 1}
    assert put_section(data, "k", {}) == {"o": 1}
    assert put_section(data, "k", None) == {"o": 1}
    assert put_section(data, "k", {"y": 2}) == {"k": {"y": 2}, "o": 1}
    assert data == {"k": {"x": 1}, "o": 1}


def test_changed_keys() -> None:
    """Keys present in one side only, or with unequal values."""
    assert changed_keys({"a": 1, "b": 2, "d": 0}, {"a": 1, "b": 3, "c": 4}) == {"b", "c", "d"}
    assert changed_keys({"a": 1}, {"a": 1}) == set()


@pytest.mark.parametrize(
    ("value", "blank"), [(None, True), ("", True), ([], True), (0, False), (False, False), ("0", False), ([0], False)]
)
def test_is_blank(value: Any, blank: bool) -> None:
    """None, empty text and an empty list are blank; zero and false are values."""
    assert is_blank(value) is blank


def test_next_order_skips_malformed_loads() -> None:
    """A load that is no mapping, or has no numeric order, does not count."""
    loads: dict[str, Any] = {
        "a": {"tier_id": "t1", "order": 3},
        "b": {"tier_id": "t1"},
        "c": {"tier_id": "t1", "order": "x"},
        "d": {"tier_id": "t1", "order": True},
        "e": None,
        "f": {"tier_id": "t2", "order": 9},
    }
    assert next_order_in(loads, "t1") == 4
    assert next_order_in(loads, "t1", skip="a") == 1
