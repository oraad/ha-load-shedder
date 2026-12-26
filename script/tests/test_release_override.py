"""Tests for tools/release_override.py, which lists dev's changes for the squash merge into main."""

import importlib.util
from pathlib import Path
import subprocess
import sys
from types import ModuleType

import pytest

TOOL = Path(__file__).parents[2] / "tools" / "release_override.py"


def _load() -> ModuleType:
    spec = importlib.util.spec_from_file_location("release_override", TOOL)
    assert spec is not None
    assert spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


release_override = _load()


def _git(repo: Path, *args: str) -> None:
    subprocess.run(
        ["git", "-c", "user.name=t", "-c", "user.email=t@t", *args],
        cwd=repo,
        check=True,
        capture_output=True,
    )


def _commit(repo: Path, *messages: str) -> None:
    _git(repo, "commit", "-q", "--allow-empty", *(part for message in messages for part in ("-m", message)))


@pytest.fixture
def repo(tmp_path: Path) -> Path:
    """Return a repository with main at one commit and dev branched from it."""
    _git(tmp_path, "init", "-q")
    _commit(tmp_path, "chore: start")
    _git(tmp_path, "branch", "-M", "main")
    _git(tmp_path, "switch", "-q", "-c", "dev")
    return tmp_path


def _block(repo: Path) -> str:
    result = subprocess.run(
        [sys.executable, str(TOOL), "--base", "main", "--head", "dev"],
        cwd=repo,
        capture_output=True,
        text=True,
        check=True,
    )
    return result.stdout


@pytest.mark.unit
def test_entry_keeps_breaking_footers_indented() -> None:
    """A breaking change keeps its footer under its own subject, as release-please reads it."""
    entry = release_override.entry("feat(config)!: drop x (#13)", "Why.\n\nBREAKING CHANGE: x is gone.\nRefs: y")
    assert entry == "feat(config)!: drop x (#13)\n  BREAKING CHANGE: x is gone."


@pytest.mark.unit
def test_entry_skips_a_non_conventional_subject() -> None:
    """Merge subjects and free text are no changelog entries."""
    assert release_override.entry("Merge main back into dev (#17)", "") is None


@pytest.mark.unit
def test_block_lists_dev_changes_oldest_first(repo: Path) -> None:
    """Each squashed pull request on dev becomes one entry inside the override markers."""
    _commit(repo, "fix(engine): a (#1)")
    _commit(repo, "feat(config)!: b (#2)", "BREAKING CHANGE: b changed.")
    _commit(repo, "ci: c (#3)")

    assert _block(repo) == (
        "BEGIN_COMMIT_OVERRIDE\n"
        "fix(engine): a (#1)\n\n"
        "feat(config)!: b (#2)\n  BREAKING CHANGE: b changed.\n\n"
        "ci: c (#3)\n"
        "END_COMMIT_OVERRIDE\n"
    )


@pytest.mark.unit
def test_block_skips_what_main_already_took(repo: Path) -> None:
    """A change an earlier squash merge carried to main is not listed again."""
    _commit(repo, "feat: shipped (#1)")
    _git(repo, "switch", "-q", "main")
    _commit(repo, "feat: everything from dev (#2)", "BEGIN_COMMIT_OVERRIDE\nfeat: shipped (#1)\nEND_COMMIT_OVERRIDE")
    _git(repo, "switch", "-q", "dev")
    _git(repo, "merge", "-q", "--no-ff", "-m", "Merge main back into dev (#3)", "main")
    _commit(repo, "fix: new (#4)")

    assert _block(repo) == "BEGIN_COMMIT_OVERRIDE\nfix: new (#4)\nEND_COMMIT_OVERRIDE\n"


@pytest.mark.unit
def test_block_is_empty_without_changes(repo: Path) -> None:
    """Nothing to list prints nothing, so the workflow leaves the body alone."""
    assert _block(repo) == ""
