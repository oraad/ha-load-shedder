import { html, nothing } from "lit";
import "../../controls/ls-admin-entity-picker";
import defaults from "../defaults.json";
import "../ls-admin-inverter";
import "../ls-admin-shared-input";
import "../ls-admin-source-sensors";
import "../ls-admin-state-map";
import { getPath, isBlank } from "../working-copy";
import { choicesOf, filterOf, numberSpec, type JsonField } from "./spec";
import type { EditorEnv, FieldChoiceSpec, FieldDescriptor, ItemFields, SpecialPiece } from "./types";

export type SourceKind = "grid" | "generator" | "battery" | "solar";

const spec = defaults.source as unknown as Record<string, JsonField>;
const label = (path: string): string => `admin.field.source.${path}`;
const get = (path: string): JsonField => spec[path] ?? {};
const bandUnit = (env: EditorEnv): string => env.ctx.band_unit ?? "";
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const present = (item: Record<string, unknown>, key: string): boolean => isRecord(item[key]);
const has = (path: string) => (_ctx: unknown, item: Record<string, unknown>) => getPath(item, path) !== undefined;

const SIGNS: FieldChoiceSpec[] = [
  { value: 1, label: "admin.field.choice.sign.normal" },
  { value: -1, label: "admin.field.choice.sign.reversed" },
];

const number = (path: string, topic: string, extra: Partial<FieldDescriptor> = {}): FieldDescriptor => ({
  key: path,
  control: "number",
  topic,
  label: label(path),
  ...numberSpec(get(path)),
  ...extra,
});
const minutes = (path: string, extra: Partial<FieldDescriptor> = {}): FieldDescriptor => ({
  ...number(path, "generator", extra),
  unit: "min",
  scale: 60,
});
const percentOrVolts = (path: string, topic: string, extra: Partial<FieldDescriptor> = {}): FieldDescriptor =>
  number(path, topic, {
    unit: bandUnit,
    visible: (ctx) => ctx.has_battery,
    ...extra,
  });
const entity = (path: string, topic: string, extra: Partial<FieldDescriptor> = {}): FieldDescriptor => ({
  key: path,
  control: "sensor",
  topic,
  label: label(path),
  filter: filterOf(get(path)),
  ...extra,
});
const advanced = { advanced: true } as const;

const HOW = "admin.settings.sub.how_it_starts";
const WHEN = "admin.settings.sub.when_to_run";
const MORE_LIMITS = "admin.settings.more.limits";
const QUIET = "admin.settings.more.quiet";
const RUNTIMES = "admin.settings.more.runtimes";
const help = (path: string): string => `admin.help.source.${path}`;
const pair = { pair: true } as const;

/** The other grid and generator sources of the working copy, for the generator's "stop when this is back". */
const otherExternal = (env: EditorEnv): FieldChoiceSpec[] =>
  Object.entries(env.draft.working.sources)
    .filter(
      ([id, item]) =>
        id !== env.id && !env.draft.removed.has(id) && ["grid", "generator"].includes(String(item["kind"]))
    )
    .map(([id, item]) => ({
      value: id,
      label: typeof item["name"] === "string" && item["name"] !== "" ? item["name"] : id,
    }));

const statusChoices = (env: EditorEnv): FieldChoiceSpec[] =>
  env.ctx.status_values.map((value) => ({ value, label: env.t(`admin.field.choice.status_value.${value}`) }));
const stateMapOf = (value: unknown): Record<string, string> | null =>
  isRecord(value) ? (value as Record<string, string>) : null;

const SENSOR_ERRORS = ["sensors", "flow", "evidence", "voltage", "battery", "solar_entities"];
const sensorsPiece = (refs: string[], help?: string): SpecialPiece => ({
  topic: "sensors",
  key: "sensors",
  errorKeys: SENSOR_ERRORS,
  refs,
  render: (env, update) =>
    html`<ls-admin-source-sensors
      .env=${env}
      .help=${help === undefined ? "" : env.t(help)}
      @ls-piece-update=${(e: CustomEvent<{ key: string; value: unknown }>) => {
        e.stopPropagation();
        update(e.detail.key, e.detail.value);
      }}
    ></ls-admin-source-sensors>`,
});

const SHARED: SpecialPiece = {
  topic: "sensors",
  key: "group",
  errorKeys: ["group"],
  render: (env, update) =>
    html`<ls-admin-shared-input
      .env=${env}
      .help=${env.t("admin.help.source.group")}
      @ls-piece-update=${(e: CustomEvent<{ key: string; value: unknown }>) => {
        e.stopPropagation();
        update(e.detail.key, e.detail.value);
      }}
    ></ls-admin-shared-input>`,
};

/** What a state map calls its sensor: the friendly name, else the entity id. */
const sensorNameOf = (env: EditorEnv, id: unknown): string => {
  if (typeof id !== "string") return "";
  const name = env.hass.states[id]?.attributes.friendly_name;
  return typeof name === "string" && name.trim() !== "" ? name : id;
};

const stateMapPiece = (key: string, role: "status" | "hint", errorKeys: string[]): SpecialPiece => ({
  topic: "advanced",
  key,
  errorKeys,
  advanced: true,
  before: "flow.threshold",
  refs: [key],
  visible: (env) => getPath(env.item, `evidence:${role}.entity_id`) !== undefined,
  render: (env, update) =>
    html`<ls-admin-state-map
      .key=${key}
      .label=${env.t(label(key))}
      .sensorName=${sensorNameOf(env, getPath(env.item, `evidence:${role}.entity_id`))}
      .hass=${env.hass}
      .entityId=${String(getPath(env.item, `evidence:${role}.entity_id`) ?? "")}
      .value=${stateMapOf(getPath(env.item, key))}
      .choices=${statusChoices(env)}
      .t=${env.t}
      .lang=${env.lang}
      @ls-piece-update=${(e: CustomEvent<{ key: string; value: unknown }>) => {
        e.stopPropagation();
        update(e.detail.key, e.detail.value);
      }}
    ></ls-admin-state-map>`,
});
const STATUS_MAP = stateMapPiece("evidence:status.state_map", "status", ["status", "state_map"]);
const HINT_MAP = stateMapPiece("evidence:hint.state_map", "hint", ["hint"]);

const STARTING: SpecialPiece = {
  topic: "generator",
  key: "generator.starting",
  errorKeys: ["starting", "generator.starting"],
  refs: ["generator.starting"],
  sub: WHEN,
  more: RUNTIMES,
  render: (env, update) => {
    const stored = getPath(env.item, "generator.starting");
    const current = isRecord(stored) ? stored : {};
    const id = typeof current["entity_id"] === "string" ? current["entity_id"] : null;
    return html`<ls-admin-entity-picker
        .hass=${env.hass}
        .filter=${filterOf(get("generator.starting"))}
        .usedBy=${{}}
        .value=${id}
        .label=${env.t(label("generator.starting"))}
        .error=${""}
        .t=${env.t}
        .lang=${env.lang}
        @ls-field-change=${(e: CustomEvent<{ value: unknown }>) => {
          e.stopPropagation();
          const next = e.detail.value;
          const { state_map: _stale, ...rest } = current;
          update("generator.starting", isBlank(next) ? null : { ...rest, entity_id: next, role: "status" });
        }}
      ></ls-admin-entity-picker>
      ${
        id === null
          ? nothing
          : html`<ls-admin-state-map
              key="state_map"
              .label=${env.t(label("generator.starting.state_map"))}
              .sensorName=${sensorNameOf(env, id)}
              .hass=${env.hass}
              .entityId=${id}
              .value=${stateMapOf(current["state_map"])}
              .choices=${statusChoices(env)}
              .t=${env.t}
              .lang=${env.lang}
              @ls-piece-update=${(e: CustomEvent<{ key: string; value: unknown }>) => {
                e.stopPropagation();
                const { state_map: _dropped, ...rest } = current;
                update("generator.starting", e.detail.value === null ? rest : { ...rest, state_map: e.detail.value });
              }}
            ></ls-admin-state-map>`
      }`;
  },
};

const name: FieldDescriptor = {
  key: "name",
  control: "text",
  topic: "sensors",
  label: label("name"),
  clearable: false,
};

const fmt = (env: EditorEnv, value: number): string =>
  new Intl.NumberFormat(env.lang, { maximumFractionDigits: 1 }).format(value);

/** "Stay below" in amps: only while a breaker size is set. */
const stayBelowHelp = (env: EditorEnv): string | undefined => {
  const size = getPath(env.item, "cap.max_current_a");
  if (typeof size !== "number" || size <= 0) return undefined;
  const stored = getPath(env.item, "cap.target_pct");
  const pct = typeof stored === "number" ? stored : get("cap.target_pct").default;
  if (typeof pct !== "number") return undefined;
  return env.t(help("cap.target_pct"), { pct: fmt(env, pct), amps: fmt(env, (size * pct) / 100) });
};

const tolerant = (_ctx: unknown, item: Record<string, unknown>): boolean => getPath(item, "cap.profile") === "tolerant";
const enforced = (ctx: { has_battery: boolean }, item: Record<string, unknown>): boolean =>
  ctx.has_battery && getPath(item, "cap.inverter_enforced") === true;

const limit = (): FieldDescriptor[] => [
  number("cap.max_current_a", "limit", { ...pair, errorKeys: ["cap.max_current_a", "max_current_a", "cap"] }),
  number("cap.max_power_w", "limit", { ...pair, placeholder: "admin.placeholder.no_limit" }),
  number("cap.target_pct", "limit", { help: stayBelowHelp }),
  {
    key: "cap.inverter_enforced",
    control: "toggle",
    topic: "limit",
    label: label("cap.inverter_enforced"),
    default: get("cap.inverter_enforced").default,
    // `config/validate` answers with the staged site's context, so an unsaved battery source counts.
    visible: (ctx) => ctx.has_battery,
  },
  entity("cap.inverter_limit_entity", "limit", {
    visible: enforced,
    help: help("cap.inverter_limit_entity"),
  }),
  {
    key: "cap.profile",
    control: "choice",
    topic: "limit",
    label: label("cap.profile"),
    choices: choicesOf("cap_profile", ["strict", "tolerant"]),
    default: get("cap.profile").default,
    display: "segmented",
    more: MORE_LIMITS,
    help: help("cap.profile"),
  },
  number("cap.tolerant_over_pct", "limit", {
    ...pair,
    more: MORE_LIMITS,
    visible: tolerant,
    errorKeys: ["cap.tolerant_over_pct", "tolerant_over_pct", "cap"],
  }),
  number("cap.tolerant_duration_s", "limit", { ...pair, more: MORE_LIMITS, visible: tolerant }),
];

const whenToRun = { sub: WHEN } as const;
const quiet = { sub: WHEN, more: QUIET } as const;
const runtimes = { sub: WHEN, more: RUNTIMES } as const;

const generator = (): FieldDescriptor[] => [
  entity("generator.output_entity", "generator", {
    sub: HOW,
    secondary: "entity_id",
    errorKeys: ["generator.output_entity", "output", "generator"],
  }),
  {
    key: "generator.output_mode",
    control: "choice",
    topic: "generator",
    label: label("generator.output_mode"),
    choices: choicesOf("output_mode", ["hold", "pulse"]),
    default: get("generator.output_mode").default,
    sub: HOW,
    display: "segmented",
    help: help("generator.output_mode"),
  },
  minutes("generator.warmup_s", { sub: HOW, help: help("generator.warmup_s") }),
  percentOrVolts("generator.start_soc_below", "generator", { ...whenToRun, ...pair }),
  percentOrVolts("generator.stop_soc_above", "generator", { ...whenToRun, ...pair }),
  number("generator.start_load_above_w", "generator", { ...whenToRun, ...pair }),
  number("generator.stop_load_below_w", "generator", { ...whenToRun, ...pair }),
  {
    key: "generator.stop_when_source_available",
    control: "choice",
    topic: "generator",
    label: label("generator.stop_when_source_available"),
    choices: otherExternal,
    ...whenToRun,
  },
  {
    key: "generator.quiet_start",
    control: "time",
    topic: "generator",
    label: label("generator.quiet_start"),
    ...quiet,
    ...pair,
  },
  {
    key: "generator.quiet_end",
    control: "time",
    topic: "generator",
    label: label("generator.quiet_end"),
    ...quiet,
    ...pair,
  },
  percentOrVolts("generator.quiet_start_soc_below", "generator", { ...quiet, ...pair }),
  number("generator.quiet_start_load_above_w", "generator", { ...quiet, ...pair }),
  minutes("generator.min_run_s", { ...runtimes, ...pair }),
  minutes("generator.max_run_s", { ...runtimes, ...pair }),
  minutes("generator.cooldown_s", { ...runtimes, ...pair }),
  minutes("generator.rest_s", { ...runtimes, ...pair }),
  minutes("generator.fail_start_s", { ...runtimes, ...pair }),
  minutes("generator.fail_stop_s", { ...runtimes, ...pair }),
  entity("generator.start_permission_entity", "generator", runtimes),
  {
    key: "generator.household_may_start",
    control: "toggle",
    topic: "generator",
    label: label("generator.household_may_start"),
    default: get("generator.household_may_start").default,
    help: help("generator.household_may_start"),
  },
];

const sign = (path: string, visible: FieldDescriptor["visible"]): FieldDescriptor => ({
  key: path,
  control: "choice",
  topic: "advanced",
  ...advanced,
  label: label(path),
  choices: SIGNS,
  default: get(path).default,
  ...(visible === undefined ? {} : { visible }),
});

const external = (): FieldDescriptor[] => {
  const onFlow = (_ctx: unknown, item: Record<string, unknown>): boolean => present(item, "flow");
  const live = (path: string): FieldDescriptor => ({
    ...number(path, "advanced", { ...advanced, visible: has(path) }),
    errorKeys: [path, "line_live", "evidence"],
  });
  const voltage = (path: string, also: string[], extra: Partial<FieldDescriptor>): FieldDescriptor =>
    number(path, "advanced", {
      ...advanced,
      visible: (_c, item) => present(item, "voltage"),
      errorKeys: [path, ...also],
      ...extra,
    });
  return [
    number("flow.threshold", "advanced", { ...advanced, visible: onFlow }),
    sign("flow.sign", onFlow),
    number("flow.max_age_s", "advanced", { ...advanced, visible: onFlow }),
    live("evidence:line_live.threshold"),
    {
      key: "evidence:line_live.on_states",
      control: "text",
      multiple: true,
      topic: "advanced",
      ...advanced,
      label: label("evidence:line_live.on_states"),
      default: get("evidence:line_live.on_states").default,
      visible: has("evidence:line_live.on_states"),
      errorKeys: ["evidence:line_live.on_states", "line_live", "evidence"],
    },
    number("evidence:line_live.max_age_s", "advanced", {
      ...advanced,
      visible: has("evidence:line_live.entity_id"),
      errorKeys: ["evidence:line_live.max_age_s", "line_live", "evidence"],
    }),
    entity("evidence:hint.entity_id", "advanced", { ...advanced, errorKeys: ["evidence:hint.entity_id"] }),
    voltage("voltage.nominal_v", [], { pair: "group" }),
    voltage("voltage.min_v", ["voltage"], { pair: "group", help: help("voltage.min_v") }),
    voltage("voltage.pf_estimate", [], { pair: "group" }),
  ];
};

const battery = (): FieldDescriptor[] => [
  // `battery` as a whole (a missing level sensor) is the sensors piece's, so these claim only their own key.
  { ...sign("battery.power_sign", has("battery.power_entity")), errorKeys: ["battery.power_sign"] },
  number("battery.capacity_kwh", "advanced", { ...advanced, errorKeys: ["battery.capacity_kwh"] }),
];

const INVERTER: SpecialPiece = {
  topic: "inverter",
  key: "inverter",
  errorKeys: ["battery.inverter_limit_w", "battery.inverter_limit_entity", "battery.inverter_output_entity", "battery"],
  own: ["battery.inverter_limit_w", "battery.inverter_limit_entity", "battery.inverter_output_entity"],
  refs: ["battery.inverter_limit_w", "battery.inverter_limit_entity", "battery.inverter_output_entity"],
  render: (env, update) =>
    html`<ls-admin-inverter
      data-piece="inverter"
      .env=${env}
      @ls-piece-update=${(e: CustomEvent<{ key: string; value: unknown }>) => {
        e.stopPropagation();
        update(e.detail.key, e.detail.value);
      }}
    ></ls-admin-inverter>`,
};

const ADVANCED_HELP = { help: "admin.help.source.advanced" };

const build = (kind: SourceKind): ItemFields => {
  if (kind === "solar") {
    return {
      type: "source",
      cards: true,
      topics: ["sensors"],
      fields: [name],
      special: [sensorsPiece(["solar_entities"], "admin.help.source.sensors_solar")],
    };
  }
  if (kind === "battery") {
    return {
      type: "source",
      cards: true,
      topics: ["sensors", "inverter", "advanced"],
      topicSpecs: { advanced: { help: "admin.help.source.battery.advanced" } },
      fields: [name, ...battery()],
      special: [sensorsPiece(["battery"]), INVERTER],
    };
  }
  const isGenerator = kind === "generator";
  return {
    type: "source",
    cards: true,
    topics: ["sensors", "limit", ...(isGenerator ? ["generator"] : []), "advanced"],
    topicSpecs: {
      advanced: ADVANCED_HELP,
      ...(isGenerator
        ? {
            generator: {
              gate: {
                key: "generator.output_entity",
                label: "admin.settings.gate.generator",
                helpOff: "admin.settings.gate.generator_off",
              },
            },
          }
        : {}),
    },
    fields: [name, ...limit(), ...(isGenerator ? generator() : []), ...external()],
    special: [
      sensorsPiece(
        ["flow", "evidence", "voltage"],
        isGenerator ? "admin.help.source.sensors_generator" : "admin.help.source.sensors_grid"
      ),
      SHARED,
      ...(isGenerator ? [STARTING] : []),
      STATUS_MAP,
      HINT_MAP,
    ],
  };
};

const LISTS: Record<SourceKind, ItemFields> = {
  grid: build("grid"),
  generator: build("generator"),
  battery: build("battery"),
  solar: build("solar"),
};

/** The field list of one source kind; a kind this editor does not know gets the plain name and sensors list. */
export function sourceFields(kind: unknown): ItemFields {
  return LISTS[kind as SourceKind] ?? LISTS.solar;
}
