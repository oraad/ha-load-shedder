"""The registry of every subentry flow of a site; each kind of subentry has its own module."""

from custom_components.load_shedder.const import SUBENTRY_INPUT_GROUP, SUBENTRY_LOAD, SUBENTRY_SOURCE, SUBENTRY_TIER
from homeassistant.config_entries import ConfigSubentryFlow
from homeassistant.core import callback

from .input_group_flow import InputGroupSubentryFlow
from .load_flow import LoadSubentryFlow
from .source_flow import SourceSubentryFlow
from .tier_flow import TierSubentryFlow


@callback
def supported_subentry_types() -> dict[str, type[ConfigSubentryFlow]]:
    """
    Return the subentry flows of a site.

    Returns:
        The flow class by subentry type.

    """
    return {
        SUBENTRY_SOURCE: SourceSubentryFlow,
        SUBENTRY_INPUT_GROUP: InputGroupSubentryFlow,
        SUBENTRY_TIER: TierSubentryFlow,
        SUBENTRY_LOAD: LoadSubentryFlow,
    }
