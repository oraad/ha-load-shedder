import { describe, expect, it } from "vitest";
import { ctx } from "../config.test-util";
import defaults from "../defaults.json";
import { fieldsOf, fieldRefs } from "./index";
import { resolve, resolveDefault, type EditorEnv, type FieldDescriptor } from "./types";

type JsonField = {
  min?: number;
  max?: number;
  step?: number | string;
  unit?: string;
  default?: unknown;
  domains?: string[];
  device_class?: string | string[];
  choices?: string[];
  multiple?: boolean;
};
type Section = Record<string, JsonField>;

// Keys the JSON lists that no field edits, each with its reason.
const NOT_EDITED: Record<"options" | "tier" | "load" | "source" | "input_group", Record<string, string>> = {
  options: { monitor_only: "the Settings page never writes it; it is the overview's switch" },
  tier: {
    preset: "the preset piece (ls-admin-tier-preset) edits shed_below and restore_above",
    level: "the Tiers page reorders tiers; the tier page shows the position in words and never writes it",
  },
  load: { action: "the load action piece (ls-admin-load-action) edits it whole" },
  source: {
    sensors:
      "the sensors piece edits the sensor slots and rebuilds flow, evidence, voltage, battery and solar_entities",
    "battery.inverter_limit_w": "the Inverter card (ls-admin-inverter) edits it",
    "battery.inverter_limit_entity": "the Inverter card (ls-admin-inverter) edits it",
    "battery.inverter_output_entity": "the Inverter card (ls-admin-inverter) edits it",
    "generator.starting": "the starting piece edits the whole value: its entity and its state map",
  },
  input_group: {
    "input_present.entity_id": "the group input piece edits the sensor and rebuilds its threshold or on states",
    "position.entity_id": "the position piece edits the sensor and its state map",
  },
};

const SITE = ctx({ band_unit: "%" });
const env = { ctx: SITE, item: {} } as unknown as EditorEnv;
const sections = ["options", "tier", "load", "source", "input_group"] as const;
const KINDS = ["grid", "generator", "battery", "solar"] as const;
const listOf = (type: (typeof sections)[number]): FieldDescriptor[] =>
  type === "source"
    ? [...new Map(KINDS.flatMap((kind) => fieldsOf("source", { kind }).fields).map((f) => [f.key, f])).values()]
    : fieldsOf(type, {}).fields;
const json = (type: (typeof sections)[number]): Section => defaults[type] as unknown as Section;

describe("defaults.json drift", () => {
  it.each(sections)("every JSON field of %s has a descriptor", (type) => {
    const keys = new Set(listOf(type).map((f) => f.key));
    const missing = Object.keys(json(type)).filter((k) => !keys.has(k) && !(k in NOT_EDITED[type]));
    expect(missing).toEqual([]);
  });

  it.each(sections)("no %s descriptor key the JSON lacks", (type) => {
    const known = new Set(Object.keys(json(type)));
    expect(
      listOf(type)
        .filter((f) => !known.has(f.key))
        .map((f) => f.key)
    ).toEqual([]);
  });

  it.each(sections)("descriptors match the JSON of %s", (type) => {
    for (const field of listOf(type)) {
      const spec = json(type)[field.key];
      if (spec === undefined) continue;
      if (spec.min !== undefined) expect(field.min, `${field.key} min`).toBe(spec.min);
      if (spec.max !== undefined) expect(resolve(field.max, env), `${field.key} max`).toBe(spec.max);
      if (spec.step !== undefined) expect(field.step, `${field.key} step`).toBe(spec.step);
      if (spec.unit !== undefined) {
        // A scaled field shows minutes and stores seconds: the JSON's unit is the stored one.
        if (field.scale === undefined) expect(resolve(field.unit, env), `${field.key} unit`).toBe(spec.unit);
        else expect([spec.unit, field.unit, field.scale], `${field.key} scale`).toEqual(["s", "min", 60]);
      }
      if (spec.default !== undefined) expect(field.default, `${field.key} default`).toEqual(spec.default);
      if (spec.domains !== undefined) expect(field.filter?.domains, `${field.key} domains`).toEqual(spec.domains);
      if (spec.device_class !== undefined)
        expect(field.filter?.device_class, `${field.key} device_class`).toEqual(spec.device_class);
      if (spec.multiple !== undefined) expect(field.multiple === true, `${field.key} multiple`).toBe(spec.multiple);
      if (spec.choices !== undefined && field.control === "choice" && Array.isArray(field.choices))
        expect(
          field.choices.map((c) => c.value),
          `${field.key} choices`
        ).toEqual(spec.choices);
    }
  });

  it("the duration lists are numbers, as the parser stores them", () => {
    for (const key of ["override_durations_min", "pause_durations_min"]) {
      const field = listOf("options").find((f) => f.key === key)!;
      expect(field.control).toBe("number");
      expect(field.multiple).toBe(true);
      expect((field.default as unknown[]).every((n) => typeof n === "number")).toBe(true);
    }
  });

  it("load defaults by domain", () => {
    const surge = listOf("load").find((f) => f.key === "surge_factor")!;
    expect(resolveDefault(surge, SITE, { entity_id: "climate.x" })).toBe(
      defaults.load_defaults_by_domain.climate.surge_factor
    );
    const minOff = listOf("load").find((f) => f.key === "min_off_s")!;
    expect(resolveDefault(minOff, SITE, { entity_id: "water_heater.x" })).toBe(300);
    expect(resolveDefault(minOff, SITE, { entity_id: "switch.x" })).toBe(0);
  });

  it("fieldRefs resolve the defaults to values", () => {
    const refs = fieldRefs("load", { entity_id: "climate.x" }, SITE);
    expect(refs.find((r) => r.key === "surge_factor")?.default).toBe(3);
    expect(refs.map((r) => r.key)).toContain("action");
    expect(fieldRefs("options", {}, SITE).find((r) => r.key === "nominal_v")?.default).toBe(230);
  });
});
