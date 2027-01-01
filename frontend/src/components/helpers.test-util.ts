import { createTranslator } from "../i18n";
import type { GeneratorView, LoadView, SelectView, SiteView, TierView } from "../lib/hass-model";

export const en = createTranslator("en");

export async function mount<T extends HTMLElement>(tag: string, props: Record<string, unknown>): Promise<T> {
  const el = document.createElement(tag) as T & { updateComplete: Promise<boolean> };
  Object.assign(el, props);
  document.body.append(el);
  await el.updateComplete;
  return el;
}

export function select(over: Partial<SelectView> = {}): SelectView {
  return {
    entityId: "select.x",
    options: ["automatic", "keep_on_30", "keep_on_120", "keep_off"],
    current: "automatic",
    available: true,
    ...over,
  };
}

export function load(over: Partial<LoadView> = {}): LoadView {
  return {
    deviceId: "d1",
    name: "Water heater",
    statusEntityId: "sensor.heater_status",
    state: "on",
    available: true,
    reasonText: "",
    turnOnRequested: false,
    tierName: "Comfort",
    tierLevel: 1,
    override: select({ entityId: "select.heater_override" }),
    ...over,
  };
}

export function generator(over: Partial<GeneratorView> = {}): GeneratorView {
  return { deviceId: "g1", name: "Generator", stateEntityId: "sensor.gen", state: "idle", mayStart: true, ...over };
}

export function tier(over: Partial<TierView> = {}): TierView {
  return {
    deviceId: "t1",
    subentryId: "tier-1",
    name: "Comfort",
    level: 1,
    switchEntityId: "switch.comfort",
    enabled: true,
    available: true,
    state: "on",
    ...over,
  };
}

export function site(over: Partial<SiteView> = {}): SiteView {
  return {
    deviceId: "s1",
    name: "Home",
    supplyText: "battery",
    monitorOnly: false,
    loads: [],
    generators: [],
    tiers: [],
    ...over,
  };
}

/** Define a stub `ha-icon` so tests can read the icon names; safe to call repeatedly. */
export function stubHaIcon(): void {
  if (!customElements.get("ha-icon")) customElements.define("ha-icon", class extends HTMLElement {});
}

/** The `icon` attribute of every ha-icon under a shadow root, in order. */
export function iconNames(el: { shadowRoot: ShadowRoot | null }): string[] {
  return [...el.shadowRoot!.querySelectorAll("ha-icon")].map((i) => i.getAttribute("icon") ?? "");
}

/** Listen for one event on document.body; the returned stop function removes the listener. */
export function listen(name: string): { seen: CustomEvent[]; stop: () => void } {
  const seen: CustomEvent[] = [];
  const fn = (e: Event): void => void seen.push(e as CustomEvent);
  document.body.addEventListener(name, fn);
  return { seen, stop: () => document.body.removeEventListener(name, fn) };
}
