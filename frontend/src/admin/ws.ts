/** The administrator websocket commands of the admin panel. Field names are the backend's, verbatim. */

import type { HomeAssistant } from "../types/hass";

export interface AdminSite {
  entry_id: string;
  name: string;
}

export type CheckResult = "ok" | "blocks" | "info";

export interface WhyCheck {
  /** supply, tier, guard, restore, lockout, override, release or monitor_only. */
  key: string;
  result: CheckResult;
  reason: string | null;
  /** Translated by the backend; shown as received. */
  text: string | null;
  params: Record<string, unknown>;
  eta: string | null;
}

export interface AdminHeadroom {
  watts: number | null;
  amps: number | null;
  binding: string | null;
  over_target: boolean;
  over_cap: boolean;
}

export interface AdminSource {
  id: string;
  name: string;
  kind: string;
  available: boolean | null;
  connected: boolean | null;
  starting: boolean;
  evidence: string;
  flow_w: number | null;
  update_interval_s: number | null;
  /** The reading of the source's voltage sensor in whole volts; null without a sensor or a reading. */
  voltage_v: number | null;
  headroom: AdminHeadroom | null;
}

export interface AdminTier {
  id: string;
  name: string;
  level: number;
  allowed: boolean;
  /** False while the household switch of the tier is off. */
  enabled: boolean;
  /** What load shedding does to the tier now, as the household tier switch shows it. */
  state: "on" | "switched_off" | "overload_only";
  reason: string;
  reason_text: string;
}

/** One choice of a load's override select, as the server lists it. */
export interface OverrideOption {
  option: string;
  kind: "automatic" | "keep_on" | "keep_off";
  minutes: number | null;
}

export interface AdminLoad {
  id: string;
  name: string;
  tier_id: string;
  tier_level: number;
  entity_id: string | null;
  state: string;
  reason: string;
  reason_text: string | null;
  eta: string | null;
  override_mode: string | null;
  override_until: string | null;
  /** The override select of the load; null while manual override is off in the saved configuration. */
  override_entity_id: string | null;
  override_allowed: boolean;
  /** The select's choices in its order; empty when there is no select. */
  override_options: OverrideOption[];
  turn_on_requested: boolean;
  released: boolean;
  why: WhyCheck[];
}

export interface AdminGenerator {
  id: string;
  name: string;
  state: string;
  entity_id: string | null;
}

/** The room under the limit that binds now; the target is the cap times its target percentage. */
export interface AdminActiveHeadroom {
  source_id: string;
  room_w: number | null;
  room_a: number | null;
  cap_w: number | null;
  /** The cap in amps; null when the limit has no amps cap. */
  cap_a: number | null;
  /** Where switching off starts, in percent of the cap. */
  target_pct: number | null;
  target_a: number | null;
  target_w: number | null;
  limit_kind: "breaker" | "inverter";
  /** The unit of the cap that sets the room (`w` power, `a` current); the room and the target are in that unit. */
  binding: "w" | "a" | null;
}

/** Where the inverter's limit comes from: a sensor that reads, a sensor that is silent with the entered number used, only an entered number, none at all, or a sensor that is silent. */
export interface AdminBatteryLimit {
  state: "sensor" | "number" | "entered" | "none" | "unknown";
  entity_id: string | null;
  entity_name: string | null;
}

export interface AdminOverview {
  entry_id: string;
  name: string;
  monitor_only: boolean;
  release_active: boolean;
  paused_until: string | null;
  /** A pause with no end: the household turned load shedding off until they turn it back on. */
  paused_open_ended: boolean;
  supply: { state: string; source: string; candidates: string[]; evidence: string };
  sources: AdminSource[];
  active_headroom: AdminActiveHeadroom | null;
  /** The battery's limit in use; null without a battery. */
  battery_limit: AdminBatteryLimit | null;
  overload: boolean;
  shed_level: number;
  battery: { soc: number | null; runtime_h: number | null } | null;
  generators: AdminGenerator[];
  tiers: AdminTier[];
  loads: AdminLoad[];
  /** The revision of the stored configuration, so the editors notice a reload. */
  revision?: string;
}

export interface TraceRecord {
  seq: number;
  time: string;
  action: string;
  target: string;
  /** Empty when the target was removed. */
  target_name: string;
  reason: string;
  reason_params: Record<string, unknown>;
  outcome: string;
  supply: string | null;
  text: string;
  /** The reason alone, in words, for a row's second line; the whole `text` when an older server sends none. */
  reason_text: string;
}

/** One event of the trace feed: `reset` replaces the list, `removed` is the last event. */
export interface TraceEvent {
  records: TraceRecord[];
  reset?: boolean;
  removed?: boolean;
}

export interface ExportDocument {
  format: string;
  version: number;
  exported_at: string;
  integration_version: string;
  entry: Record<string, unknown>;
  subentries: Record<string, unknown>[];
}

export type OverviewEvent = AdminOverview | { removed: true };

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const isString = (value: unknown): value is string => typeof value === "string";

const objects = (value: unknown): Record<string, unknown>[] => (Array.isArray(value) ? value.filter(isObject) : []);
const withId = (value: unknown): Record<string, unknown>[] => objects(value).filter((item) => isString(item["id"]));

const text = (value: unknown, fallback = ""): string => (isString(value) ? value : fallback);
const nullableText = (value: unknown): string | null => (isString(value) ? value : null);
const count = (value: unknown): number => (typeof value === "number" && Number.isFinite(value) ? value : 0);
const flag = (value: unknown): boolean => value === true;

function normaliseCheck(check: Record<string, unknown>): WhyCheck {
  return {
    ...check,
    reason: nullableText(check["reason"]),
    text: nullableText(check["text"]),
    eta: nullableText(check["eta"]),
    params: isObject(check["params"]) ? check["params"] : {},
  } as unknown as WhyCheck;
}

const TIER_STATES = new Set(["on", "switched_off", "overload_only"]);

function normaliseTier(tier: Record<string, unknown>): AdminTier {
  const enabled = tier["enabled"] !== false;
  const state =
    typeof tier["state"] === "string" && TIER_STATES.has(tier["state"])
      ? tier["state"]
      : enabled
        ? "on"
        : "overload_only";
  return { ...tier, level: count(tier["level"]), enabled, state } as unknown as AdminTier;
}

function normaliseSource(source: Record<string, unknown>): AdminSource {
  const volts = source["voltage_v"];
  const voltage_v = typeof volts === "number" && Number.isFinite(volts) ? volts : null;
  return { ...source, voltage_v } as unknown as AdminSource;
}

const nullableCount = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value) ? value : null;

function normaliseActive(raw: unknown): AdminActiveHeadroom | null {
  if (!isObject(raw)) return null;
  return {
    ...raw,
    cap_a: nullableCount(raw["cap_a"]),
    target_pct: nullableCount(raw["target_pct"]),
    target_a: nullableCount(raw["target_a"]),
    target_w: nullableCount(raw["target_w"]),
    limit_kind: raw["limit_kind"] === "inverter" ? "inverter" : "breaker",
    binding: raw["binding"] === "w" || raw["binding"] === "a" ? raw["binding"] : null,
  } as unknown as AdminActiveHeadroom;
}

function normaliseBatteryLimit(raw: unknown): AdminBatteryLimit | null {
  if (!isObject(raw)) return null;
  const state = raw["state"];
  if (state !== "sensor" && state !== "number" && state !== "entered" && state !== "none" && state !== "unknown") return null;
  return { state, entity_id: nullableText(raw["entity_id"]), entity_name: nullableText(raw["entity_name"]) };
}

function normaliseLoad(load: Record<string, unknown>): AdminLoad {
  const why = objects(load["why"])
    .filter((check) => isString(check["key"]) && isString(check["result"]))
    .map(normaliseCheck);
  return {
    ...load,
    why,
    tier_level: count(load["tier_level"]),
    entity_id: nullableText(load["entity_id"]),
    reason_text: nullableText(load["reason_text"]),
    eta: nullableText(load["eta"]),
    override_mode: nullableText(load["override_mode"]),
    override_until: nullableText(load["override_until"]),
    override_entity_id: nullableText(load["override_entity_id"]),
    override_allowed: load["override_allowed"] === true,
    override_options: objects(load["override_options"]).flatMap(normaliseOverrideOption),
  } as unknown as AdminLoad;
}

function normaliseOverrideOption(raw: Record<string, unknown>): OverrideOption[] {
  const kind = raw["kind"];
  if (!isString(raw["option"]) || (kind !== "automatic" && kind !== "keep_on" && kind !== "keep_off")) return [];
  return [{ option: raw["option"], kind, minutes: typeof raw["minutes"] === "number" ? raw["minutes"] : null }];
}

function normaliseGenerator(generator: Record<string, unknown>): AdminGenerator {
  return { ...generator, entity_id: nullableText(generator["entity_id"]) } as unknown as AdminGenerator;
}

function normaliseSupply(raw: unknown): AdminOverview["supply"] {
  const supply = isObject(raw) ? raw : {};
  return {
    state: text(supply["state"], "undetermined"),
    source: text(supply["source"]),
    candidates: Array.isArray(supply["candidates"]) ? supply["candidates"].filter(isString) : [],
    evidence: text(supply["evidence"]),
  };
}

/** Shape a raw overview: lists that are missing or malformed become empty, entries without an id are dropped. */
export function normaliseOverview(raw: unknown): AdminOverview {
  const overview = isObject(raw) ? raw : {};
  return {
    ...overview,
    supply: normaliseSupply(overview["supply"]),
    sources: withId(overview["sources"]).map(normaliseSource),
    generators: withId(overview["generators"]).map(normaliseGenerator),
    active_headroom: normaliseActive(overview["active_headroom"]),
    battery_limit: normaliseBatteryLimit(overview["battery_limit"]),
    tiers: withId(overview["tiers"]).map(normaliseTier),
    loads: withId(overview["loads"]).map(normaliseLoad),
    shed_level: count(overview["shed_level"]),
    overload: flag(overview["overload"]),
    monitor_only: flag(overview["monitor_only"]),
    release_active: flag(overview["release_active"]),
    paused_open_ended: flag(overview["paused_open_ended"]),
  } as unknown as AdminOverview;
}

function normaliseRecord(record: Record<string, unknown>): TraceRecord {
  return {
    ...record,
    reason_params: isObject(record["reason_params"]) ? record["reason_params"] : {},
    reason_text: isString(record["reason_text"]) ? record["reason_text"] : record["text"],
  } as unknown as TraceRecord;
}

function normaliseTrace(raw: unknown): TraceEvent {
  const event = isObject(raw) ? raw : {};
  const records = objects(event["records"])
    .filter((record) => typeof record["seq"] === "number" && isString(record["text"]))
    .map(normaliseRecord);
  const result: TraceEvent = { records };
  if (event["reset"] === true) result.reset = true;
  if (event["removed"] === true) result.removed = true;
  return result;
}

export async function listSites(hass: HomeAssistant): Promise<AdminSite[]> {
  const result = await hass.callWS<{ sites?: unknown }>({ type: "load_shedder/admin/sites" });
  return objects(result.sites).filter(
    (site) => isString(site["entry_id"]) && isString(site["name"])
  ) as unknown as AdminSite[];
}

/**
 * Subscribe to the overview of one site: the first event is the current overview, later ones follow each update;
 * `{removed: true}` ends the feed. No automatic resubscription: the panel resubscribes itself on `ready`.
 */
export function subscribeOverview(
  hass: HomeAssistant,
  entryId: string,
  onData: (overview: OverviewEvent) => void
): Promise<() => void> {
  return hass.connection.subscribeMessage<unknown>(
    (raw) => onData(isObject(raw) && raw["removed"] === true ? { removed: true } : normaliseOverview(raw)),
    { type: "load_shedder/admin/subscribe_overview", entry_id: entryId },
    { resubscribe: false }
  );
}

/** Subscribe to the decision trace of one site; each event carries the new records (see `TraceEvent`). */
export function subscribeTrace(
  hass: HomeAssistant,
  entryId: string,
  onEvent: (event: TraceEvent) => void
): Promise<() => void> {
  return hass.connection.subscribeMessage<unknown>(
    (raw) => onEvent(normaliseTrace(raw)),
    { type: "load_shedder/admin/subscribe_trace", entry_id: entryId },
    { resubscribe: false }
  );
}

export function exportConfig(hass: HomeAssistant, entryId: string): Promise<ExportDocument> {
  return hass.callWS<ExportDocument>({ type: "load_shedder/admin/export", entry_id: entryId });
}

export type ItemType = "source" | "input_group" | "tier" | "load";
export type Item = Record<string, unknown>;

/** What the server says about a site, so the page keeps no rule of its own. */
export interface SiteContext {
  nominal_v_default: number;
  has_battery: boolean;
  has_solar: boolean;
  band_unit: string | null;
  presets: Record<string, number[]>;
  status_values: string[];
  tier_sources: { id: string; name: string | null }[];
  tier_default_sources: string[];
  load_domains: string[];
}

export interface SiteConfig {
  revision: string;
  name: string;
  options: Item;
  sources: Record<string, Item>;
  input_groups: Record<string, Item>;
  tiers: Record<string, Item>;
  loads: Record<string, Item>;
  context: SiteContext;
}

export type ItemChange =
  | { op: "add"; type: ItemType; id: string; data: Item }
  | { op: "update"; id: string; set: Record<string, unknown>; unset: string[] }
  | { op: "remove"; id: string };

export interface Changes {
  items: ItemChange[];
  options?: { set: Record<string, unknown>; unset: string[] };
}

/** Error codes by item id, then field key; `options` is the id of the site options. */
export type SiteErrors = Record<string, Record<string, string>>;

/** The limits a range error broke, in the stored unit; `unit` is the server's, shown only where the box has none. */
export interface ErrorLimit {
  min: number;
  max?: number;
  unit?: string;
}
/** Limits by item id, then field key, beside `SiteErrors`; only for `out_of_range` errors. */
export type ErrorLimits = Record<string, Record<string, ErrorLimit>>;

export interface LiveValue {
  entity_id: string;
  text: string;
  numeric: boolean | null;
  states: string[];
}

export interface LoadSuggestion {
  name: string;
  kinds: string[];
  values: Record<string, unknown>;
  default_action: { kind: string; value?: unknown } | null;
  defaults: Record<string, unknown>;
  power_entity: string | null;
  related_entities: string[];
  next_order: number | null;
}

export function getConfig(hass: HomeAssistant, entryId: string): Promise<SiteConfig> {
  return hass.callWS<SiteConfig>({ type: "load_shedder/admin/config/get", entry_id: entryId });
}

export function validateConfig(
  hass: HomeAssistant,
  entryId: string,
  changes: Changes
): Promise<{ errors: SiteErrors; error_limits?: ErrorLimits; context: SiteContext }> {
  return hass.callWS({ type: "load_shedder/admin/config/validate", entry_id: entryId, changes });
}

/** Save a change set; a `conflict` rejection means the site changed since `baseRevision` (see `errorCode`). */
export function saveConfig(
  hass: HomeAssistant,
  entryId: string,
  changes: Changes,
  baseRevision: string
): Promise<{ saved: true; revision: string } | { saved: false; errors: SiteErrors; error_limits?: ErrorLimits }> {
  return hass.callWS({
    type: "load_shedder/admin/config/save",
    entry_id: entryId,
    changes,
    base_revision: baseRevision,
  });
}

/** What stops a file from being imported; the fields depend on `code` (see the server's `import_blockers`). */
export interface ImportBlocker {
  /** `unsupported_format`, `unsupported_version`, `invalid_format`, `id_clash` or `unknown_entities`. */
  code: string;
  /** `id_clash`: the title of the other site that holds some of the file's ids. */
  site?: string;
  /** `id_clash` and `invalid_format`: the ids, as the file has them. */
  ids?: string[];
  /** `unknown_entities`. */
  entity_ids?: string[];
}

export interface ImportDiffItem {
  id: string;
  type: ItemType;
  title: string;
  /** Changed items only: the top-level keys of the item that differ. */
  keys?: string[];
}

/** The answer of a dry run. */
export interface ImportPreview {
  revision: string;
  blockers: ImportBlocker[];
  errors: SiteErrors;
  error_limits: ErrorLimits;
  diff: { added: ImportDiffItem[]; changed: ImportDiffItem[]; removed: ImportDiffItem[]; options: string[] };
}

/** The answer of a real run: the save result, plus the blockers a refused file has. */
export type ImportResult =
  | { saved: true; revision: string }
  | { saved: false; blockers: ImportBlocker[]; errors: SiteErrors; error_limits?: ErrorLimits };

const strings = (value: unknown): string[] => (Array.isArray(value) ? value.filter(isString) : []);

function normaliseBlocker(raw: Record<string, unknown>): ImportBlocker | undefined {
  if (!isString(raw["code"])) return undefined;
  const blocker: ImportBlocker = { code: raw["code"] };
  if (isString(raw["site"])) blocker.site = raw["site"];
  if (Array.isArray(raw["ids"])) blocker.ids = strings(raw["ids"]);
  if (Array.isArray(raw["entity_ids"])) blocker.entity_ids = strings(raw["entity_ids"]);
  return blocker;
}

function normaliseDiffItems(raw: unknown): ImportDiffItem[] {
  return objects(raw)
    .filter((item) => isString(item["id"]) && isString(item["type"]) && isString(item["title"]))
    .map((item) => {
      const found = { id: item["id"], type: item["type"], title: item["title"] } as ImportDiffItem;
      if (Array.isArray(item["keys"])) found.keys = strings(item["keys"]);
      return found;
    });
}

/** Shape a dry-run answer: a list that is missing or malformed becomes empty. */
export function normaliseImportPreview(raw: unknown): ImportPreview {
  const answer = isObject(raw) ? raw : {};
  const diff = isObject(answer["diff"]) ? answer["diff"] : {};
  return {
    revision: isString(answer["revision"]) ? answer["revision"] : "",
    blockers: objects(answer["blockers"]).flatMap((blocker) => normaliseBlocker(blocker) ?? []),
    errors: isObject(answer["errors"]) ? (answer["errors"] as SiteErrors) : {},
    error_limits: isObject(answer["error_limits"]) ? (answer["error_limits"] as ErrorLimits) : {},
    diff: {
      added: normaliseDiffItems(diff["added"]),
      changed: normaliseDiffItems(diff["changed"]),
      removed: normaliseDiffItems(diff["removed"]),
      options: strings(diff["options"]),
    },
  };
}

/**
 * Preview (`dryRun`) or write the import of an exported file. A real run needs the revision the preview answered
 * with; a `conflict` rejection means the site changed since (see `errorCode`).
 */
export function configImport(
  hass: HomeAssistant,
  entryId: string,
  document: Record<string, unknown>,
  dryRun: true
): Promise<ImportPreview>;
export function configImport(
  hass: HomeAssistant,
  entryId: string,
  document: Record<string, unknown>,
  dryRun: false,
  baseRevision: string
): Promise<ImportResult>;
export async function configImport(
  hass: HomeAssistant,
  entryId: string,
  document: Record<string, unknown>,
  dryRun: boolean,
  baseRevision?: string
): Promise<ImportPreview | ImportResult> {
  const message: { type: string; [key: string]: unknown } = {
    type: "load_shedder/admin/config/import",
    entry_id: entryId,
    document,
    dry_run: dryRun,
  };
  if (baseRevision !== undefined) message["base_revision"] = baseRevision;
  const answer = await hass.callWS<unknown>(message);
  if (dryRun) return normaliseImportPreview(answer);
  const result = isObject(answer) ? answer : {};
  if (result["saved"] === true) return { saved: true, revision: isString(result["revision"]) ? result["revision"] : "" };
  const refused = normaliseImportPreview(result);
  return { saved: false, blockers: refused.blockers, errors: refused.errors, error_limits: refused.error_limits };
}

export async function liveValues(
  hass: HomeAssistant,
  entities: { entity_id: string; sign?: 1 | -1; mapped?: string[] }[]
): Promise<LiveValue[]> {
  const result = await hass.callWS<{ values?: LiveValue[] }>({ type: "load_shedder/admin/live_values", entities });
  return result.values ?? [];
}

export function suggestLoad(
  hass: HomeAssistant,
  entryId: string,
  args: { entity_id: string; tier_id?: string; load_id?: string; staged_entities?: string[] }
): Promise<LoadSuggestion> {
  return hass.callWS<LoadSuggestion>({
    type: "load_shedder/admin/config/suggest_load",
    entry_id: entryId,
    ...args,
  });
}

export type SourceKind = "grid" | "generator" | "battery" | "solar";

export type InferAsk = "shared_with" | "input_entity" | "position_map" | "state_map" | "output_entity";

export interface SensorRole {
  entity_id: string;
  role: string;
  sign: 1 | -1;
  text: string;
}

/** The answer when the server cannot work a request out: an error key by field, and the sensor at fault. */
export interface InferErrors {
  errors: Record<string, string>;
  sensor: string | null;
}

export interface SourceSuggestion {
  name: string;
  entity_ids: string[];
  signs: Record<string, 1 | -1>;
  shared_with: Record<string, string>;
  capacity_kwh: number | null;
}

export interface PositionAnswer {
  entity_id: string;
  states: string[];
  map: Record<string, string>;
}

export interface InferSourceRequest {
  kind: SourceKind;
  name: string;
  entity_ids: string[];
  source_id: string;
  group_id?: string;
  signs?: Record<string, 1 | -1>;
  capacity_kwh?: number | null;
  breaker_a?: number | null;
  shared_with?: string;
  can_start?: boolean;
  output_entity?: string;
  household_may_start?: boolean;
  input_entity?: string;
  position_map?: Record<string, string>;
  state_map?: Record<string, string>;
  current?: Item;
  group?: Item;
}

export interface InferSourceAnswer {
  data: Item;
  roles: SensorRole[];
  unmatched_states: string[];
  notes: string[];
  warnings: string[];
  asks: InferAsk[];
  shared_candidate: { id: string; name: string } | null;
  position: (PositionAnswer & { members: { id: string; name: string }[] }) | null;
  items: ItemChange[];
}

export interface InferGroupRequest {
  members: { id: string; kind: "grid" | "generator" }[];
  input_entity?: string;
  position_entity?: string;
}

export interface InferGroupAnswer {
  input_present: Item | null;
  position: PositionAnswer | null;
}

export function isInferErrors(value: unknown): value is InferErrors {
  return typeof value === "object" && value !== null && "errors" in value && "sensor" in value;
}

export function suggestSource(
  hass: HomeAssistant,
  entryId: string,
  kind: SourceKind
): Promise<SourceSuggestion | InferErrors> {
  return hass.callWS({ type: "load_shedder/admin/config/suggest_source", entry_id: entryId, kind });
}

export interface InverterCandidate {
  entity_id: string;
  name: string;
  value_w: number;
}

export interface InverterSuggestions {
  max_output: InverterCandidate | null;
  output_power: InverterCandidate | null;
}

export function suggestInverter(
  hass: HomeAssistant,
  entryId: string,
  entityIds: string[]
): Promise<InverterSuggestions> {
  return hass.callWS({ type: "load_shedder/admin/config/suggest_inverter", entry_id: entryId, entity_ids: entityIds });
}

export function inferSource(
  hass: HomeAssistant,
  entryId: string,
  request: InferSourceRequest
): Promise<InferSourceAnswer | InferErrors> {
  return hass.callWS({ type: "load_shedder/admin/config/infer_source", entry_id: entryId, ...request });
}

export function inferGroup(
  hass: HomeAssistant,
  entryId: string,
  request: InferGroupRequest
): Promise<InferGroupAnswer> {
  return hass.callWS({ type: "load_shedder/admin/config/infer_group", entry_id: entryId, ...request });
}

/** The state of a config entry (`loaded`, `setup_retry`, ...), or `null` when it cannot be read. */
export async function entryState(hass: HomeAssistant, entryId: string): Promise<string | null> {
  try {
    const result = await hass.callWS<{ config_entry?: { state?: unknown } }>({
      type: "config_entries/get_single",
      entry_id: entryId,
    });
    const state = result.config_entry?.state;
    return isString(state) ? state : null;
  } catch {
    return null;
  }
}

/** The `code` of a rejected `callWS`, such as `conflict` or `not_found`. */
export function errorCode(error: unknown): string | undefined {
  return isObject(error) && isString(error["code"]) ? error["code"] : undefined;
}
