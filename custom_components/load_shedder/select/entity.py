"""The description shared by the select entities of load_shedder."""

from collections.abc import Callable
from dataclasses import dataclass

from custom_components.load_shedder.data import SiteConfig
from custom_components.load_shedder.entity_utils.setup import always
from homeassistant.components.select import SelectEntityDescription


@dataclass(frozen=True, kw_only=True)
class LoadShedderSelectEntityDescription(SelectEntityDescription):
    """Describe a select and when it exists."""

    exists_fn: Callable[[SiteConfig, str | None], bool] = always
