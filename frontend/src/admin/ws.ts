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
  headroom: AdminHeadroom | null;
}

export interface AdminTier {
  id: string;
  name: string;
  level: number;
  allowed: boolean;
  reason: string;
  reason_text: string;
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

export interface AdminOverview {
  entry_id: string;
  name: string;
  monitor_only: boolean;
  release_active: boolean;
  paused_until: string | null;
  supply: { state: string; source: string; candidates: string[]; evidence: string };
  sources: AdminSource[];
  active_headroom: { source_id: string; room_w: number | null; room_a: number | null; cap_w: number | null } | null;
  overload: boolean;
  shed_level: number;
  battery: { soc: number | null; runtime_h: number | null } | null;
  generators: AdminGenerator[];
  tiers: AdminTier[];
  loads: AdminLoad[];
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

function normaliseTier(tier: Record<string, unknown>): AdminTier {
  return { ...tier, level: count(tier["level"]) } as unknown as AdminTier;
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
  } as unknown as AdminLoad;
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
    sources: withId(overview["sources"]),
    generators: withId(overview["generators"]).map(normaliseGenerator),
    active_headroom: isObject(overview["active_headroom"]) ? overview["active_headroom"] : null,
    tiers: withId(overview["tiers"]).map(normaliseTier),
    loads: withId(overview["loads"]).map(normaliseLoad),
    shed_level: count(overview["shed_level"]),
    overload: flag(overview["overload"]),
    monitor_only: flag(overview["monitor_only"]),
    release_active: flag(overview["release_active"]),
  } as unknown as AdminOverview;
}

function normaliseRecord(record: Record<string, unknown>): TraceRecord {
  return {
    ...record,
    reason_params: isObject(record["reason_params"]) ? record["reason_params"] : {},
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
