import { html } from "lit";
import defaults from "../defaults.json";
import "../ls-admin-tier-preset";
import { choicesOf, filterOf, numberSpec, type JsonField } from "./spec";
import type { EditorEnv, FieldDescriptor, ItemFields, SpecialPiece } from "./types";

const spec = defaults.tier as unknown as Record<string, JsonField>;
const label = (key: string): string => `admin.field.tier.${key}`;
const get = (key: string): JsonField => spec[key] ?? {};
const bandMax = defaults.band_max as Record<string, number>;
const bandUnit = (env: EditorEnv): string => env.ctx.band_unit ?? "";

const PRESET: SpecialPiece = {
  topic: "tier",
  key: "preset",
  errorKeys: ["preset"],
  visible: (env) => env.ctx.has_battery && env.ctx.band_unit === "%",
  render: (env, update) =>
    html`<ls-admin-tier-preset
      .env=${env}
      @ls-piece-update=${(e: CustomEvent<{ key: string; value: unknown }>) => {
        e.stopPropagation();
        update(e.detail.key, e.detail.value);
      }}
    ></ls-admin-tier-preset>`,
};

const band = (key: string): FieldDescriptor => ({
  key,
  control: "number",
  topic: "advanced",
  advanced: true,
  label: label(key),
  ...numberSpec(get(key)),
  unit: bandUnit,
  max: (env) => bandMax[bandUnit(env)] ?? 0,
  visible: (ctx) => ctx.has_battery,
});

export const TIER_FIELDS: ItemFields = {
  type: "tier",
  topics: ["tier", "advanced"],
  fields: [
    { key: "name", control: "text", topic: "tier", label: label("name") },
    { key: "level", control: "number", topic: "tier", label: label("level"), ...numberSpec(get("level")) },
    {
      key: "allowed_sources",
      control: "choice",
      multiple: true,
      topic: "tier",
      label: label("allowed_sources"),
      choices: "tier_sources",
    },
    band("shed_below"),
    band("restore_above"),
    {
      key: "band_applies_on",
      control: "choice",
      multiple: true,
      topic: "advanced",
      advanced: true,
      label: label("band_applies_on"),
      choices: "tier_sources",
      default: get("band_applies_on").default,
      visible: (ctx) => ctx.has_battery,
    },
    {
      key: "permission_entity",
      control: "sensor",
      topic: "advanced",
      advanced: true,
      label: label("permission_entity"),
      filter: filterOf(get("permission_entity")),
    },
    {
      key: "surplus_min_w",
      control: "number",
      topic: "advanced",
      advanced: true,
      label: label("surplus_min_w"),
      ...numberSpec(get("surplus_min_w")),
      visible: (ctx) => ctx.has_solar,
    },
    {
      key: "stale_policy",
      control: "choice",
      topic: "advanced",
      advanced: true,
      label: label("stale_policy"),
      choices: choicesOf("stale_policy", defaults.tier.stale_policy.choices),
      default: get("stale_policy").default,
    },
  ],
  special: [PRESET],
};
