"""Constants for load_shedder."""

from logging import Logger, getLogger
from typing import Final

LOGGER: Logger = getLogger(__package__)

DOMAIN = "load_shedder"
ATTRIBUTION = "Calculated by the Load Shedder integration"
EVENT_ACTION = "load_shedder_action"

SUBENTRY_SOURCE = "source"
SUBENTRY_INPUT_GROUP = "input_group"
SUBENTRY_TIER = "tier"
SUBENTRY_LOAD = "load"

# The domains the actuator can put back; the config flow suggests only these as a load's related entities.
ON_OFF_DOMAINS = frozenset({"switch", "input_boolean", "light", "fan", "humidifier"})
VALUE_DOMAINS = frozenset({"number", "input_number", "select", "input_select"})
MODE_DOMAINS = frozenset({"climate", "water_heater"})
RESTORABLE_DOMAINS = ON_OFF_DOMAINS | VALUE_DOMAINS | MODE_DOMAINS

# Evidence and presence
DEFAULT_FLOW_THRESHOLD_W = 50
DEFAULT_FLOW_THRESHOLD_A = 0.2
DEFAULT_EVIDENCE_MAX_AGE_S = 120
FRESHNESS_MIN_S = 1.0
FRESHNESS_MAX_S = 900.0
FRESHNESS_MEDIAN_FACTOR = 2.5
FRESHNESS_LONGEST_FACTOR = 1.5
FRESHNESS_NARROW_AFTER_S = 3600.0
DEFAULT_PRESENCE_SETTLE_S = 30
DEFAULT_LOSS_REACT_S = 2

# Breaker cap
DEFAULT_CAP_TARGET_PCT = 90
DEFAULT_CAP_PROFILE: Final = "strict"
DEFAULT_MIN_VOLTAGE_PCT = 85
DEFAULT_PF_AMPS_FROM_WATTS = 0.85
DEFAULT_PF_WATTS_FROM_AMPS = 1.0
DEFAULT_SLOW_SENSOR_WARN_S = 5

# Generator
DEFAULT_GENERATOR_WARMUP_S = 60
DEFAULT_GENERATOR_MIN_RUN_S = 30 * 60
DEFAULT_GENERATOR_MAX_RUN_S = None
DEFAULT_GENERATOR_COOLDOWN_S = 180
DEFAULT_GENERATOR_REST_S = 0
DEFAULT_GENERATOR_FAIL_START_S = 90
DEFAULT_GENERATOR_FAIL_STOP_S = 300
DEFAULT_GENERATOR_CONDITION_HOLD_S = 60

# Restore and settling
DEFAULT_RESTORE_GAP_S = 30
RESTORE_GAP_UPDATE_INTERVAL_FACTOR = 2
DEFAULT_SETTLE_S = 5

# Guard lockout and fight detection
LOCKOUT_GUARD_SHEDS = 3
LOCKOUT_WINDOW_S = 30 * 60
# A shed command that leaves the load on is repeated at most this often, and this many times
SHED_RETRY_S = 60
SHED_ATTEMPTS = 3
FIGHT_REVERTS = 3
FIGHT_WINDOW_S = 10 * 60

# Loads
DEFAULT_SURGE_FACTOR_COMPRESSOR = 3.0
DEFAULT_SURGE_FACTOR_RESISTIVE = 1.0
DEFAULT_MIN_OFF_CLIMATE_S = 5 * 60
DEFAULT_MIN_OFF_WATER_HEATER_S = 5 * 60

# Battery and tiers
DEFAULT_BATTERY_FLOOR_PCT = 20
TIER_PRESET_BANDS_PCT: tuple[tuple[float, float], ...] = ((25, 40), (35, 50), (45, 60))

# Notifications, timers
DEFAULT_NOTIFY_RATE_LIMIT_S = 3600
EVAL_DEBOUNCE_S = 1
TIMER_TICK_S = 10
STARTUP_GRACE_S = 60

# Site
DEFAULT_MARGIN_W = 0
DEFAULT_NOMINAL_V = 230
DEFAULT_OVERRIDE_DURATIONS_MIN: tuple[int, ...] = (60, 120)
DEFAULT_PAUSE_DURATIONS_MIN: tuple[int, ...] = (60, 120)

# Nominal voltage by Home Assistant country
NOMINAL_VOLTAGE_BY_COUNTRY: dict[str, float] = {
    "LB": 220,
    "US": 120,
    "CA": 120,
    "MX": 120,
    "JP": 100,
    "TW": 110,
}

# Sent with the entry id when a site finishes setting up, unloads or is removed, so open household feeds follow it.
SIGNAL_SITES_CHANGED = f"{DOMAIN}_sites_changed"
