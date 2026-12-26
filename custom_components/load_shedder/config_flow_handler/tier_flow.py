"""Subentry flow of a priority tier: which sources it may use, its battery band, permission and stale policy."""

from collections.abc import Mapping, Sequence
from typing import Any

from custom_components.load_shedder.const import SUBENTRY_TIER
from custom_components.load_shedder.utils.texts import async_load_texts, common_texts
from homeassistant.config_entries import ConfigEntry, ConfigSubentry, ConfigSubentryFlow, SubentryFlowResult
from homeassistant.helpers.selector import SelectOptionDict

from .schemas.tier import legacy_tier_schema, tier_schema
from .site import BATTERY, external_options, source_of_kind
from .validators.source import SourceInvalid
from .validators.tier import (
    BAND,
    TIER_PRESETS,
    allowed_with_preset,
    band_without_battery,
    build_tier,
    preset_band,
    tier_form,
)


class TierSubentryFlow(ConfigSubentryFlow):
    """Add or reconfigure a priority tier."""

    _battery_warned: tuple[str, frozenset[str], str] | None = None

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """
        Ask for the tier's name, level, allowed sources and, where the battery reports a percentage, a preset.

        Returns:
            The form, or the created tier.

        """
        entry = self._get_entry()
        options = self._source_options(entry)
        if not options:
            return self.async_abort(reason="no_sources")
        choices = {option["value"] for option in options}
        battery = source_of_kind(entry, BATTERY)
        band_unit = None if battery is None else self._band_unit(battery)
        presets: list[str] | None = list(TIER_PRESETS) if band_unit == "%" else None
        default = [option["value"] for option in external_options(entry)]
        levels = [level for _sid, level in self._levels(entry)]
        errors: dict[str, str] = {}
        if user_input is not None:
            preset = user_input.get("preset", "none")
            allowed, warn = self._apply_preset(
                "user",
                user_input.get("allowed_sources", ()),
                default=default,
                preset=preset,
                previous_preset="none",
                battery_offered=presets is not None,
            )
            if warn:
                errors["base"] = "band_needs_battery"
            else:
                try:
                    data = build_tier(
                        {**user_input, "allowed_sources": allowed, BAND: {"preset": preset}},
                        taken_levels=levels,
                        allowed_choices=choices,
                        has_battery=battery is not None,
                        has_solar=False,
                        band_unit=band_unit or "%",
                    )
                except SourceInvalid as err:
                    errors[err.field] = err.key
                else:
                    return self.async_create_entry(title=data["name"], data=data)
        await async_load_texts(self.hass)
        hint = common_texts(self.hass).get("tier_preset_hint", "") if presets is not None else ""
        current: Mapping[str, Any] = user_input if user_input is not None else {"allowed_sources": default}
        return self.async_show_form(
            step_id="user",
            data_schema=tier_schema(
                current, source_options=options, level_default=max(levels, default=0) + 1, presets=presets
            ),
            errors=errors,
            description_placeholders={"preset_hint": hint},
        )

    def _apply_preset(
        self,
        step_id: str,
        submitted: Sequence[str],
        *,
        default: Sequence[str],
        preset: str,
        previous_preset: str,
        battery_offered: bool,
    ) -> tuple[list[str], bool]:
        """
        Let a newly picked band preset add the battery to the allowed sources, or say the form must warn once.

        Returns:
            The allowed sources to use, and whether to show the form again with ``band_needs_battery``.

        """
        if preset == previous_preset or preset_band(preset) is None:
            self._battery_warned = None
            return list(submitted), False
        allowed = allowed_with_preset(submitted, default=default, preset=preset, battery_offered=battery_offered)
        key = (step_id, frozenset(submitted), preset)
        if not band_without_battery(allowed, preset):
            self._battery_warned = None
            return allowed, False
        warn = self._battery_warned != key
        self._battery_warned = key
        return allowed, warn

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
            current = tier_form(stored)
        return self.async_show_form(
            step_id=step_id,
            data_schema=legacy_tier_schema(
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
