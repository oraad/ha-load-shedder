"""The editors' defaults JSON is generated; it must match what the parser and the schemas say."""

import json

from .editor_defaults import JSON_PATH, build  # noqa: TID251 - the generator under test


def test_editor_defaults_json_is_current() -> None:
    assert json.loads(JSON_PATH.read_text()) == build(), "stale: run .venv/bin/python -m tests.editor_defaults"


def test_editor_defaults_has_known_values() -> None:
    built = build()
    assert built["options"]["margin_w"] == {"default": 0, "min": 0, "max": 100000, "step": 1, "unit": "W"}
    assert built["tier"]["stale_policy"]["default"] == "hold"
    assert built["load"]["surge_factor"]["min"] == 1
    assert "tier_missing" in built["error_codes"]
    assert "out_of_range" in built["error_codes"]
