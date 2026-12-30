import { html } from "lit";
import defaults from "../defaults.json";
import "../ls-admin-load-action";
import { filterOf, numberSpec, type JsonField } from "./spec";
import type { FieldDescriptor, ItemFields, SpecialPiece } from "./types";

const spec = defaults.load as unknown as Record<string, JsonField>;
const label = (key: string): string => `admin.field.load.${key}`;
const get = (key: string): JsonField => spec[key] ?? {};
const byDomain = defaults.load_defaults_by_domain as Record<string, Record<string, number | boolean>>;

/** The default of a tuning key for the item's target domain, as the flow pre-fills it. */
const tuningDefault =
  (key: string) =>
  (_ctx: unknown, item: Record<string, unknown>): unknown => {
    const entity = item["entity_id"];
    const domain = typeof entity === "string" ? entity.split(".")[0] : undefined;
    return domain === undefined ? undefined : byDomain[domain]?.[key];
  };

const tuning = (key: string): FieldDescriptor => ({
  key,
  control: "number",
  topic: "advanced",
  advanced: true,
  label: label(key),
  ...numberSpec(get(key)),
  default: tuningDefault(key),
  clearable: false,
});

const ACTION: SpecialPiece = {
  topic: "action",
  key: "action",
  errorKeys: ["action", "base"],
  visible: (env) => {
    const kinds = env.suggestion?.kinds;
    return !(kinds !== undefined && kinds.length === 1 && kinds[0] === "turn_off");
  },
  render: (env, update) =>
    html`<ls-admin-load-action
      .env=${env}
      .suggestion=${env.suggestion}
      @ls-piece-update=${(e: CustomEvent<{ key: string; value: unknown }>) => {
        e.stopPropagation();
        update(e.detail.key, e.detail.value);
      }}
    ></ls-admin-load-action>`,
};

export const LOAD_FIELDS: ItemFields = {
  type: "load",
  topics: ["target", "action", "power", "advanced"],
  fields: [
    { key: "name", control: "text", topic: "target", label: label("name"), clearable: false },
    {
      key: "entity_id",
      control: "sensor",
      topic: "target",
      label: label("entity_id"),
      filter: filterOf(get("entity_id")),
    },
    { key: "tier_id", control: "choice", topic: "target", label: label("tier_id"), choices: "tiers" },
    { key: "order", control: "number", topic: "target", label: label("order"), ...numberSpec(get("order")) },
    {
      key: "power_entity",
      control: "sensor",
      topic: "power",
      label: label("power_entity"),
      filter: filterOf(get("power_entity")),
    },
    {
      key: "current_entity",
      control: "sensor",
      topic: "power",
      label: label("current_entity"),
      filter: filterOf(get("current_entity")),
    },
    { key: "rated_w", control: "number", topic: "power", label: label("rated_w"), ...numberSpec(get("rated_w")) },
    tuning("surge_factor"),
    tuning("min_on_s"),
    tuning("min_off_s"),
    {
      key: "related_entities",
      control: "sensor",
      multiple: true,
      topic: "advanced",
      advanced: true,
      label: label("related_entities"),
      default: get("related_entities").default,
    },
    {
      key: "override_allowed",
      control: "toggle",
      topic: "advanced",
      advanced: true,
      label: label("override_allowed"),
      default: get("override_allowed").default,
    },
  ],
  special: [ACTION],
};
