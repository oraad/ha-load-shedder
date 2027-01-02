/** The read-only websocket commands of the household panel (no administrator needed). */

import type { HomeAssistant } from "../types/hass";

export interface FeedLoad {
  id: string;
  name: string;
  tier: string;
  /** 0 for a load whose tier was removed. */
  tier_level: number;
  state: string;
  /** The household may use "Turn on now" on this load; a tier switch does not override a refusal. */
  override_allowed: boolean;
}

export interface FeedTier {
  id: string;
  name: string;
  level: number;
  state: string;
  enabled: boolean;
  reason_text: string;
  eta: string | null;
  load_ids: string[];
  band_text: string;
}

export interface FeedSite {
  entry_id: string;
  name: string;
  monitor_only: boolean;
  loads: FeedLoad[];
  /** The tiers in level order. */
  tiers: FeedTier[];
  /** How much of the supply limit is in use, in percent; null when it is not known. */
  limit_pct: number | null;
  /** Where switching off starts on that bar, in percent; null when the limit is not known. */
  limit_mark_pct: number | null;
  /** "battery" while the house runs on the battery and its limit is none or unknown. */
  limit_missing: "battery" | null;
  /** Shedding is paused with no end time. */
  pause_open_ended: boolean;
  /** When the running pause ends (ISO); null when none runs or it has no end. */
  paused_until: string | null;
}

export interface StatusPayload {
  version: string;
  sites: FeedSite[];
}

export interface VersionInfo {
  version: string;
  /** The build id of the bundled frontend; empty when the integration has no build. */
  build: string;
}

/**
 * Subscribe to the status feed: the first event is the current status, later ones follow each update.
 * Resolves to the function that ends the subscription.
 */
export function subscribeStatus(
  hass: HomeAssistant,
  entryId: string | undefined,
  onData: (payload: StatusPayload) => void
): Promise<() => void> {
  const message: { type: string; entry_id?: string } = { type: "load_shedder/subscribe_status" };
  if (entryId !== undefined) message.entry_id = entryId;
  // No automatic resubscription by the library: it would fail silently (for example `unknown_command` while Home
  // Assistant is still starting). The panel resubscribes itself on `ready`, where a failure is seen and retried.
  return hass.connection.subscribeMessage<StatusPayload>(onData, message, { resubscribe: false });
}

export function fetchVersion(hass: HomeAssistant): Promise<VersionInfo> {
  return hass.callWS<VersionInfo>({ type: "load_shedder/version" });
}
