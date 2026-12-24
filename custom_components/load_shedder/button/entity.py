"""The description shared by the button entities of load_shedder."""

from collections.abc import Awaitable, Callable
from dataclasses import dataclass

from custom_components.load_shedder.coordinator import LoadShedderCoordinator
from custom_components.load_shedder.data import SiteConfig
from custom_components.load_shedder.entity_utils.setup import always
from homeassistant.components.button import ButtonEntityDescription


@dataclass(frozen=True, kw_only=True)
class LoadShedderButtonEntityDescription(ButtonEntityDescription):
    """Describe an admin button: when it exists and what pressing it asks the coordinator."""

    press_fn: Callable[[LoadShedderCoordinator, str, str | None], Awaitable[None]]
    exists_fn: Callable[[SiteConfig, str | None], bool] = always
