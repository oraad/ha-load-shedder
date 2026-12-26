"""Deleting an input group by any route gives its members the group's input sensor back."""

from typing import Any

from custom_components.load_shedder.const import SUBENTRY_INPUT_GROUP
from homeassistant.core import HomeAssistant

from .site_builders import entry, group, setup, source, yield_loop  # noqa: TID251 - shared test builders

PRESENT = "sensor.input_v"


def _site(**own: Any) -> Any:
    return entry(
        [
            source("grid", "a", "A", group_id="g1"),
            source("generator", "b", "B", group_id="g1", **own),
            group("g1", ("a", "b"), PRESENT),
        ]
    )


def _line_live(data: Any) -> list[str]:
    return [item["entity_id"] for item in data.get("evidence", ()) if item["role"] == "line_live"]


async def test_deleting_group_gives_sensor_back(hass: HomeAssistant) -> None:
    """Home Assistant's own subentry delete leaves each member with the input sensor and no group link."""
    config_entry = _site()
    await setup(hass, config_entry)
    hass.config_entries.async_remove_subentry(config_entry, "g1")
    await yield_loop()
    for member in ("a", "b"):
        data = config_entry.subentries[member].data
        assert "group_id" not in data
        assert _line_live(data) == [PRESENT]


async def test_member_keeps_its_own_line_sensor(hass: HomeAssistant) -> None:
    """A member with its own line-live sensor keeps it and does not gain the group's."""
    own = [{"entity_id": "sensor.own_v", "role": "line_live"}]
    config_entry = _site(evidence=own)
    await setup(hass, config_entry)
    hass.config_entries.async_remove_subentry(config_entry, "g1")
    await yield_loop()
    data = config_entry.subentries["b"].data
    assert "group_id" not in data
    assert _line_live(data) == ["sensor.own_v"]


async def test_group_deleted_with_member(hass: HomeAssistant) -> None:
    """A member deleted together with the group does not break the other one's fix."""
    config_entry = _site()
    await setup(hass, config_entry)
    hass.config_entries.async_remove_subentry(config_entry, "b")
    hass.config_entries.async_remove_subentry(config_entry, "g1")
    await yield_loop()
    assert "b" not in config_entry.subentries
    assert _line_live(config_entry.subentries["a"].data) == [PRESENT]
    assert not config_entry.get_subentries_of_type(SUBENTRY_INPUT_GROUP)
