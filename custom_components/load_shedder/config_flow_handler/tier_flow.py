"""Subentry flow of a priority tier: which sources it may use, its battery band, permission and stale policy."""

from collections.abc import Mapping
from typing import Any

from custom_components.load_shedder.const import SUBENTRY_TIER
from homeassistant.config_entries import ConfigEntry, ConfigSubentry, ConfigSubentryFlow, SubentryFlowResult
from homeassistant.helpers.selector import SelectOptionDict

from .schemas.tier import tier_schema
from .site import BATTERY, external_options, source_of_kind
from .validators.source import SourceInvalid
from .validators.tier import BAND, build_tier


def _form_shaped(stored: Mapping[str, Any]) -> dict[str, Any]:
    """
    Turn stored tier data into the shape of the form (the band as a section).

    Returns:
        The form values.

    """
    band = {key: stored[key] for key in ("shed_below", "restore_above", "band_applies_on") if key in stored}
    return {**stored, BAND: band}


class TierSubentryFlow(ConfigSubentryFlow):
    """Add or reconfigure a priority tier."""

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """
        Ask for the tier's name, level, allowed sources, band, permission and stale policy.

        Returns:
            The form, or the created tier.

        """
        return await self._form("user", user_input, None)

    async def async_step_reconfigure(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """
        Ask again, pre-filled from the stored tier.

        Returns:
            The form, or the updated tier.

        """
        return await self._form("reconfigure", user_input, self._get_reconfigure_subentry())

    async def _form(
        self, step_id: str, user_input: dict[str, Any] | None, subentry: ConfigSubentry | None
    ) -> SubentryFlowResult:
        entry = self._get_entry()
        own_id = None if subentry is None else subentry.subentry_id
        options = self._source_options(entry)
        choices = {option["value"] for option in options}
        if not options:
            return self.async_abort(reason="no_sources")
        battery = source_of_kind(entry, BATTERY)
        has_solar = source_of_kind(entry, "solar") is not None
        levels = [level for sid, level in self._levels(entry) if sid != own_id]
        band_unit = None if battery is None else self._band_unit(battery)
        errors: dict[str, str] = {}
        if user_input is not None:
            try:
                data = build_tier(
                    user_input,
                    taken_levels=levels,
                    allowed_choices=choices,
                    has_battery=battery is not None,
                    has_solar=has_solar,
                    band_unit=band_unit or "%",
                )
            except SourceInvalid as err:
                errors[err.field] = err.key
            else:
                if subentry is None:
                    return self.async_create_entry(title=data["name"], data=data)
                return self.async_update_and_abort(entry, subentry, title=data["name"], data=data)
        current: Mapping[str, Any] = {}
        if user_input is not None:
            current = user_input
        elif subentry is not None:
            stored = dict(subentry.data)
            stored["allowed_sources"] = [source for source in stored.get("allowed_sources", ()) if source in choices]
            current = _form_shaped(stored)
        return self.async_show_form(
            step_id=step_id,
            data_schema=tier_schema(
                current,
                source_options=options,
                level_default=max(levels, default=0) + 1,
                band_unit=band_unit,
                has_solar=has_solar,
            ),
            errors=errors,
            description_placeholders={"band_unit": band_unit or "%"},
        )

    @staticmethod
    def _levels(entry: ConfigEntry) -> list[tuple[str, int]]:
        return [(sub.subentry_id, int(sub.data["level"])) for sub in entry.get_subentries_of_type(SUBENTRY_TIER)]

    @staticmethod
    def _band_unit(battery: ConfigSubentry) -> str:
        """
        Pick the unit of the battery band.

        Returns:
            "%" when the battery reports a state of charge, otherwise "V".

        """
        return "%" if (battery.data.get("battery") or {}).get("soc_entity") else "V"

    @staticmethod
    def _source_options(entry: ConfigEntry) -> list[SelectOptionDict]:
        """
        List what a tier may allow: the grid and generator sources and, when there is one, the battery.

        Returns:
            Select options by source id; the battery has the id ``battery``.

        """
        options = external_options(entry)
        if (battery := source_of_kind(entry, BATTERY)) is not None:
            options.append(SelectOptionDict(value=BATTERY, label=battery.title))
        return options
