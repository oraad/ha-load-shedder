"""The supply of a site in words, shared by the supply sensor and the household feed."""

from typing import TYPE_CHECKING

from custom_components.load_shedder.utils.texts import common_texts

if TYPE_CHECKING:
    from custom_components.load_shedder.coordinator import LoadShedderCoordinator


def supply_source_text(coordinator: LoadShedderCoordinator, _target: str | None) -> str:
    """Return the supply in words: the source title, a translated word for a fixed state, or the candidates."""
    supply = coordinator.data.supply
    subentries = coordinator.config_entry.subentries

    def title(source_id: str) -> str:
        subentry = subentries.get(source_id)
        return source_id if subentry is None else subentry.title

    if supply.state == "ambiguous" and supply.candidates:
        return " / ".join(title(source_id) for source_id in coordinator.site.sources if source_id in supply.candidates)
    if supply.state in subentries:
        return title(supply.state)
    return common_texts(coordinator.hass).get(f"supply_{supply.state}", supply.state)
