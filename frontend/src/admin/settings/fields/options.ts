import defaults from "../defaults.json";
import { getPath } from "../working-copy";
import { choicesOf, filterOf, numberSpec, type JsonField } from "./spec";
import type { FieldDescriptor, ItemFields } from "./types";

const spec = defaults.options as unknown as Record<string, JsonField>;
const label = (key: string): string => `admin.field.options.${key}`;
const get = (key: string): JsonField => spec[key] ?? {};
const help = (key: string): string => `admin.help.options.${key}`;

const number = (key: string, topic: string, extra: Partial<FieldDescriptor> = {}): FieldDescriptor => ({
  key,
  control: "number",
  topic,
  label: label(key),
  ...numberSpec(get(key)),
  ...extra,
});

/** A list of whole minutes. The flow offers them as strings but stores numbers, so the page stores numbers too. */
const durations = (key: string): FieldDescriptor => ({
  key,
  control: "number",
  multiple: true,
  topic: "choices",
  label: label(key),
  unit: "min",
  ...numberSpec({ default: get(key).default }),
  display: "chips",
  addLabel: "admin.picker.add",
  help: help(key),
});

export const OPTIONS_FIELDS: ItemFields = {
  type: "options",
  cards: true,
  topics: ["limits", "house_load", "choices", "notifications", "advanced"],
  topicSpecs: { advanced: { help: help("advanced") } },
  fields: [
    number("margin_w", "limits", { help: help("margin_w") }),
    number("battery_floor_pct", "limits", { visible: (ctx) => ctx.has_battery, help: help("battery_floor_pct") }),
    number("nominal_v", "limits", {
      default: (ctx: { nominal_v_default: number }) => ctx.nominal_v_default,
      help: help("nominal_v"),
    }),
    durations("override_durations_min"),
    durations("pause_durations_min"),
    {
      key: "notify_targets",
      control: "sensor",
      multiple: true,
      topic: "notifications",
      label: label("notify_targets"),
      filter: filterOf(get("notify_targets")),
      default: get("notify_targets").default,
      addLabel: "admin.picker.add",
    },
    number("notify_rate_limit_s", "notifications"),
    {
      key: "house_load.mode",
      control: "choice",
      topic: "house_load",
      label: label("house_load.mode"),
      choices: choicesOf("house_load_mode", defaults.options["house_load.mode"].choices),
      default: defaults.options["house_load.mode"].default,
      errorKeys: ["house_load"],
      help: help("house_load.mode"),
    },
    {
      key: "house_load.entity_id",
      control: "sensor",
      topic: "house_load",
      label: label("house_load.entity_id"),
      filter: filterOf(get("house_load.entity_id")),
      display: "chip",
      visible: (_ctx, item) => getPath(item, "house_load.mode") === "measured",
      errorKeys: ["house_load.entity_id", "house_load"],
    },
    number("restore_gap_s", "advanced", { advanced: true }),
    number("settle_s", "advanced", { advanced: true }),
    number("slow_sensor_warn_s", "advanced", { advanced: true }),
  ],
};
