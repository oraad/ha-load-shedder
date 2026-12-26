"""The common status words shared by the config flow and the engine."""

import pytest

from custom_components.load_shedder.utils.status_words import STATUS_WORDS, normal_word, status_word


@pytest.mark.parametrize(
    ("state", "expected"),
    [
        ("Running", "running"),
        ("RUNNING", "running"),
        ("on grid", "connected"),
        ("On_Grid", "connected"),
        ("Warm-up", "starting"),
        ("Arrêt", "off"),
        ("متصل", "connected"),
        ("off", "off"),
        ("Fault 42", None),
        ("", None),
    ],
)
def test_status_word(state: str, expected: str | None) -> None:
    """A state is matched case-insensitively, with spaces and underscores read as dashes."""
    assert status_word(state) == expected


def test_normal_word() -> None:
    """Words are lower-cased and stripped, with spaces and underscores turned into dashes."""
    assert normal_word("  On Grid_now ") == "on-grid-now"


def test_table_keys_are_normal() -> None:
    """Every key of the table is already in normal form."""
    assert all(normal_word(key) == key for key in STATUS_WORDS)
