"""
Typed config models and runtime data types for load_shedder.

Every model is a frozen dataclass; ``parse_entry`` builds them from a config entry
and its subentries. Access pattern: entry.runtime_data.coordinator
"""

from collections.abc import Mapping
from dataclasses import dataclass, replace
from datetime import time
from typing import TYPE_CHECKING, Any, Literal

from homeassistant.const import CONF_NAME
from homeassistant.util import dt as dt_util

from .const import (
    DEFAULT_BATTERY_FLOOR_PCT,
    DEFAULT_CAP_PROFILE,
    DEFAULT_CAP_TARGET_PCT,
    DEFAULT_EVIDENCE_MAX_AGE_S,
    DEFAULT_GENERATOR_COOLDOWN_S,
    DEFAULT_GENERATOR_FAIL_START_S,
    DEFAULT_GENERATOR_FAIL_STOP_S,
    DEFAULT_GENERATOR_MAX_RUN_S,
    DEFAULT_GENERATOR_MIN_RUN_S,
    DEFAULT_GENERATOR_REST_S,
    DEFAULT_GENERATOR_WARMUP_S,
    DEFAULT_MARGIN_W,
    DEFAULT_NOMINAL_V,
    DEFAULT_NOTIFY_RATE_LIMIT_S,
    DEFAULT_OVERRIDE_DURATIONS_MIN,
    DEFAULT_PAUSE_DURATIONS_MIN,
    DEFAULT_PF_AMPS_FROM_WATTS,
    DEFAULT_RESTORE_GAP_S,
    DEFAULT_SETTLE_S,
    DEFAULT_SLOW_SENSOR_WARN_S,
    LOGGER,
    NOMINAL_VOLTAGE_BY_COUNTRY,
    SUBENTRY_INPUT_GROUP,
    SUBENTRY_LOAD,
    SUBENTRY_SOURCE,
    SUBENTRY_TIER,
)

if TYPE_CHECKING:
    from homeassistant.config_entries import ConfigEntry

    from .coordinator import LoadShedderCoordinator


type EvidenceRole = Literal["flow", "position", "line_live", "status", "hint"]
type SourceKind = Literal["grid", "generator", "battery", "solar"]
type ActionKind = Literal[
    "turn_off",
    "set_number",
    "set_option",
    "set_hvac_mode",
    "set_preset",
    "set_temperature",
    "set_operation_mode",
    "set_water_temperature",
]


@dataclass(frozen=True, slots=True)
class EvidenceSpec:
    """One entity that tells the engine something about a source."""

    entity_id: str
    role: EvidenceRole
    threshold: float | None = None
    on_states: tuple[str, ...] = ()
    state_map: Mapping[str, str] | None = None
    max_age_s: float = DEFAULT_EVIDENCE_MAX_AGE_S
    sign: Literal[1, -1] = 1


@dataclass(frozen=True, slots=True)
class CapSpec:
    """Breaker cap of a source."""

    max_current_a: float | None
    max_power_w: float | None
    target_pct: float = DEFAULT_CAP_TARGET_PCT
    profile: Literal["strict", "tolerant"] = DEFAULT_CAP_PROFILE
    tolerant_over_pct: float | None = None
    tolerant_duration_s: float | None = None
    inverter_enforced: bool = False
    inverter_limit_entity: str | None = None


@dataclass(frozen=True, slots=True)
class VoltageSpec:
    """How to turn amps into watts for a source."""

    current_entity: str | None
    voltage_entity: str | None
    nominal_v: float
    min_v: float
    pf_estimate: float = DEFAULT_PF_AMPS_FROM_WATTS


@dataclass(frozen=True, slots=True)
class GeneratorSpec:
    """Generator control and run limits."""

    starting: EvidenceSpec | None
    warmup_s: float = DEFAULT_GENERATOR_WARMUP_S
    output_entity: str | None = None
    output_mode: Literal["hold", "pulse"] = "hold"
    start_soc_below: float | None = None
    start_load_above_w: float | None = None
    start_permission_entity: str | None = None
    stop_soc_above: float | None = None
    stop_load_below_w: float | None = None
    stop_when_source_available: str | None = None
    quiet_start: time | None = None
    quiet_end: time | None = None
    quiet_start_soc_below: float | None = None
    quiet_start_load_above_w: float | None = None
    min_run_s: float = DEFAULT_GENERATOR_MIN_RUN_S
    max_run_s: float | None = None
    cooldown_s: float = DEFAULT_GENERATOR_COOLDOWN_S
    rest_s: float = DEFAULT_GENERATOR_REST_S
    fail_start_s: float = DEFAULT_GENERATOR_FAIL_START_S
    fail_stop_s: float = DEFAULT_GENERATOR_FAIL_STOP_S
    household_may_start: bool = False


@dataclass(frozen=True, slots=True)
class BatterySpec:
    """Battery measurements and limits."""

    soc_entity: str | None
    voltage_entity: str | None
    power_entity: str | None
    power_sign: Literal[1, -1] = 1
    capacity_kwh: float | None = None
    capacity_entity: str | None = None
    inverter_limit_w: float | None = None
    inverter_limit_entity: str | None = None
    inverter_output_entity: str | None = None


@dataclass(frozen=True, slots=True)
class SourceSpec:
    """One supply source of the site."""

    id: str
    kind: SourceKind
    name: str
    evidence: tuple[EvidenceSpec, ...] = ()
    flow: EvidenceSpec | None = None
    cap: CapSpec | None = None
    voltage: VoltageSpec | None = None
    group_id: str | None = None
    generator: GeneratorSpec | None = None
    battery: BatterySpec | None = None
    solar_entities: tuple[str, ...] = ()


@dataclass(frozen=True, slots=True)
class InputGroupSpec:
    """Sources that share one physical input."""

    id: str
    name: str
    input_present: EvidenceSpec
    members: tuple[str, ...]
    mode: Literal["ats", "manual"] = "manual"
    preferred: str | None = None
    position: EvidenceSpec | None = None


@dataclass(frozen=True, slots=True)
class TierSpec:
    """A priority tier of loads."""

    id: str
    name: str
    level: int
    allowed_sources: frozenset[str]
    shed_below: float | None = None
    restore_above: float | None = None
    band_applies_on: frozenset[str] = frozenset({"battery"})
    permission_entity: str | None = None
    surplus_min_w: float | None = None
    stale_policy: Literal["hold", "shed"] = "hold"


@dataclass(frozen=True, slots=True)
class ShedAction:
    """What shedding a load does to its entity."""

    kind: ActionKind
    value: str | float | None = None


@dataclass(frozen=True, slots=True)
class LoadSpec:
    """One managed load."""

    id: str
    name: str
    entity_id: str
    tier_id: str
    order: int
    action: ShedAction
    power_entity: str | None
    current_entity: str | None
    rated_w: float
    surge_factor: float
    min_on_s: float
    min_off_s: float
    related_entities: tuple[str, ...] = ()
    override_allowed: bool = True


@dataclass(frozen=True, slots=True)
class HouseLoadSpec:
    """How the engine learns the house load."""

    mode: Literal["measured", "derived", "sum_of_loads", "none"]
    entity_id: str | None = None


@dataclass(frozen=True, slots=True)
class SiteSpec:
    """Site-wide settings."""

    name: str
    monitor_only: bool = True
    nominal_v: float = DEFAULT_NOMINAL_V
    battery_floor_pct: float = DEFAULT_BATTERY_FLOOR_PCT
    restore_gap_s: float = DEFAULT_RESTORE_GAP_S
    settle_s: float = DEFAULT_SETTLE_S
    margin_w: float = DEFAULT_MARGIN_W
    slow_sensor_warn_s: float = DEFAULT_SLOW_SENSOR_WARN_S
    override_durations_min: tuple[int, ...] = DEFAULT_OVERRIDE_DURATIONS_MIN
    pause_durations_min: tuple[int, ...] = DEFAULT_PAUSE_DURATIONS_MIN
    notify_targets: tuple[str, ...] = ()
    notify_rate_limit_s: float = DEFAULT_NOTIFY_RATE_LIMIT_S
    house_load: HouseLoadSpec = HouseLoadSpec("none")


@dataclass(frozen=True, slots=True)
class SiteConfig:
    """The whole parsed configuration of one site."""

    site: SiteSpec
    sources: Mapping[str, SourceSpec]
    groups: Mapping[str, InputGroupSpec]
    tiers: tuple[TierSpec, ...]
    loads: Mapping[str, LoadSpec]


def _sign(value: Any, field: str) -> Literal[1, -1]:
    """
    Check a sign field.

    Returns:
        1 or -1.

    Raises:
        ValueError: The value is anything else.

    """
    if isinstance(value, bool) or value not in (1, -1):
        msg = f"{field} must be 1 or -1, got {value!r}"
        raise ValueError(msg)
    return 1 if value == 1 else -1


def _evidence(data: Mapping[str, Any] | None) -> EvidenceSpec | None:
    if not data:
        return None
    return EvidenceSpec(
        entity_id=data["entity_id"],
        role=data["role"],
        threshold=data.get("threshold"),
        on_states=tuple(data.get("on_states", ())),
        state_map=dict(data["state_map"]) if data.get("state_map") else None,
        max_age_s=data.get("max_age_s", DEFAULT_EVIDENCE_MAX_AGE_S),
        sign=_sign(data.get("sign", 1), "sign"),
    )


def _required_evidence(data: Mapping[str, Any] | None) -> EvidenceSpec:
    spec = _evidence(data)
    if spec is None:
        msg = "evidence is required but empty"
        raise ValueError(msg)
    return spec


def _cap(data: Mapping[str, Any] | None) -> CapSpec | None:
    if not data:
        return None
    return CapSpec(
        max_current_a=data.get("max_current_a"),
        max_power_w=data.get("max_power_w"),
        target_pct=data.get("target_pct", DEFAULT_CAP_TARGET_PCT),
        profile=data.get("profile", DEFAULT_CAP_PROFILE),
        tolerant_over_pct=data.get("tolerant_over_pct"),
        tolerant_duration_s=data.get("tolerant_duration_s"),
        inverter_enforced=data.get("inverter_enforced", False),
        inverter_limit_entity=data.get("inverter_limit_entity"),
    )


def _voltage(data: Mapping[str, Any] | None) -> VoltageSpec | None:
    if not data:
        return None
    return VoltageSpec(
        current_entity=data.get("current_entity"),
        voltage_entity=data.get("voltage_entity"),
        nominal_v=data["nominal_v"],
        min_v=data["min_v"],
        pf_estimate=data.get("pf_estimate", DEFAULT_PF_AMPS_FROM_WATTS),
    )


def _time(value: str | time | None) -> time | None:
    if value is None or isinstance(value, time):
        return value
    parsed = dt_util.parse_time(value)
    if parsed is None:
        msg = f"invalid time {value!r}"
        raise ValueError(msg)
    return parsed


def _generator(data: Mapping[str, Any] | None) -> GeneratorSpec | None:
    if not data:
        return None
    return GeneratorSpec(
        starting=_evidence(data.get("starting")),
        warmup_s=data.get("warmup_s", DEFAULT_GENERATOR_WARMUP_S),
        output_entity=data.get("output_entity"),
        output_mode=data.get("output_mode", "hold"),
        start_soc_below=data.get("start_soc_below"),
        start_load_above_w=data.get("start_load_above_w"),
        start_permission_entity=data.get("start_permission_entity"),
        stop_soc_above=data.get("stop_soc_above"),
        stop_load_below_w=data.get("stop_load_below_w"),
        stop_when_source_available=data.get("stop_when_source_available"),
        quiet_start=_time(data.get("quiet_start")),
        quiet_end=_time(data.get("quiet_end")),
        quiet_start_soc_below=data.get("quiet_start_soc_below"),
        quiet_start_load_above_w=data.get("quiet_start_load_above_w"),
        min_run_s=data.get("min_run_s", DEFAULT_GENERATOR_MIN_RUN_S),
        max_run_s=data.get("max_run_s", DEFAULT_GENERATOR_MAX_RUN_S),
        cooldown_s=data.get("cooldown_s", DEFAULT_GENERATOR_COOLDOWN_S),
        rest_s=data.get("rest_s", DEFAULT_GENERATOR_REST_S),
        fail_start_s=data.get("fail_start_s", DEFAULT_GENERATOR_FAIL_START_S),
        fail_stop_s=data.get("fail_stop_s", DEFAULT_GENERATOR_FAIL_STOP_S),
        household_may_start=data.get("household_may_start", False),
    )


def _battery(data: Mapping[str, Any] | None) -> BatterySpec | None:
    if not data:
        return None
    return BatterySpec(
        soc_entity=data.get("soc_entity"),
        voltage_entity=data.get("voltage_entity"),
        power_entity=data.get("power_entity"),
        power_sign=_sign(data.get("power_sign", 1), "power_sign"),
        capacity_kwh=data.get("capacity_kwh"),
        capacity_entity=data.get("capacity_entity"),
        inverter_limit_w=data.get("inverter_limit_w"),
        inverter_limit_entity=data.get("inverter_limit_entity"),
        inverter_output_entity=data.get("inverter_output_entity"),
    )


def _source(subentry_id: str, data: Mapping[str, Any]) -> SourceSpec:
    return SourceSpec(
        id=subentry_id,
        kind=data["kind"],
        name=data["name"],
        evidence=tuple(_required_evidence(item) for item in data.get("evidence", ())),
        flow=_evidence(data.get("flow")),
        cap=_cap(data.get("cap")),
        voltage=_voltage(data.get("voltage")),
        group_id=None,
        generator=_generator(data.get("generator")),
        battery=_battery(data.get("battery")),
        solar_entities=tuple(data.get("solar_entities", ())),
    )


def _group(subentry_id: str, data: Mapping[str, Any]) -> InputGroupSpec:
    return InputGroupSpec(
        id=subentry_id,
        name=data["name"],
        input_present=_required_evidence(data["input_present"]),
        members=tuple(data.get("members", ())),
        mode=data.get("mode", "manual"),
        preferred=data.get("preferred"),
        position=_evidence(data.get("position")),
    )


def _tier(subentry_id: str, data: Mapping[str, Any]) -> TierSpec:
    return TierSpec(
        id=subentry_id,
        name=data["name"],
        level=int(data["level"]),
        allowed_sources=frozenset(data.get("allowed_sources", ())),
        shed_below=data.get("shed_below"),
        restore_above=data.get("restore_above"),
        band_applies_on=frozenset(data.get("band_applies_on", ("battery",))),
        permission_entity=data.get("permission_entity"),
        surplus_min_w=data.get("surplus_min_w"),
        stale_policy=data.get("stale_policy", "hold"),
    )


def _load(subentry_id: str, data: Mapping[str, Any]) -> LoadSpec:
    action = data["action"]
    return LoadSpec(
        id=subentry_id,
        name=data["name"],
        entity_id=data["entity_id"],
        tier_id=data["tier_id"],
        order=int(data["order"]),
        action=ShedAction(kind=action["kind"], value=action.get("value")),
        power_entity=data.get("power_entity"),
        current_entity=data.get("current_entity"),
        rated_w=data["rated_w"],
        surge_factor=data["surge_factor"],
        min_on_s=data["min_on_s"],
        min_off_s=data["min_off_s"],
        related_entities=tuple(data.get("related_entities", ())),
        override_allowed=data.get("override_allowed", True),
    )


def _site(data: Mapping[str, Any]) -> SiteSpec:
    house = data.get("house_load") or {}
    return SiteSpec(
        name=data.get(CONF_NAME, ""),
        monitor_only=data.get("monitor_only", True),
        nominal_v=data.get("nominal_v", DEFAULT_NOMINAL_V),
        battery_floor_pct=data.get("battery_floor_pct", DEFAULT_BATTERY_FLOOR_PCT),
        restore_gap_s=data.get("restore_gap_s", DEFAULT_RESTORE_GAP_S),
        settle_s=data.get("settle_s", DEFAULT_SETTLE_S),
        margin_w=data.get("margin_w", DEFAULT_MARGIN_W),
        slow_sensor_warn_s=data.get("slow_sensor_warn_s", DEFAULT_SLOW_SENSOR_WARN_S),
        override_durations_min=tuple(data.get("override_durations_min", DEFAULT_OVERRIDE_DURATIONS_MIN)),
        pause_durations_min=tuple(data.get("pause_durations_min", DEFAULT_PAUSE_DURATIONS_MIN)),
        notify_targets=tuple(data.get("notify_targets", ())),
        notify_rate_limit_s=data.get("notify_rate_limit_s", DEFAULT_NOTIFY_RATE_LIMIT_S),
        house_load=HouseLoadSpec(mode=house.get("mode", "none"), entity_id=house.get("entity_id")),
    )


def _membership(groups: Mapping[str, InputGroupSpec]) -> dict[str, str]:
    """
    Map each source to the group that lists it; the groups' ``members`` are the only truth.

    Returns:
        Group id by source id. A source listed by two groups keeps the first (a warning is logged).

    """
    membership: dict[str, str] = {}
    for group_id, group in groups.items():
        for source_id in group.members:
            if source_id in membership:
                LOGGER.warning(
                    "Source %s is listed by groups %s and %s; keeping %s",
                    source_id,
                    membership[source_id],
                    group_id,
                    membership[source_id],
                )
            else:
                membership[source_id] = group_id
    return membership


def parse_entry(entry: ConfigEntry) -> SiteConfig:
    """
    Build the typed site configuration from a config entry and its subentries.

    Returns:
        The parsed site, with tiers sorted by ascending level.

    """
    sources: dict[str, SourceSpec] = {}
    groups: dict[str, InputGroupSpec] = {}
    tiers: list[TierSpec] = []
    loads: dict[str, LoadSpec] = {}
    for subentry_id, subentry in entry.subentries.items():
        data = subentry.data
        subentry_type = subentry.subentry_type
        if subentry_type == SUBENTRY_SOURCE:
            sources[subentry_id] = _source(subentry_id, data)
        elif subentry_type == SUBENTRY_INPUT_GROUP:
            groups[subentry_id] = _group(subentry_id, data)
        elif subentry_type == SUBENTRY_TIER:
            tiers.append(_tier(subentry_id, data))
        elif subentry_type == SUBENTRY_LOAD:
            loads[subentry_id] = _load(subentry_id, data)
    tiers.sort(key=lambda tier: tier.level)
    membership = _membership(groups)
    sources = {sid: replace(source, group_id=membership.get(sid)) for sid, source in sources.items()}
    return SiteConfig(
        site=_site({**entry.data, **entry.options}),
        sources=sources,
        groups=groups,
        tiers=tuple(tiers),
        loads=loads,
    )


def nominal_voltage_for_country(country: str | None) -> float:
    """
    Return the mains voltage usually found in a country.

    Returns:
        The nominal voltage; 230 V when the country is unknown.

    """
    return NOMINAL_VOLTAGE_BY_COUNTRY.get(country or "", DEFAULT_NOMINAL_V)


type LoadShedderConfigEntry = ConfigEntry[LoadShedderRuntime]


@dataclass
class LoadShedderRuntime:
    """Runtime data stored on the config entry after a successful setup."""

    coordinator: LoadShedderCoordinator
