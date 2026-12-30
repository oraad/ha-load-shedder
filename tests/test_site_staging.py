"""Tests for per-item patches through the shared Edit write rule (pure, no Home Assistant)."""

import copy
from typing import Any

import pytest

from custom_components.load_shedder.config_flow_handler.staging import PatchInvalid, patch_item
from custom_components.load_shedder.config_flow_handler.validators.edit_rule import changed_keys

STORED: dict[str, Any] = {"name": "T", "allowed_sources": ["grid", "gone"], "x": 1}


def test_patch_unchanged_is_identical() -> None:
    """Setting a value equal to the stored one changes nothing."""
    result = patch_item(STORED, {"name": "T"}, ())
    assert result == STORED
    assert changed_keys(STORED, result) == set()


def test_patch_writes_only_named_keys() -> None:
    """Keys not named keep their stored value, even ones the form would not show."""
    assert patch_item(STORED, {"name": "U"}, ()) == {"name": "U", "allowed_sources": ["grid", "gone"], "x": 1}


@pytest.mark.parametrize(
    ("set_", "unset", "expected"),
    [
        ({"x": None}, (), {"name": "T", "allowed_sources": ["grid", "gone"]}),
        ({"x": ""}, (), {"name": "T", "allowed_sources": ["grid", "gone"]}),
        ({"x": []}, (), {"name": "T", "allowed_sources": ["grid", "gone"]}),
        ({}, ["x"], {"name": "T", "allowed_sources": ["grid", "gone"]}),
        ({"x": 0}, (), {"name": "T", "allowed_sources": ["grid", "gone"], "x": 0}),
        ({}, ["absent"], STORED),
    ],
)
def test_patch_blank_removes_zero_is_a_value(set_: dict[str, Any], unset: Any, expected: dict[str, Any]) -> None:
    """A blank removes the key, zero is a value, and unsetting an absent key is no change."""
    assert patch_item(STORED, set_, unset) == expected


def test_patch_section_key() -> None:
    """A dotted key edits one key of a section; an emptied section is removed."""
    stored = {"cap": {"max_power_w": 1000, "max_current_a": None}}
    assert patch_item(stored, {"cap.target_pct": 90}, ()) == {
        "cap": {"max_power_w": 1000, "max_current_a": None, "target_pct": 90}
    }
    assert patch_item(stored, {}, ["cap.max_power_w", "cap.max_current_a"]) == {"cap": {"max_current_a": None}}
    assert patch_item({"cap": {"max_power_w": 1000}}, {}, ["cap.max_power_w"]) == {}
    assert patch_item({}, {"flow.sign": -1}, ()) == {"flow": {"sign": -1}}


def test_patch_whole_section() -> None:
    """A section key with a mapping replaces the section; an empty mapping removes it."""
    stored = {"cap": {"max_power_w": 1000}}
    assert "cap" not in patch_item(stored, {"cap": {}}, ())
    assert patch_item(stored, {"cap": {"max_power_w": 5}}, ()) == {"cap": {"max_power_w": 5}}


@pytest.mark.parametrize(
    ("stored", "set_", "unset", "key"),
    [
        ({}, {"group_id": "g"}, (), "group_id"),
        ({}, {}, ["group_id"], "group_id"),
        ({}, {"a.b.c": 1}, (), "a.b.c"),
        ({}, {"x": 1}, ["x"], "x"),
        ({"name": "T"}, {"name.first": "x"}, (), "name.first"),
        ({}, {"cap": {"max_power_w": 5}, "cap.target_pct": 90}, (), "cap.target_pct"),
        ({}, {"cap": {}}, ["cap.max_power_w"], "cap.max_power_w"),
    ],
)
def test_patch_refuses(stored: dict[str, Any], set_: dict[str, Any], unset: Any, key: str) -> None:
    """An ambiguous, too deep, server-owned or mistyped patch is refused, naming the key."""
    with pytest.raises(PatchInvalid) as err:
        patch_item(stored, set_, unset)
    assert err.value.key == key


def test_patch_does_not_mutate() -> None:
    """The inputs are left as they were."""
    stored = {"name": "T", "cap": {"max_power_w": 1}}
    set_ = {"name": "U", "cap.target_pct": 3}
    unset = ["cap.max_power_w"]
    before = copy.deepcopy((stored, set_, unset))
    patch_item(stored, set_, unset)
    assert (stored, set_, unset) == before


@pytest.mark.parametrize(("set_", "unset"), [({"group_id.x": 1}, ()), ({}, ["group_id.x"])])
def test_patch_refuses_server_owned_section(set_: dict[str, Any], unset: Any) -> None:
    """A dotted key inside a server-owned section is refused like the whole key."""
    with pytest.raises(PatchInvalid) as err:
        patch_item({}, set_, unset)
    assert err.value.key == "group_id.x"


def test_patch_none_section_is_absent() -> None:
    """A section stored as None takes a dotted key like an absent section."""
    assert patch_item({"cap": None}, {"cap.x": 1}, ()) == {"cap": {"x": 1}}


def test_patch_dotted_set_equal_to_stored_is_unchanged() -> None:
    """A dotted set equal to the stored value changes nothing."""
    stored = {"cap": {"max_power_w": 1000}}
    result = patch_item(stored, {"cap.max_power_w": 1000}, ())
    assert result == stored
    assert changed_keys(stored, result) == set()
