"""Who a decision record is about, named the same way in the household feed and the admin trace."""

from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from custom_components.load_shedder.coordinator import LoadShedderCoordinator

SITE_TARGET = "site"


def owner_name(coordinator: LoadShedderCoordinator, target: str) -> str | None:
    """
    Name the load, source, tier or site a record is about.

    Returns:
        The name, the site's name (or the entry title) for a record of the whole site, or None for a removed target.

    """
    site = coordinator.site
    if target == SITE_TARGET:
        return site.site.name or coordinator.config_entry.title
    owner = site.loads.get(target) or site.sources.get(target) or next((t for t in site.tiers if t.id == target), None)
    return None if owner is None else owner.name
