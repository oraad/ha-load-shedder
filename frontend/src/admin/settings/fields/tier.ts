import { html } from "lit";
import defaults from "../defaults.json";
import "../../../components/ls-alert";
import "../ls-admin-tier-devices";
import "../ls-admin-tier-preset";
import { tierPosition } from "../summaries";
import { bandWords } from "../../words";
import { choicesOf, filterOf, numberSpec, type JsonField } from "./spec";
import type { EditorEnv, FieldDescriptor, ItemFields, SpecialPiece } from "./types";

const spec = defaults.tier as unknown as Record<string, JsonField>;
const label = (key: string): string => `admin.field.tier.${key}`;
const get = (key: string): JsonField => spec[key] ?? {};
const bandMax = defaults.band_max as Record<string, number>;
const bandUnit = (env: EditorEnv): string => env.ctx.band_unit ?? "";

const help = (key: string): string => `admin.help.tier.${key}`;

/** Where the tier sits in the switch-off order, read-only: the order changes on the Tiers page. */
const POSITION: SpecialPiece = {
  topic: "tier",
  key: "position",
  errorKeys: [],
  // The page shows no level box, but the level still travels: a new tier needs one and the Tiers page's Move up/down writes it.
  refs: ["level"],
  before: "allowed_sources",
  render: (env) =>
    html`<div class="ls-readonly" data-position>
      <span class="ls-field-label">${env.t("admin.field.tier.position")}</span>
      <span class="ls-readonly-text"><bdi>${tierPosition(env.draft, env.id, env.t, env.lang)}</bdi></span>
      <span class="ls-help">${env.t(help("position"))}</span>
    </div>`,
};

/** The band in words, under the pair of numbers. */
const BAND_LINE: SpecialPiece = {
  topic: "band",
  key: "band_line",
  errorKeys: [],
  visible: (env) => bandWords(env.item, env.ctx, env.t, env.lang) !== "",
  render: (env) => html`<p class="ls-band-line" data-band-line>${bandWords(env.item, env.ctx, env.t, env.lang)}.</p>`,
};

/** A band only counts while the tier may run on the battery: say so, with the button that allows it. */
const BATTERY_NOTE: SpecialPiece = {
  topic: "band",
  key: "battery_note",
  errorKeys: [],
  visible: (env) => {
    const allowed = env.item["allowed_sources"];
    return (
      bandWords(env.item, env.ctx, env.t, env.lang) !== "" && !(Array.isArray(allowed) && allowed.includes("battery"))
    );
  },
  render: (env, update) => {
    const name = env.item["name"];
    const allowed = env.item["allowed_sources"];
    return html`<ls-alert
      tone="info"
      role="note"
      data-battery-note
      .text=${env.t("admin.settings.allow_battery_hint", {
        name: typeof name === "string" && name !== "" ? name : env.t("admin.settings.new_tier"),
      })}
      .actionLabel=${env.t("admin.settings.allow_battery")}
      @ls-alert-action=${() => update("allowed_sources", [...(Array.isArray(allowed) ? allowed : []), "battery"])}
    ></ls-alert>`;
  },
};

const DEVICES: SpecialPiece = {
  topic: "devices",
  key: "devices",
  errorKeys: [],
  render: (env) => html`<ls-admin-tier-devices .env=${env}></ls-admin-tier-devices>`,
};

const PRESET: SpecialPiece = {
  topic: "band",
  key: "preset",
  errorKeys: ["preset"],
  before: "shed_below",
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
  topic: "band",
  pair: true,
  label: label(key),
  ...numberSpec(get(key)),
  unit: bandUnit,
  max: (env) => bandMax[bandUnit(env)] ?? 0,
  visible: (ctx) => ctx.has_battery,
});

export const TIER_FIELDS: ItemFields = {
  type: "tier",
  cards: true,
  topics: ["tier", "band", "devices", "advanced"],
  topicSpecs: { advanced: { help: help("advanced") } },
  fields: [
    { key: "name", control: "text", topic: "tier", label: label("name") },
    {
      key: "allowed_sources",
      control: "choice",
      multiple: true,
      topic: "tier",
      label: label("allowed_sources"),
      choices: "tier_sources",
      display: "toggles",
      help: help("allowed_sources"),
    },
    band("shed_below"),
    band("restore_above"),
    {
      key: "band_applies_on",
      control: "choice",
      multiple: true,
      topic: "band",
      more: "admin.settings.more.battery",
      label: label("band_applies_on"),
      choices: "tier_sources",
      display: "toggles",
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
      display: "segmented",
      default: get("stale_policy").default,
    },
  ],
  special: [POSITION, PRESET, BAND_LINE, BATTERY_NOTE, DEVICES],
};
