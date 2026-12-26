"""Plan a -dev pre-release for .github/workflows/dev-release.yml.

Reads the commits on HEAD since the last -dev pre-release, leaving out those a final or beta release already shipped
(they come back to dev when main is merged into it), and decides whether one of them changes behaviour for users
(feat, fix, perf or a breaking change). If so, it picks the next version, X.Y.Z-dev.N, and writes the release notes.
Prints `release=`, `version=` and `tag=` lines for $GITHUB_OUTPUT. Nothing is committed: the workflow writes the
version into manifest.json on the runner only.

`stale` reads release tags on stdin and prints the -dev ones beyond the newest few. The Marketplace reads only the
newest page of releases, so piling up -dev builds would hide the stable release from users without pre-releases.
"""

import argparse
from collections.abc import Iterable
import json
from pathlib import Path
import re
import subprocess
import sys

_RELEASABLE = re.compile(r"^(feat|fix|perf)(\([^)]*\))?!?: ")
_BREAKING = re.compile(r"^BREAKING[ -]CHANGE:", re.MULTILINE)
_VERSION = re.compile(r"^(\d+)\.(\d+)\.(\d+)(?:-[0-9A-Za-z.-]+)?$")
# A final or a pre-release other than -dev, such as a beta cut on main with Release-As.
_RELEASE_TAG = re.compile(r"^v(\d+)\.(\d+)\.(\d+)(?!-dev\.)(?:-[0-9A-Za-z.-]+)?$")

_DEV_TAG = re.compile(r"^v(\d+\.\d+\.\d+)-dev\.(\d+)$")

type Version = tuple[int, int, int]


def is_releasable(subject: str, body: str) -> bool:
    """Return whether a commit changes behaviour for users."""
    return bool(_RELEASABLE.match(subject) or _BREAKING.search(body))


def _parse(version: str) -> Version:
    match = _VERSION.match(version)
    if match is None:
        msg = f"manifest.json carries no X.Y.Z version: {version!r}"
        raise SystemExit(msg)
    major, minor, patch = (int(part) for part in match.groups())
    return major, minor, patch


def _format(version: Version) -> str:
    return ".".join(str(part) for part in version)


def base_version(manifest_version: str, tags: Iterable[str]) -> str:
    """Return the version the next -dev pre-release counts up from.

    It is one patch above both the manifest version and the newest final or beta tag. Home Assistant sorts dev below
    alpha, beta and rc, so 0.1.0-dev.1 would rank below 0.1.0-beta.1 and testers on the beta would get no update.
    """
    releases = [_parse(manifest_version)]
    releases += [
        (int(match[1]), int(match[2]), int(match[3])) for tag in tags if (match := _RELEASE_TAG.match(tag)) is not None
    ]
    major, minor, patch = max(releases)
    return _format((major, minor, patch + 1))


def next_dev_version(base: str, tags: Iterable[str]) -> str:
    """Return the next X.Y.Z-dev.N for a base, counting only the -dev tags of that base."""
    pattern = re.compile(rf"^v{re.escape(base)}-dev\.(\d+)$")
    numbers = [int(match[1]) for tag in tags if (match := pattern.match(tag)) is not None]
    return f"{base}-dev.{max(numbers, default=0) + 1}"


def stale_dev_tags(tags: Iterable[str], keep: int) -> list[str]:
    """Return the -dev tags beyond the newest `keep`, newest first."""
    dev = [(_parse(match[1]), int(match[2]), tag) for tag in tags if (match := _DEV_TAG.match(tag)) is not None]
    return [tag for *_, tag in sorted(dev, reverse=True)[keep:]]


def _git(*args: str) -> str:
    return subprocess.run(["git", *args], capture_output=True, text=True, check=True).stdout


def _range_start() -> str | None:
    for pattern in ("v*-dev.*", "v*"):
        result = subprocess.run(
            ["git", "describe", "--tags", "--abbrev=0", "--match", pattern, "HEAD"],
            capture_output=True,
            text=True,
            check=False,
        )
        if result.returncode == 0:
            return result.stdout.strip()
    return None


def _commits(start: str | None, tags: Iterable[str]) -> list[tuple[str, str]]:
    revisions = [f"{start}..HEAD" if start else "HEAD"]
    shipped = [tag for tag in tags if _RELEASE_TAG.match(tag)]
    if shipped:
        revisions += ["--not", *shipped]
    log = _git("log", "--reverse", "--no-merges", "--format=%s%x00%b%x1e", *revisions)
    commits = []
    for record in log.split("\x1e"):
        if "\x00" in record:
            subject, body = record.strip("\n").split("\x00", 1)
            commits.append((subject, body))
    return commits


def main() -> None:
    """Run the plan or stale command."""
    parser = argparse.ArgumentParser(description="Plan -dev pre-releases.")
    commands = parser.add_subparsers(dest="command", required=True)
    plan = commands.add_parser("plan", help="print the plan for $GITHUB_OUTPUT and write the notes")
    plan.add_argument("--manifest", type=Path, required=True)
    plan.add_argument("--notes-file", type=Path, required=True)
    plan.add_argument("--force", action="store_true", help="publish even without a releasable commit")
    plan.add_argument("--known-tag", action="append", default=[], help="a tag without a git tag, e.g. a draft")
    stale = commands.add_parser("stale", help="print the -dev tags on stdin beyond the newest --keep")
    stale.add_argument("--keep", type=int, required=True)
    args = parser.parse_args()

    if args.command == "stale":
        for tag in stale_dev_tags(sys.stdin.read().split(), args.keep):
            print(tag)
        return

    git_tags = _git("tag", "--list", "v*").split()
    subjects = [subject for subject, body in _commits(_range_start(), git_tags) if is_releasable(subject, body)]
    if not subjects and not args.force:
        print("release=false")
        return

    tags = [*git_tags, *args.known_tag]
    manifest_version = json.loads(args.manifest.read_text(encoding="utf-8"))["version"]
    version = next_dev_version(base_version(manifest_version, tags), tags)

    lines = [f"- {subject}" for subject in subjects]
    if not lines:
        lines = [f"Manual build of {_git('rev-parse', '--short', 'HEAD').strip()}."]
    args.notes_file.write_text("\n".join(lines) + "\n", encoding="utf-8")
    print("release=true")
    print(f"version={version}")
    print(f"tag=v{version}")


if __name__ == "__main__":
    main()
