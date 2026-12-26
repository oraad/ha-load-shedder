"""Tests for tools/dev_release.py, which plans the -dev pre-releases published from the dev branch."""

import importlib.util
import json
from pathlib import Path
import subprocess
import sys
from types import ModuleType

import pytest

TOOL = Path(__file__).parents[2] / "tools" / "dev_release.py"


def _load() -> ModuleType:
    spec = importlib.util.spec_from_file_location("dev_release", TOOL)
    assert spec is not None
    assert spec.loader is not None
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


dev_release = _load()


@pytest.fixture
def repo(tmp_path: Path) -> Path:
    """Return an empty git repository with a manifest at version 0.1.0-beta.1."""
    subprocess.run(["git", "init", "-q"], cwd=tmp_path, check=True)
    (tmp_path / "manifest.json").write_text(json.dumps({"version": "0.1.0-beta.1"}), encoding="utf-8")
    return tmp_path


def _git(repo: Path, *args: str) -> None:
    subprocess.run(
        ["git", "-c", "user.name=t", "-c", "user.email=t@t", *args],
        cwd=repo,
        check=True,
        capture_output=True,
    )


def _commit(repo: Path, message: str) -> None:
    _git(repo, "commit", "-q", "--allow-empty", "-m", message)


def _plan(repo: Path, *args: str) -> tuple[dict[str, str], str]:
    notes = repo / "notes.md"
    result = subprocess.run(
        [sys.executable, str(TOOL), "plan", "--manifest", "manifest.json", "--notes-file", str(notes), *args],
        cwd=repo,
        capture_output=True,
        text=True,
        check=True,
    )
    output = dict(line.split("=", 1) for line in result.stdout.splitlines() if "=" in line)
    return output, notes.read_text(encoding="utf-8") if notes.exists() else ""


@pytest.mark.unit
@pytest.mark.parametrize(
    ("subject", "body", "expected"),
    [
        ("feat: x", "", True),
        ("fix(config): x", "", True),
        ("perf!: x", "", True),
        ("refactor: x", "BREAKING CHANGE: y", True),
        ("refactor: x", "BREAKING-CHANGE: y", True),
        ("docs: x", "", False),
        ("ci: x", "", False),
        ("chore(main): release 0.1.0", "", False),
        ("Merge pull request #1", "", False),
        ("feature: x", "", False),
    ],
)
def test_is_releasable(subject: str, body: str, *, expected: bool) -> None:
    """Only feat, fix, perf and breaking changes reach testers."""
    assert dev_release.is_releasable(subject, body) is expected


@pytest.mark.unit
def test_base_version_ranks_above_a_beta() -> None:
    """Home Assistant sorts dev below beta, so a beta in the manifest raises the patch."""
    assert dev_release.base_version("0.1.0-beta.1", []) == "0.1.1"


@pytest.mark.unit
def test_base_version_raises_a_final_patch() -> None:
    """A released final version leads to the next patch."""
    assert dev_release.base_version("0.1.0", ["v0.1.0"]) == "0.1.1"


@pytest.mark.unit
def test_base_version_follows_a_newer_final_tag() -> None:
    """A final or beta dev has not merged back yet still raises the base; dev tags do not."""
    assert dev_release.base_version("0.1.0-beta.1", ["v0.1.0-beta.1", "v0.1.0"]) == "0.1.1"
    assert dev_release.base_version("0.1.0", ["v0.2.0-beta.1"]) == "0.2.1"
    assert dev_release.base_version("0.1.0-beta.1", ["v0.2.0-dev.3"]) == "0.1.1"


@pytest.mark.unit
def test_counter_is_per_base() -> None:
    """Only dev tags of the same base count, compared as numbers."""
    tags = ["v0.1.0-dev.4", "v0.1.1-dev.2", "v0.1.1-dev.10"]
    assert dev_release.next_dev_version("0.1.1", tags) == "0.1.1-dev.11"
    assert dev_release.next_dev_version("0.1.1", []) == "0.1.1-dev.1"


@pytest.mark.unit
def test_plan_skips_without_releasable_commits(repo: Path) -> None:
    """Docs and CI commits publish nothing."""
    _commit(repo, "chore: start")
    _git(repo, "tag", "v0.1.0-beta.1")
    _commit(repo, "docs: a")
    _commit(repo, "ci: b")

    output, _ = _plan(repo)

    assert output["release"] == "false"
    assert "version" not in output


@pytest.mark.unit
def test_plan_releases_a_fix(repo: Path) -> None:
    """Releasable commits since the last tag become the notes, oldest first."""
    _commit(repo, "chore: start")
    _git(repo, "tag", "v0.1.0-beta.1")
    _commit(repo, "fix: a")
    _commit(repo, "docs: b")
    _commit(repo, "feat(x): c")

    output, notes = _plan(repo)

    assert output == {"release": "true", "version": "0.1.1-dev.1", "tag": "v0.1.1-dev.1"}
    assert notes == "- fix: a\n- feat(x): c\n"


@pytest.mark.unit
def test_range_starts_at_the_newest_dev_tag(repo: Path) -> None:
    """Commits a previous dev pre-release already shipped are not listed again."""
    _commit(repo, "feat: old")
    _git(repo, "tag", "v0.1.1-dev.1")
    _commit(repo, "fix: new")

    output, notes = _plan(repo)

    assert output["version"] == "0.1.1-dev.2"
    assert "fix: new" in notes
    assert "feat: old" not in notes


@pytest.mark.unit
def test_known_tags_raise_the_counter(repo: Path) -> None:
    """A draft left by a failed run has no git tag but still takes its number."""
    _commit(repo, "chore: start")
    _git(repo, "tag", "v0.1.0-beta.1")
    _commit(repo, "fix: a")

    output, _ = _plan(repo, "--known-tag", "v0.1.1-dev.1")

    assert output["version"] == "0.1.1-dev.2"


@pytest.mark.unit
def test_force_releases_without_releasable_commits(repo: Path) -> None:
    """A manual run publishes even when nothing changed behaviour."""
    _commit(repo, "docs: a")

    output, notes = _plan(repo, "--force")

    assert output["release"] == "true"
    assert notes.startswith("Manual build of ")


@pytest.mark.unit
def test_merge_back_from_main_publishes_nothing(repo: Path) -> None:
    """Work squashed into main and released comes back to dev without being shipped again."""
    _commit(repo, "chore: start")
    _git(repo, "tag", "v0.1.0-beta.1")
    _git(repo, "branch", "-M", "dev")
    _git(repo, "branch", "main")
    _commit(repo, "feat: a")
    _commit(repo, "fix: b")
    _git(repo, "tag", "v0.1.1-dev.1")
    _git(repo, "switch", "-q", "main")
    _commit(repo, "feat: release dev (#20)")
    _commit(repo, "chore(main): release 0.1.1")
    _git(repo, "tag", "v0.1.1")
    _git(repo, "switch", "-q", "dev")
    _git(repo, "merge", "-q", "--no-ff", "-m", "Merge branch 'main' into dev", "main")

    output, _ = _plan(repo)
    assert output["release"] == "false"

    _commit(repo, "fix: after")
    output, notes = _plan(repo)
    assert output["version"] == "0.1.2-dev.1"
    assert notes == "- fix: after\n"


@pytest.mark.unit
def test_stale_dev_tags_keeps_the_newest() -> None:
    """Older -dev builds go, by version and counter; finals and betas never do."""
    tags = ["v0.1.1-dev.1", "v0.1.1-dev.10", "v0.1.1-dev.2", "v0.1.2-dev.1", "v0.1.1", "v0.1.1-beta.1"]
    assert dev_release.stale_dev_tags(tags, keep=2) == ["v0.1.1-dev.2", "v0.1.1-dev.1"]
    assert dev_release.stale_dev_tags(tags, keep=10) == []


@pytest.mark.unit
def test_stale_reads_tags_from_stdin(tmp_path: Path) -> None:
    """The workflow pipes the release list in and deletes what comes out."""
    result = subprocess.run(
        [sys.executable, str(TOOL), "stale", "--keep", "1"],
        cwd=tmp_path,
        input="v0.1.1-dev.1\nv0.1.1-dev.2\nv0.1.1\n\n",
        capture_output=True,
        text=True,
        check=True,
    )
    assert result.stdout == "v0.1.1-dev.1\n"
