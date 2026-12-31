import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "./load-shedder-household-panel";
import { normaliseSite } from "./load-shedder-household-panel";
import { createTranslator } from "../i18n";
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
  /** The options of every subscribeMessage call. */
  options: unknown[];
  /** Fire a connection event ("disconnected", "ready"). */
  emit(event: string): void;
  listeners(): number;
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
  const connectionListeners = new Map<string, Set<() => void>>();
  let release: () => void = () => undefined;
  const fx = {
    messages,
    calls,
    unsubscribe,
    subscribes: 0,
    options: [] as unknown[],
    push: (payload: StatusPayload) => listener?.(payload),
    release: () => release(),
    emit: (event: string) => connectionListeners.get(event)?.forEach((fn) => fn()),
    listeners: () => [...connectionListeners.values()].reduce((sum, set) => sum + set.size, 0),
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
      addEventListener: (event: string, fn: () => void) => {
        connectionListeners.set(event, (connectionListeners.get(event) ?? new Set()).add(fn));
      },
      removeEventListener: (event: string, fn: () => void) => {
        connectionListeners.get(event)?.delete(fn);
      },
      subscribeMessage: async (cb: (p: StatusPayload) => void, message: { type: string }, opts?: unknown) => {
        messages.push(message);
        fx.options.push(opts);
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
          { id: "l1", name: "Boiler", tier: "Comfort", tier_level: 2, state: "shed", override_allowed: true },
          { id: "l2", name: "Fan", tier: "Essential", tier_level: 1, state: "on", override_allowed: true },
        ],
        tiers: [],
        limit_pct: null,
        pause_open_ended: false,
        paused_until: null,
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
  // Buttons of the panel itself and of the ls-banner elements it holds.
  const buttons = [
    ...root(el).querySelectorAll("button"),
    ...[...root(el).querySelectorAll("ls-banner")].flatMap((b) =>
      [...b.shadowRoot!.querySelectorAll("ls-alert")].flatMap((a) =>
        [...a.shadowRoot!.querySelectorAll("ls-button")].flatMap((l) => [...l.shadowRoot!.querySelectorAll("button")])
      )
    ),
  ];
  const button = buttons.find((b) => label.test(`${b.textContent!.trim()} ${b.getAttribute("aria-label") ?? ""}`));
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
    const shedding = root(el).querySelector("ls-shedding-card")!;
    expect(shedding).not.toBeNull();
    expect(shedding.shadowRoot!.querySelector("ls-segmented")).not.toBeNull();
    expect(shedding.shadowRoot!.querySelector("ls-generator-controls")).not.toBeNull();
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

  it("shows the monitor-only notice through the shedding card", async () => {
    const fx = build();
    site(fx.hass, "s1", "Home");
    fx.hass.states["sensor.s1_supply"] = {
      entity_id: "sensor.s1_supply",
      state: "battery",
      attributes: { monitor_only: true },
    };
    const el = await mk(fx);
    const header = root(el).querySelector("ls-shedding-card")!;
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
    const alert = root(el).querySelector("ls-shedding-card")!.shadowRoot!.querySelector("ls-alert")!;
    expect(alert.getAttribute("text")).toBe("The action failed: Denied");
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

  describe("admin link", () => {
    const link = (el: Panel) => root(el).querySelector("a.ls-admin-link") as HTMLAnchorElement | null;

    it("links an admin to the admin panel of the selected site", async () => {
      const fx = build();
      site(fx.hass, "s1", "Home", false);
      site(fx.hass, "s2", "Cottage", false);
      fx.hass.devices["s1"]!.identifiers = [["load_shedder", "e1"]];
      fx.hass.devices["s2"]!.identifiers = [["load_shedder", "e2"]];
      fx.hass.user = { id: "u", is_admin: true };
      const el = await mk(fx);
      const payload = feed();
      payload.sites = [
        { ...payload.sites[0]!, entry_id: "e1", name: "Home" },
        { ...payload.sites[0]!, entry_id: "e2", name: "Cottage" },
      ];
      fx.push(payload);
      await settle(el);
      const select = root(el).querySelector("select") as HTMLSelectElement;
      select.value = select.options[1]!.value; // Home = e1
      select.dispatchEvent(new Event("change"));
      await settle(el);
      expect(link(el)!.getAttribute("href")).toBe("/load-shedder-admin?config_entry=e1");
      expect(link(el)!.textContent).toContain("Admin");
      select.value = select.options[0]!.value; // Cottage = e2
      select.dispatchEvent(new Event("change"));
      await settle(el);
      expect(link(el)!.getAttribute("href")).toBe("/load-shedder-admin?config_entry=e2");
    });

    it("renders no link before the feed knows the site", async () => {
      const fx = build();
      site(fx.hass, "s1", "Home", false);
      fx.hass.devices["s1"]!.identifiers = [["load_shedder", "e1"]];
      fx.hass.user = { id: "u", is_admin: true };
      const el = await mk(fx);
      expect(link(el)).toBeNull();
    });

    it("renders no link for a non-admin or without a user", async () => {
      for (const user of [{ id: "u", is_admin: false }, undefined]) {
        const fx = build();
        site(fx.hass, "s1", "Home", false);
        fx.hass.devices["s1"]!.identifiers = [["load_shedder", "e1"]];
        if (user) fx.hass.user = user;
        const el = await mk(fx);
        fx.push(feed());
        await settle(el);
        expect(link(el)).toBeNull();
      }
    });
  });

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
      { id: "sub_s1_a", name: "Heater", tier: "Essential", tier_level: 1, state: "on", override_allowed: true },
      { id: "sub_s1_b", name: "Heater", tier: "Comfort", tier_level: 2, state: "on", override_allowed: true },
      { id: "sub_s1_c", name: "Original name", tier: "Luxury", tier_level: 3, state: "on", override_allowed: true },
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

  it("reads the build id once per mount, and again after each resubscribe", async () => {
    vi.useFakeTimers();
    const fx = build("en");
    site(fx.hass, "s1", "Home");
    const el = await mk(fx);
    const versions = () => fx.messages.filter((m) => m.type === "load_shedder/version").length;
    expect(versions()).toBe(1);
    // The mount already read it: the first event of the first subscription does not repeat the call.
    fx.push(feed());
    await settle(el);
    expect(versions()).toBe(1);
    fx.push(feed());
    await settle(el);
    expect(versions()).toBe(1);
    // A new mount reads once; its first event adds nothing.
    el.remove();
    document.body.append(el);
    await settle(el);
    expect(versions()).toBe(2);
    fx.push(feed());
    await settle(el);
    expect(versions()).toBe(2);
    // The first event after a resubscribe checks again.
    fx.emit("ready");
    await settle(el);
    fx.push(feed());
    await settle(el);
    expect(versions()).toBe(3);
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

  describe("feed hardening", () => {
    const rows = (el: Panel) =>
      [...root(el).querySelectorAll("li")].map((li) => li.textContent!.replace(/\s+/g, " ").trim());
    it("falls back to the entity tier when the feed tier level is not a finite number", async () => {
      const fx = build();
      site(fx.hass, "s1", "Home", false);
      fx.hass.devices["s1"]!.identifiers = [["load_shedder", "e1"]];
      addLoad(fx.hass, "s1", "a", "Heater", { tier: "Entity A", tier_level: 4 });
      addLoad(fx.hass, "s1", "b", "Kettle", { tier: "Entity B", tier_level: 5 });
      addLoad(fx.hass, "s1", "c", "Toaster", { tier: "Entity C", tier_level: 6 });
      const el = await mk(fx);
      const payload = feed();
      payload.sites[0]!.loads = [
        { id: "sub_s1_a", name: "Heater", tier: "Feed A", tier_level: "2" as unknown as number, state: "on", override_allowed: true },
        { id: "sub_s1_b", name: "Kettle", tier: "Feed B", tier_level: Number.NaN, state: "on", override_allowed: true },
        { id: "sub_s1_c", name: "Toaster", tier: "Feed C", tier_level: 1, state: "on", override_allowed: true },
      ];
      fx.push(payload);
      await settle(el);
      const headings = [...root(el).querySelectorAll("h3")].map((h) => h.textContent!.trim());
      expect(headings).toEqual(["Tier: Feed C", "Tier: Feed A", "Tier: Feed B"]);
      expect(names(el)).toEqual(["Toaster", "Heater", "Kettle"]);
    });
    it("drops recent items whose text or time is not a string", async () => {
      const fx = build();
      site(fx.hass, "s1", "Home");
      const el = await mk(fx);
      const payload = feed();
      payload.sites[0]!.recent = [
        { time: "2026-12-19T10:30:00+00:00", text: "kept" },
        { time: "2026-12-19T10:30:00+00:00", text: 5 as unknown as string },
        { time: 1234 as unknown as string, text: "no time" },
        { text: "missing time" } as unknown as { time: string; text: string },
        { time: "2026-12-19T10:30:00+00:00", text: { a: 1 } as unknown as string },
      ];
      fx.push(payload);
      await settle(el);
      expect(rows(el)).toHaveLength(1);
      expect(rows(el)[0]).toContain("kept");
      expect(text(el)).not.toContain("[object Object]");
    });
    it("says recent actions are not available yet when the feed lacks the site, not that there are none", async () => {
      const fx = build();
      site(fx.hass, "s1", "Home", false);
      fx.hass.devices["s1"]!.identifiers = [["load_shedder", "e1"]];
      const el = await mk(fx);
      expect(text(el)).toContain("Recent actions are not available yet");
      const payload = feed();
      payload.sites[0]!.entry_id = "e7";
      payload.sites[0]!.name = "Elsewhere";
      fx.push(payload);
      await settle(el);
      expect(text(el)).toContain("Recent actions are not available yet");
      expect(text(el)).not.toContain("No recent actions");
      payload.sites[0]!.entry_id = "e1";
      payload.sites[0]!.recent = [];
      fx.push(payload);
      await settle(el);
      expect(text(el)).toContain("No recent actions");
      expect(text(el)).not.toContain("not available yet");
    });
    it("translates the not-available note", async () => {
      for (const lang of ["ar", "fr"]) {
        const fx = build(lang);
        site(fx.hass, "s1", "Home");
        const el = await mk(fx);
        const note = createTranslator(lang).t("recent.unavailable");
        expect(note).not.toBe("recent.unavailable");
        expect(note).not.toBe(createTranslator("en").t("recent.unavailable"));
        expect(text(el)).toContain(note);
      }
    });
  });

  describe("unavailable loads", () => {
    it("keeps a load whose status is unavailable last within its group", async () => {
      const fx = build();
      site(fx.hass, "s1", "Home", false);
      fx.hass.devices["s1"]!.identifiers = [["load_shedder", "e1"]];
      addLoad(fx.hass, "s1", "a", "Aaa gone", { tier: "Comfort", tier_level: 2 });
      fx.hass.states["sensor.s1_a_status"]!.state = "unavailable";
      addLoad(fx.hass, "s1", "b", "Zzz fine", { tier: "Comfort", tier_level: 2 });
      const el = await mk(fx);
      const payload = feed();
      payload.sites[0]!.loads = [
        { id: "sub_s1_a", name: "Aaa gone", tier: "Comfort", tier_level: 2, state: "on", override_allowed: true },
        { id: "sub_s1_b", name: "Zzz fine", tier: "Comfort", tier_level: 2, state: "on", override_allowed: true },
      ];
      fx.push(payload);
      await settle(el);
      expect(names(el)).toEqual(["Zzz fine", "Aaa gone"]);
    });
    it("keeps a fully offline tier in its place when the feed knows its level", async () => {
      const fx = build();
      site(fx.hass, "s1", "Home", false);
      fx.hass.devices["s1"]!.identifiers = [["load_shedder", "e1"]];
      addLoad(fx.hass, "s1", "a", "Gone", {});
      fx.hass.states["sensor.s1_a_status"]!.state = "unavailable";
      addLoad(fx.hass, "s1", "b", "Fine", { tier: "Luxury", tier_level: 3 });
      const el = await mk(fx);
      const payload = feed();
      payload.sites[0]!.loads = [
        { id: "sub_s1_a", name: "Gone", tier: "Essential", tier_level: 1, state: "on", override_allowed: true },
        { id: "sub_s1_b", name: "Fine", tier: "Luxury", tier_level: 3, state: "on", override_allowed: true },
      ];
      fx.push(payload);
      await settle(el);
      expect(names(el)).toEqual(["Gone", "Fine"]);
    });
    it("does not put an unavailable load of unknown tier in front of the tiers", async () => {
      const fx = build();
      site(fx.hass, "s1", "Home");
      addLoad(fx.hass, "s1", "a", "Aaa gone", {});
      fx.hass.states["sensor.s1_a_status"]!.state = "unavailable";
      const el = await mk(fx);
      expect(names(el)[names(el).length - 1]).toBe("Aaa gone");
    });
  });

  describe("connection loss", () => {
    it("shows the connection-lost banner while the socket is down and resubscribes itself when it is ready", async () => {
      const fx = build();
      site(fx.hass, "s1", "Home");
      const el = await mk(fx);
      fx.push(feed());
      await settle(el);
      expect(text(el)).not.toContain("Connection lost");
      fx.emit("disconnected");
      await settle(el);
      expect(text(el)).toContain("Connection lost");
      expect(root(el).querySelectorAll("ls-load-row")).toHaveLength(2);
      fx.emit("ready");
      await settle(el);
      expect(fx.subscribes).toBe(2);
      expect(fx.unsubscribe).toHaveBeenCalledOnce();
      expect(text(el)).not.toContain("Connection lost");
    });
    it("subscribes without the library's automatic resubscription", async () => {
      const fx = build();
      site(fx.hass, "s1", "Home");
      const el = await mk(fx);
      fx.emit("ready");
      await settle(el);
      expect(fx.options).toEqual([{ resubscribe: false }, { resubscribe: false }]);
    });
    it("keeps the banner when the subscribe after ready is rejected and retries until it succeeds", async () => {
      vi.useFakeTimers();
      const fx = build();
      site(fx.hass, "s1", "Home");
      const el = await mk(fx);
      const original = fx.hass.connection.subscribeMessage;
      fx.hass.connection.subscribeMessage = (async () => {
        fx.subscribes += 1;
        throw new Error("unknown_command");
      }) as typeof original;
      fx.emit("disconnected");
      fx.emit("ready");
      await settle(el);
      expect(fx.subscribes).toBe(2);
      expect(text(el)).toContain("Connection lost");
      await vi.advanceTimersByTimeAsync(1000);
      expect(fx.subscribes).toBe(3);
      expect(text(el)).toContain("Connection lost");
      fx.hass.connection.subscribeMessage = original;
      await vi.advanceTimersByTimeAsync(2000);
      await settle(el);
      expect(text(el)).not.toContain("Connection lost");
    });
    it("clears the connection-lost banner on the next feed event when ready never comes", async () => {
      const fx = build();
      site(fx.hass, "s1", "Home");
      const el = await mk(fx);
      fx.emit("disconnected");
      await settle(el);
      expect(text(el)).toContain("Connection lost");
      fx.push(feed());
      await settle(el);
      expect(text(el)).not.toContain("Connection lost");
    });
    it("ignores events of a feed subscription that was replaced", async () => {
      const fx = build();
      site(fx.hass, "s1", "Home");
      const el = await mk(fx);
      fx.emit("ready");
      await settle(el);
      fx.push(feed());
      await settle(el);
      expect(root(el).querySelectorAll("li")).toHaveLength(2);
    });
    it("does not break when ending the old subscription fails", async () => {
      const fx = build();
      fx.unsubscribe.mockImplementation(() => Promise.reject(new Error("socket closed")));
      site(fx.hass, "s1", "Home");
      const el = await mk(fx);
      fx.emit("disconnected");
      fx.emit("ready");
      await settle(el);
      expect(fx.subscribes).toBe(2);
    });
    it("ignores a ready event while stopped", async () => {
      const fx = build();
      site(fx.hass, "s1", "Home");
      const el = await mk(fx);
      el.remove();
      fx.emit("ready");
      fx.emit("disconnected");
      expect(fx.subscribes).toBe(1);
    });
    it("registers one listener pair and removes it with the panel, leaking no timers", async () => {
      vi.useFakeTimers();
      const fx = build();
      site(fx.hass, "s1", "Home");
      const el = await mk(fx);
      expect(fx.listeners()).toBe(2);
      el.hass = { ...fx.hass };
      await settle(el);
      expect(fx.listeners()).toBe(2);
      fx.emit("disconnected");
      el.remove();
      expect(fx.listeners()).toBe(0);
      await vi.advanceTimersByTimeAsync(120000);
      expect(vi.getTimerCount()).toBe(0);
    });
    it("works with a connection that has no event API", async () => {
      const fx = build();
      site(fx.hass, "s1", "Home");
      delete (fx.hass.connection as { addEventListener?: unknown }).addEventListener;
      delete (fx.hass.connection as { removeEventListener?: unknown }).removeEventListener;
      const el = await mk(fx);
      expect(root(el).querySelectorAll("ls-load-row")).toHaveLength(2);
      el.remove();
    });
  });
});

describe("normaliseSite tiers", () => {
  const tier = (over: Record<string, unknown> = {}) => ({
    id: "t1",
    name: "Essential",
    level: 1,
    state: "on",
    enabled: true,
    reason_text: "",
    eta: null,
    load_ids: ["l1"],
    band_text: "",
    ...over,
  });
  it("keeps well-formed tiers and drops ones without an id or with a non-array load_ids", () => {
    const site = normaliseSite({
      tiers: [
        tier(),
        tier({ id: undefined }),
        tier({ id: "t3", load_ids: "l1" }),
        "junk",
        tier({ id: "t4", level: "2" }),
      ],
    });
    expect(site.tiers.map((t) => [t.id, t.level])).toEqual([
      ["t4", 0],
      ["t1", 1],
    ]);
  });
  it("sorts tiers by level, keeping the feed order for equal levels", () => {
    const site = normaliseSite({
      tiers: [
        tier({ id: "c", level: 3 }),
        tier({ id: "a", level: 1 }),
        tier({ id: "b2", level: 2 }),
        tier({ id: "b1", level: 2 }),
      ],
    });
    expect(site.tiers.map((t) => t.id)).toEqual(["a", "b2", "b1", "c"]);
  });
  it("defaults the new fields when the feed lacks them", () => {
    const site = normaliseSite({});
    expect(site.tiers).toEqual([]);
    expect(site.limit_pct).toBeNull();
    expect(site.pause_open_ended).toBe(false);
    expect(site.paused_until).toBeNull();
  });
  it("keeps typed values and drops mistyped ones", () => {
    const ok = normaliseSite({ limit_pct: 85, pause_open_ended: true, paused_until: "2026-12-19T10:00:00+00:00" });
    expect(ok).toMatchObject({ limit_pct: 85, pause_open_ended: true, paused_until: "2026-12-19T10:00:00+00:00" });
    const bad = normaliseSite({ limit_pct: "85", pause_open_ended: "yes", paused_until: 5 });
    expect(bad).toMatchObject({ limit_pct: null, pause_open_ended: false, paused_until: null });
  });
});

describe("normaliseSite override_allowed", () => {
  it("keeps a boolean and defaults to true when malformed", () => {
    const site = normaliseSite({
      loads: [
        { id: "a", override_allowed: false },
        { id: "b", override_allowed: true },
        { id: "c", override_allowed: "no" },
        { id: "d" },
      ],
    });
    expect(site.loads.map((l) => l.override_allowed)).toEqual([false, true, true, true]);
  });
});
