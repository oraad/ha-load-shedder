/** The household view of the Load Shedder entities; the only place that reads Home Assistant registries. */

import type { FeedSite, FeedTier } from "../panel/ws";
import type { HassDeviceRegistryEntry, HassEntity, HomeAssistant } from "../types/hass";

export type LoadState =
  "on" | "shed" | "restoring" | "override" | "locked_out" | "unmanaged" | "undetermined" | "unavailable";

export interface SelectView {
  entityId: string;
  options: string[];
  current: string;
  available: boolean;
}

export interface LoadView {
  deviceId: string;
  /** The id of the load's subentry (the `load_shedder` device identifier); matches the feed's load id. */
  subentryId?: string;
  name: string;
  statusEntityId: string;
  state: LoadState;
  available: boolean;
  reasonText: string;
  /** The household asked to turn the load on now and the request is still waiting (the backend says so). */
  turnOnRequested: boolean;
  etaIso?: string;
  overrideUntilIso?: string;
  tierName: string;
  tierLevel: number;
  override?: SelectView;
}

export interface GeneratorView {
  deviceId: string;
  name: string;
  stateEntityId: string;
  state: string;
  mayStart: boolean;
}

export type TierState = "on" | "switched_off" | "overload_only" | "unknown";

export interface TierView {
  deviceId: string;
  /** The id of the tier's subentry (the `load_shedder` device identifier); matches the feed's tier id. */
  subentryId?: string;
  /** The tier's device name. */
  name: string;
  level: number;
  switchEntityId: string;
  /** The tier switch is on. */
  enabled: boolean;
  available: boolean;
  state: TierState;
  /** Who turned the tier switch off (its `disabled_by` attribute), when known. */
  disabledBy?: string;
  /** When the tier switch was turned off (ISO time, its `disabled_since` attribute), when known. */
  disabledSince?: string;
}

export interface SiteView {
  deviceId: string;
  /** The id of the site's config entry (the `load_shedder` device identifier); matches the feed's entry id. */
  entryId?: string;
  name: string;
  supplyEntityId?: string;
  supplyText: string;
  monitorOnly: boolean;
  batteryRuntimeH?: number;
  pause?: SelectView;
  loads: LoadView[];
  generators: GeneratorView[];
  tiers: TierView[];
}

const PLATFORM = "load_shedder";
const LOAD_STATES: readonly string[] = [
  "on",
  "shed",
  "restoring",
  "override",
  "locked_out",
  "unmanaged",
  "undetermined",
];
const TIER_STATES: readonly string[] = ["on", "switched_off", "overload_only"];
const NO_VALUE = new Set(["unavailable", "unknown"]);

/** The registered Load Shedder entity ids by device id, then by translation key. */
type Index = Map<string, Map<string, string>>;

function buildIndex(hass: HomeAssistant): Index {
  const index: Index = new Map();
  for (const entry of Object.values(hass.entities ?? {})) {
    if (entry.platform !== PLATFORM || !entry.device_id || !entry.translation_key) continue;
    const keys = index.get(entry.device_id) ?? new Map<string, string>();
    keys.set(entry.translation_key, entry.entity_id);
    index.set(entry.device_id, keys);
  }
  return index;
}

function stateOf(hass: HomeAssistant, entityId: string | undefined): HassEntity | undefined {
  return entityId === undefined ? undefined : hass.states?.[entityId];
}

function usableState(entity: HassEntity | undefined): string | undefined {
  return entity === undefined || NO_VALUE.has(entity.state) ? undefined : entity.state;
}

function text(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function isoOrUndefined(value: unknown): string | undefined {
  return typeof value === "string" && !Number.isNaN(Date.parse(value)) ? value : undefined;
}

function numberOrUndefined(value: unknown): number | undefined {
  if (typeof value === "number") return Number.isFinite(value) ? value : undefined;
  if (typeof value !== "string" || value.trim() === "") return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : undefined;
}

/** The id of the `load_shedder` pair among the device identifiers; anything that is not a list of string pairs is ignored. */
function integrationId(device: HassDeviceRegistryEntry): string | undefined {
  const identifiers: unknown = device.identifiers;
  if (!Array.isArray(identifiers)) return undefined;
  for (const pair of identifiers as unknown[]) {
    if (Array.isArray(pair) && pair.length === 2 && pair[0] === PLATFORM && typeof pair[1] === "string") return pair[1];
  }
  return undefined;
}

function deviceName(device: HassDeviceRegistryEntry): string {
  return device.name_by_user || device.name || device.id;
}

function selectView(hass: HomeAssistant, entityId: string | undefined): SelectView | undefined {
  if (entityId === undefined) return undefined;
  const entity = stateOf(hass, entityId);
  const options = entity?.attributes?.["options"];
  return {
    entityId,
    options: Array.isArray(options) ? options.filter((o): o is string => typeof o === "string") : [],
    current: usableState(entity) ?? "",
    available: usableState(entity) !== undefined,
  };
}

function loadView(hass: HomeAssistant, device: HassDeviceRegistryEntry, keys: Map<string, string>): LoadView {
  const statusEntityId = keys.get("status") ?? "";
  const entity = stateOf(hass, statusEntityId);
  const raw = usableState(entity);
  const available = raw !== undefined;
  const attributes = entity?.attributes ?? {};
  const state: LoadState = !available ? "unavailable" : LOAD_STATES.includes(raw) ? (raw as LoadState) : "undetermined";
  const view: LoadView = {
    deviceId: device.id,
    name: deviceName(device),
    statusEntityId,
    state,
    available,
    reasonText: available ? text(attributes["reason_text"]) : "",
    turnOnRequested: available && attributes["turn_on_requested"] === true,
    tierName: text(attributes["tier"]),
    tierLevel: numberOrUndefined(attributes["tier_level"]) ?? 0,
  };
  const subentryId = integrationId(device);
  if (subentryId !== undefined) view.subentryId = subentryId;
  const etaIso = available ? isoOrUndefined(attributes["eta"]) : undefined;
  if (etaIso !== undefined) view.etaIso = etaIso;
  const overrideUntilIso = available ? isoOrUndefined(attributes["override_until"]) : undefined;
  if (overrideUntilIso !== undefined) view.overrideUntilIso = overrideUntilIso;
  const override = selectView(hass, keys.get("override"));
  if (override !== undefined) view.override = override;
  return view;
}

function generatorView(hass: HomeAssistant, device: HassDeviceRegistryEntry, keys: Map<string, string>): GeneratorView {
  const stateEntityId = keys.get("generator_state") ?? "";
  const entity = stateOf(hass, stateEntityId);
  return {
    deviceId: device.id,
    name: deviceName(device),
    stateEntityId,
    state: usableState(entity) ?? "unavailable",
    mayStart: entity?.attributes?.["household_may_start"] === true && usableState(entity) !== undefined,
  };
}

/** Tiers whose switch gave no level sort after the others; the view's own `level` stays 0. */
const UNKNOWN_LEVEL = new WeakSet<TierView>();

function tierView(hass: HomeAssistant, device: HassDeviceRegistryEntry, keys: Map<string, string>): TierView {
  const switchEntityId = keys.get("tier_shedding") ?? "";
  const entity = stateOf(hass, switchEntityId);
  const raw = usableState(entity);
  const attributes = entity?.attributes ?? {};
  const tierState = attributes["tier_state"];
  const view: TierView = {
    deviceId: device.id,
    name: deviceName(device),
    level: numberOrUndefined(attributes["tier_level"]) ?? 0,
    switchEntityId,
    enabled: raw === "on",
    available: raw !== undefined,
    state:
      raw !== undefined && typeof tierState === "string" && TIER_STATES.includes(tierState)
        ? (tierState as TierState)
        : "unknown",
  };
  const disabledBy = attributes["disabled_by"];
  if (typeof disabledBy === "string" && disabledBy !== "") view.disabledBy = disabledBy;
  const disabledSince = attributes["disabled_since"];
  if (typeof disabledSince === "string" && disabledSince !== "") view.disabledSince = disabledSince;
  if (numberOrUndefined(attributes["tier_level"]) === undefined) UNKNOWN_LEVEL.add(view);
  const subentryId = integrationId(device);
  if (subentryId !== undefined) view.subentryId = subentryId;
  return view;
}

function siteView(hass: HomeAssistant, device: HassDeviceRegistryEntry, keys: Map<string, string>): SiteView {
  const supplyEntityId = keys.get("supply_source");
  const supply = stateOf(hass, supplyEntityId);
  const view: SiteView = {
    deviceId: device.id,
    name: deviceName(device),
    supplyText: usableState(supply) ?? "",
    monitorOnly: supply?.attributes?.["monitor_only"] === true,
    loads: [],
    generators: [],
    tiers: [],
  };
  const entryId = integrationId(device);
  if (entryId !== undefined) view.entryId = entryId;
  if (supplyEntityId !== undefined) view.supplyEntityId = supplyEntityId;
  const runtime = numberOrUndefined(usableState(stateOf(hass, keys.get("battery_runtime"))));
  if (runtime !== undefined) view.batteryRuntimeH = runtime;
  const pause = selectView(hass, keys.get("pause"));
  if (pause !== undefined) view.pause = pause;
  return view;
}

/** A tier whose switch entity is disabled or missing still exists: build it from the loads that name its level. */
function addSwitchlessTiers(site: SiteView): void {
  const known = new Set(site.tiers.map((t) => t.level));
  for (const load of site.loads) {
    if (load.tierLevel <= 0 || known.has(load.tierLevel)) continue;
    known.add(load.tierLevel);
    site.tiers.push({
      deviceId: `tier-level-${load.tierLevel}`,
      name: load.tierName,
      level: load.tierLevel,
      switchEntityId: "",
      enabled: false,
      available: false,
      state: "unknown",
    });
  }
}

/** Find every Load Shedder site with its loads and generators; never throws on missing or odd data. */
export function discoverSites(hass: HomeAssistant): SiteView[] {
  const index = buildIndex(hass);
  const devices = hass.devices ?? {};
  const sites = new Map<string, SiteView>();
  for (const [deviceId, keys] of index) {
    const device = devices[deviceId];
    if (device !== undefined && keys.has("supply_source")) sites.set(deviceId, siteView(hass, device, keys));
  }
  for (const [deviceId, keys] of index) {
    const device = devices[deviceId];
    const site = device?.via_device_id ? sites.get(device.via_device_id) : undefined;
    if (device === undefined || site === undefined) continue;
    if (keys.has("status")) site.loads.push(loadView(hass, device, keys));
    if (keys.has("generator_state")) site.generators.push(generatorView(hass, device, keys));
    if (keys.has("tier_shedding")) site.tiers.push(tierView(hass, device, keys));
  }
  const byName = (a: { name: string }, b: { name: string }): number => a.name.localeCompare(b.name);
  for (const site of sites.values()) {
    addSwitchlessTiers(site);
    // A load without a status value has no tier to go by: it must not jump to the top as level 0.
    site.loads.sort((a, b) => Number(!a.available) - Number(!b.available) || a.tierLevel - b.tierLevel || byName(a, b));
    site.generators.sort(byName);
    site.tiers.sort(
      (a, b) => Number(UNKNOWN_LEVEL.has(a)) - Number(UNKNOWN_LEVEL.has(b)) || a.level - b.level || byName(a, b)
    );
  }
  return [...sites.values()].sort(byName);
}

/**
 * The loads shown under a tier: with the feed tier, the loads it lists, in its order; without a feed, the loads whose
 * tier level is the tier's own (levels are unique per site; the name may have been changed on the device).
 */
export function tierLoads(loads: LoadView[], tier: TierView, feedTier: FeedTier | undefined): LoadView[] {
  if (feedTier === undefined) return loads.filter((l) => l.tierLevel === tier.level);
  return feedTier.load_ids
    .map((id) => loads.find((l) => l.subentryId === id))
    .filter((l): l is LoadView => l !== undefined);
}

/** Names (as in the device list) of the tier's loads that refuse a manual override, in the feed tier's order. */
export function refusingLoadNames(loads: LoadView[], feed: FeedSite | undefined, feedTier: FeedTier | undefined): string[] {
  if (feed === undefined || feedTier === undefined) return [];
  return feedTier.load_ids
    .filter((id) => feed.loads.some((l) => l.id === id && !l.override_allowed))
    .map((id) => loads.find((l) => l.subentryId === id)?.name)
    .filter((name): name is string => name !== undefined);
}
