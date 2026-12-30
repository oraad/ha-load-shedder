"""What the add and edit paths of the source flow share: its state, the live descriptions and the check screen."""

from collections.abc import Mapping
from typing import Any

from custom_components.load_shedder.const import DEFAULT_CAP_PROFILE, DEFAULT_SLOW_SENSOR_WARN_S, SUBENTRY_SOURCE
from custom_components.load_shedder.utils.texts import async_load_texts, common_texts
from homeassistant.config_entries import SOURCE_RECONFIGURE, ConfigSubentryFlow, SubentryFlowResult
from homeassistant.const import CONF_NAME

from .handler import Suggestion
from .live import NO_VALUE, async_update_interval_s, format_number, live_text, summed_power_text
from .schemas.source import check_schema
from .site import BATTERY, site_nominal_v, source_of_kind, subentry_data
from .validators.edit_rule import apply_page
from .validators.roles import SharedSplit
from .validators.site import battery_ids, voltage_only
from .validators.source import has_evidence

BATTERY_SENSORS = ("soc_entity", "voltage_entity", "power_entity")


class SourceFlowBase(ConfigSubentryFlow):
    """State and helpers of the source flow: a pre-filled add form, or an Edit menu."""

    def __init__(self) -> None:
        """Start with no answers."""
        self._data: dict[str, Any] = {}
        self._stored: dict[str, Any] = {}
        self._slow_warned = False
        self._suggestion: Suggestion | None = None
        self._default_name = ""
        self._unmatched: tuple[str, ...] = ()
        self._notes: tuple[str, ...] = ()
        self._can_start = False
        self._sensor: str | None = None
        self._shared_id: str | None = None
        self._shared_prompted = False
        self._shared_prefill: str | None = None
        self._source_id = ""
        self._split: SharedSplit | None = None
        self._other_data: dict[str, Any] = {}
        self._other_title = ""
        self._input_present: dict[str, Any] | None = None
        self._position: dict[str, Any] | None = None
        self._group_data: dict[str, Any] | None = None
        self._joined_group: str | None = None

    @property
    def _reconfiguring(self) -> bool:
        return self.source == SOURCE_RECONFIGURE

    @property
    def _kind(self) -> str:
        return str(self._data["kind"])

    def _site_option(self, key: str, default: float) -> float:
        return float(self._get_entry().options.get(key, default))

    def _site_nominal_v(self) -> float:
        return site_nominal_v(self.hass, self._get_entry())

    def _name_of(self, entity_id: str) -> str:
        state = self.hass.states.get(entity_id)
        return entity_id if state is None else state.name

    def _sources(self) -> dict[str, dict[str, Any]]:
        return subentry_data(self._get_entry(), SUBENTRY_SOURCE)

    def _battery_exists(self) -> bool:
        return bool(battery_ids(self._sources()))

    def _battery_unit(self) -> str:
        """
        Pick the unit of the site battery's level.

        Returns:
            "V" when the site battery is known only by its voltage, otherwise "%".

        """
        battery = source_of_kind(self._get_entry(), BATTERY)
        data = (battery.data.get("battery") or {}) if battery is not None else {}
        return "V" if voltage_only(data) else "%"

    def _check_data(self) -> Mapping[str, Any]:
        """
        Pick the source data the check screen lists.

        Returns:
            The answers so far; the edit flow returns what Save would write.

        """
        return self._data

    def _sensor_rows(self, data: Mapping[str, Any] | None = None) -> list[tuple[str, str, int]]:
        """
        List the sensors of ``data`` (the answers so far by default), each with its role and direction.

        Returns:
            Tuples of entity id, role slug and sign; a sensor appears once, under its first role.

        """
        data = self._data if data is None else data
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

    def _found_text(self, texts: Mapping[str, str]) -> str:
        """
        Describe the suggested sensors with their live readings.

        Returns:
            One line per sensor, or a sentence saying nothing was found.

        """
        if self._suggestion is None:
            return NO_VALUE
        if not self._suggestion.entity_ids:
            return texts.get("found_nothing", NO_VALUE)
        signs, shared = self._suggestion.signs, self._suggestion.shared_with
        subentries = self._get_entry().subentries
        lines: list[str] = []
        for entity_id in self._suggestion.entity_ids:
            line = f"- {self._name_of(entity_id)}: {live_text(self.hass, entity_id, signs.get(entity_id, 1))}"
            if (other := subentries.get(shared.get(entity_id, ""))) is not None:
                line += f" ({texts.get('found_shared', '').replace('{other}', other.title)})"
            lines.append(line)
        if any(entity_id in shared for entity_id in self._suggestion.entity_ids):
            lines += ["", texts.get("found_shared_note", "")]
        return "\n".join(lines)

    def _sensors_text(self, texts: Mapping[str, str], data: Mapping[str, Any] | None = None) -> str:
        return "\n".join(
            f"- {self._name_of(entity_id)} — {texts.get(f'role_{role}', role)} — "
            f"{live_text(self.hass, entity_id, sign)}"
            for entity_id, role, sign in self._sensor_rows(data)
        )

    def _shared_notes(self, texts: Mapping[str, str]) -> list[str]:
        """
        Say so when the two sources that share an input are left without a sensor of their own.

        Returns:
            The sentence, or nothing.

        """
        if self._split is None or (has_evidence(self._data) and has_evidence(self._other_data)):
            return []
        text = texts.get("note_cannot_tell_apart", "")
        return [text.replace("{first}", self._other_title).replace("{second}", str(self._data.get(CONF_NAME, "")))]

    async def _placeholders(self, *, check: bool = False) -> dict[str, str]:
        """
        Describe the readings of everything chosen so far; on the check screen, the sensors as they will be saved.

        Returns:
            Texts for the form description, by name; a dash where nothing was chosen or readable.

        """
        data = self._data
        await async_load_texts(self.hass)
        texts = common_texts(self.hass)
        flow = data.get("flow") or {}
        evidence = {item["role"]: item for item in data.get("evidence", ())}
        voltage = data.get("voltage") or {}
        battery = data.get("battery") or {}
        interval = None if not flow else await async_update_interval_s(self.hass, flow["entity_id"])
        interval_text = NO_VALUE if interval is None else format_number(interval)
        return {
            "sensor": NO_VALUE if self._sensor is None else self._name_of(self._sensor),
            "found": self._found_text(texts),
            "sensors": self._sensors_text(texts, self._check_data() if check else None) or NO_VALUE,
            "notes": " ".join([*(texts.get(f"note_{note}", note) for note in self._notes), *self._shared_notes(texts)]),
            "other": self._other_title or NO_VALUE,
            "flow_now": live_text(self.hass, flow.get("entity_id"), flow.get("sign", 1)),
            "flow_interval": interval_text,
            "interval_s": interval_text,
            "warn_s": format_number(self._site_option("slow_sensor_warn_s", DEFAULT_SLOW_SENSOR_WARN_S)),
            "line_now": live_text(self.hass, (evidence.get("line_live") or {}).get("entity_id")),
            "status_now": live_text(self.hass, (evidence.get("status") or {}).get("entity_id")),
            "voltage_now": live_text(self.hass, voltage.get("voltage_entity")),
            "current_now": live_text(self.hass, voltage.get("current_entity")),
            "soc_now": live_text(self.hass, battery.get("soc_entity")),
            "battery_voltage_now": live_text(self.hass, battery.get("voltage_entity")),
            "battery_power_now": live_text(self.hass, battery.get("power_entity"), battery.get("power_sign", 1)),
            "solar_now": summed_power_text(self.hass, data.get("solar_entities", ())),
            "battery_unit": self._battery_unit(),
        }

    async def _show(
        self, step_id: str, schema: Any, errors: dict[str, str] | None = None, *, check: bool = False
    ) -> SubentryFlowResult:
        return self.async_show_form(
            step_id=step_id,
            data_schema=schema,
            errors=errors or {},
            description_placeholders=await self._placeholders(check=check),
        )

    async def _is_slow_sensor(self, cap: Mapping[str, Any] | None) -> bool:
        """
        Tell whether the flow sensor is too slow for a strict cap, once per flow.

        Returns:
            True the first time the sensor updates slower than the site's warning limit.

        """
        flow = self._data.get("flow")
        if self._slow_warned or cap is None or flow is None:
            return False
        if cap.get("profile", DEFAULT_CAP_PROFILE) != "strict" or cap.get("inverter_enforced", False):
            return False
        interval = await async_update_interval_s(self.hass, flow["entity_id"])
        warn_s = self._site_option("slow_sensor_warn_s", DEFAULT_SLOW_SENSOR_WARN_S)
        self._slow_warned = interval is not None and interval > warn_s
        return self._slow_warned

    async def _show_check(self, errors: dict[str, str] | None = None) -> SubentryFlowResult:
        step_id = "confirm_reconfigure" if self._reconfiguring else "confirm"
        flow = self._data.get("flow")
        battery = self._data.get("battery") or {}
        schema = check_schema(
            reverse_flow=None if flow is None else flow.get("sign", 1) == -1,
            reverse_battery_power=battery.get("power_sign", 1) == -1 if battery.get("power_entity") else None,
        )
        return await self._show(step_id, schema, errors, check=True)

    def _apply_signs(self, user_input: Mapping[str, Any]) -> None:
        """Take the direction the user chose on the check screen; one the stored source lacks stays unwritten at 1."""
        if (flow := self._data.get("flow")) is not None and "reverse_flow" in user_input:
            self._data["flow"] = self._with_sign(flow, "flow", "sign", user_input["reverse_flow"], ("entity_id",))
        battery = self._data.get("battery")
        if battery and battery.get("power_entity") and "reverse_battery_power" in user_input:
            self._data["battery"] = self._with_sign(
                battery, "battery", "power_sign", user_input["reverse_battery_power"], BATTERY_SENSORS
            )

    def _original(self, key: str, identity: tuple[str, ...]) -> dict[str, Any]:
        """
        Find the section as stored before this Edit, when the sensors it describes are still the same.

        Returns:
            The stored section; the section as edited so far when a sensor was replaced (inference then wrote it).

        """
        stored, draft = self._stored.get(key) or {}, self._data.get(key) or {}
        return stored if all(stored.get(name) == draft.get(name) for name in identity) else draft

    def _with_sign(
        self, section: Mapping[str, Any], key: str, field: str, reverse: bool, identity: tuple[str, ...]
    ) -> dict[str, Any]:
        """
        Set a direction on a section of the source, by the Edit write rule when editing a stored source.

        Returns:
            The section; the add flow writes the direction as inference does.

        """
        stored = self._original(key, identity) if self._reconfiguring else {}
        return apply_page(
            stored,
            section,
            fields=(field,),
            shown={field: section.get(field, 1)},
            submitted={field: -1 if reverse else 1},
            absent_defaults={field: 1} if self._reconfiguring else None,
        )
