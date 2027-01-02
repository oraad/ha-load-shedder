/** The small part of the Home Assistant frontend object this package relies on. */

export interface HassEntity {
  entity_id: string;
  state: string;
  attributes: Record<string, unknown>;
  last_changed?: string;
  last_updated?: string;
}

export interface HassEntityRegistryEntry {
  entity_id: string;
  device_id?: string | null;
  platform?: string;
  translation_key?: string | null;
}

export interface HassDeviceRegistryEntry {
  id: string;
  name?: string | null;
  name_by_user?: string | null;
  via_device_id?: string | null;
  identifiers?: unknown;
}

export interface HassServiceTarget {
  entity_id?: string | string[];
  device_id?: string | string[];
  area_id?: string | string[];
}

export type ConnectionEvent = "ready" | "disconnected";

export interface HomeAssistant {
  states: Record<string, HassEntity>;
  entities: Record<string, HassEntityRegistryEntry>;
  devices: Record<string, HassDeviceRegistryEntry>;
  language: string;
  /** Only the unit system's temperature unit ("°C" or "°F") is read. */
  config?: { unit_system?: { temperature?: string } };
  user?: { id: string; name?: string; is_admin: boolean };
  locale?: { language: string; [key: string]: unknown };
  callService(
    domain: string,
    service: string,
    data?: Record<string, unknown>,
    target?: HassServiceTarget,
    notifyOnError?: boolean
  ): Promise<unknown>;
  callWS<T = unknown>(message: { type: string; [key: string]: unknown }): Promise<T>;
  connection: {
    /** Connection events of the Home Assistant websocket ("ready" after a (re)connect, "disconnected" when it drops). */
    addEventListener?(event: ConnectionEvent, listener: () => void): void;
    removeEventListener?(event: ConnectionEvent, listener: () => void): void;
    subscribeMessage<T>(
      callback: (message: T) => void,
      subscribeMessage: { type: string; [key: string]: unknown },
      options?: { resubscribe?: boolean }
    ): Promise<() => void>;
  };
}
