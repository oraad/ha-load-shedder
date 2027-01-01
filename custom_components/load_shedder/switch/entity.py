"""The description shared by the switch entities of load_shedder."""

from collections.abc import Callable
from dataclasses import dataclass

from custom_components.load_shedder.data import SiteConfig
from custom_components.load_shedder.entity_utils.setup import always
from homeassistant.components.switch import SwitchEntityDescription


@dataclass(frozen=True, kw_only=True)
class LoadShedderSwitchEntityDescription(SwitchEntityDescription):
    """Describe a switch and when it exists."""

    exists_fn: Callable[[SiteConfig, str | None], bool] = always
