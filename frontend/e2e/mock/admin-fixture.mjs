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
      room_a: 7.7,
      cap_w: null,
      target_a: 10,
      target_w: 2360,
      limit_kind: "breaker",
      binding: "a",
    },
    overload: false,
    shed_level: 0,
    battery: { soc: 78, runtime_h: 5 },
    generators: [{ id: "gen", name: "Generator", state: "running", entity_id: "sensor.generator_state" }],
    tiers: [],
    loads: [],
  };
}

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
      room_a: 1.2,
      cap_w: null,
      target_a: 10,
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
      load("l2", "Living room AC", "t1", 1, "on"),
      load("l3", "Bedroom AC", "t1", 1, "override", { override_mode: "keep_on", override_until: at(14, 0) }),
      load("l4", "Oven", "t2", 2, "on"),
      load("l5", "Kettle", "t2", 2, "on"),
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
    options: { monitor_only: state === "setup", margin_w: 100 },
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
    const load = (name, entity, tier, order) => ({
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
    });
    config.loads = {
      l1: load("Water heater", "switch.water_heater", "t1", 1),
      l2: load("Living room AC", "climate.living_room", "t1", 2),
      l3: load("Bedroom AC", "climate.bedroom", "t1", 3),
      l4: load("Oven", "switch.oven", "t2", 1),
      l5: load("Kettle", "switch.kettle", "t2", 2),
      l6: load("Washing machine", "switch.washing_machine", "t3", 1),
      l7: load("Dryer", "switch.dryer", "t3", 2),
    };
  }
  if (state === "blank") config.sources = {};
  return config;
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
  ["climate.living_room", "Living room AC", "cool", null, null],
  ["climate.bedroom", "Bedroom AC", "cool", null, null],
  ["switch.oven", "Oven", "on", null, null],
  ["switch.kettle", "Kettle", "on", null, null],
  ["switch.washing_machine", "Washing machine", "on", null, null],
  ["switch.dryer", "Dryer", "off", null, null],
];

function fixtureStates() {
  const states = {};
  for (const [id, name, value, unit, cls, options] of SENSORS) {
    const attributes = { friendly_name: name };
    if (unit !== null) attributes.unit_of_measurement = unit;
    if (cls !== null) attributes.device_class = cls;
    if (options !== undefined) attributes.options = options;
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
function liveValue(state, entityId) {
  if (state === undefined) return { entity_id: entityId, text: "—", numeric: null, states: [] };
  const number = Number(state.state);
  const numeric = state.state.trim() !== "" && Number.isFinite(number) ? number : null;
  const unit = state.attributes.unit_of_measurement;
  const text = numeric !== null && typeof unit === "string" ? `${state.state} ${unit}` : state.state;
  return { entity_id: entityId, text, numeric, states: [] };
}

/** The answer of `config/suggest_inverter` (T3): the inverter's rated power and output power sensors, or null. */
const SUGGEST_INVERTER = {
  max_output: { entity_id: "sensor.inverter_rated_power", name: "Inverter rated power", value_w: 12000 },
  output_power: { entity_id: "sensor.inverter_output_power", name: "Inverter output power", value_w: 1600 },
};

/** `state`: "setup" | "running". Returns the fake hass and a log of the calls the panel made. */
export function buildAdminFixture({ state = "running", language = "en", dark = false, build = "mock" } = {}) {
  const calls = { services: [], ws: [] };
  const overview =
    state === "blank"
      ? blankOverview()
      : state === "setup"
        ? setupOverview()
        : { ...runningOverview(), monitor_only: state === "recommended" };
  const trace = state === "running" || state === "watched" ? runningTrace() : [];
  const config = siteConfig(state);
  // The stored site's own problem in `setup`: the Grid has no sensor that tells whether power is there.
  // In `watched` the generator's stored breaker size of 0 is the one problem (frame 1).
  const baseErrors =
    state === "setup"
      ? { grid: { sensors: "evidence_required" } }
      : state === "watched"
        ? { gen: { "cap.max_current_a": "out_of_range" } }
        : {};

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
        return { errors, context: config.context };
      }
      case "load_shedder/admin/config/save":
        return { saved: true, revision: "rev2" };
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
          values: (msg.entities ?? []).map((e) => liveValue(hass.states[e.entity_id], e.entity_id)),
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
      case "load_shedder/admin/config/suggest_load":
        return {
          name: "",
          kinds: [],
          values: {},
          default_action: null,
          defaults: {},
          power_entity: null,
          related_entities: [],
          next_order: 1,
        };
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
