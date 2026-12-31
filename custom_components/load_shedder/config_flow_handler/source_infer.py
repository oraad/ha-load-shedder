"""
The steps of adding or editing a power source, without a flow: infer roles, share an input, finish the group.

The source flow calls them one step at a time; a caller that has every answer up front calls them in the same order:
``infer_new_sensors``, ``sharing_candidate``, ``start_shared``, ``set_shared_input`` when ``needs_input``,
``position_question`` and ``set_position``, ``finish_group``, ``apply_status_answers``, ``generator_section``. After
``start_shared`` the caller works on ``plan.data`` and ``plan.unmatched_states``, never on the answer it started from:
the status answers and the generator section go into ``plan.data``. ``async_infer_source`` does all of this in one call.
"""

from collections.abc import Mapping, Sequence
from dataclasses import dataclass, field
from typing import Any, Final

from custom_components.load_shedder.const import (
    DEFAULT_CAP_PROFILE,
    DEFAULT_CAP_TARGET_PCT,
    DEFAULT_MIN_VOLTAGE_PCT,
    DEFAULT_PF_AMPS_FROM_WATTS,
    DEFAULT_SLOW_SENSOR_WARN_S,
    SUBENTRY_INPUT_GROUP,
    SUBENTRY_SOURCE,
)
from homeassistant.config_entries import ConfigEntry, ConfigSubentry
from homeassistant.const import CONF_NAME
from homeassistant.core import HomeAssistant

from .groups import group_sensors, strip_group_sensors
from .live import async_update_interval_s, describe_entity, is_numeric_entity, live_text
from .site import site_nominal_v, subentry_data
from .staging import SERVER_OWNED
from .validators.roles import (
    SharedSplit,
    drop_line_live,
    entities_of,
    infer_battery,
    infer_external,
    infer_solar,
    line_live_threshold,
    position_hits,
    restore_status,
    split_shared,
)
from .validators.site import battery_ids
from .validators.source import (
    EXTERNAL_KINDS,
    HOLD_DOMAINS,
    SourceInvalid,
    build_generator,
    build_voltage,
    check_name,
    has_evidence,
    validate_group,
)

BREAKER_TARGET: Final = {"target_pct": DEFAULT_CAP_TARGET_PCT, "profile": "strict", "inverter_enforced": False}


@dataclass(frozen=True, slots=True)
class SensorAnswer:
    """The source inferred from the chosen sensors, with the states nobody recognised and notes for the user."""

    data: dict[str, Any]
    unmatched_states: tuple[str, ...]
    notes: tuple[str, ...]


@dataclass(slots=True)
class SharedPlan:
    """
    A new source that shares an inverter input with another one, and the group that will hold the input.

    ``joined_group`` is the existing group the new source joins, or None when a group is formed with the other source.
    ``original`` is the new source as inferred, before the shared sensors moved out of it.
    """

    source_id: str
    other_id: str
    other_title: str
    data: dict[str, Any]
    other_data: dict[str, Any]
    original: dict[str, Any]
    split: SharedSplit
    unmatched_states: tuple[str, ...]
    joined_group: str | None = None
    group_data: dict[str, Any] | None = None
    input_present: dict[str, Any] | None = None
    position: dict[str, Any] | None = None


@dataclass(frozen=True, slots=True)
class PositionQuestion:
    """The states of the shared position sensor, the group's members by id (title and kind) and the states they name."""

    entity_id: str
    states: tuple[str, ...]
    members: dict[str, tuple[str, str]]
    hits: dict[str, str]


def infer_new_sensors(
    hass: HomeAssistant,
    entry: ConfigEntry,
    kind: str,
    *,
    name: str,
    entity_ids: Sequence[str],
    signs: Mapping[str, int],
    capacity_kwh: float | None = None,
    breaker_a: float | None = None,
    shared: bool = False,
) -> SensorAnswer:
    """
    Infer the roles of the sensors chosen for a new source.

    ``shared`` says the source shares an input with another one, so it may have no evidence of its own.

    Returns:
        The kind, the name and the inferred sections, with a cap from the breaker size of a grid or generator.

    Raises:
        SourceInvalid: The name is blank or the sensors cannot be used.

    """
    name = check_name(name, CONF_NAME)
    infos = [describe_entity(hass, entity_id) for entity_id in entity_ids]
    if kind in EXTERNAL_KINDS:
        inferred = infer_external(infos, nominal_v=site_nominal_v(hass, entry), signs=signs, allow_empty=shared)
    elif kind == "battery":
        inferred = infer_battery(infos, signs=signs, capacity_kwh=capacity_kwh)
    else:
        inferred = infer_solar(infos)
    data = {"kind": kind, CONF_NAME: name, **inferred.data}
    if kind in EXTERNAL_KINDS and breaker_a:
        data["cap"] = {"max_current_a": breaker_a, **BREAKER_TARGET}
    return SensorAnswer(data, inferred.unmatched_states, inferred.notes)


def infer_changed_sensors(
    hass: HomeAssistant,
    entry: ConfigEntry,
    kind: str,
    *,
    name: str,
    entity_ids: Sequence[str],
    current: Mapping[str, Any],
    group: Mapping[str, Any] | None,
    member: bool,
) -> SensorAnswer:
    """
    Infer the roles of the sensors chosen for a stored source; sensors it already used keep their role and settings.

    ``group`` is the data of the group the source is in, whose sensors leave the source; ``member`` says the source is
    or will be in a group, so it may have no evidence of its own.

    Returns:
        The source with its name and inferred sections.

    Raises:
        SourceInvalid: The name is blank or the sensors cannot be used.

    """
    name = check_name(name, CONF_NAME)
    infos = [describe_entity(hass, entity_id) for entity_id in entity_ids]
    if kind in EXTERNAL_KINDS:
        nominal = site_nominal_v(hass, entry)
        inferred = infer_external(infos, nominal_v=nominal, signs={}, stored=current, allow_empty=member)
        new = {key: value for key, value in current.items() if key not in ("flow", "evidence", "voltage")}
        new |= inferred.data
        if group is not None:
            new = strip_group_sensors(new, group)
        _keep_voltage_settings(new, current, nominal)
        order = [item["role"] for item in current.get("evidence", ())]
        if "evidence" in new:
            new["evidence"].sort(key=lambda item: order.index(item["role"]) if item["role"] in order else len(order))
    elif kind == "battery":
        inferred = infer_battery(infos, signs={}, stored=current)
        new = {**current, **inferred.data}
    else:
        inferred = infer_solar(infos)
        new = {**current, **inferred.data}
    new[CONF_NAME] = name
    return SensorAnswer(new, inferred.unmatched_states, inferred.notes)


def _keep_voltage_settings(new: dict[str, Any], current: Mapping[str, Any], nominal: float) -> None:
    """Keep the voltage settings the user changed when no voltage sensor is left to carry them."""
    if "voltage" in new:
        return
    stored = current.get("voltage") or {}
    settings = {key: stored[key] for key in ("nominal_v", "min_v", "pf_estimate") if key in stored}
    kept = build_voltage(
        settings,
        None,
        nominal_v=nominal,
        min_v=round(nominal * DEFAULT_MIN_VOLTAGE_PCT / 100, 1),
        pf=DEFAULT_PF_AMPS_FROM_WATTS,
    )
    if kept is not None:
        new["voltage"] = kept


def _is_external(entry: ConfigEntry, subentry_id: str) -> bool:
    subentry = entry.subentries.get(subentry_id)
    return (
        subentry is not None
        and subentry.subentry_type == SUBENTRY_SOURCE
        and subentry.data.get("kind") in EXTERNAL_KINDS
    )


def sharing_candidate(entry: ConfigEntry, data: Mapping[str, Any]) -> ConfigSubentry | None:
    """
    Find the source a new grid or generator may share an inverter input with.

    Returns:
        The first grid or generator source that reads one of the same sensors, else the first such member of an input
        group that holds one of them; None when nothing is shared.

    """
    mine = entities_of(data)
    for subentry in entry.get_subentries_of_type(SUBENTRY_SOURCE):
        if subentry.data.get("kind") in EXTERNAL_KINDS and mine & entities_of(subentry.data):
            return subentry
    held = group_sensors(entry)
    for entity_id in sorted(mine & held.keys()):
        members = entry.subentries[held[entity_id]].data.get("members", ())
        if member := next((entry.subentries[m] for m in members if _is_external(entry, m)), None):
            return member
    return None


def _has_status(data: Mapping[str, Any]) -> bool:
    return any(item["role"] == "status" for item in data.get("evidence", ()))


def start_shared(entry: ConfigEntry, answer: SensorAnswer, *, source_id: str, other_id: str) -> SharedPlan:
    """
    Move what the new source and the other one read in common out of both, into the group that will hold it.

    When the other source is in a group, the new source joins it: what the group owns leaves the new source, and the
    shared status sensor becomes the group's position when it has none; otherwise it stays on the sources.

    Returns:
        The plan; its ``input_present`` is None when the input sensor still has to be asked for.

    """
    other = entry.subentries[other_id]
    split = split_shared(answer.data, other.data)
    plan = SharedPlan(
        source_id=source_id,
        other_id=other_id,
        other_title=other.title,
        data=split.new_data,
        other_data=split.other_data,
        original=answer.data,
        split=split,
        unmatched_states=answer.unmatched_states,
    )
    if not _has_status(plan.data):
        plan.unmatched_states = ()
    group_id = other.data.get("group_id")
    group = None if group_id is None else entry.subentries.get(group_id)
    if (
        group is not None
        and group.subentry_type == SUBENTRY_INPUT_GROUP
        and other.subentry_id in group.data.get("members", ())
    ):
        _join_group(plan, group, other)
        return plan
    plan.input_present = split.input_present
    return plan


def _join_group(plan: SharedPlan, group: ConfigSubentry, other: ConfigSubentry) -> None:
    """Put the new source in a group that already holds the input."""
    plan.joined_group = group.subentry_id
    plan.group_data = {**group.data, "members": [*group.data["members"], plan.source_id]}
    plan.input_present = group.data["input_present"]
    plan.data = strip_group_sensors(plan.data, group.data)
    plan.other_data = strip_group_sensors(plan.other_data, group.data)
    if (entity_id := plan.split.position_entity) is not None:
        held = (group.data.get("position") or {}).get("entity_id")
        if held is not None and entity_id != held:
            plan.data = restore_status(plan.data, plan.original, entity_id)
            plan.other_data = restore_status(plan.other_data, other.data, entity_id)
        elif held is None:
            return
    if not _has_status(plan.data):
        plan.unmatched_states = ()


def needs_input(plan: SharedPlan) -> bool:
    """
    Tell whether the sensor that shows the shared input is live still has to be asked for.

    Returns:
        True when neither the shared sensors nor a joined group give it.

    """
    return plan.input_present is None


def default_input_present(hass: HomeAssistant, entry: ConfigEntry, entity_id: str) -> dict[str, Any]:
    """
    Build the evidence that a shared input is live from one sensor, with the default threshold or on-state.

    Returns:
        Line-live evidence: half the site's nominal voltage for a numeric sensor, "on" otherwise.

    """
    present: dict[str, Any] = {"entity_id": entity_id, "role": "line_live"}
    if is_numeric_entity(hass, entity_id):
        present["threshold"] = line_live_threshold(site_nominal_v(hass, entry))
    else:
        present["on_states"] = ["on"]
    return present


def set_shared_input(hass: HomeAssistant, entry: ConfigEntry, plan: SharedPlan, entity_id: str | None) -> None:
    """
    Take the sensor that shows the shared input is live; it leaves both sources' own evidence.

    Raises:
        SourceInvalid: No sensor was chosen.

    """
    if not entity_id:
        raise SourceInvalid("evidence_required", "entity_id")
    plan.input_present = default_input_present(hass, entry, entity_id)
    plan.data = drop_line_live(plan.data, entity_id)
    plan.other_data = drop_line_live(plan.other_data, entity_id)


def _members(entry: ConfigEntry, plan: SharedPlan) -> dict[str, tuple[str, str]]:
    """
    List the members of the group being built: id to title and kind.

    Returns:
        The other source and the new one, or every member of the joined group and the new one.

    """
    ids = (
        list(plan.group_data["members"])
        if plan.joined_group is not None and plan.group_data is not None
        else [plan.other_id, plan.source_id]
    )
    members: dict[str, tuple[str, str]] = {}
    for member in ids:
        if member == plan.source_id:
            members[member] = (str(plan.data[CONF_NAME]), str(plan.data["kind"]))
        elif (subentry := entry.subentries.get(member)) is not None:
            members[member] = (subentry.title, str(subentry.data.get("kind")))
    return members


def position_question(hass: HomeAssistant, entry: ConfigEntry, plan: SharedPlan) -> PositionQuestion | None:
    """
    Ask which source is connected in each state of the shared position sensor.

    A sensor without states becomes the position with no map. A joined group that has a position keeps it.

    Side effects:
        Sets ``plan.position`` when the position sensor has no states, since there is nothing to ask.

    Returns:
        The states, the members and the member each state names; None when there is nothing to ask.

    """
    entity_id = plan.split.position_entity
    if entity_id is None:
        return None
    if plan.joined_group is not None and ((plan.group_data or {}).get("position") or {}).get("entity_id") is not None:
        return None
    states = describe_entity(hass, entity_id).options
    if not states:
        plan.position = {"entity_id": entity_id}
        return None
    members = _members(entry, plan)
    kinds = {member: kind for member, (_title, kind) in members.items()}
    return PositionQuestion(entity_id, states, members, position_hits(states, kinds))


def set_position(plan: SharedPlan, entity_id: str, state_map: Mapping[str, str]) -> None:
    """Take the position sensor with the member chosen for each state; a state without one is left out."""
    plan.position = {"entity_id": entity_id}
    if chosen := {state: member for state, member in state_map.items() if member}:
        plan.position["state_map"] = chosen


def finish_group(
    hass: HomeAssistant, entry: ConfigEntry, plan: SharedPlan, *, name: str, group_id: str | None = None
) -> None:
    """
    Build the group from the shared input evidence and the position.

    A new group is named after the other source and the new one. ``group_id`` is the id a new group will get and must
    be a fresh id: it only keeps that id out of the check that no member is taken by another group.

    Raises:
        SourceInvalid: The group is invalid.

    """
    joined = plan.joined_group
    if joined is not None and plan.group_data is not None:
        raw = dict(plan.group_data)
    else:
        raw = {"members": [plan.other_id, plan.source_id], "mode": "manual", "input_present": plan.input_present}
    if plan.position is not None:
        raw["position"] = plan.position
    own = joined if joined is not None else group_id
    taken = {
        member
        for group in entry.get_subentries_of_type(SUBENTRY_INPUT_GROUP)
        if group.subentry_id != own
        for member in group.data.get("members", ())
    }
    data = validate_group(raw, is_numeric=lambda entity_id: is_numeric_entity(hass, entity_id), taken=taken)
    if joined is not None and plan.group_data is not None:
        plan.group_data = {CONF_NAME: plan.group_data[CONF_NAME], **data}
        return
    plan.group_data = {CONF_NAME: f"{plan.other_title} / {name}", **data}


def apply_status_answers(data: dict[str, Any], answers: Mapping[str, str]) -> None:
    """Add what each unrecognised state means to every status sensor of the source."""
    for item in data["evidence"]:
        if item["role"] == "status":
            item["state_map"] = {**item.get("state_map", {}), **answers}


def generator_section(output_entity: str | None, household_may_start: bool) -> dict[str, Any]:
    """
    Build the generator settings of a new generator.

    Returns:
        A watched-only generator without an output; with one, it is held on when it is a switch, pulsed otherwise.

    """
    if output_entity is None:
        return build_generator({})
    mode = "hold" if output_entity.partition(".")[0] in HOLD_DOMAINS else "pulse"
    return build_generator(
        {
            "output": {"output_entity": output_entity, "output_mode": mode},
            "household_may_start": household_may_start,
        }
    )


def sensor_rows(data: Mapping[str, Any]) -> list[tuple[str, str, int]]:
    """
    List the sensors of a source, each with its role and direction.

    Returns:
        Tuples of entity id, role slug and sign; a sensor appears once, under its first role.

    """
    battery = data.get("battery") or {}
    voltage = data.get("voltage") or {}
    flow = data.get("flow") or {}
    rows: list[tuple[str | None, str, int]] = [(flow.get("entity_id"), "flow", flow.get("sign", 1))]
    rows += [
        (
            item["entity_id"],
            "line_voltage" if item["role"] == "line_live" and "threshold" in item else item["role"],
            1,
        )
        for item in data.get("evidence", ())
    ]
    rows += [(voltage.get("voltage_entity"), "voltage", 1), (voltage.get("current_entity"), "current", 1)]
    rows += [
        (battery.get("soc_entity"), "soc", 1),
        (battery.get("voltage_entity"), "battery_voltage", 1),
        (battery.get("power_entity"), "battery_power", battery.get("power_sign", 1)),
        (battery.get("capacity_entity"), "capacity", 1),
    ]
    rows += [(entity_id, "solar", 1) for entity_id in data.get("solar_entities", ())]
    seen: set[str] = set()
    found: list[tuple[str, str, int]] = []
    for entity_id, role, sign in rows:
        if entity_id and entity_id not in seen:
            seen.add(entity_id)
            found.append((entity_id, role, sign))
    return found


async def async_is_slow_sensor(hass: HomeAssistant, entry: ConfigEntry, data: Mapping[str, Any]) -> bool:
    """
    Tell whether the flow sensor of a source is too slow for its strict cap.

    Returns:
        True when the sensor updates slower than the site's warning limit and the cap is strict and not enforced by
        the inverter.

    """
    cap = data.get("cap")
    flow = data.get("flow")
    if cap is None or flow is None:
        return False
    if cap.get("profile", DEFAULT_CAP_PROFILE) != "strict" or cap.get("inverter_enforced", False):
        return False
    interval = await async_update_interval_s(hass, flow["entity_id"])
    warn_s = float(entry.options.get("slow_sensor_warn_s", DEFAULT_SLOW_SENSOR_WARN_S))
    return interval is not None and interval > warn_s


NO_SHARING: Final = "none"


@dataclass(frozen=True, slots=True, kw_only=True)
class InferRequest:
    """
    Every answer the admin panel has for a source, sent in one go; a missing answer is asked for.

    ``current`` is the stored data of a source being edited, and ``group`` the data of the group it is in; without
    ``current`` the source is new. ``shared_with`` is the id of the source to share an input with, or ``"none"`` to keep
    the new source apart; ``position_map`` and ``state_map`` map states to a member id and to a status value.
    """

    kind: str
    name: str
    entity_ids: Sequence[str]
    source_id: str
    group_id: str | None = None
    signs: Mapping[str, int] = field(default_factory=dict)
    capacity_kwh: float | None = None
    breaker_a: float | None = None
    shared_with: str | None = None
    can_start: bool = False
    output_entity: str | None = None
    household_may_start: bool = False
    input_entity: str | None = None
    position_map: Mapping[str, str] | None = None
    state_map: Mapping[str, str] = field(default_factory=dict)
    current: Mapping[str, Any] | None = None
    group: Mapping[str, Any] | None = None


@dataclass(slots=True)
class _Progress:
    """The answer worked out so far; ``asks`` stops the chain at the first question."""

    data: dict[str, Any]
    unmatched: tuple[str, ...]
    notes: list[str]
    asks: list[str] = field(default_factory=list)
    candidate: ConfigSubentry | None = None
    position: dict[str, Any] | None = None
    items: list[dict[str, Any]] = field(default_factory=list)
    warnings: list[str] = field(default_factory=list)


_MALFORMED = (KeyError, TypeError, AttributeError, ValueError)


def refused(field_name: str, key: str, sensor: str | None = None) -> dict[str, Any]:
    """
    Answer a request that cannot be worked out.

    Returns:
        The error by field and the sensor that caused it.

    """
    return {"errors": {field_name: key}, "sensor": sensor}


async def async_infer_source(hass: HomeAssistant, entry: ConfigEntry, request: InferRequest) -> dict[str, Any]:
    """
    Work out a new or edited source from the panel's answers, as the source flow would, without writing anything.

    A new source runs the flow's steps in order: infer the sensors, offer a source to share with, the shared input
    sensor, the position map, the group, the status answers, the generator's output. The first answer missing stops
    there; ``asks`` names it, plus ``state_map`` when unrecognised states are already known.

    Returns:
        ``errors`` and ``sensor`` when the answers cannot be used; otherwise the source ``data`` (never ``group_id``),
        its sensors' ``roles`` with live readings, ``unmatched_states``, ``notes``, ``warnings``, ``asks``, the
        ``shared_candidate``, the ``position`` question, and the ``items`` that change the group and the other source.

    """
    if request.group_id is not None and request.group_id in entry.subentries:
        return refused("base", "invalid_format")
    try:
        if request.current is not None:
            progress = _edit(hass, entry, request, request.current)
        else:
            progress = _add(hass, entry, request)
    except SourceInvalid as err:
        return refused(err.field, err.key, err.sensor)
    except _MALFORMED:
        if request.current is None:
            raise
        return refused("base", "invalid_format")
    if not progress.asks and await async_is_slow_sensor(hass, entry, progress.data):
        progress.warnings.append("slow_sensor")
    data = {key: value for key, value in progress.data.items() if key not in SERVER_OWNED}
    candidate = progress.candidate
    return {
        "data": data,
        "roles": [
            {"entity_id": entity_id, "role": role, "sign": sign, "text": live_text(hass, entity_id, sign)}
            for entity_id, role, sign in sensor_rows(data)
        ],
        "unmatched_states": list(progress.unmatched),
        "notes": progress.notes,
        "warnings": progress.warnings,
        "asks": progress.asks,
        "shared_candidate": None if candidate is None else {"id": candidate.subentry_id, "name": candidate.title},
        "position": progress.position,
        "items": progress.items,
    }


def _edit(hass: HomeAssistant, entry: ConfigEntry, request: InferRequest, current: Mapping[str, Any]) -> _Progress:
    answer = infer_changed_sensors(
        hass,
        entry,
        request.kind,
        name=request.name,
        entity_ids=request.entity_ids,
        current=current,
        group=request.group,
        member=request.group is not None,
    )
    progress = _Progress(answer.data, answer.unmatched_states, list(answer.notes))
    _status(progress, request)
    return progress


def _status(progress: _Progress, request: InferRequest) -> bool:
    """
    Apply the answers for the unrecognised states, or ask for them.

    Returns:
        True when every unrecognised state has an answer.

    """
    if not progress.unmatched:
        return True
    if not set(progress.unmatched) <= request.state_map.keys():
        progress.asks.append("state_map")
        return False
    apply_status_answers(progress.data, {state: request.state_map[state] for state in progress.unmatched})
    return True


def _ask(progress: _Progress, question: str) -> _Progress:
    """
    Stop at a missing answer; the unrecognised states already known are asked for too.

    Returns:
        The progress.

    """
    progress.asks.append(question)
    if progress.unmatched:
        progress.asks.append("state_map")
    return progress


def _shared_id(entry: ConfigEntry, request: InferRequest) -> str | None:
    """
    Read the source the new one shares an input with.

    Returns:
        Its id; None when the source is kept apart, not asked yet, or not a grid or generator.

    Raises:
        SourceInvalid: The id is not a grid or generator source of this site.

    """
    shared = request.shared_with
    if request.kind not in EXTERNAL_KINDS or shared is None or shared == NO_SHARING:
        return None
    if not _is_external(entry, shared):
        raise SourceInvalid("invalid_format", "shared_with")
    return shared


def _add(hass: HomeAssistant, entry: ConfigEntry, request: InferRequest) -> _Progress:
    kind = request.kind
    if kind == "battery" and battery_ids(subentry_data(entry, SUBENTRY_SOURCE)):
        raise SourceInvalid("battery_exists")
    shared = _shared_id(entry, request)
    answer = infer_new_sensors(
        hass,
        entry,
        kind,
        name=request.name,
        entity_ids=request.entity_ids,
        signs=request.signs,
        capacity_kwh=request.capacity_kwh,
        breaker_a=request.breaker_a,
        shared=shared is not None,
    )
    progress = _Progress(answer.data, answer.unmatched_states, list(answer.notes))
    if kind in EXTERNAL_KINDS and request.shared_with is None:
        if (candidate := sharing_candidate(entry, answer.data)) is not None:
            progress.candidate = candidate
            return _ask(progress, "shared_with")
    if shared is not None and not _share(hass, entry, request, answer, progress, shared):
        return progress
    if not _status(progress, request):
        return progress
    if kind == "generator":
        if request.can_start and not request.output_entity:
            return _ask(progress, "output_entity")
        output = request.output_entity if request.can_start else None
        progress.data["generator"] = generator_section(output, request.household_may_start)
    return progress


def _share(
    hass: HomeAssistant,
    entry: ConfigEntry,
    request: InferRequest,
    answer: SensorAnswer,
    progress: _Progress,
    shared: str,
) -> bool:
    """
    Move the shared sensors into a group and work out the writes to the group and the other source.

    Returns:
        True when the group is complete; False when an answer is missing.

    Raises:
        SourceInvalid: A new group has no id from the page, or the group is invalid.

    """
    plan = start_shared(entry, answer, source_id=request.source_id, other_id=shared)
    progress.data, progress.unmatched = plan.data, plan.unmatched_states
    if needs_input(plan):
        if not request.input_entity:
            _ask(progress, "input_entity")
            return False
        set_shared_input(hass, entry, plan, request.input_entity)
    if (question := position_question(hass, entry, plan)) is not None:
        progress.position = {
            "entity_id": question.entity_id,
            "states": list(question.states),
            "map": dict(question.hits if request.position_map is None else request.position_map),
            "members": [{"id": member, "name": title} for member, (title, _kind) in question.members.items()],
        }
        if request.position_map is None:
            _ask(progress, "position_map")
            return False
        set_position(plan, question.entity_id, request.position_map)
    new_group = request.group_id if plan.joined_group is None else None
    if plan.joined_group is None and not new_group:
        raise SourceInvalid("invalid_format")
    try:
        finish_group(hass, entry, plan, name=plan.data[CONF_NAME], group_id=new_group)
    except SourceInvalid as err:
        raise SourceInvalid(err.key) from err
    progress.data = plan.data
    if not (has_evidence(plan.data) and has_evidence(plan.other_data)):
        progress.notes.append("cannot_tell_apart")
    progress.items = _group_items(entry, plan, new_group)
    return True


def _patch(before: Mapping[str, Any], after: Mapping[str, Any]) -> dict[str, Any]:
    """
    Describe how an item changes as the top-level keys to set and to remove; the server's own keys are left out.

    Returns:
        ``set`` and ``unset``.

    """
    return {
        "set": {
            key: value
            for key, value in after.items()
            if key not in SERVER_OWNED and (key not in before or before[key] != value)
        },
        "unset": [key for key in before if key not in after and key not in SERVER_OWNED],
    }


def _group_items(entry: ConfigEntry, plan: SharedPlan, new_group: str | None) -> list[dict[str, Any]]:
    """
    List the changes that put the new source in its group: the group added or updated, the other source updated.

    Returns:
        The change items, the group first.

    """
    group_data = dict(plan.group_data or {})
    if plan.joined_group is None:
        items: list[dict[str, Any]] = [{"op": "add", "type": SUBENTRY_INPUT_GROUP, "id": new_group, "data": group_data}]
    else:
        stored = entry.subentries[plan.joined_group].data
        items = [{"op": "update", "id": plan.joined_group, **_patch(stored, group_data)}]
    other = _patch(entry.subentries[plan.other_id].data, plan.other_data)
    if other["set"] or other["unset"]:
        items.append({"op": "update", "id": plan.other_id, **other})
    return items
