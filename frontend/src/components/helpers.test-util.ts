import { createTranslator } from "../i18n";
import type { GeneratorView, LoadView, SelectView, SiteView } from "../lib/hass-model";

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
    tierName: "Comfort",
    tierLevel: 1,
    override: select({ entityId: "select.heater_override" }),
    ...over,
  };
}

export function generator(over: Partial<GeneratorView> = {}): GeneratorView {
  return { deviceId: "g1", name: "Generator", stateEntityId: "sensor.gen", state: "idle", mayStart: true, ...over };
}

export function site(over: Partial<SiteView> = {}): SiteView {
  return {
    deviceId: "s1",
    name: "Home",
    supplyText: "battery",
    monitorOnly: false,
    loads: [],
    generators: [],
    ...over,
  };
}
