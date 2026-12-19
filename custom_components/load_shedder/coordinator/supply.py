"""Decide which source supplies the house; when unsure, say ambiguous, never guess the bigger source."""

from collections.abc import Mapping
from dataclasses import dataclass

from custom_components.load_shedder.coordinator.evidence import Presence
from custom_components.load_shedder.data import InputGroupSpec, SiteConfig

_DECISIVE_ROLES = frozenset({"flow", "position"})


@dataclass
class GroupResult:
    """Which member of a shared input is connected, or why that is not known."""

    connected: str | None
    candidates: frozenset[str]
    ambiguous: bool
    conflict: bool
    evidence: str


@dataclass
class SupplyState:
    """The source that supplies the house now."""

    state: str
    candidates: frozenset[str]
    evidence: str


def _decisive_members(group: InputGroupSpec, members: Mapping[str, Presence], position: str | None) -> list[str]:
    """Members whose flow or position evidence says they are connected."""
    decisive = [
        member
        for member in group.members
        if (presence := members.get(member)) is not None
        and presence.connected is True
        and presence.decided_by in _DECISIVE_ROLES
    ]
    if position in group.members and position not in decisive:
        decisive.append(position)
    return decisive


def infer_group(
    group: InputGroupSpec,
    input_present: bool | None,
    members: Mapping[str, Presence],
    position: str | None,
) -> GroupResult:
    """Apply the shared-input truth table (spec 2.2) to one group."""
    if input_present is False:
        flowing = [
            member
            for member in group.members
            if (presence := members.get(member)) is not None
            and presence.connected is True
            and presence.decided_by == "flow"
        ]
        if flowing:
            note = f"input absent but {', '.join(flowing)} shows flow"
            return GroupResult(None, frozenset(flowing), True, True, note)
        return GroupResult(None, frozenset(), False, False, "input absent: no external source connected")
    input_note = "input present" if input_present else "input unknown"

    decisive = _decisive_members(group, members, position)
    if len(decisive) == 1:
        return GroupResult(decisive[0], frozenset(), False, False, f"{decisive[0]} decided by flow or position")
    if len(decisive) > 1:
        return GroupResult(None, frozenset(decisive), True, True, "flow or position evidence disagrees")

    available = {member: (p.available if (p := members.get(member)) is not None else None) for member in group.members}
    live = {member for member, value in available.items() if value is True}
    missing = {member for member, value in available.items() if value is None}
    candidates = live | missing

    if input_present is None:
        # Without the input reading, elimination only narrows the candidates; it never asserts a connection.
        if group.mode == "ats" and group.preferred is not None and group.preferred in live:
            candidates = {group.preferred}
        if candidates:
            return GroupResult(
                None, frozenset(candidates), True, False, f"{input_note}, cannot tell {sorted(candidates)}"
            )
    if group.mode == "ats" and group.preferred in live:
        return GroupResult(group.preferred, frozenset(), False, False, f"{input_note}, ats prefers {group.preferred}")
    if len(candidates) == 1:
        (only,) = candidates
        how = "only live" if only in live else "others have no live line"
        return GroupResult(only, frozenset(), False, False, f"{input_note}, {only} {how}")
    if not candidates:
        return GroupResult(
            None,
            frozenset(group.members),
            True,
            input_present is True,
            f"{input_note} but no member line is live",
        )
    return GroupResult(None, frozenset(candidates), True, False, f"{input_note}, cannot tell {sorted(candidates)}")


def _external_states(
    config: SiteConfig,
    presences: Mapping[str, Presence],
    groups: Mapping[str, GroupResult],
) -> tuple[dict[str, bool | None], set[str], dict[str, str]]:
    """Per external source: connected tri-state, group-ambiguous ones, and the evidence text."""
    order = [sid for sid, s in config.sources.items() if s.kind == "grid"]
    order += [sid for sid, s in config.sources.items() if s.kind == "generator"]
    states: dict[str, bool | None] = {}
    ambiguous: set[str] = set()
    notes: dict[str, str] = {}
    for sid in order:
        group_id = config.sources[sid].group_id
        group = groups.get(group_id) if group_id else None
        presence = presences.get(sid)
        if group_id and group is None:
            states[sid] = None
            notes[sid] = f"{sid}: group {group_id} unknown"
        elif group is None:
            states[sid] = None if presence is None else presence.connected
            notes[sid] = f"{sid}: {'no evidence' if presence is None else presence.evidence}"
        elif group.ambiguous and sid in group.candidates:
            states[sid] = None
            ambiguous.add(sid)
            notes[sid] = f"{sid}: {group.evidence}"
        else:
            states[sid] = group.connected == sid
            notes[sid] = f"{sid}: {group.evidence}"
    return states, ambiguous, notes


def connected_states(
    config: SiteConfig,
    presences: Mapping[str, Presence],
    groups: Mapping[str, GroupResult],
) -> dict[str, bool | None]:
    """Whether each external source is connected, after its shared-input group has decided (spec 2.2)."""
    return _external_states(config, presences, groups)[0]


def resolve_supply(
    config: SiteConfig,
    presences: Mapping[str, Presence],
    groups: Mapping[str, GroupResult],
) -> SupplyState:
    """Pick the supplying source: grid over generators, configured order; unsure means ambiguous."""
    states, ambiguous, notes = _external_states(config, presences, groups)
    order = list(states)
    connected = [sid for sid in order if states[sid] is True]
    if connected:
        first = connected[0]
        higher_unknown = [sid for sid in order[: order.index(first)] if states[sid] is None]
        if higher_unknown:
            candidates = frozenset([*higher_unknown, first])
            return SupplyState("ambiguous", candidates, f"{notes[first]}; higher-precedence source unknown")
        return SupplyState(first, frozenset(), notes[first])
    unknown = {sid for sid in order if states[sid] is None}
    if ambiguous:
        candidates = frozenset(ambiguous | unknown)
        return SupplyState("ambiguous", candidates, "; ".join(notes[sid] for sid in sorted(candidates)))
    if unknown:
        return SupplyState("undetermined", frozenset(), "; ".join(notes[sid] for sid in order if sid in unknown))
    if any(s.kind == "battery" for s in config.sources.values()):
        return SupplyState("battery", frozenset(), "no external source connected")
    return SupplyState("off", frozenset(), "no external source connected, no battery")
