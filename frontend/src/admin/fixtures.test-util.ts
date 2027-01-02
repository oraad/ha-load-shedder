import type { AdminLoad, AdminOverview, AdminSource, TraceRecord, WhyCheck } from "./ws";

export function check(over: Partial<WhyCheck> = {}): WhyCheck {
  return { key: "tier", result: "ok", reason: null, text: null, params: {}, eta: null, ...over };
}

export function source(over: Partial<AdminSource> = {}): AdminSource {
  return {
    id: "s1",
    name: "Grid",
    kind: "grid",
    available: true,
    connected: true,
    starting: false,
    evidence: "",
    flow_w: 1200,
    update_interval_s: 5,
    voltage_v: 236,
    headroom: { watts: 800, amps: 3.5, binding: "w", over_target: false, over_cap: false },
    ...over,
  };
}

export function adminLoad(over: Partial<AdminLoad> = {}): AdminLoad {
  return {
    id: "l1",
    name: "Water heater",
    tier_id: "t1",
    tier_level: 1,
    entity_id: "sensor.heater_status",
    state: "on",
    reason: "",
    reason_text: null,
    eta: null,
    override_mode: null,
    override_until: null,
    override_entity_id: "select.water_heater_override",
    override_allowed: true,
    override_options: [
      { option: "automatic", kind: "automatic", minutes: null },
      { option: "keep_on_60", kind: "keep_on", minutes: 60 },
      { option: "keep_off", kind: "keep_off", minutes: null },
    ],
    turn_on_requested: false,
    released: false,
    why: [check()],
    ...over,
  };
}

export function overview(over: Partial<AdminOverview> = {}): AdminOverview {
  return {
    entry_id: "e1",
    name: "Home",
    monitor_only: false,
    release_active: false,
    paused_until: null,
    paused_open_ended: false,
    supply: { state: "battery", source: "Battery", candidates: [], evidence: "Grid voltage lost" },
    sources: [source()],
    active_headroom: {
      source_id: "s1",
      room_w: 800,
      room_a: 3.5,
      cap_w: 3000,
      cap_a: null,
      target_pct: 90,
      target_a: 10,
      target_w: 3000,
      limit_kind: "breaker",
      binding: "a",
    },
    battery_limit: null,
    overload: false,
    shed_level: 0,
    battery: { soc: 64, runtime_h: 3.5 },
    generators: [{ id: "g1", name: "Generator", state: "idle", entity_id: "sensor.gen_state" }],
    tiers: [
      {
        id: "t2",
        name: "Luxury",
        level: 2,
        allowed: false,
        enabled: true,
        state: "on",
        reason: "battery_low",
        reason_text: "Battery low",
      },
      {
        id: "t1",
        name: "Comfort",
        level: 1,
        allowed: true,
        enabled: true,
        state: "on",
        reason: "",
        reason_text: "Supply is fine",
      },
    ],
    loads: [
      adminLoad({ id: "l2", name: "Pool pump", tier_id: "t2", tier_level: 2, state: "shed" }),
      adminLoad({ id: "l1" }),
    ],
    ...over,
  };
}

export function record(over: Partial<TraceRecord> = {}): TraceRecord {
  return {
    seq: 1,
    time: "2026-12-19T12:00:00Z",
    action: "shed",
    target: "l1",
    target_name: "Water heater",
    reason: "overload",
    reason_params: {},
    outcome: "applied",
    supply: null,
    text: "Water heater: shed because of overload",
    reason_text: "the supply limit was exceeded",
    ...over,
  };
}
