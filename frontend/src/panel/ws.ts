/** The read-only websocket commands of the household panel (no administrator needed). */

import type { HomeAssistant } from "../types/hass";

export interface FeedLoad {
  id: string;
  name: string;
  tier: string;
  /** 0 for a load whose tier was removed. */
  tier_level: number;
  state: string;
}

export interface FeedRecent {
  time: string;
  text: string;
}

export interface FeedSite {
  entry_id: string;
  name: string;
  monitor_only: boolean;
  loads: FeedLoad[];
  /** Today's actions, newest first. */
  recent: FeedRecent[];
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
