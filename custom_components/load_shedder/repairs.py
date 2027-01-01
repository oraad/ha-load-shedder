"""
Repair issues of load_shedder.

``desired_issues`` works out which issues exist right now from the configuration and the latest snapshot;
``async_sync_issues`` raises the new ones and removes the ones that are resolved.
"""

from dataclasses import dataclass
from typing import TYPE_CHECKING

from custom_components.load_shedder.const import DOMAIN
from custom_components.load_shedder.coordinator.engine_types import EngineSnapshot, StateView
from custom_components.load_shedder.coordinator.reasons import Reason
from custom_components.load_shedder.data import SiteConfig
from custom_components.load_shedder.utils.units import has_unusable_unit
from homeassistant.components.repairs import ConfirmRepairFlow, RepairsFlow, RepairsFlowResult
from homeassistant.config_entries import ConfigEntryState
from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import issue_registry as ir
from homeassistant.helpers.http import current_request

if TYPE_CHECKING:
    from collections.abc import Collection

type IssueData = dict[str, str | int | float | None]

_BATTERY = "battery"
_GENERATOR_ALARMS = ("failed_start", "failed_run", "failed_stop")


@dataclass(frozen=True, slots=True)
class IssueSpec:
    """One issue that should exist now."""

    issue_id: str
    translation_key: str
    placeholders: dict[str, str]
    severity: ir.IssueSeverity
    data: IssueData | None = None
    subentry_id: str | None = None


def _sensor_checks(site: SiteConfig) -> list[tuple[str, tuple[str, ...]]]:
    """List every configured sensor with the kinds of reading the engine takes from it."""
    checks: list[tuple[str, tuple[str, ...]]] = []
    if site.site.house_load.entity_id is not None:
        checks.append((site.site.house_load.entity_id, ("power",)))
    for source in site.sources.values():
        if source.flow is not None:
            checks.append((source.flow.entity_id, ("power", "current")))
        if source.voltage is not None:
            if source.voltage.current_entity is not None:
                checks.append((source.voltage.current_entity, ("current",)))
            if source.voltage.voltage_entity is not None:
                checks.append((source.voltage.voltage_entity, ("voltage",)))
        checks.extend((entity_id, ("power",)) for entity_id in source.solar_entities)
        battery = source.battery
        if battery is not None:
            for entity_id, kind in (
                (battery.soc_entity, "percent"),
                (battery.power_entity, "power"),
                (battery.inverter_limit_entity, "power"),
                (battery.inverter_output_entity, "power"),
                (battery.voltage_entity, "voltage"),
            ):
                if entity_id is not None:
                    checks.append((entity_id, (kind,)))
    for load in site.loads.values():
        if load.power_entity is not None:
            checks.append((load.power_entity, ("power",)))
        if load.current_entity is not None:
            checks.append((load.current_entity, ("current",)))
    return checks


def _evidence_entities(site: SiteConfig) -> list[tuple[str, str, str]]:
    """List every evidence entity as (entity_id, owner name, owner subentry id)."""
    found: list[tuple[str, str, str]] = []
    for source in site.sources.values():
        specs = [*source.evidence, source.flow]
        if source.generator is not None:
            specs.append(source.generator.starting)
        found.extend((spec.entity_id, source.name, source.id) for spec in specs if spec is not None)
    for group in site.groups.values():
        found.extend(
            (spec.entity_id, group.name, group.id) for spec in (group.input_present, group.position) if spec is not None
        )
    return found


def _depends_on_house_load(site: SiteConfig) -> bool:
    """Say whether a cap is only measured through the house load."""
    for source in site.sources.values():
        if source.kind in ("grid", "generator") and source.cap is not None and source.flow is None:
            return True
        battery = source.battery
        has_limit = battery is not None and (
            battery.inverter_limit_w is not None or battery.inverter_limit_entity is not None
        )
        if battery is not None and has_limit and battery.inverter_output_entity is None:
            return True
    return False


def desired_issues(
    entry_id: str,
    site: SiteConfig,
    snapshot: EngineSnapshot,
    states: StateView,
    *,
    fights: Collection[str],
    house_seen: bool,
    grace_over: bool,
) -> dict[str, IssueSpec]:
    """
    Work out the issues that exist now.

    Returns:
        The issues by id; an id that is missing from the result is resolved.

    """
    found: dict[str, IssueSpec] = {}

    def add(
        key: str,
        subject: str,
        placeholders: dict[str, str],
        severity: ir.IssueSeverity = ir.IssueSeverity.WARNING,
        data: IssueData | None = None,
        subentry_id: str | None = None,
    ) -> None:
        issue_id = f"{entry_id}_{key}_{subject}" if subject else f"{entry_id}_{key}"
        found[issue_id] = IssueSpec(issue_id, key, placeholders, severity, data, subentry_id)

    known = set(site.sources) | {_BATTERY}
    for tier in site.tiers:
        for source_id in sorted((tier.allowed_sources | tier.band_applies_on) - known):
            add(
                "source_removed_referenced",
                f"{tier.id}_{source_id}",
                {"tier": tier.name, "source": source_id},
                ir.IssueSeverity.ERROR,
                subentry_id=tier.id,
            )
    tier_ids = {tier.id for tier in site.tiers}
    for load in site.loads.values():
        if load.tier_id not in tier_ids:
            add("tier_missing", load.id, {"name": load.name}, ir.IssueSeverity.ERROR, subentry_id=load.id)
    for load_id, status in snapshot.loads.items():
        load = site.loads[load_id]
        if status.state == "unmanaged" and status.reason.key == Reason.UNMANAGED and grace_over:
            add("entity_missing", load_id, {"name": load.name, "entity_id": load.entity_id}, subentry_id=load_id)
        if status.state == "locked_out":
            data: IssueData = {"entry_id": entry_id, "action": "clear_lockout", "target_id": load_id}
            add("lockout", load_id, {"name": load.name}, ir.IssueSeverity.ERROR, data, load_id)
    for entity_id, kinds in _sensor_checks(site):
        state = states(entity_id)
        if has_unusable_unit(state, *kinds) and state is not None:
            unit = state.attributes.get("unit_of_measurement")
            add("unit_unusable", entity_id, {"entity_id": entity_id, "unit": str(unit) if unit else "none"})
    if grace_over:
        for entity_id, name, owner_id in _evidence_entities(site):
            if states(entity_id) is None:
                add("evidence_entity_missing", entity_id, {"name": name, "entity_id": entity_id}, subentry_id=owner_id)
    for group_id in snapshot.conflict_groups:
        group = site.groups.get(group_id)
        add("evidence_conflict", group_id, {"name": group.name if group else group_id}, subentry_id=group_id)
    for source_id, step in snapshot.generators.items():
        if step.alarm in _GENERATOR_ALARMS:
            data = {"entry_id": entry_id, "action": "clear_failed", "target_id": source_id}
            add(step.alarm, source_id, {"name": site.sources[source_id].name}, ir.IssueSeverity.ERROR, data, source_id)
    for load_id in snapshot.not_responding:
        add("load_not_responding", load_id, {"name": site.loads[load_id].name}, subentry_id=load_id)
    for load_id in sorted(fights):
        add("controller_fight", load_id, {"name": site.loads[load_id].name}, subentry_id=load_id)
    if site.site.house_load.mode != "none" and grace_over and not house_seen and _depends_on_house_load(site):
        add("house_load_unavailable", "", {})
    return found


def _create(hass: HomeAssistant, entry_id: str, spec: IssueSpec) -> None:
    ir.async_create_issue(
        hass,
        DOMAIN,
        spec.issue_id,
        config_entry_id=entry_id,
        config_subentry_id=spec.subentry_id,
        is_fixable=spec.data is not None,
        severity=spec.severity,
        translation_key=spec.translation_key,
        translation_placeholders=spec.placeholders,
        data=spec.data,
    )


@callback
def async_reconcile_issues(hass: HomeAssistant, entry_id: str, desired: dict[str, IssueSpec]) -> set[str]:
    """
    Make the issues of this entry exactly the desired ones, keeping what the user did to those that stay.

    Returns:
        The ids of the issues that exist now.

    """
    with ir.async_refresh_issues(hass, DOMAIN, config_entry_id=entry_id):
        for spec in desired.values():
            _create(hass, entry_id, spec)
    return set(desired)


@callback
def async_sync_issues(hass: HomeAssistant, entry_id: str, current: set[str], desired: dict[str, IssueSpec]) -> set[str]:
    """
    Raise the desired issues and remove the ones that were raised before and are resolved now.

    Returns:
        The ids of the issues that exist now.

    """
    for issue_id in current - desired.keys():
        ir.async_delete_issue(hass, DOMAIN, issue_id)
    for spec in desired.values():
        _create(hass, entry_id, spec)
    return set(desired)


class ClearFlow(RepairsFlow):
    """Clear a lockout or a generator's failed latch after the administrator confirmed."""

    def __init__(self, entry_id: str, action: str, target_id: str) -> None:
        """Remember what to clear."""
        self._entry_id = entry_id
        self._action = action
        self._target_id = target_id

    async def async_step_init(self, user_input: dict[str, str] | None = None) -> RepairsFlowResult:
        """Go straight to the confirmation."""
        return await self.async_step_confirm()

    async def async_step_confirm(self, user_input: dict[str, str] | None = None) -> RepairsFlowResult:
        """Ask for confirmation, then clear."""
        if user_input is None:
            return self.async_show_form(step_id="confirm")
        entry = self.hass.config_entries.async_get_entry(self._entry_id)
        if entry is not None and entry.state is ConfigEntryState.LOADED:
            coordinator = entry.runtime_data.coordinator
            request = current_request.get()
            user = None if request is None else request.get("hass_user")
            user_id = None if user is None else user.id
            if self._action == "clear_lockout":
                await coordinator.async_clear_lockout(self._target_id, user_id=user_id)
            else:
                await coordinator.async_clear_failed_start(self._target_id, user_id=user_id)
        return self.async_create_entry(data={})


async def async_create_fix_flow(
    hass: HomeAssistant,
    issue_id: str,
    data: dict[str, str | int | float | None] | None,
) -> RepairsFlow:
    """
    Create the repair flow for an issue this integration raised.

    Returns:
        The flow that clears the latch of a lockout or a failed generator, a plain confirmation otherwise.

    """
    if data and data.get("action") in ("clear_lockout", "clear_failed"):
        return ClearFlow(str(data["entry_id"]), str(data["action"]), str(data["target_id"]))
    return ConfirmRepairFlow()
