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
  reason_text: string;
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

function normaliseCheck(check: Record<string, unknown>): WhyCheck {
  return { ...check, params: isObject(check["params"]) ? check["params"] : {} } as unknown as WhyCheck;
}

function normaliseLoad(load: Record<string, unknown>): AdminLoad {
  const why = objects(load["why"])
    .filter((check) => isString(check["key"]) && isString(check["result"]))
    .map(normaliseCheck);
  return { ...load, why } as unknown as AdminLoad;
}

/** Shape a raw overview: lists that are missing or malformed become empty, malformed entries are dropped. */
export function normaliseOverview(raw: unknown): AdminOverview {
  const overview = isObject(raw) ? raw : {};
  return {
    ...overview,
    sources: objects(overview["sources"]),
    generators: objects(overview["generators"]),
    tiers: objects(overview["tiers"]),
    loads: objects(overview["loads"]).map(normaliseLoad),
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
