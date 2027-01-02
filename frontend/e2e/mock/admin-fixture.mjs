/**
 * The admin mockups' example data as a fake `hass` for the admin panel (runs in the browser).
 *
 * States: `setup` (admin-layout-c-v2.html), `recommended` (running with monitor only on), `watched` (running, generator control off, breaker size 0), `running` (admin-pr2-v1.html, admin-pr3a-v1.html) and `blank` (a site with
 * no sources, tiers, loads or input groups). The values are examples only; nothing
 * here is a hardware size the panel depends on.
 *
 * Answers: `callWS` for load_shedder/admin/{sites, config/get, config/validate, config/save, export, live_values,
 * config/suggest_*} and config_entries/get_single, plus the version query; `connection.subscribeMessage` for the
 * overview and trace feeds (each calls back once, synchronously, with the current payload).
 */

const ENTRY = "e1";

/** The moment every run renders at (shoot-admin.mjs NOW). */
const NOW_MS = Date.parse("2027-01-01T12:40:00Z");

const at = (hour, minute, dayOffset = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + dayOffset);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
};

const check = (key, result, text, extra = {}) => ({
  key,
  result,
  reason: null,
  text,
  params: {},
  eta: null,
  ...extra,
});

function setupOverview() {
  return {
    entry_id: ENTRY,
    name: "Home",
    monitor_only: true,
    release_active: false,
    paused_until: null,
    paused_open_ended: false,
    revision: "rev1",
    supply: { state: "gen", source: "Generator", candidates: [], evidence: '"Generator running" reads on' },
    sources: [
      {
        id: "grid",
        name: "Grid",
        kind: "grid",
        available: false,
        connected: false,
        starting: false,
        evidence: "",
        flow_w: null,
        update_interval_s: null,
        voltage_v: null,
        headroom: null,
      },
      {
        id: "battery",
        name: "Battery",
        kind: "battery",
        available: true,
        connected: true,
        starting: false,
        evidence: "",
        flow_w: null,
        update_interval_s: 60,
        voltage_v: null,
        headroom: null,
      },
      {
        id: "solar",
        name: "Solar",
        kind: "solar",
        available: true,
        connected: true,
        starting: false,
        evidence: "",
        flow_w: 1200,
        update_interval_s: 60,
        voltage_v: null,
        headroom: null,
      },
      {
        id: "gen",
        name: "Generator",
        kind: "generator",
        available: true,
        connected: true,
        starting: false,
        evidence: '"Generator running" reads on',
        flow_w: 545,
        update_interval_s: 180,
        voltage_v: 236,
        headroom: { watts: 1815, amps: 7.7, binding: "a", over_target: false, over_cap: false },
      },
    ],
    active_headroom: {
      source_id: "gen",
      room_w: 1815,
      room_a: 6.7,
      cap_w: null,
      cap_a: 10,
      target_pct: 90,
      target_a: 9,
      target_w: 2360,
      limit_kind: "breaker",
      binding: "a",
    },
    battery_limit: { state: "sensor", entity_id: "sensor.inverter_rated_power", entity_name: "Inverter rated power" },
    overload: false,
    shed_level: 0,
    battery: { soc: 78, runtime_h: 5 },
    generators: [{ id: "gen", name: "Generator", state: "running", entity_id: "sensor.generator_state" }],
    tiers: [],
    loads: [],
  };
}

const slug = (name) => name.toLowerCase().replaceAll(" ", "_");

/** The override choices of the select entity, as the feed lists them: kind and minutes per choice. */
const OVERRIDE_OPTIONS = [
  { option: "automatic", kind: "automatic", minutes: null },
  { option: "keep_on_60", kind: "keep_on", minutes: 60 },
  { option: "keep_on_120", kind: "keep_on", minutes: 120 },
  { option: "keep_off", kind: "keep_off", minutes: null },
];

function runningOverview() {
  const why = [
    check("supply", "blocks", "Generator 8.8 A of its 10 A target; turning it on would go over", {
      reason: "over_target",
    }),
    check("tier", "ok", "Comfort may run on the generator"),
  ];
  const load = (id, name, tier, level, state, extra = {}) => ({
    id,
    name,
    tier_id: tier,
    tier_level: level,
    entity_id: `sensor.${id}_status`,
    state,
    reason: "",
    reason_text: null,
    eta: null,
    override_mode: null,
    override_until: null,
    // Task 2's feed fields: the override select, whether people may use it, and its choices as the server lists them.
    override_entity_id: `select.${slug(name)}_override`,
    override_allowed: true,
    override_options: OVERRIDE_OPTIONS,
    turn_on_requested: false,
    released: false,
    why: [check("tier", "ok", null)],
    ...extra,
  });
  return {
    ...setupOverview(),
    monitor_only: false,
    sources: [
      {
        id: "gen",
        name: "Generator",
        kind: "generator",
        available: true,
        connected: true,
        starting: false,
        evidence: '"Generator running" reads on',
        flow_w: 545,
        update_interval_s: 180,
        voltage_v: 236,
        headroom: { watts: 280, amps: 1.2, binding: "a", over_target: false, over_cap: false },
      },
      {
        id: "battery",
        name: "Battery",
        kind: "battery",
        available: true,
        connected: true,
        starting: false,
        evidence: "",
        flow_w: null,
        update_interval_s: 60,
        voltage_v: null,
        headroom: null,
      },
      {
        id: "solar",
        name: "Solar",
        kind: "solar",
        available: true,
        connected: true,
        starting: false,
        evidence: "",
        flow_w: 1200,
        update_interval_s: 60,
        voltage_v: null,
        headroom: null,
      },
      {
        id: "grid",
        name: "Grid",
        kind: "grid",
        available: false,
        connected: false,
        starting: false,
        evidence: "",
        flow_w: null,
        update_interval_s: null,
        voltage_v: null,
        headroom: null,
      },
    ],
    active_headroom: {
      source_id: "gen",
      room_w: 280,
      room_a: 0.2,
      cap_w: null,
      cap_a: 10,
      target_pct: 90,
      target_a: 9,
      target_w: 2360,
      limit_kind: "breaker",
      binding: "a",
    },
    shed_level: 1,
    // As the engine reports them: the policy's decision per tier (`on`), and a tier whose household switch is off reads
    // `allowed: true` with the `tier_switch` reason (coordinator/engine.py).
    tiers: [
      {
        id: "t1",
        name: "Comfort",
        level: 1,
        allowed: true,
        enabled: true,
        state: "switched_off",
        reason: "on",
        reason_text: "back to normal",
      },
      {
        id: "t2",
        name: "Kitchen",
        level: 2,
        allowed: true,
        enabled: true,
        state: "on",
        reason: "on",
        reason_text: "back to normal",
      },
      {
        id: "t3",
        name: "Laundry",
        level: 3,
        allowed: true,
        enabled: false,
        // A locked-out load (the Dryer) counts as switched off whatever the tier's own switch says (tier_state).
        state: "switched_off",
        reason: "tier_switch",
        reason_text: "load shedding is off for this tier",
      },
    ],
    loads: [
      load("l1", "Water heater", "t1", 1, "shed", {
        reason: "overload",
        reason_text: "the supply limit was exceeded",
        eta: at(13, 5),
        why: [
          check("guard", "blocks", "the supply limit was exceeded", { reason: "overload" }),
          check("tier", "ok", "back to normal", { reason: "on" }),
          check("restore", "blocks", "waiting its turn to come back", { reason: "waiting_restore", eta: at(13, 5) }),
        ],
      }),
      // Frame 1 of admin-pr3b2-v1: switched off right now, the generator is near its limit, back in about 10 min.
      load("l2", "Living room AC", "t1", 1, "shed", {
        reason: "near_limit",
        reason_text: "the generator is near its limit",
        eta: new Date(NOW_MS + 10 * 60000).toISOString(),
      }),
      load("l3", "Bedroom AC", "t1", 1, "override", { override_mode: "keep_on", override_until: at(14, 0) }),
      load("l4", "Oven", "t2", 2, "on"),
      // People may not keep it on or off by hand: no select entity, no choices.
      load("l5", "Kettle", "t2", 2, "on", { override_entity_id: null, override_allowed: false, override_options: [] }),
      load("l6", "Washing machine", "t3", 3, "on"),
      load("l7", "Dryer", "t3", 3, "locked_out", {
        reason: "locked_out",
        reason_text: "it is locked out after repeated overloads",
        why: [check("lockout", "blocks", "it is locked out after repeated overloads", { reason: "locked_out" })],
      }),
    ],
  };
}

function runningTrace() {
  // Record shapes as coordinator/engine.py `_record` and utils/admin_feed.py `trace_records` write them: `text` is the
  // server's "<target>: <message>" line, `reason_text` the reason alone (the panel draws its title from the action and
  // `target_name`, and the second line from `reason_text`). The engine records no override refusal in the trace (they go
  // to the logbook), so the Refused row is the nearest real record: a shed whose state could not be read
  // (`snapshot_unavailable`).
  const MESSAGE = {
    shed: "switched off",
    restore: "turned back on",
    gen_start: "started",
    tier_off: "load shedding turned off",
  };
  const rec = (seq, time, action, target, target_name, reason, outcome, reason_text, reason_params = {}) => ({
    seq,
    time,
    action,
    target,
    target_name,
    reason,
    reason_params,
    outcome,
    supply: "gen",
    text: `${target_name}: ${MESSAGE[action]}${reason_text === "" ? "" : ` (${reason_text})`}`,
    reason_text,
  });
  return [
    rec(1, at(21, 15, -1), "restore", "l7", "Dryer", "on", "applied", "enough room on the grid"),
    rec(
      2,
      at(11, 52),
      "shed",
      "l3",
      "Bedroom AC",
      "snapshot_unavailable",
      "snapshot_unavailable",
      "its state cannot be read"
    ),
    rec(3, at(12, 10), "gen_start", "gen", "Generator", "generator_start_condition", "applied", "the grid went down"),
    rec(4, at(12, 31), "tier_off", "t3", "Laundry", "tier_switch", "applied", "load shedding is off for this tier"),
    rec(
      5,
      at(12, 40),
      "shed",
      "l1",
      "Water heater",
      "overload",
      "applied",
      "the generator was over its 10 A target (10.4 A)"
    ),
  ];
}

function siteConfig(state) {
  const config = {
    revision: "rev1",
    name: "Home",
    options:
      state === "setup"
        ? { monitor_only: true, margin_w: 100 }
        : {
            // Frame 4 of admin-pr3b2-v1.
            monitor_only: false,
            margin_w: 200,
            battery_floor_pct: 20,
            nominal_v: 230,
            house_load: { mode: "measured", entity_id: "sensor.house_power" },
            override_durations_min: [60, 120],
            pause_durations_min: [60, 120],
            notify_targets: ["notify.family_phone"],
            notify_rate_limit_s: 300,
          },
    sources: {
      grid: {
        kind: "grid",
        name: "Grid",
        // Frame 4 of admin-pr3b1-v2 draws the status states On and Off mapped and Break not mapped.
        evidence:
          state === "setup"
            ? []
            : [{ entity_id: "sensor.grid_status", role: "status", state_map: { On: "connected", Off: "off" } }],
        flow: { entity_id: "sensor.grid_power" },
        cap: { max_power_w: null, max_current_a: 40 },
      },
      battery: {
        kind: "battery",
        name: "Battery",
        evidence: [],
        battery: { soc_entity: "sensor.battery_soc", voltage_entity: null, power_entity: "sensor.battery_power", power_sign: 1 },
      },
      solar: { kind: "solar", name: "Solar", evidence: [{ entity_id: "sensor.solar_w", role: "flow" }] },
      gen: {
        kind: "generator",
        name: "Generator",
        evidence: [{ entity_id: "binary_sensor.generator_running", role: "status" }],
        flow: { entity_id: "sensor.generator_power" },
        voltage: { voltage_entity: "sensor.generator_voltage" },
        generator: { starting: null, output_entity: "switch.generator", min_run_s: 0, cooldown_s: 0 },
      },
    },
    input_groups: {},
    tiers: {},
    loads: {},
    context: {
      nominal_v_default: 230,
      has_battery: true,
      has_solar: true,
      band_unit: "%",
      presets: { conservative: [25, 40], balanced: [35, 50], aggressive: [45, 60] },
      status_values: ["connected", "running", "starting", "off"],
      tier_sources: [
        { id: "grid", name: "Grid" },
        { id: "gen", name: "Generator" },
        { id: "battery", name: "Battery" },
      ],
      tier_default_sources: ["grid", "gen"],
      load_domains: ["switch", "climate"],
    },
  };
  // `recommended` is the running site with monitor only still on: the Overview's checklist has its Recommended step open.
  if (state === "running" || state === "recommended" || state === "watched") {
    if (state === "recommended") config.options.monitor_only = true;
    // `watched` is the running site whose generator is only watched (control off) and has a breaker size of 0 (frame 1).
    if (state === "watched") {
      config.sources.gen.generator.output_entity = null;
      config.sources.gen.cap = { max_power_w: null, max_current_a: 0 };
    }
    config.tiers = {
      t1: { name: "Comfort", level: 1, allowed_sources: ["grid", "gen"], shed_below: 40, restore_above: 60 },
      t2: { name: "Kitchen", level: 2, allowed_sources: ["grid", "gen"], shed_below: 25, restore_above: 45 },
      t3: { name: "Laundry", level: 3, allowed_sources: ["grid"], shed_below: 60, restore_above: 80 },
    };
    // The one inverter input the grid and the generator share (admin-pr3a-v1).
    config.input_groups = { g1: { name: "Inverter AC input", members: ["grid", "gen"], mode: "ats", preferred: "grid" } };
    const load = (name, entity, tier, order, extra = {}) => ({
      name,
      entity_id: entity,
      tier_id: tier,
      order,
      action: { kind: "turn_off" },
      power_entity: null,
      current_entity: null,
      rated_w: 800,
      surge_factor: 1,
      min_on_s: 0,
      min_off_s: 0,
      override_allowed: true,
      ...extra,
    });
    config.loads = {
      l1: load("Water heater", "switch.water_heater", "t1", 1),
      // Frame 1 and the Advanced card of frame 2: a climate load set to 28 °C, read through its own power sensor.
      l2: load("Living room AC", "climate.living_room", "t1", 2, {
        action: { kind: "set_temperature", value: 28 },
        power_entity: "sensor.living_room_ac_power",
        rated_w: 1200,
        surge_factor: 3,
        min_on_s: 300,
        min_off_s: 180,
        related_entities: ["sensor.living_room_temperature"],
      }),
      l3: load("Bedroom AC", "climate.bedroom", "t1", 3),
      l4: load("Oven", "switch.oven", "t2", 1),
      l5: load("Kettle", "switch.kettle", "t2", 2, { override_allowed: false }),
      l6: load("Washing machine", "switch.washing_machine", "t3", 1),
      l7: load("Dryer", "switch.dryer", "t3", 2),
    };
  }
  if (state === "blank") config.sources = {};
  return config;
}

/**
 * The Power now frames of power-now-v1 (A1 to A7): the running site with its Power now numbers and Shedding card changed.
 * The states are `pn-a1` to `pn-a7`; the site's stored configuration is the running one.
 */
function powerNowOverview(frame) {
  const o = { ...runningOverview(), monitor_only: false, shed_level: 0 };
  const genActive = (roomA) => ({
    source_id: "gen",
    room_w: 1815,
    room_a: roomA,
    cap_w: null,
    cap_a: 10,
    target_pct: 90,
    target_a: 9,
    target_w: null,
    limit_kind: "breaker",
    binding: "a",
  });
  const setGen = (flow, volts, roomA, shed) => {
    o.sources = o.sources.map((s) => (s.id === "gen" ? { ...s, flow_w: flow, voltage_v: volts } : s));
    o.active_headroom = genActive(roomA);
    o.shed_level = shed;
  };
  if (frame === 1) setGen(545, 236, 1.8, 0);
  if (frame === 2) setGen(2100, 236, -0.4, 1);
  if (frame === 3) setGen(2400, 231, -1.6, 2);
  if (frame >= 4) {
    o.supply = { state: "battery", source: "Battery", candidates: [], evidence: "" };
    o.sources = o.sources.map((s) => (s.id === "battery" ? { ...s, flow_w: 6100 } : s));
    o.generators = [{ id: "gen", name: "Generator", state: "idle", entity_id: "sensor.generator_state" }];
    const inverter = {
      source_id: "battery",
      room_w: 4700,
      room_a: null,
      cap_w: 12000,
      cap_a: null,
      target_pct: 90,
      target_a: null,
      target_w: 10800,
      limit_kind: "inverter",
      binding: "w",
    };
    const named = { entity_id: "sensor.inverter_rated_power", entity_name: "Inverter rated power" };
    o.active_headroom = inverter;
    o.battery_limit = { state: "sensor", ...named };
    if (frame === 5) o.battery_limit = { state: "number", ...named };
    if (frame === 6) {
      o.battery_limit = { state: "none", entity_id: null, entity_name: null };
      o.active_headroom = null;
    }
    if (frame === 7) {
      o.battery_limit = { state: "unknown", ...named };
      o.active_headroom = null;
    }
  }
  // The Shedding card counts the loads in state `shed`: none, except in A2 (one) and A3 (two).
  const count = frame === 2 ? 1 : frame === 3 ? 2 : 0;
  o.shed_level = count;
  o.loads = o.loads.map((load, index) => ({ ...load, state: index < count ? "shed" : "on" }));
  return o;
}

/** The stored inverter limit of each Power now frame: the entered number (A1 to A5), a sensor (A7), or none (A6). */
function powerNowConfig(config, frame) {
  const battery = config.sources.battery.battery;
  if (frame === 7) battery.inverter_limit_entity = "sensor.inverter_rated_power";
  else if (frame !== 6) battery.inverter_limit_w = 12000;
}

/** The `blank` state's overview: the `setup` site with no sources, tiers, loads or input groups (nothing to list). */
function blankOverview() {
  return { ...setupOverview(), supply: { state: "unknown", source: null, candidates: [], evidence: "" }, sources: [], generators: [], active_headroom: null, battery: null };
}

/**
 * The fixture's sensors as `hass.states` entries: friendly name, state, unit and class. The names and values are
 * examples, never claims about real hardware. `options` lists the states a status sensor can take.
 */
const SENSORS = [
  ["sensor.generator_voltage", "Generator breaker voltage", "236", "V", "voltage"],
  ["sensor.generator_power", "Generator breaker power", "545", "W", "power"],
  ["sensor.generator_current", "Generator breaker current", "3.2", "A", "current"],
  ["binary_sensor.generator_running", "Generator running", "on", null, "running"],
  ["switch.generator", "Generator start relay", "off", null, null],
  ["sensor.battery_soc", "Battery state of charge", "78", "%", "battery"],
  ["sensor.battery_power", "Battery power", "1.4", "kW", "power"],
  ["sensor.grid_status", "Grid status", "Off", null, null, ["On", "Off", "Break"]],
  ["sensor.grid_power", "Grid power", "0", "W", "power"],
  ["sensor.solar_w", "PV power", "1.2", "kW", "power"],
  ["sensor.inverter_rated_power", "Inverter rated power", "12", "kW", "power"],
  ["sensor.inverter_output_power", "Inverter output power", "1.6", "kW", "power"],
  ["switch.water_heater", "Water heater", "off", null, null],
  ["climate.living_room", "Living room AC", "off", null, null],
  ["sensor.living_room_ac_power", "Living room AC power", "1.1", "kW", "power"],
  ["sensor.living_room_temperature", "Living room temperature", "26", "°C", "temperature"],
  ["sensor.house_power", "House power", "2.4", "kW", "power"],
  ["notify.family_phone", "Family phone", "unknown", null, null],
  ["climate.bedroom", "Bedroom AC", "cool", null, null],
  ["switch.oven", "Oven", "on", null, null],
  ["switch.kettle", "Kettle", "on", null, null],
  ["switch.washing_machine", "Washing machine", "on", null, null],
  ["switch.dryer", "Dryer", "off", null, null],
];

/** The override selects of the fixture's loads: Bedroom AC is kept on until 14:00 local, the others are automatic. */
const OVERRIDE_SELECTS = [
  ["water_heater", "Water heater", "automatic"],
  ["living_room_ac", "Living room AC", "automatic"],
  ["bedroom_ac", "Bedroom AC", "keep_on_120"],
  ["oven", "Oven", "automatic"],
  ["washing_machine", "Washing machine", "automatic"],
  ["dryer", "Dryer", "automatic"],
].map(([slugged, name, value]) => [`select.${slugged}_override`, `${name} override`, value, null, null, OVERRIDE_OPTIONS.map((o) => o.option)]);

function fixtureStates() {
  const states = {};
  for (const [id, name, value, unit, cls, options] of [...SENSORS, ...OVERRIDE_SELECTS]) {
    const attributes = { friendly_name: name };
    if (unit !== null) attributes.unit_of_measurement = unit;
    if (cls !== null) attributes.device_class = cls;
    if (options !== undefined) attributes.options = options;
    // The kept-on select says until when (14:00 local, the same moment as the overview's `override_until`).
    if (id === "select.bedroom_ac_override") attributes.override_until = at(14, 0);
    states[id] = {
      entity_id: id,
      state: value,
      attributes,
      last_changed: "2027-01-01T12:00:00+00:00",
      last_updated: "2027-01-01T12:00:00+00:00",
      context: { id: "c", parent_id: null, user_id: null },
    };
  }
  return states;
}

/** One `live_values` entry from a fixture state: the value with its unit ("236 V", "Off"), the number or null; missing is "—". */
function liveValue(state, entityId, mapped = []) {
  if (state === undefined) return { entity_id: entityId, text: "—", numeric: null, states: [] };
  const number = Number(state.state);
  const numeric = state.state.trim() !== "" && Number.isFinite(number) ? number : null;
  const unit = state.attributes.unit_of_measurement;
  const text = numeric !== null && typeof unit === "string" ? `${state.state} ${unit}` : state.state;
  // The server's `states_of`: the sensor's options, its own state, then the mapped ones not yet listed.
  const options = Array.isArray(state.attributes.options) ? state.attributes.options : [];
  const states = [...new Set([...options, ...(numeric === null ? [state.state] : []), ...mapped])];
  return { entity_id: entityId, text, numeric, states };
}

/** The answer of `config/suggest_inverter` (T3): the inverter's rated power and output power sensors, or null. */
const SUGGEST_INVERTER = {
  max_output: { entity_id: "sensor.inverter_rated_power", name: "Inverter rated power", value_w: 12000 },
  output_power: { entity_id: "sensor.inverter_output_power", name: "Inverter output power", value_w: 1600 },
};

/** The dry run the Import page gets in the drawn frames of import-v1 (3: a clean preview, 5a: blocked, 5b: item problems, 5c: not a settings file). */
function importAnswer(frame) {
  const none = { added: [], changed: [], removed: [], options: [] };
  if (frame === "5a")
    return {
      revision: "rev1",
      blockers: [
        { code: "unknown_entities", entity_ids: ["sensor.cabin_gen_power", "switch.pool_pump"] },
        { code: "id_clash", site: "Cabin", ids: ["gen", "pump"] },
      ],
      errors: {},
      error_limits: {},
      diff: none,
    };
  // 5c: not a Load Shedder file, and from a newer version (the mockup draws both lines in one card).
  if (frame === "5c")
    return { revision: "rev1", blockers: [{ code: "invalid_format", ids: [] }, { code: "unsupported_version" }], errors: {}, error_limits: {}, diff: none };
  if (frame === "5b")
    return {
      revision: "rev1",
      blockers: [],
      errors: { gen: { "cap.max_current_a": "out_of_range" }, dryer: { entity_id: "entity_in_use" } },
      error_limits: { gen: { "cap.max_current_a": { min: 1, max: 400, unit: "A" } } },
      diff: none,
    };
  return {
    revision: "rev1",
    blockers: [],
    errors: {},
    error_limits: {},
    diff: {
      added: [
        { id: "night", type: "tier", title: "Night" },
        { id: "pump", type: "load", title: "Pool pump" },
      ],
      changed: [
        { id: "gen", type: "source", title: "Generator", keys: ["cap", "generator"] },
        { id: "ac", type: "load", title: "Living room AC", keys: ["rated_w", "surge_factor"] },
      ],
      removed: [{ id: "heater", type: "load", title: "Water heater" }],
      options: ["margin_w", "notify_targets"],
    },
  };
}

/** `state`: "setup" | "running". Returns the fake hass and a log of the calls the panel made. */
export function buildAdminFixture({ state: shown = "running", language = "en", dark = false, build = "mock" } = {}) {
  const calls = { services: [], ws: [] };
  // `imp-<frame>`: the running site, with the Import page's dry run of that frame of import-v1 (3, 5a, 5b).
  const importFrame = /^imp-(.+)$/.exec(shown)?.[1];
  const state = importFrame === undefined ? shown : "running";
  const powerNow = /^pn-a([1-7])$/.exec(state);
  const overview = powerNow
    ? powerNowOverview(Number(powerNow[1]))
    : state === "blank"
      ? blankOverview()
      : state === "setup"
        ? setupOverview()
        : { ...runningOverview(), monitor_only: state === "recommended" };
  const trace = state === "running" || state === "watched" || powerNow ? runningTrace() : [];
  const config = siteConfig(powerNow ? "running" : state);
  if (powerNow) powerNowConfig(config, Number(powerNow[1]));
  // The stored site's own problem in `setup`: the Grid has no sensor that tells whether power is there.
  // In `watched` the generator's stored breaker size of 0 is the one problem (frame 1).
  const baseErrors =
    state === "setup"
      ? { grid: { sensors: "evidence_required" } }
      : state === "watched"
        ? { gen: { "cap.max_current_a": "out_of_range" } }
        : {};
  // The limit each stored range error broke, as the server sends it (`error_limits`, the same item and field keys).
  const baseLimits = state === "watched" ? { gen: { "cap.max_current_a": { min: 0.1, max: 10000, unit: "A" } } } : {};

  const answer = async (msg) => {
    calls.ws.push(msg.type);
    switch (msg.type) {
      case "load_shedder/admin/sites":
        return { sites: [{ entry_id: ENTRY, name: "Home" }] };
      case "load_shedder/admin/config/get":
        return structuredClone(config);
      case "load_shedder/admin/config/validate": {
        const changes = msg.changes ?? { items: [] };
        // An edit to the site options' margin is answered with one problem; everything else validates clean.
        const errors = structuredClone(baseErrors);
        if (changes.options?.set && "margin_w" in changes.options.set) errors.options = { margin_w: "out_of_range" };
        // A source whose power cap is set below zero is answered with one problem on that source.
        for (const change of changes.items) {
          if (change.op !== "update" || !(change.id in config.sources)) continue;
          const cap = change.set?.["cap.max_power_w"] ?? change.set?.cap?.max_power_w;
          if (typeof cap === "number" && cap < 0) errors[change.id] = { "cap.max_power_w": "out_of_range" };
        }
        return { errors, error_limits: structuredClone(baseLimits), context: config.context };
      }
      case "load_shedder/admin/config/save":
        return { saved: true, revision: "rev2" };
      case "load_shedder/admin/config/import":
        // A real run: frame 5d's site changed since the preview; any other frame saves.
        if (msg.dry_run === false) {
          if (importFrame === "5d") throw { code: "conflict", message: "The configuration changed" };
          return { saved: true, revision: "rev2" };
        }
        return importAnswer(importFrame);
      case "load_shedder/admin/export":
        return {
          format: "load_shedder",
          version: 1,
          exported_at: new Date().toISOString(),
          integration_version: "0.0.0",
          entry: {},
          subentries: [],
        };
      case "load_shedder/admin/live_values":
        return {
          values: (msg.entities ?? []).map((e) => liveValue(hass.states[e.entity_id], e.entity_id, e.mapped ?? [])),
        };
      case "load_shedder/admin/config/suggest_source":
        // The new power source page (frame 8): a generator comes pre-filled and shares the grid's inverter input.
        if (msg.kind === "generator")
          return {
            name: "Generator",
            entity_ids: ["sensor.generator_voltage", "sensor.generator_power", "sensor.generator_current"],
            signs: {},
            shared_with: { "sensor.generator_voltage": "grid" },
            capacity_kwh: null,
          };
        return { errors: { entity_ids: "sensor_unusable" }, sensor: null };
      case "load_shedder/admin/config/infer_source": {
        const roleOf = { "sensor.generator_voltage": "line_voltage", "sensor.generator_power": "flow" };
        const roles = (msg.entity_ids ?? []).map((id) => ({
          entity_id: id,
          role: roleOf[id] ?? "current",
          sign: 1,
          text: liveValue(hass.states[id], id).text ?? "",
        }));
        return {
          data: { kind: msg.kind, name: msg.name },
          roles,
          unmatched_states: [],
          notes: [],
          warnings: [],
          asks: [],
          shared_candidate: null,
          position: null,
          items: [],
        };
      }
      case "load_shedder/admin/config/suggest_inverter":
        return structuredClone(SUGGEST_INVERTER);
      case "load_shedder/admin/config/suggest_load": {
        // The AC offers turning off or a lower set point; the number has no range here, the server answers out_of_range.
        const climate = msg.entity_id === "climate.living_room";
        return {
          name: climate ? "Living room AC" : "",
          kinds: climate ? ["turn_off", "set_temperature"] : [],
          values: climate ? { set_temperature: { step: 1 } } : {},
          default_action: null,
          defaults: {},
          power_entity: null,
          related_entities: [],
          next_order: 1,
        };
      }
      case "config_entries/get_single":
        return { config_entry: { state: "loaded" } };
      default:
        // The version query of the household ws and anything else.
        return { version: "1.0.0", build };
    }
  };

  const hass = {
    states: fixtureStates(),
    entities: {},
    devices: {},
    language,
    user: { id: "u1", name: "Omar", is_admin: true },
    locale: { language, time_format: "24" },
    themes: { darkMode: dark },
    callService: async (domain, service, data, target) => {
      calls.services.push({ domain, service, data, target });
    },
    callWS: answer,
    connection: {
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
      subscribeMessage: async (callback, msg) => {
        calls.ws.push(msg.type);
        if (msg.type === "load_shedder/admin/subscribe_overview") callback(structuredClone(overview));
        else if (msg.type === "load_shedder/admin/subscribe_trace")
          callback({ records: structuredClone(trace), reset: true });
        return () => undefined;
      },
    },
  };
  return { hass, calls };
}
