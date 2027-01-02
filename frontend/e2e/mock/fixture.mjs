/** The household mockup's example data as a fake `hass` and a fake status feed (runs in the browser). */

/** The feed localises the band text; the mockup shows none for Laundry. */
const AR_BANDS = {
  t1: "يُفصل دون 40 % من البطارية · يُعاد وصله فوق 60 %",
  t2: "يُفصل دون 25 % من البطارية · يُعاد وصله فوق 45 %",
};

const TIERS = [
  {
    id: "t1",
    name: "Comfort",
    level: 1,
    state: "switched_off",
    switchOn: true,
    band: "Off below 40 % battery · back on above 60 %",
    eta: true,
    loads: [
      ["l1", "Water heater"],
      ["l2", "Living room AC"],
      ["l3", "Bedroom AC"],
    ],
    loadState: "shed",
  },
  {
    id: "t2",
    name: "Kitchen",
    level: 2,
    state: "on",
    switchOn: true,
    band: "Off below 25 % battery · back on above 45 %",
    eta: false,
    loads: [
      ["l4", "Oven"],
      ["l5", "Kettle"],
    ],
    loadState: "on",
  },
  {
    id: "t3",
    name: "Laundry",
    level: 3,
    state: "overload_only",
    switchOn: false,
    band: "",
    eta: false,
    loads: [
      ["l6", "Washing machine"],
      ["l7", "Dryer"],
    ],
    loadState: "on",
  },
];

/**
 * `variant` is a frame of power-now-v1: "battery-missing" is B4 (on battery, the inverter limit is not known),
 * "pct94" is B2 (past the mark) and "pct51-battery" is B3 (on battery with a limit).
 */
export function buildFixture({ language = "en", dark = false, build = "mock", variant = "" } = {}) {
  const now = Date.now();
  // The power-now frames draw no tier switched off, so their variants turn every tier on and none shed by the policy, except `pct94`, which keeps Comfort shed (the plain fixture keeps Laundry off too).
  // `pct94` (B2) keeps Comfort shed by Load Shedder with its switch on: "1 tier switched off".
  const plain = variant === "" || variant === "pct94";
  const tierOn = (tier) => variant !== "" || tier.switchOn;
  const tierState = (tier) => (!plain && tier.state === "switched_off" ? "on" : tier.state);
  const entities = {};
  const states = {};
  const devices = {};
  const ent = (id, device, key, state, attributes = {}) => {
    entities[id] = { entity_id: id, device_id: device, platform: "load_shedder", translation_key: key };
    states[id] = { entity_id: id, state, attributes };
  };
  const dev = (id, name, identifier, via = null) => {
    devices[id] = { id, name, via_device_id: via, identifiers: [["load_shedder", identifier]] };
  };
  dev("site", "Home", "e1");
  ent("sensor.home_supply", "site", "supply_source", variant === "battery-missing" || variant === "pct51-battery" ? "Battery" : "Generator");
  ent("select.home_pause", "site", "pause", "automatic", {
    options: ["automatic", "pause_60", "pause_120", "pause_until_resumed"],
  });
  const disabledSince = new Date();
  disabledSince.setHours(12, 40, 0, 0);
  for (const tier of TIERS) {
    dev(`dev_${tier.id}`, tier.name, tier.id, "site");
    const attributes = { tier_level: tier.level, tier_state: tierState(tier) };
    if (!tierOn(tier)) {
      attributes.disabled_by = "Omar";
      attributes.disabled_since = disabledSince.toISOString();
    }
    ent(`switch.home_${tier.id}`, `dev_${tier.id}`, "tier_shedding", tierOn(tier) ? "on" : "off", attributes);
    for (const [id, name] of tier.loads) {
      dev(`dev_${id}`, name, id, "site");
      // One Comfort load is kept on by hand, so its row shows the end time and Cancel.
      const kept = id === "l3";
      ent(`sensor.${id}_status`, `dev_${id}`, "status", kept ? "override" : tier.loadState, {
        tier: tier.name,
        tier_level: tier.level,
        reason_text: "",
        ...(kept ? { override_until: new Date(now + 95 * 60_000).toISOString() } : {}),
        // Living room AC: a turn-on request waits, and the backend has set the keep-on meanwhile.
        ...(id === "l2" ? { turn_on_requested: true } : {}),
      });
      ent(`select.${id}_override`, `dev_${id}`, "override", kept || id === "l2" ? "keep_on_120" : "automatic", {
        options: ["automatic", "keep_on_120", "keep_off"],
      });
    }
  }
  const feed = {
    version: "1.0.0",
    sites: [
      {
        entry_id: "e1",
        name: "Home",
        monitor_only: false,
        limit_pct: variant === "battery-missing" ? null : variant === "pct94" ? 94 : variant === "pct51-battery" ? 51 : 72,
        limit_mark_pct: variant === "battery-missing" ? null : 90,
        limit_missing: variant === "battery-missing" ? "battery" : null,
        pause_open_ended: false,
        paused_until: null,
        loads: TIERS.flatMap((tier) =>
          tier.loads.map(([id, name]) => ({
            id,
            name,
            tier: tier.name,
            tier_level: tier.level,
            state: id === "l3" ? "override" : tier.loadState,
            override_allowed: true,
          }))
        ),
        tiers: TIERS.map((tier) => ({
          id: tier.id,
          name: tier.name,
          level: tier.level,
          state: tierState(tier),
          enabled: tierOn(tier),
          reason_text: "",
          eta: tier.eta ? new Date(now + 24.5 * 60_000).toISOString() : null,
          load_ids: tier.loads.map(([id]) => id),
          band_text: language === "ar" ? (AR_BANDS[tier.id] ?? tier.band) : tier.band,
        })),
      },
    ],
  };
  const hass = {
    states,
    entities,
    devices,
    language,
    user: { id: "u1", name: "Omar", is_admin: true },
    locale: { language, time_format: "24" },
    themes: { darkMode: dark },
    callService: async () => undefined,
    callWS: async () => ({ version: "1.0.0", build }),
    connection: {
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      subscribeMessage: async (callback) => {
        callback(feed);
        return () => undefined;
      },
    },
  };
  return { hass, feed };
}
