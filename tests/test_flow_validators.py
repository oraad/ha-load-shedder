"""Pure tests of the flow validators: no Home Assistant, just form input in and stored data or an error out."""

from typing import Any

import pytest

from custom_components.load_shedder.config_flow_handler.validators.load import (
    build_action,
    build_basics,
    build_power,
    build_tuning,
    check_load,
    load_defaults,
    value_kinds,
)
from custom_components.load_shedder.config_flow_handler.validators.source import SourceInvalid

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
