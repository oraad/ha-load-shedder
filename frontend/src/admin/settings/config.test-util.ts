/** A site configuration for the editor tests, shaped like `config/get` answers for the Python site builders. */

import type { SiteConfig, SiteContext } from "../ws";

export function ctx(over: Partial<SiteContext> = {}): SiteContext {
  return {
    nominal_v_default: 230,
    has_battery: true,
    has_solar: true,
    band_unit: "%",
    presets: { conservative: [25, 40], balanced: [35, 50], aggressive: [45, 60] },
    status_values: ["connected", "running", "starting", "off"],
    tier_sources: [
      { id: "grid", name: "Grid" },
      { id: "gen", name: "Gen" },
      { id: "battery", name: "Battery" },
    ],
    tier_default_sources: ["grid", "gen"],
    load_domains: ["switch", "climate"],
    ...over,
  };
}

export function siteConfig(over: Partial<SiteConfig> = {}): SiteConfig {
  return {
    revision: "rev1",
    name: "Home",
    options: { margin_w: 100, monitor_only: true },
    sources: {
      grid: {
        kind: "grid",
        name: "Grid",
        evidence: [{ entity_id: "sensor.grid_status", role: "status" }],
        flow: { entity_id: "sensor.grid_w", role: "flow" },
        cap: { max_power_w: 1000, max_current_a: null },
      },
      gen: {
        kind: "generator",
        name: "Gen",
        evidence: [{ entity_id: "sensor.gen_status", role: "status" }],
        generator: { starting: null, output_entity: "switch.gen_out", min_run_s: 0, cooldown_s: 0 },
      },
      battery: {
        kind: "battery",
        name: "Battery",
        evidence: [],
        battery: { soc_entity: "sensor.battery_soc" },
      },
      solar: { kind: "solar", name: "Solar", evidence: [] },
    },
    input_groups: {
      g1: {
        name: "Inverter",
        members: ["grid", "gen"],
        input_present: { entity_id: "binary_sensor.input", role: "line_live" },
        position: { entity_id: "sensor.input_position", role: "status", state_map: { grid: "grid", gen: "gen" } },
      },
    },
    tiers: {
      t1: { name: "Comfort", level: 1, allowed_sources: ["grid", "gen"], shed_below: 35, restore_above: 50 },
      t2: { name: "Kitchen", level: 3, allowed_sources: ["grid"] },
    },
    loads: {
      l1: {
        name: "Boiler",
        entity_id: "switch.boiler",
        tier_id: "t1",
        order: 1,
        action: { kind: "turn_off" },
        power_entity: null,
        current_entity: null,
        rated_w: 500,
        surge_factor: 1,
        min_on_s: 0,
        min_off_s: 0,
        override_allowed: true,
      },
      l2: {
        name: "AC office",
        entity_id: "climate.office",
        tier_id: "t1",
        order: 2,
        action: { kind: "set_hvac_mode", value: "off" },
        power_entity: null,
        current_entity: null,
        rated_w: 1200,
        surge_factor: 1,
        min_on_s: 0,
        min_off_s: 0,
        override_allowed: true,
      },
    },
    context: ctx(),
    ...over,
  };
}
