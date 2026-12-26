"""List dev's changes for the squash merge of dev into main, as a release-please commit override.

main only takes squash or rebase merges, and dev holds merge commits, so a pull request from dev into main lands as
one squashed commit. release-please would read that one commit and lose every change in it. It reads a
BEGIN_COMMIT_OVERRIDE section in the merged pull request's body instead, one entry per change with its breaking-change
footer; .github/workflows/release-override.yml writes this section into the pull request from dev into main.

A change an earlier squash already carried to main is left out: its subject is found in main's commit messages. The
squashed pull requests' subjects end in their number, so they do not collide.
"""

import argparse
import re
import subprocess

_CONVENTIONAL = re.compile(r"^[a-z]+(\([^)]*\))?!?: \S")
_FOOTER = re.compile(r"^BREAKING[ -]CHANGE: ")


def entry(subject: str, body: str) -> str | None:
    """Return one override entry, or None for a subject that is no conventional commit."""
    if not _CONVENTIONAL.match(subject):
        return None
    footers = [f"  {line}" for line in body.splitlines() if _FOOTER.match(line)]
    return "\n".join([subject, *footers])


def _git(*args: str) -> str:
    return subprocess.run(["git", *args], capture_output=True, text=True, check=True).stdout


def override(base: str, head: str) -> str:
    """Return the override section for the changes on head that base has not taken yet."""
    taken = {line.strip() for line in _git("log", "--format=%B", base).splitlines()}
    log = _git("log", "--reverse", "--no-merges", "--format=%s%x00%b%x1e", f"{base}..{head}")
    entries = []
    for record in log.split("\x1e"):
        if "\x00" not in record:
            continue
        subject, body = record.strip("\n").split("\x00", 1)
        if subject in taken:
            continue
        if (text := entry(subject, body)) is not None:
            entries.append(text)
    if not entries:
        return ""
    return "BEGIN_COMMIT_OVERRIDE\n" + "\n\n".join(entries) + "\nEND_COMMIT_OVERRIDE\n"


def main() -> None:
    """Print the override section for head against base."""
    parser = argparse.ArgumentParser(description="List dev's changes as a release-please commit override.")
    parser.add_argument("--base", required=True, help="the branch the pull request merges into, e.g. origin/main")
    parser.add_argument("--head", required=True, help="the branch the pull request merges, e.g. origin/dev")
    args = parser.parse_args()
    print(override(args.base, args.head), end="")


if __name__ == "__main__":
    main()
