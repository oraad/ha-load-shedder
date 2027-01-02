import { html } from "lit";
import defaults from "../defaults.json";
import "../ls-admin-load-action";
import "../ls-admin-load-now";
import { getPath, isBlank } from "../working-copy";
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

const help = (key: string): string => `admin.help.load.${key}`;

const tuning = (key: string, extra: Partial<FieldDescriptor> = {}): FieldDescriptor => ({
  key,
  control: "number",
  topic: "advanced",
  advanced: true,
  label: label(key),
  ...numberSpec(get(key)),
  default: tuningDefault(key),
  clearable: false,
  ...extra,
});

/** "Right now": only for a saved load the overview feed lists. */
const NOW: SpecialPiece = {
  topic: "now",
  key: "now",
  errorKeys: [],
  visible: (env) => env.live !== undefined,
  render: (env) => {
    const stored = env.item["override_allowed"];
    const draftAllowed = typeof stored === "boolean" ? stored : get("override_allowed").default !== false;
    return html`<ls-admin-load-now
      .load=${env.live}
      .hass=${env.hass}
      .t=${env.t}
      .lang=${env.lang}
      .now=${env.now ?? new Date()}
      .draftAllowed=${draftAllowed}
    ></ls-admin-load-now>`;
  },
};

const ACTION: SpecialPiece = {
  topic: "action",
  key: "action",
  errorKeys: ["action"],
  // A temperature value is shown in Home Assistant's unit, as the action piece draws it.
  limitDisplay: (env) => {
    const kind = getPath(env.item, "action.kind");
    return kind === "set_temperature" || kind === "set_water_temperature"
      ? { unit: env.hass.config?.unit_system?.temperature ?? "°C" }
      : {};
  },
  // No card without a control: nothing to choose and no stored kind, or the only kind is "turn off".
  visible: (env) => {
    const stored = getPath(env.item, "action.kind");
    const kinds = env.suggestion?.kinds ?? (typeof stored === "string" ? [stored] : []);
    return kinds.length > 1 || (kinds.length === 1 && kinds[0] !== "turn_off");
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
  cards: true,
  topics: ["now", "target", "action", "power", "advanced"],
  topicSpecs: { now: { wide: true, bare: true }, advanced: { help: help("advanced") } },
  fields: [
    { key: "name", control: "text", topic: "target", label: label("name"), clearable: false },
    {
      key: "entity_id",
      control: "sensor",
      topic: "target",
      label: label("entity_id"),
      filter: filterOf(get("entity_id")),
      secondary: "entity_id",
      help: help("entity_id"),
    },
    {
      key: "tier_id",
      control: "choice",
      topic: "target",
      label: label("tier_id"),
      choices: "tiers",
      display: "badged",
    },
    {
      key: "order",
      control: "number",
      topic: "target",
      label: label("order"),
      ...numberSpec(get("order")),
      help: help("order"),
    },
    {
      key: "power_entity",
      control: "sensor",
      topic: "power",
      label: label("power_entity"),
      filter: filterOf(get("power_entity")),
      display: "chip",
      help: help("power_entity"),
    },
    {
      key: "current_entity",
      control: "sensor",
      topic: "power",
      label: label("current_entity"),
      filter: filterOf(get("current_entity")),
      visible: (_ctx, item) => isBlank(item["power_entity"]),
    },
    {
      key: "rated_w",
      control: "number",
      topic: "power",
      label: label("rated_w"),
      ...numberSpec(get("rated_w")),
      help: help("rated_w"),
    },
    tuning("surge_factor", { help: help("surge_factor") }),
    tuning("min_on_s", { pair: true }),
    tuning("min_off_s", { pair: true, help: help("min_times") }),
    {
      key: "related_entities",
      control: "sensor",
      multiple: true,
      topic: "advanced",
      advanced: true,
      label: label("related_entities"),
      default: get("related_entities").default,
      display: "chips",
      addLabel: "admin.picker.add_entity",
    },
    {
      key: "override_allowed",
      control: "toggle",
      topic: "advanced",
      advanced: true,
      label: label("override_allowed"),
      default: get("override_allowed").default,
      help: help("override_allowed"),
    },
  ],
  special: [NOW, ACTION],
};
