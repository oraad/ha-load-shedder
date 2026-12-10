"""Constants for load_shedder."""

from logging import Logger, getLogger

LOGGER: Logger = getLogger(__package__)

DOMAIN = "load_shedder"
ATTRIBUTION = "Data provided by http://jsonplaceholder.typicode.com/"

CONF_FILTER_REPLACEMENT_THRESHOLD = "filter_replacement_threshold"
DEFAULT_FILTER_REPLACEMENT_THRESHOLD = 10
