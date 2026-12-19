import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "./load-shedder-household-panel";
import { fetchVersion, subscribeStatus, type StatusPayload } from "./ws";
import type { HassEntity, HomeAssistant } from "../types/hass";

type Panel = HTMLElement & {
  shadowRoot: ShadowRoot;
  updateComplete: Promise<boolean>;
  hass: HomeAssistant;
  narrow: boolean;
  route: unknown;
  panel: unknown;
  reload: () => void;
};

interface Fx {
  hass: HomeAssistant;
  messages: Array<{ type: string; [key: string]: unknown }>;
  calls: Array<[string, string, unknown, unknown, unknown]>;
  unsubscribe: ReturnType<typeof vi.fn>;
  push(payload: StatusPayload): void;
  subscribes: number;
}

interface Options {
  build?: string;
  subscribeError?: unknown;
  /** Hold the subscribe promise until `release` is called. */
  hold?: boolean;
  versionError?: boolean;
}

function build(language = "en", options: Options = {}): Fx & { release(): void } {
  const messages: Fx["messages"] = [];
  const calls: Fx["calls"] = [];
  const unsubscribe = vi.fn();
  let listener: ((p: StatusPayload) => void) | undefined;
  let release: () => void = () => undefined;
  const fx = {
    messages,
    calls,
    unsubscribe,
    subscribes: 0,
    push: (payload: StatusPayload) => listener?.(payload),
    release: () => release(),
  } as Fx & { release(): void };
  fx.hass = {
    states: {} as Record<string, HassEntity>,
    entities: {} as HomeAssistant["entities"],
    devices: {} as HomeAssistant["devices"],
    language,
    callService: async (d: string, s: string, data?: unknown, target?: unknown, notify?: unknown) => {
      calls.push([d, s, data, target, notify]);
    },
    callWS: async (message: { type: string }) => {
      messages.push(message);
      if (options.versionError) throw new Error("nope");
      return { version: "1.0.0", build: options.build ?? "test" };
    },
    connection: {
      subscribeMessage: async (cb: (p: StatusPayload) => void, message: { type: string }) => {
        messages.push(message);
        fx.subscribes += 1;
        if (options.subscribeError !== undefined) throw options.subscribeError;
        if (options.hold) await new Promise<void>((resolve) => (release = resolve));
        listener = cb;
        return unsubscribe;
      },
    },
  } as unknown as HomeAssistant;
  return fx;
}

const dev = (h: HomeAssistant, id: string, name: string, via: string | null = null) => {
  h.devices[id] = { id, name, via_device_id: via };
};
const ent = (h: HomeAssistant, id: string, device: string, key: string, state: string, attributes = {}) => {
  h.entities[id] = { entity_id: id, device_id: device, platform: "load_shedder", translation_key: key };
  h.states[id] = { entity_id: id, state, attributes };
};
function site(h: HomeAssistant, id: string, name: string, extra = true) {
  dev(h, id, name);
  ent(h, `sensor.${id}_supply`, id, "supply_source", "battery");
  ent(h, `select.${id}_pause`, id, "pause", "automatic", { options: ["automatic", "pause_60"] });
  if (!extra) return;
  dev(h, `${id}_boiler`, "Boiler", id);
  ent(h, `sensor.${id}_boiler_status`, `${id}_boiler`, "status", "shed", { tier: "Entity tier", tier_level: 9 });
  ent(h, `select.${id}_boiler_override`, `${id}_boiler`, "override", "automatic", {
    options: ["automatic", "keep_on_60", "keep_off"],
  });
  dev(h, `${id}_fan`, "Fan", id);
  ent(h, `sensor.${id}_fan_status`, `${id}_fan`, "status", "on", { tier: "Entity tier", tier_level: 9 });
  dev(h, `${id}_gen`, "Genset", id);
  ent(h, `sensor.${id}_gen_state`, `${id}_gen`, "generator_state", "idle", { household_may_start: true });
}

function feed(over: Partial<StatusPayload> = {}): StatusPayload {
  return {
    version: "1.0.0",
    sites: [
      {
        entry_id: "e1",
        name: "Home",
        monitor_only: false,
        loads: [
          { id: "l1", name: "Boiler", tier: "Comfort", tier_level: 2, state: "shed" },
          { id: "l2", name: "Fan", tier: "Essential", tier_level: 1, state: "on" },
        ],
        recent: [
          { time: "2026-12-19T10:30:00+00:00", text: "Boiler: newest action" },
          { time: "2026-12-19T09:30:00+00:00", text: "Fan: older action" },
        ],
      },
    ],
    ...over,
  };
}

const mounted: Panel[] = [];
async function mk(fx: Fx, props: Record<string, unknown> = {}): Promise<Panel> {
  const el = document.createElement("load-shedder-household-panel") as Panel;
  el.reload = vi.fn();
  Object.assign(el, props);
  el.hass = fx.hass;
  document.body.append(el);
  mounted.push(el);
  await settle(el);
  return el;
}
/** Let pending promises (subscribe, version) and the render they cause finish. */
async function settle(el: Panel): Promise<void> {
  for (let i = 0; i < 6; i += 1) {
    await Promise.resolve();
    await el.updateComplete;
  }
}
const root = (el: Panel) => el.shadowRoot;
/** The visible text, including the messages the banner elements hold in their own shadow roots. */
const text = (el: Panel) =>
  root(el).textContent! +
  [...root(el).querySelectorAll("ls-banner")].map((b) => (b as unknown as { text: string }).text).join(" ");
const clickButton = (el: Panel, label: RegExp) => {
  const button = [...root(el).querySelectorAll("button")].find((b) =>
    label.test(`${b.textContent!.trim()} ${b.getAttribute("aria-label") ?? ""}`)
  );
  expect(button).toBeDefined();
  button!.click();
};

beforeEach(() => {
  // A fresh document per test: leftover panels would keep subscriptions and timers alive.
  document.body.innerHTML = "";
});
afterEach(() => {
  for (const el of mounted.splice(0)) el.remove();
  vi.useRealTimers();
});

describe("ws", () => {
  it("subscribes with an optional entry id and fetches the version", async () => {
    const fx = build();
    const stop = await subscribeStatus(fx.hass, undefined, () => undefined);
    await subscribeStatus(fx.hass, "e1", () => undefined);
    await fetchVersion(fx.hass);
    expect(stop).toBe(fx.unsubscribe);
    expect(fx.messages).toEqual([
      { type: "load_shedder/subscribe_status" },
      { type: "load_shedder/subscribe_status", entry_id: "e1" },
      { type: "load_shedder/version" },
    ]);
  });
});

describe("panel", () => {
  it("renders the loads grouped by feed tier, ordered by tier level", async () => {
    const fx = build();
    site(fx.hass, "s1", "Home");
    const el = await mk(fx);
    fx.push(feed());
    await settle(el);
    const headings = [...root(el).querySelectorAll("h3")].map((h) => h.textContent!.trim());
    expect(headings).toEqual(["Tier: Essential", "Tier: Comfort"]);
    const names = [...root(el).querySelectorAll("ls-load-row")].map(
      (r) => (r as unknown as { load: { name: string } }).load.name
    );
    expect(names).toEqual(["Fan", "Boiler"]);
    expect(text(el)).not.toContain("Entity tier");
  });

  it("renders from the entities alone with a connecting note before the feed arrives", async () => {
    const fx = build();
    site(fx.hass, "s1", "Home");
    const el = await mk(fx);
    expect(root(el).querySelectorAll("ls-load-row")).toHaveLength(2);
    expect(root(el).querySelector("ls-supply-header")).not.toBeNull();
    expect(root(el).querySelector("ls-pause-control")).not.toBeNull();
    expect(root(el).querySelector("ls-generator-controls")).not.toBeNull();
    expect(text(el)).toContain("Connecting");
    fx.push(feed());
    await settle(el);
    expect(text(el)).not.toContain("Connecting");
  });

  it("lists the recent actions newest first, or an empty state", async () => {
    const fx = build();
    site(fx.hass, "s1", "Home");
    const el = await mk(fx);
    fx.push(feed());
    await settle(el);
    const items = [...root(el).querySelectorAll("li")].map((li) => li.textContent!);
    expect(items).toHaveLength(2);
    expect(items[0]).toContain("Boiler: newest action");
    expect(items[1]).toContain("Fan: older action");
    const payload = feed();
    payload.sites[0]!.recent = [];
    fx.push(payload);
    await settle(el);
    expect(root(el).querySelectorAll("li")).toHaveLength(0);
    expect(text(el)).toContain("No recent actions");
  });

  it("shows a reload banner when the build differs, and the button reloads", async () => {
    const fx = build("en", { build: "other" });
    site(fx.hass, "s1", "Home");
    const el = await mk(fx);
    expect(text(el)).toContain("The integration was updated. Reload this page.");
    clickButton(el, /Reload/);
    expect(el.reload).toHaveBeenCalledOnce();
  });

  it("shows no reload banner when the build matches or the backend build is empty", async () => {
    for (const buildId of ["test", ""]) {
      const fx = build("en", { build: buildId });
      site(fx.hass, "s1", "Home");
      const el = await mk(fx);
      expect(text(el)).not.toContain("Reload this page");
      el.remove();
    }
  });

  it("ends the subscription on disconnect", async () => {
    const fx = build();
    site(fx.hass, "s1", "Home");
    const el = await mk(fx);
    expect(fx.unsubscribe).not.toHaveBeenCalled();
    el.remove();
    expect(fx.unsubscribe).toHaveBeenCalledOnce();
  });

  it("ends a subscription that resolves after the panel was disconnected", async () => {
    const fx = build("en", { hold: true });
    site(fx.hass, "s1", "Home");
    const el = await mk(fx);
    expect(fx.subscribes).toBe(1);
    el.remove();
    expect(fx.unsubscribe).not.toHaveBeenCalled();
    fx.release();
    await Promise.resolve();
    await Promise.resolve();
    expect(fx.unsubscribe).toHaveBeenCalledOnce();
  });

  it("subscribes once per connection, not once per hass update", async () => {
    const fx = build();
    site(fx.hass, "s1", "Home");
    const el = await mk(fx);
    el.hass = { ...fx.hass };
    await settle(el);
    expect(fx.subscribes).toBe(1);
  });

  it("shows a connection-lost banner and retries with a capped backoff, without throwing", async () => {
    vi.useFakeTimers();
    const fx = build("en", { subscribeError: { code: "boom", message: "closed" } });
    site(fx.hass, "s1", "Home");
    const el = await mk(fx);
    expect(text(el)).toContain("Connection lost");
    expect(root(el).querySelectorAll("ls-load-row")).toHaveLength(2);
    expect(fx.subscribes).toBe(1);
    await vi.advanceTimersByTimeAsync(1000);
    expect(fx.subscribes).toBe(2);
    await vi.advanceTimersByTimeAsync(2000);
    expect(fx.subscribes).toBe(3);
    await vi.advanceTimersByTimeAsync(4000);
    expect(fx.subscribes).toBe(4);
    // The delay doubles up to a cap of 30 s.
    await vi.advanceTimersByTimeAsync(8000 + 16000 + 30000 + 30000);
    expect(fx.subscribes).toBe(8);
    el.remove();
    await vi.advanceTimersByTimeAsync(120000);
    expect(fx.subscribes).toBe(8);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("clears the connection-lost banner once a retry succeeds", async () => {
    vi.useFakeTimers();
    const fx = build("en");
    site(fx.hass, "s1", "Home");
    let failing = true;
    const original = fx.hass.connection.subscribeMessage;
    fx.hass.connection.subscribeMessage = ((cb: never, msg: never) => {
      if (failing) return Promise.reject(new Error("down"));
      return original(cb, msg);
    }) as typeof original;
    const el = await mk(fx);
    expect(text(el)).toContain("Connection lost");
    failing = false;
    await vi.advanceTimersByTimeAsync(1000);
    await settle(el);
    expect(text(el)).not.toContain("Connection lost");
  });

  it("degrades to the entities when the version call fails", async () => {
    const fx = build("en", { versionError: true });
    site(fx.hass, "s1", "Home");
    const el = await mk(fx);
    expect(root(el).querySelectorAll("ls-load-row")).toHaveLength(2);
    expect(text(el)).not.toContain("Reload this page");
  });

  it("shows the menu button when narrow and fires hass-toggle-menu", async () => {
    const fx = build();
    site(fx.hass, "s1", "Home");
    const el = await mk(fx, { narrow: true });
    const seen: Event[] = [];
    document.body.addEventListener("hass-toggle-menu", (e) => seen.push(e));
    clickButton(el, /Menu/);
    expect(seen).toHaveLength(1);
    expect((seen[0] as CustomEvent).bubbles).toBe(true);
    expect((seen[0] as CustomEvent).composed).toBe(true);
  });

  it("shows no menu button when not narrow", async () => {
    const fx = build();
    site(fx.hass, "s1", "Home");
    const el = await mk(fx, { narrow: false });
    expect([...root(el).querySelectorAll("button")].some((b) => b.getAttribute("aria-label") === "Menu")).toBe(false);
  });

  it("offers a site selector only for several sites and switches the sites", async () => {
    const fx = build();
    site(fx.hass, "s1", "Alpha");
    const el = await mk(fx);
    expect(root(el).querySelector("select")).toBeNull();
    site(fx.hass, "s2", "Beta", false);
    el.hass = { ...fx.hass, entities: { ...fx.hass.entities }, devices: { ...fx.hass.devices } };
    await settle(el);
    const select = root(el).querySelector("select") as HTMLSelectElement;
    expect([...select.options].map((o) => o.textContent!.trim())).toEqual(["Alpha", "Beta"]);
    expect(root(el).querySelectorAll("ls-load-row")).toHaveLength(2);
    select.value = select.options[1]!.value;
    select.dispatchEvent(new Event("change"));
    await settle(el);
    expect(root(el).querySelectorAll("ls-load-row")).toHaveLength(0);
  });

  it("sets dir from the language", async () => {
    const fx = build("ar");
    site(fx.hass, "s1", "Home");
    const el = await mk(fx);
    expect(el.getAttribute("dir")).toBe("rtl");
    const en = await mk(build("en"));
    expect(en.getAttribute("dir")).toBe("ltr");
  });

  it("shows the monitor-only notice through the supply header", async () => {
    const fx = build();
    site(fx.hass, "s1", "Home");
    fx.hass.states["sensor.s1_supply"] = {
      entity_id: "sensor.s1_supply",
      state: "battery",
      attributes: { monitor_only: true },
    };
    const el = await mk(fx);
    const header = root(el).querySelector("ls-supply-header")!;
    expect(header.shadowRoot!.textContent).toContain("Monitor only");
  });

  it("calls the same services as the card and shows an action failure", async () => {
    const fx = build();
    site(fx.hass, "s1", "Home");
    const el = await mk(fx);
    const row = root(el).querySelector("ls-load-row")!;
    [...row.shadowRoot!.querySelectorAll("button")].find((b) => /Keep off/.test(b.textContent!))!.click();
    await settle(el);
    expect(fx.calls).toEqual([
      ["select", "select_option", { option: "keep_off" }, { entity_id: "select.s1_boiler_override" }, false],
    ]);
    fx.hass.callService = async () => {
      throw { code: "x", message: "Denied" };
    };
    [...row.shadowRoot!.querySelectorAll("button")].find((b) => /Keep off/.test(b.textContent!))!.click();
    await settle(el);
    expect(text(el)).toContain("The action failed: Denied");
  });

  it("only ever issues the three read-only websocket types", async () => {
    vi.useFakeTimers();
    const fx = build("en", { build: "other" });
    site(fx.hass, "s1", "Home");
    const el = await mk(fx);
    fx.push(feed());
    await settle(el);
    const row = [...root(el).querySelectorAll("ls-load-row")].find(
      (r) => (r as unknown as { load: { name: string } }).load.name === "Boiler"
    )!;
    [...row.shadowRoot!.querySelectorAll("button")].find((b) => /Keep off/.test(b.textContent!))!.click();
    await settle(el);
    await vi.advanceTimersByTimeAsync(60000);
    const allowed = new Set(["load_shedder/status", "load_shedder/subscribe_status", "load_shedder/version"]);
    expect(fx.messages.length).toBeGreaterThan(0);
    expect(fx.messages.every((m) => allowed.has(m.type))).toBe(true);
    expect(fx.calls.every(([domain]) => domain === "select")).toBe(true);
  });

  /** A second load on a site, with ids as the registry has them. */
  function addLoad(h: HomeAssistant, siteId: string, key: string, name: string, attrs = {}) {
    dev(h, `${siteId}_${key}`, name, siteId);
    h.devices[`${siteId}_${key}`]!.identifiers = [["load_shedder", `sub_${siteId}_${key}`]];
    ent(h, `sensor.${siteId}_${key}_status`, `${siteId}_${key}`, "status", "on", attrs);
  }
  const names = (el: Panel) =>
    [...root(el).querySelectorAll("ls-load-row")].map((r) => (r as unknown as { load: { name: string } }).load.name);

  it("groups two same-named loads by their ids, and a renamed load by the feed tier", async () => {
    const fx = build();
    site(fx.hass, "s1", "Home", false);
    fx.hass.devices["s1"]!.identifiers = [["load_shedder", "e1"]];
    addLoad(fx.hass, "s1", "a", "Heater", { tier: "Entity", tier_level: 9 });
    addLoad(fx.hass, "s1", "b", "Heater", { tier: "Entity", tier_level: 9 });
    addLoad(fx.hass, "s1", "c", "Renamed by user", { tier: "Entity", tier_level: 9 });
    const el = await mk(fx);
    const payload = feed();
    payload.sites[0]!.loads = [
      { id: "sub_s1_a", name: "Heater", tier: "Essential", tier_level: 1, state: "on" },
      { id: "sub_s1_b", name: "Heater", tier: "Comfort", tier_level: 2, state: "on" },
      { id: "sub_s1_c", name: "Original name", tier: "Luxury", tier_level: 3, state: "on" },
    ];
    fx.push(payload);
    await settle(el);
    const headings = [...root(el).querySelectorAll("h3")].map((h) => h.textContent!.trim());
    expect(headings).toEqual(["Tier: Essential", "Tier: Comfort", "Tier: Luxury"]);
    expect(names(el)).toHaveLength(3);
  });

  it("shows the recent actions of the site with the same entry id, not of the same name", async () => {
    const fx = build();
    site(fx.hass, "s1", "Home", false);
    site(fx.hass, "s2", "Home", false);
    fx.hass.devices["s1"]!.identifiers = [["load_shedder", "e1"]];
    fx.hass.devices["s2"]!.identifiers = [["load_shedder", "e2"]];
    fx.hass.devices["s2"]!.name_by_user = "Cottage";
    const el = await mk(fx);
    const payload = feed();
    payload.sites = [
      {
        ...payload.sites[0]!,
        entry_id: "e2",
        name: "Home",
        recent: [{ time: "2026-12-19T08:00:00+00:00", text: "second site" }],
      },
      {
        ...payload.sites[0]!,
        entry_id: "e1",
        name: "Home",
        recent: [{ time: "2026-12-19T07:00:00+00:00", text: "first site" }],
      },
    ];
    fx.push(payload);
    await settle(el);
    const select = root(el).querySelector("select") as HTMLSelectElement;
    const labels = [...select.options].map((o) => o.textContent!.trim());
    expect(labels).toEqual(["Cottage", "Home"]);
    select.value = select.options[1]!.value; // "Home" = e1
    select.dispatchEvent(new Event("change"));
    await settle(el);
    expect(text(el)).toContain("first site");
    expect(text(el)).not.toContain("second site");
    select.value = select.options[0]!.value; // "Cottage" = e2 although the feed calls it "Home"
    select.dispatchEvent(new Event("change"));
    await settle(el);
    expect(text(el)).toContain("second site");
    expect(text(el)).not.toContain("first site");
  });

  it("does not let a name match override an id match", async () => {
    const fx = build();
    site(fx.hass, "s1", "Home", false);
    fx.hass.devices["s1"]!.identifiers = [["load_shedder", "e1"]];
    const el = await mk(fx);
    const payload = feed();
    payload.sites = [
      {
        ...payload.sites[0]!,
        entry_id: "e9",
        name: "Home",
        recent: [{ time: "2026-12-19T08:00:00+00:00", text: "wrong" }],
      },
      {
        ...payload.sites[0]!,
        entry_id: "e1",
        name: "Other",
        recent: [{ time: "2026-12-19T07:00:00+00:00", text: "right" }],
      },
    ];
    fx.push(payload);
    await settle(el);
    expect(text(el)).toContain("right");
    expect(text(el)).not.toContain("wrong");
  });

  it("survives a feed site without loads or recent arrays", async () => {
    const fx = build();
    site(fx.hass, "s1", "Home");
    const el = await mk(fx);
    fx.push({ version: "1.0.0", sites: [{ entry_id: "e1", name: "Home" }, null, 5] } as unknown as StatusPayload);
    await settle(el);
    expect(root(el).querySelectorAll("ls-load-row")).toHaveLength(2);
    expect(text(el)).toContain("No recent actions");
  });

  it("reads the build id again on the first feed event after each subscription", async () => {
    vi.useFakeTimers();
    const fx = build("en");
    site(fx.hass, "s1", "Home");
    const el = await mk(fx);
    const versions = () => fx.messages.filter((m) => m.type === "load_shedder/version").length;
    expect(versions()).toBe(1);
    fx.push(feed());
    await settle(el);
    expect(versions()).toBe(2);
    fx.push(feed());
    await settle(el);
    expect(versions()).toBe(2);
    el.remove();
    document.body.append(el);
    await settle(el);
    fx.push(feed());
    await settle(el);
    expect(versions()).toBe(4);
  });

  it("retries with the newest hass", async () => {
    vi.useFakeTimers();
    const fx = build("en", { subscribeError: new Error("down") });
    site(fx.hass, "s1", "Home");
    const el = await mk(fx);
    const next = build("en");
    next.hass.entities = fx.hass.entities;
    next.hass.devices = fx.hass.devices;
    next.hass.states = fx.hass.states;
    el.hass = next.hass;
    await vi.advanceTimersByTimeAsync(1000);
    expect(next.subscribes).toBe(1);
  });

  it("uses the panel contract properties without error", async () => {
    const fx = build();
    site(fx.hass, "s1", "Home");
    const el = await mk(fx, { route: { path: "" }, panel: { config: {} } });
    expect(el.route).toEqual({ path: "" });
  });
});
