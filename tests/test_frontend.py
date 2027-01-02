"""Tests for serving and registering the household card and panel."""

import asyncio
import json
import logging
from pathlib import Path
from typing import Any
from unittest.mock import AsyncMock, Mock, patch

import pytest
from pytest_homeassistant.common import MockConfigEntry, MockUser
from pytest_homeassistant.typing import ClientSessionGenerator, WebSocketGenerator

from custom_components.load_shedder import async_setup_entry
from custom_components.load_shedder.const import DOMAIN
from custom_components.load_shedder.utils import frontend as frontend_module, websocket as ws_module
from homeassistant.components import frontend as ha_frontend
from homeassistant.components.frontend import DATA_PANELS
from homeassistant.config_entries import ConfigEntryDisabler, ConfigEntryState
from homeassistant.core import HomeAssistant
from homeassistant.exceptions import ConfigEntryError, ConfigEntryNotReady
from homeassistant.setup import async_setup_component

from .site_builders import capped_grid, entry, load, setup, tier  # noqa: TID251 - shared test builders

CARD = "card.AAAA1111.js"
PANEL = "panel.BBBB2222.js"
ADMIN = "admin.CCCC3333.js"
CARD_URL = f"/load_shedder_static/{CARD}"
PANEL_URL = f"/load_shedder_static/{PANEL}"
ADMIN_URL = f"/load_shedder_static/{ADMIN}"


@pytest.fixture(autouse=True)
def _enable_all_entities(entity_registry_enabled_by_default: None) -> None:
    """Enable the disabled-by-default entities."""


@pytest.fixture
def build(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    """A fake frontend build folder, found through the websocket module's path constant."""
    (tmp_path / "build-manifest.json").write_text(json.dumps({"card": CARD, "panel": PANEL, "build": "abc"}))
    (tmp_path / CARD).write_text("console.log('card');")
    (tmp_path / PANEL).write_text("console.log('panel');")
    monkeypatch.setattr(ws_module, "BUILD_MANIFEST_PATH", tmp_path / "build-manifest.json")
    return tmp_path


@pytest.fixture
def admin_build(build: Path) -> Path:
    """The fake build folder with an admin bundle added to its manifest."""
    (build / ADMIN).write_text("console.log('admin');")
    (build / "build-manifest.json").write_text(
        json.dumps({"card": CARD, "panel": PANEL, "admin": ADMIN, "build": "abc"})
    )
    return build


async def _site(hass: HomeAssistant) -> MockConfigEntry:
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("switch.l1", "on")
    config_entry = entry([capped_grid(), tier(), load("l1", name="Fridge")])
    await setup(hass, config_entry)
    return config_entry


def _second_entry(hass: HomeAssistant) -> MockConfigEntry:
    second = MockConfigEntry(domain=DOMAIN, entry_id="02SECOND", title="Cabin", data={"name": "Cabin"})
    second.add_to_hass(hass)
    return second


async def test_first_entry_registers_the_panel_and_the_card(hass: HomeAssistant, build: Path) -> None:
    """The first entry registers the panel for everyone and the card as an extra module."""
    await _site(hass)

    panel = hass.data[DATA_PANELS]["load-shedder"]
    assert panel.require_admin is False
    assert panel.sidebar_title == "Load Shedder"
    assert panel.sidebar_icon == "mdi:transmission-tower-off"
    assert panel.config["_panel_custom"]["name"] == "load-shedder-household-panel"
    assert panel.config["_panel_custom"]["module_url"] == PANEL_URL
    assert CARD_URL in hass.data[ha_frontend.DATA_EXTRA_MODULE_URL].urls


async def test_a_second_entry_does_not_register_twice(hass: HomeAssistant, build: Path) -> None:
    """Another entry neither raises nor adds a second panel."""
    await _site(hass)
    second = _second_entry(hass)

    assert await hass.config_entries.async_setup(second.entry_id)
    await hass.async_block_till_done()

    assert second.state is ConfigEntryState.LOADED
    assert list(hass.data[DATA_PANELS]).count("load-shedder") == 1


async def test_the_panel_stays_until_the_last_entry_is_removed(hass: HomeAssistant, build: Path) -> None:
    """Removing one of two entries keeps the panel; removing the last removes it and the card."""
    first = await _site(hass)
    second = _second_entry(hass)
    assert await hass.config_entries.async_setup(second.entry_id)
    await hass.async_block_till_done()

    assert await hass.config_entries.async_remove(first.entry_id)
    assert "load-shedder" in hass.data[DATA_PANELS]
    assert CARD_URL in hass.data[ha_frontend.DATA_EXTRA_MODULE_URL].urls

    assert await hass.config_entries.async_remove(second.entry_id)
    assert "load-shedder" not in hass.data[DATA_PANELS]
    assert CARD_URL not in hass.data[ha_frontend.DATA_EXTRA_MODULE_URL].urls


async def test_disabling_the_last_entry_removes_the_panel(hass: HomeAssistant, build: Path) -> None:
    """A disabled entry is gone for good until enabled again: the panel goes, and comes back when it is enabled."""
    config_entry = await _site(hass)

    assert await hass.config_entries.async_set_disabled_by(config_entry.entry_id, ConfigEntryDisabler.USER)
    assert "load-shedder" not in hass.data[DATA_PANELS]
    assert not hass.data[ha_frontend.DATA_EXTRA_MODULE_URL].urls

    assert await hass.config_entries.async_set_disabled_by(config_entry.entry_id, None)
    assert "load-shedder" in hass.data[DATA_PANELS]


async def test_disabling_keeps_the_panel_while_another_entry_is_setting_up(hass: HomeAssistant, build: Path) -> None:
    """An entry that is still setting up may already have registered the panel: another one leaving must not remove it."""
    first = await _site(hass)
    second = _second_entry(hass)
    second.mock_state(hass, ConfigEntryState.SETUP_IN_PROGRESS)

    assert await hass.config_entries.async_set_disabled_by(first.entry_id, ConfigEntryDisabler.USER)

    assert "load-shedder" in hass.data[DATA_PANELS]
    assert CARD_URL in hass.data[ha_frontend.DATA_EXTRA_MODULE_URL].urls


async def test_a_reload_keeps_the_panel_registered(hass: HomeAssistant, build: Path) -> None:
    """Reloading the only entry never unregisters the panel, so a viewer does not hit a not-found page."""
    config_entry = await _site(hass)
    panel = hass.data[DATA_PANELS]["load-shedder"]
    removed: list[str] = []
    real_remove = ha_frontend.async_remove_panel

    def spy(hass_: HomeAssistant, path: str, *, warn_if_unknown: bool = True) -> None:
        removed.append(path)
        real_remove(hass_, path, warn_if_unknown=warn_if_unknown)

    with patch.object(frontend_module.frontend, "async_remove_panel", spy):
        assert await hass.config_entries.async_reload(config_entry.entry_id)

    assert removed == []
    assert config_entry.state is ConfigEntryState.LOADED
    assert hass.data[DATA_PANELS]["load-shedder"] is panel
    assert CARD_URL in hass.data[ha_frontend.DATA_EXTRA_MODULE_URL].urls
    assert hass.data[ws_module.BUILD_ID] == "abc"


async def test_a_failed_reload_removes_the_panel_and_the_retry_registers_it_once(
    hass: HomeAssistant, build: Path
) -> None:
    """A reload whose setup fails leaves no panel pointing at nothing; the successful retry registers it again."""
    config_entry = await _site(hass)
    registered: list[str] = []
    real_register = frontend_module.panel_custom.async_register_panel

    async def spy(*args: Any, **kwargs: Any) -> None:
        registered.append(kwargs["frontend_url_path"])
        await real_register(*args, **kwargs)

    with patch.object(hass.config_entries, "async_forward_entry_setups", side_effect=ConfigEntryNotReady("later")):
        assert not await hass.config_entries.async_reload(config_entry.entry_id)

    assert config_entry.state is ConfigEntryState.SETUP_RETRY
    assert "load-shedder" not in hass.data[DATA_PANELS]
    assert not hass.data[ha_frontend.DATA_EXTRA_MODULE_URL].urls
    assert ws_module.BUILD_ID not in hass.data

    with patch.object(frontend_module.panel_custom, "async_register_panel", spy):
        assert await hass.config_entries.async_reload(config_entry.entry_id)

    assert registered == ["load-shedder"]
    assert config_entry.state is ConfigEntryState.LOADED
    assert "load-shedder" in hass.data[DATA_PANELS]
    assert hass.data[ha_frontend.DATA_EXTRA_MODULE_URL].urls == {CARD_URL}


async def test_an_unexpected_error_in_setup_removes_the_panel_and_is_raised_again(
    hass: HomeAssistant, build: Path, caplog: pytest.LogCaptureFixture
) -> None:
    """Any exception, not only ConfigEntryNotReady, takes the panel away, and the same exception reaches Home Assistant."""
    config_entry = await _site(hass)

    with patch.object(hass.config_entries, "async_forward_entry_setups", side_effect=RuntimeError("boom")):
        assert not await hass.config_entries.async_reload(config_entry.entry_id)

    assert config_entry.state is ConfigEntryState.SETUP_ERROR
    # Home Assistant logs the exception it received: the very RuntimeError, not a wrapper.
    assert any(r.exc_info and r.exc_info[0] is RuntimeError for r in caplog.records)
    assert "load-shedder" not in hass.data[DATA_PANELS]


async def test_a_cancelled_setup_removes_the_panel_and_is_raised_again(hass: HomeAssistant, build: Path) -> None:
    """A cancelled setup leaves no panel behind either, and the cancellation is not swallowed."""
    config_entry = await _site(hass)
    assert await hass.config_entries.async_unload(config_entry.entry_id)
    assert "load-shedder" in hass.data[DATA_PANELS]
    config_entry.mock_state(hass, ConfigEntryState.SETUP_IN_PROGRESS)

    with (
        patch.object(hass.config_entries, "async_forward_entry_setups", side_effect=asyncio.CancelledError),
        pytest.raises(asyncio.CancelledError),
    ):
        await async_setup_entry(hass, config_entry)

    assert "load-shedder" not in hass.data[DATA_PANELS]


async def test_a_failed_reload_keeps_the_panel_while_another_entry_is_loaded(hass: HomeAssistant, build: Path) -> None:
    """The panel serves the other loaded entry, so the one that fails to set up does not take it away."""
    first = await _site(hass)
    second = _second_entry(hass)
    assert await hass.config_entries.async_setup(second.entry_id)
    await hass.async_block_till_done()
    panel = hass.data[DATA_PANELS]["load-shedder"]

    with patch.object(hass.config_entries, "async_forward_entry_setups", side_effect=ConfigEntryError("broken")):
        assert not await hass.config_entries.async_reload(first.entry_id)

    assert first.state is ConfigEntryState.SETUP_ERROR
    assert hass.data[DATA_PANELS]["load-shedder"] is panel
    assert CARD_URL in hass.data[ha_frontend.DATA_EXTRA_MODULE_URL].urls


@pytest.mark.parametrize(
    "content",
    [
        None,
        "not json",
        json.dumps({"card": CARD}),
        json.dumps({"card": CARD, "panel": PANEL}),
        json.dumps({"card": 1, "panel": 2}),
        json.dumps([1]),
    ],
)
async def test_a_missing_or_broken_build_registers_nothing(
    hass: HomeAssistant, build: Path, caplog: pytest.LogCaptureFixture, content: str | None
) -> None:
    """No usable build: one warning, no panel, no card, and the entry still sets up."""
    manifest = build / "build-manifest.json"
    if content is None:
        manifest.unlink()
    else:
        manifest.write_text(content)

    with caplog.at_level(logging.WARNING):
        config_entry = await _site(hass)

    assert config_entry.state is ConfigEntryState.LOADED
    assert "load-shedder" not in hass.data[DATA_PANELS]
    assert not hass.data[ha_frontend.DATA_EXTRA_MODULE_URL].urls
    assert any(r.levelno == logging.WARNING and "build" in r.getMessage() for r in caplog.records)

    assert await hass.config_entries.async_unload(config_entry.entry_id)


async def test_the_card_is_served_with_a_long_cache_header(
    hass: HomeAssistant, hass_client: ClientSessionGenerator, build: Path
) -> None:
    """The bundle comes back as JavaScript with a long-lived Cache-Control."""
    await _site(hass)
    client = await hass_client()

    response = await client.get(CARD_URL)

    assert response.status == 200
    assert await response.text() == "console.log('card');"
    assert "javascript" in response.headers["Content-Type"]
    assert "max-age=2678400" in response.headers["Cache-Control"]


async def test_the_panel_is_listed_for_a_non_admin(
    hass: HomeAssistant,
    hass_ws_client: WebSocketGenerator,
    hass_read_only_access_token: str,
    hass_read_only_user: MockUser,
    build: Path,
) -> None:
    """A user who is not an administrator sees the panel in frontend/get_panels."""
    assert await async_setup_component(hass, "frontend", {})
    await _site(hass)
    assert not hass_read_only_user.is_admin
    client = await hass_ws_client(hass, hass_read_only_access_token)

    await client.send_json_auto_id({"type": "get_panels"})
    result = await client.receive_json()

    assert result["success"]
    assert "load-shedder" in result["result"]
    assert result["result"]["load-shedder"]["require_admin"] is False


def test_the_committed_build_is_complete() -> None:
    """The manifest of the committed build names three bundles that exist and a build id."""
    folder = ws_module.BUILD_MANIFEST_PATH.parent
    manifest = json.loads((folder / "build-manifest.json").read_text(encoding="utf-8"))

    assert (folder / manifest["card"]).is_file()
    assert (folder / manifest["panel"]).is_file()
    assert (folder / manifest["admin"]).is_file()
    assert manifest["build"]


async def test_a_failed_setup_leaves_no_panel(hass: HomeAssistant, build: Path) -> None:
    """An entry whose platforms fail to set up does not leave the panel behind."""
    hass.states.async_set("sensor.grid_status", "connected")
    config_entry = entry([capped_grid(), tier(), load("l1", name="Fridge")])
    config_entry.add_to_hass(hass)

    with patch.object(hass.config_entries, "async_forward_entry_setups", side_effect=RuntimeError("boom")):
        assert not await hass.config_entries.async_setup(config_entry.entry_id)

    assert config_entry.state is ConfigEntryState.SETUP_ERROR
    assert "load-shedder" not in hass.data[DATA_PANELS]
    assert not hass.data[ha_frontend.DATA_EXTRA_MODULE_URL].urls


async def test_concurrent_registration_registers_once(hass: HomeAssistant, build: Path) -> None:
    """Two registrations that both wait on the build read leave one panel and one card URL, and neither raises."""
    assert await async_setup_component(hass, "frontend", {})
    hass.http = Mock()
    hass.http.async_register_static_paths = AsyncMock()
    real_job = hass.async_add_executor_job

    async def slow_job(func: Any, *args: Any) -> Any:
        result = await real_job(func, *args)
        for _ in range(5):
            await asyncio.sleep(0)
        return result

    with patch.object(hass, "async_add_executor_job", slow_job):
        await asyncio.gather(
            frontend_module.async_register_frontend(hass), frontend_module.async_register_frontend(hass)
        )

    assert list(hass.data[DATA_PANELS]).count("load-shedder") == 1
    assert hass.data[ha_frontend.DATA_EXTRA_MODULE_URL].urls == {CARD_URL}


async def test_two_entries_set_up_at_once_both_load(hass: HomeAssistant, build: Path) -> None:
    """Entries set up concurrently both load and share the one panel."""
    hass.states.async_set("sensor.grid_status", "connected")
    hass.states.async_set("switch.l1", "on")
    first = entry([capped_grid(), tier(), load("l1", name="Fridge")])
    first.add_to_hass(hass)
    second = _second_entry(hass)

    await asyncio.gather(
        hass.config_entries.async_setup(first.entry_id), hass.config_entries.async_setup(second.entry_id)
    )

    assert first.state is ConfigEntryState.LOADED
    assert second.state is ConfigEntryState.LOADED
    assert list(hass.data[DATA_PANELS]).count("load-shedder") == 1
    assert hass.data[ha_frontend.DATA_EXTRA_MODULE_URL].urls == {CARD_URL}


async def test_a_failing_panel_registration_is_undone_and_logged(
    hass: HomeAssistant, build: Path, caplog: pytest.LogCaptureFixture
) -> None:
    """If the panel cannot be registered the card is removed again, the error is logged and setup goes on."""
    with (
        patch.object(frontend_module.panel_custom, "async_register_panel", side_effect=ValueError("taken")),
        caplog.at_level(logging.ERROR),
    ):
        config_entry = await _site(hass)

    assert config_entry.state is ConfigEntryState.LOADED
    assert not hass.data[ha_frontend.DATA_EXTRA_MODULE_URL].urls
    assert any(r.levelno == logging.ERROR for r in caplog.records)
    assert ws_module.BUILD_ID not in hass.data


async def test_admin_panel_registered_with_require_admin(hass: HomeAssistant, admin_build: Path) -> None:
    """The admin panel is admin-only, has no sidebar entry and takes over the integration's Configure button."""
    await _site(hass)

    panel = hass.data[DATA_PANELS]["load-shedder-admin"]
    assert panel.require_admin is True
    assert panel.sidebar_title is None
    assert panel.sidebar_icon is None
    assert panel.config_panel_domain == DOMAIN
    assert hass.data[DATA_PANELS]["load-shedder"].config_panel_domain is None
    assert panel.config["_panel_custom"]["name"] == "load-shedder-admin-panel"
    assert panel.config["_panel_custom"]["module_url"] == ADMIN_URL
    assert "load-shedder" in hass.data[DATA_PANELS]


async def test_manifest_without_admin_registers_household_only(hass: HomeAssistant, build: Path) -> None:
    """An older build manifest with no admin key still registers the household UI."""
    await _site(hass)

    assert "load-shedder" in hass.data[DATA_PANELS]
    assert "load-shedder-admin" not in hass.data[DATA_PANELS]
    assert all(panel.config_panel_domain is None for panel in hass.data[DATA_PANELS].values())


async def test_failing_admin_registration_keeps_household_ui(
    hass: HomeAssistant, admin_build: Path, caplog: pytest.LogCaptureFixture
) -> None:
    """A ValueError from the admin registration is logged; the card and the household panel stay."""
    real_register = frontend_module.panel_custom.async_register_panel

    async def fail_admin(*args: Any, **kwargs: Any) -> None:
        if kwargs["frontend_url_path"] == "load-shedder-admin":
            msg = "taken"
            raise ValueError(msg)
        await real_register(*args, **kwargs)

    with (
        patch.object(frontend_module.panel_custom, "async_register_panel", fail_admin),
        caplog.at_level(logging.ERROR),
    ):
        config_entry = await _site(hass)

    assert config_entry.state is ConfigEntryState.LOADED
    assert "load-shedder" in hass.data[DATA_PANELS]
    assert "load-shedder-admin" not in hass.data[DATA_PANELS]
    assert CARD_URL in hass.data[ha_frontend.DATA_EXTRA_MODULE_URL].urls
    assert any(r.levelno == logging.ERROR and "admin" in r.getMessage() for r in caplog.records)
    assert hass.data[ws_module.BUILD_ID] == "abc"


async def test_last_entry_removal_removes_admin_panel(hass: HomeAssistant, admin_build: Path) -> None:
    """Removing the last entry removes the admin panel with the household panel."""
    config_entry = await _site(hass)
    assert "load-shedder-admin" in hass.data[DATA_PANELS]

    assert await hass.config_entries.async_remove(config_entry.entry_id)

    assert "load-shedder-admin" not in hass.data[DATA_PANELS]
    assert "load-shedder" not in hass.data[DATA_PANELS]


async def test_admin_panel_hidden_from_non_admin(
    hass: HomeAssistant,
    hass_ws_client: WebSocketGenerator,
    hass_read_only_access_token: str,
    hass_read_only_user: MockUser,
    hass_admin_user: MockUser,
    hass_access_token: str,
    admin_build: Path,
) -> None:
    """frontend/get_panels lists the admin panel for an administrator and not for anyone else."""
    assert await async_setup_component(hass, "frontend", {})
    await _site(hass)
    assert not hass_read_only_user.is_admin

    reader = await hass_ws_client(hass, hass_read_only_access_token)
    await reader.send_json_auto_id({"type": "get_panels"})
    result = await reader.receive_json()
    assert result["success"]
    assert "load-shedder" in result["result"]
    assert "load-shedder-admin" not in result["result"]

    admin = await hass_ws_client(hass, hass_access_token)
    await admin.send_json_auto_id({"type": "get_panels"})
    result = await admin.receive_json()
    assert result["result"]["load-shedder-admin"]["require_admin"] is True
