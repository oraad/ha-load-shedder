"""Subentry flow of a priority tier: which sources it may use, its battery band, permission and stale policy."""

from collections.abc import Mapping, Sequence
import copy
from dataclasses import dataclass
from typing import Any

from custom_components.load_shedder.const import SUBENTRY_TIER
from custom_components.load_shedder.utils.texts import async_load_texts, common_texts
from homeassistant.config_entries import ConfigEntry, ConfigSubentry, ConfigSubentryFlow, SubentryFlowResult
from homeassistant.helpers.selector import SelectOptionDict

from .live import NO_VALUE, format_number
from .schemas.tier import tier_advanced_schema, tier_schema
from .site import BATTERY, external_options, source_of_kind
from .validators.edit_rule import apply_page, is_blank
from .validators.site import band_unit as battery_band_unit
from .validators.source import SourceInvalid
from .validators.tier import (
    BAND_INPUT,
    PRESET_CUSTOM,
    TIER_PRESETS,
    allowed_with_preset,
    band_without_battery,
    build_tier,
    preset_band,
    preset_of,
    tier_form,
)

# The fields a band error can name on the Advanced page.
_ADVANCED_FIELDS = ("restore_above",)
_BAND_KEYS = ("shed_below", "restore_above", "band_applies_on")
# What the Advanced page shows for a key the stored tier lacks; submitting that value leaves the key absent.
_SHOWN_DEFAULTS: dict[str, Any] = {"band_applies_on": ["battery"], "stale_policy": "hold"}
# Stands in for the name and allowed sources while the Advanced page checks only its own fields.
_PLACEHOLDER = "-"


@dataclass(frozen=True, slots=True)
class _Site:
    """What the tier pages need to know about the site."""

    options: list[SelectOptionDict]
    choices: set[str]
    has_battery: bool
    band_unit: str | None
    has_solar: bool
    other_levels: list[int]


class TierSubentryFlow(ConfigSubentryFlow):
    """Add a priority tier from one form, or edit one topic at a time; only Save writes."""

    _battery_warned: tuple[str, frozenset[str], str] | None = None

    def __init__(self) -> None:
        """Start with no draft."""
        super().__init__()
        self._draft: dict[str, Any] = {}
        self._stored: dict[str, Any] = {}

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
                        {**user_input, "allowed_sources": allowed, BAND_INPUT: {"preset": preset}},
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

    # --- Edit menu ---------------------------------------------------------------------------------------------------

    async def async_step_reconfigure(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """
        Show the pages that can edit this tier; the first visit copies the stored tier into the draft.

        Returns:
            The menu.

        """
        if not self._draft:
            await async_load_texts(self.hass)
            self._stored = copy.deepcopy(dict(self._get_reconfigure_subentry().data))
            self._draft = copy.deepcopy(self._stored)
        return self.async_show_menu(
            step_id="reconfigure",
            menu_options=["edit_tier", "edit_advanced", "save"],
            description_placeholders=self._menu_placeholders(),
        )

    def _menu_placeholders(self) -> dict[str, str]:
        """
        Describe the tier as the draft has it.

        Returns:
            Texts for the menu description: the level, the allowed sources' titles and the band; a dash where empty.

        """
        entry = self._get_entry()
        site = self._site()
        draft = self._draft
        titles = []
        for source in draft.get("allowed_sources", ()):
            subentry = source_of_kind(entry, BATTERY) if source == BATTERY else entry.subentries.get(source)
            if subentry is not None:
                titles.append(subentry.title)
        shed = draft.get("shed_below")
        restore = draft.get("restore_above")
        band = NO_VALUE
        if shed is not None and restore is not None:
            band = f"{format_number(shed)}–{format_number(restore)} {site.band_unit or '%'}"
        return {"level": str(int(draft["level"])), "allowed": ", ".join(titles) or NO_VALUE, "band": band}

    def _site(self) -> _Site:
        entry = self._get_entry()
        options = self._source_options(entry)
        battery = source_of_kind(entry, BATTERY)
        own_id = self._get_reconfigure_subentry().subentry_id
        return _Site(
            options=options,
            choices={option["value"] for option in options},
            has_battery=battery is not None,
            band_unit=None if battery is None else self._band_unit(battery),
            has_solar=source_of_kind(entry, "solar") is not None,
            other_levels=[level for sid, level in self._levels(entry) if sid != own_id],
        )

    def _show_page(self, page: str, errors: dict[str, str] | None = None) -> SubentryFlowResult:
        return self._advanced_form(None, errors) if page == "edit_advanced" else self._tier_form(None, errors)

    # --- name, level, allowed sources and preset ---------------------------------------------------------------------

    def _tier_form(self, user_input: Mapping[str, Any] | None, errors: dict[str, str] | None) -> SubentryFlowResult:
        site = self._site()
        draft = self._draft
        preset = preset_of(draft)
        current: Mapping[str, Any] = user_input or {
            "name": draft["name"],
            "level": draft["level"],
            "allowed_sources": [source for source in draft.get("allowed_sources", ()) if source in site.choices],
            "preset": preset,
        }
        presets: list[str] | None = None
        if site.band_unit == "%":
            presets = [*TIER_PRESETS, PRESET_CUSTOM] if preset == PRESET_CUSTOM else list(TIER_PRESETS)
        return self.async_show_form(
            step_id="edit_tier",
            data_schema=tier_schema(
                current,
                source_options=site.options,
                level_default=max(site.other_levels, default=0) + 1,
                presets=presets,
            ),
            errors=errors or {},
        )

    async def async_step_edit_tier(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """
        Change the name, level, allowed sources and, where the battery reports a percentage, the preset.

        Returns:
            The form again, or the menu.

        """
        if user_input is None:
            return self._tier_form(None, None)
        site = self._site()
        draft = self._draft
        previous = preset_of(draft)
        preset = user_input.get("preset", previous) if site.band_unit == "%" else previous
        prefilled = [source for source in draft.get("allowed_sources", ()) if source in site.choices]
        allowed, warn = self._apply_preset(
            "edit_tier",
            user_input.get("allowed_sources", ()),
            default=prefilled,
            preset=preset,
            previous_preset=previous,
            battery_offered=True,
        )
        if warn:
            return self._tier_form(user_input, {"base": "band_needs_battery"})
        try:
            data = build_tier(
                {**user_input, "allowed_sources": allowed},
                taken_levels=site.other_levels,
                allowed_choices=site.choices,
                has_battery=False,
                has_solar=False,
            )
        except SourceInvalid as err:
            return self._tier_form(user_input, {err.field: err.key})
        # A page writes a key only when its submitted value differs from the one it showed.
        fields = ("name", "level", "allowed_sources")
        draft = apply_page(
            self._stored,
            draft,
            fields=fields,
            shown={"name": draft["name"], "level": draft["level"], "allowed_sources": prefilled},
            submitted={key: data[key] for key in fields},
        )
        self._draft = draft
        if preset not in (previous, PRESET_CUSTOM):
            if (pair := preset_band(preset)) is None:
                draft.pop("shed_below", None)
                draft.pop("restore_above", None)
            else:
                draft["shed_below"], draft["restore_above"] = pair
        return await self.async_step_reconfigure()

    # --- band, permission, surplus and stale policy ------------------------------------------------------------------

    @staticmethod
    def _advanced_fields(site: _Site) -> list[str]:
        """
        List the keys the Advanced page shows a field for.

        Returns:
            The keys; the band needs a battery and the surplus gate needs solar.

        """
        fields = ["permission_entity", "stale_policy"]
        if site.band_unit is not None:
            fields += ["shed_below", "restore_above", "band_applies_on"]
        if site.has_solar:
            fields.append("surplus_min_w")
        return fields

    def _advanced_shown(self, site: _Site) -> dict[str, Any]:
        """
        Work out the values the Advanced page shows: the stored ones, or the default for a key the tier lacks.

        Returns:
            The shown value of each field that has one; ``band_applies_on`` without the sources that are gone.

        """
        fields = self._advanced_fields(site)
        shown = {key: self._draft[key] for key in fields if self._draft.get(key) is not None}
        for key, default in _SHOWN_DEFAULTS.items():
            if key in fields:
                shown.setdefault(key, copy.deepcopy(default))
        if "band_applies_on" in shown:
            shown["band_applies_on"] = [source for source in shown["band_applies_on"] if source in site.choices]
        return shown

    def _advanced_form(self, user_input: Mapping[str, Any] | None, errors: dict[str, str] | None) -> SubentryFlowResult:
        site = self._site()
        return self.async_show_form(
            step_id="edit_advanced",
            data_schema=tier_advanced_schema(
                self._advanced_shown(site) if user_input is None else user_input,
                source_options=site.options,
                band_unit=site.band_unit,
                has_solar=site.has_solar,
            ),
            errors=errors or {},
            description_placeholders={
                "band_unit": site.band_unit or "%",
                "band_note": self._band_note(site),
            },
        )

    def _band_note(self, site: _Site) -> str:
        """
        Warn that saving the Advanced page removes a band the site can no longer measure.

        Returns:
            The note, or an empty text when a band field is shown or the tier has no band.

        """
        if site.band_unit is not None or not any(key in self._draft for key in _BAND_KEYS):
            return ""
        return common_texts(self.hass).get("tier_orphan_band_note", "")

    async def async_step_edit_advanced(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """
        Change the battery band, permission, surplus gate and stale policy; a field left out is cleared.

        A key is written only when the page shows a field for it and the submitted value differs from the shown one.

        Returns:
            The form again, or the menu.

        """
        if user_input is None:
            return self._advanced_form(None, None)
        site = self._site()
        fields = self._advanced_fields(site)
        shown = self._advanced_shown(site)
        submitted = {key: user_input[key] for key in fields if not is_blank(user_input.get(key))}
        overlay = {key: value for key, value in self._draft.items() if key not in fields}
        try:
            build_tier(
                tier_form({**overlay, **submitted, "name": _PLACEHOLDER, "allowed_sources": [_PLACEHOLDER]}),
                taken_levels=[],
                allowed_choices=site.choices | {_PLACEHOLDER},
                has_battery=site.has_battery,
                has_solar=site.has_solar,
                band_unit=site.band_unit or "%",
            )
        except SourceInvalid as err:
            return self._advanced_form(user_input, {err.field: err.key})
        self._draft = apply_page(
            self._stored,
            self._draft,
            fields=fields,
            shown=shown,
            submitted=submitted,
            absent_defaults=_SHOWN_DEFAULTS,
        )
        if site.band_unit is None:
            # No band field was shown, so a band left from a battery that is gone is cleared by this page.
            for key in _BAND_KEYS:
                self._draft.pop(key, None)
        return await self.async_step_reconfigure()

    # --- save --------------------------------------------------------------------------------------------------------

    async def async_step_save(self, user_input: dict[str, Any] | None = None) -> SubentryFlowResult:
        """
        Check the whole tier, then write every change.

        Returns:
            The page that owns the first problem, with its error, or the updated tier.

        """
        site = self._site()
        draft = self._draft
        try:
            build_tier(
                tier_form(draft),
                taken_levels=site.other_levels,
                allowed_choices=site.choices,
                has_battery=site.has_battery,
                has_solar=site.has_solar,
                band_unit=site.band_unit or "%",
            )
        except SourceInvalid as err:
            return self._show_page(
                "edit_advanced" if err.field in _ADVANCED_FIELDS else "edit_tier", {err.field: err.key}
            )
        return self.async_update_and_abort(
            self._get_entry(), self._get_reconfigure_subentry(), title=str(draft["name"]), data=draft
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
        return battery_band_unit(battery.data.get("battery") or {})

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
