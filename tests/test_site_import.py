"""Tests for reading an exported site document for import."""

from copy import deepcopy
from typing import Any

import pytest

from custom_components.load_shedder.config_flow_handler.config_flow import LoadShedderConfigFlowHandler
from custom_components.load_shedder.config_flow_handler.site_import import (
    ImportedSite,
    import_diff,
    read_document,
    referenced_entities,
)
from custom_components.load_shedder.config_flow_handler.validators.site import SiteDraft
from custom_components.load_shedder.utils.admin_feed import EXPORT_FORMAT, EXPORT_VERSION


def _item(sid: str, kind: str, data: dict[str, Any], unique_id: str | None = None) -> dict[str, Any]:
    return {"subentry_id": sid, "subentry_type": kind, "title": sid, "unique_id": unique_id, "data": data}


def _document(**override: Any) -> dict[str, Any]:
    document: dict[str, Any] = {
        "format": EXPORT_FORMAT,
        "version": EXPORT_VERSION,
        "exported_at": "2026-12-30T00:00:00+00:00",
        "integration_version": "0.1.0",
        "entry": {
            "title": "Home",
            "version": LoadShedderConfigFlowHandler.VERSION,
            "minor_version": LoadShedderConfigFlowHandler.MINOR_VERSION,
            "data": {"name": "Home"},
            "options": {"margin_w": 100, "monitor_only": True},
        },
        "subentries": [
            _item("grid", "source", {"kind": "grid", "name": "Grid"}, "uid-grid"),
            _item("t1", "tier", {"name": "T1", "level": 1}),
            _item("l1", "load", {"name": "Fridge", "tier_id": "t1"}),
        ],
    }
    return document | override


def test_read_valid_document() -> None:
    imported, blockers = read_document(_document(), current_options={"monitor_only": False})
    assert blockers == []
    assert isinstance(imported, ImportedSite)
    assert set(imported.site.sources) == {"grid"}
    assert set(imported.site.tiers) == {"t1"}
    assert set(imported.site.loads) == {"l1"}
    assert imported.types == {"grid": "source", "t1": "tier", "l1": "load"}
    assert imported.unique_ids == {"grid": "uid-grid", "t1": None, "l1": None}
    assert imported.site.options == {"margin_w": 100, "monitor_only": False}


def test_monitor_only_removed_when_absent_in_current() -> None:
    imported, blockers = read_document(_document(), current_options={})
    assert blockers == []
    assert imported is not None
    assert imported.site.options == {"margin_w": 100}


def _entry(**changes: Any) -> dict[str, Any]:
    document = _document()
    document["entry"] = document["entry"] | changes
    return document


def _items(items: Any) -> dict[str, Any]:
    return _document(subentries=items)


def _first_item(**changes: Any) -> dict[str, Any]:
    document = _document()
    subentries = deepcopy(document["subentries"])
    subentries[0] = subentries[0] | changes
    return _items(subentries)


@pytest.mark.parametrize(
    ("document", "code"),
    [
        pytest.param(None, "invalid_format", id="none"),
        pytest.param([], "invalid_format", id="list"),
        pytest.param({"format": "x"}, "unsupported_format", id="format"),
        pytest.param(_document(version=2), "unsupported_version", id="version"),
        pytest.param(_entry(version=2), "unsupported_version", id="entry-version"),
        pytest.param(_entry(minor_version=9), "unsupported_version", id="entry-minor"),
        pytest.param({k: v for k, v in _document().items() if k != "subentries"}, "invalid_format", id="no-items"),
        pytest.param(_items(None), "invalid_format", id="items-none"),
        pytest.param(_items([None]), "invalid_format", id="item-none"),
        pytest.param(_first_item(data=[]), "invalid_format", id="data-list"),
        pytest.param(_first_item(subentry_type="nope"), "invalid_format", id="type"),
        pytest.param(_first_item(subentry_id=None), "invalid_format", id="no-id"),
        pytest.param(_items([_item("a", "tier", {}), _item("a", "load", {})]), "invalid_format", id="repeated"),
        pytest.param(_document(entry=None), "invalid_format", id="entry-none"),
        pytest.param(_entry(options=[]), "invalid_format", id="options-list"),
    ],
)
def test_read_blockers(document: Any, code: str) -> None:
    imported, blockers = read_document(document, current_options={})
    assert imported is None
    assert [blocker["code"] for blocker in blockers] == [code]


def test_repeated_id_names_the_id() -> None:
    _, blockers = read_document(_items([_item("a", "tier", {}), _item("a", "load", {})]), current_options={})
    assert blockers == [{"code": "invalid_format", "ids": ["a"]}]


def test_item_contents_are_not_blockers() -> None:
    document = _document()
    document["subentries"][1]["data"]["level"] = "x"
    imported, blockers = read_document(document, current_options={})
    assert blockers == []
    assert imported is not None
    assert imported.site.tiers["t1"]["level"] == "x"


def test_referenced_entities() -> None:
    site = SiteDraft(
        options={"house_load": {"entity_id": "sensor.house"}, "margin_w": 100},
        sources={
            "grid": {
                "kind": "grid",
                "flow": {"entity_id": "sensor.grid_flow"},
                "evidence": [{"role": "line_live", "entity_id": "binary_sensor.grid_live"}],
                "battery": {"soc_entity": "sensor.soc"},
                "generator": {"output_entity": "switch.gen_out"},
                "name": "Grid",
            }
        },
        groups={"g1": {"members": ["grid"], "input_present": {"entity_id": "binary_sensor.input"}}},
        tiers={"t1": {"name": "T1", "level": 1}},
        loads={
            "l1": {
                "name": "Fridge",
                "entity_id": "switch.fridge",
                "related_entities": ["sensor.fridge_power", "sensor.fridge_energy"],
                "tier_id": "t1",
            }
        },
    )
    assert referenced_entities(site) == {
        "sensor.house",
        "sensor.grid_flow",
        "binary_sensor.grid_live",
        "sensor.soc",
        "switch.gen_out",
        "binary_sensor.input",
        "switch.fridge",
        "sensor.fridge_power",
        "sensor.fridge_energy",
    }


def test_referenced_entities_flow_key() -> None:
    site = SiteDraft(
        options={},
        sources={"grid": {"flow": {"entity_id": "sensor.flow"}, "x_entity": "sensor.x", "y_entities": ["sensor.y", 3]}},
        groups={},
        tiers={},
        loads={},
    )
    assert referenced_entities(site) == {"sensor.flow", "sensor.x", "sensor.y"}


def test_import_diff() -> None:
    stored = SiteDraft(
        options={"margin_w": 100},
        sources={},
        groups={},
        tiers={"t1": {"name": "T1", "level": 1}},
        loads={"l1": {"name": "Fridge", "tier_id": "t1"}},
    )
    stored_types = {"t1": "tier", "l1": "load"}
    titles = {"t1": "T1", "l1": "Fridge"}
    imported = ImportedSite(
        site=SiteDraft(
            options={"margin_w": 200},
            sources={},
            groups={},
            tiers={"t1": {"name": "Tier one", "level": 1}},
            loads={"l2": {"name": "Lamp", "tier_id": "t1"}},
        ),
        types={"t1": "tier", "l2": "load"},
        unique_ids={"t1": None, "l2": None},
    )
    assert import_diff(stored, stored_types, titles, imported) == {
        "added": [{"id": "l2", "type": "load", "title": "Lamp"}],
        "changed": [{"id": "t1", "type": "tier", "title": "Tier one", "keys": ["name"]}],
        "removed": [{"id": "l1", "type": "load", "title": "Fridge"}],
        "options": ["margin_w"],
    }


def test_import_diff_same_site_is_empty() -> None:
    site = SiteDraft(
        options={"margin_w": 100, "monitor_only": True},
        sources={},
        groups={},
        tiers={"t1": {"name": "T1", "level": 1}},
        loads={},
    )
    imported = ImportedSite(
        site=SiteDraft(
            options={"margin_w": 100, "monitor_only": True}, sources={}, groups={}, tiers=site.tiers, loads={}
        ),
        types={"t1": "tier"},
        unique_ids={"t1": None},
    )
    assert import_diff(site, {"t1": "tier"}, {"t1": "T1"}, imported) == {
        "added": [],
        "changed": [],
        "removed": [],
        "options": [],
    }


@pytest.mark.parametrize(
    "changes",
    [
        pytest.param({"subentry_type": ["tier"]}, id="type-list"),
        pytest.param({"subentry_type": {"a": 1}}, id="type-dict"),
        pytest.param({"subentry_id": ["grid"]}, id="id-list"),
        pytest.param({"subentry_id": 3}, id="id-int"),
        pytest.param({"unique_id": ["x"]}, id="unique-id-list"),
        pytest.param({"data": {1: "x"}}, id="data-key-int"),
    ],
)
def test_wrong_typed_item_values_are_blockers(changes: dict[str, Any]) -> None:
    imported, blockers = read_document(_first_item(**changes), current_options={})
    assert imported is None
    assert [blocker["code"] for blocker in blockers] == ["invalid_format"]


def test_wrong_typed_option_key_is_a_blocker() -> None:
    imported, blockers = read_document(_entry(options={1: "x", "margin_w": 1}), current_options={})
    assert imported is None
    assert [blocker["code"] for blocker in blockers] == ["invalid_format"]


def test_referenced_entities_ignores_odd_values() -> None:
    site = SiteDraft(
        options={"a_entities": [["x"], {"y": 1}, "sensor.ok"], "entity_id": ["sensor.no"], "b_entity": {"c": []}},
        sources={},
        groups={},
        tiers={},
        loads={},
    )
    assert referenced_entities(site) == {"sensor.ok"}


def test_item_with_the_options_id_is_a_blocker() -> None:
    _, blockers = read_document(_items([_item("options", "tier", {})]), current_options={})
    assert blockers == [{"code": "invalid_format", "ids": ["options"]}]


def test_repeated_unique_id_names_both_ids() -> None:
    items = [_item("t1", "tier", {}, "same"), _item("t2", "tier", {}, "same"), _item("t3", "tier", {}, "other")]
    imported, blockers = read_document(_items(items), current_options={})
    assert imported is None
    assert blockers == [{"code": "invalid_format", "ids": ["t1", "t2"]}]
