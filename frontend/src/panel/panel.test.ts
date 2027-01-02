import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "./load-shedder-household-panel";
import { LoadShedderHouseholdPanel, normaliseSite } from "./load-shedder-household-panel";
import { physicalDeclarations } from "../lib/css-guard.test-util";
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
  dev(h, `${id}_tier`, "Entity tier", id);
  ent(h, `switch.${id}_tier`, `${id}_tier`, "tier_shedding", "on", { tier_level: 9, tier_state: "on" });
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
        limit_mark_pct: null,
        limit_missing: null,
        pause_open_ended: false,
        paused_until: null,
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
  window.history.replaceState(null, "", "/");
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
  it("renders exactly one shedding card and one tiers card, and no recent list", async () => {
    const fx = build();
    site(fx.hass, "s1", "Home");
    const el = await mk(fx);
    fx.push(feed());
    await settle(el);
    expect(root(el).querySelectorAll("ls-shedding-card")).toHaveLength(1);
    expect(root(el).querySelectorAll("ls-tiers-card")).toHaveLength(1);
    expect(root(el).querySelectorAll("li, h2, h3")).toHaveLength(0);
    expect(root(el).querySelector("ls-load-row")).toBeNull();
    expect(text(el)).not.toContain("Recent actions");
  });

  it("renders from the entities alone with a connecting note before the feed arrives", async () => {
    const fx = build();
    site(fx.hass, "s1", "Home");
    const el = await mk(fx);
    const shedding = root(el).querySelector("ls-shedding-card")!;
    expect(shedding).not.toBeNull();
    expect(shedding.shadowRoot!.querySelector("ls-segmented")).not.toBeNull();
    expect(shedding.shadowRoot!.querySelector("ls-generator-controls")).not.toBeNull();
    expect(text(el)).toContain("Connecting");
    fx.push(feed());
    await settle(el);
    expect(text(el)).not.toContain("Connecting");
  });

  it("passes the feed site, the admin flag and the language to the cards", async () => {
    const fx = build("fr");
    site(fx.hass, "s1", "Home", false);
    fx.hass.devices["s1"]!.identifiers = [["load_shedder", "e1"]];
    fx.hass.user = { id: "u", is_admin: true };
    const el = await mk(fx);
    fx.push(feed());
    await settle(el);
    const tiers = root(el).querySelector("ls-tiers-card") as unknown as {
      isAdmin: boolean;
      lang: string;
      feed: unknown;
    };
    expect(tiers.isAdmin).toBe(true);
    expect(tiers.lang).toBe("fr");
    expect(tiers.feed).toBeDefined();
  });

  it("calls select.select_option for an override from a load row in an expanded tier row", async () => {
    const fx = build();
    site(fx.hass, "s1", "Home");
    const el = await mk(fx);
    const tiers = root(el).querySelector("ls-tiers-card") as HTMLElement & { updateComplete: Promise<boolean> };
    await tiers.updateComplete;
    const tierRow = tiers.shadowRoot!.querySelector("ls-tier-row") as HTMLElement & {
      updateComplete: Promise<boolean>;
    };
    await tierRow.updateComplete;
    (tierRow.shadowRoot!.querySelector("button.devices") as HTMLButtonElement).click();
    await tierRow.updateComplete;
    const row = tierRow.shadowRoot!.querySelector("ls-load-row")!;
    row.dispatchEvent(
      new CustomEvent("ls-select-option", {
        detail: { entityId: "select.s1_boiler_override", option: "keep_off" },
        bubbles: true,
        composed: true,
      })
    );
    await settle(el);
    expect(fx.calls).toEqual([
      ["select", "select_option", { option: "keep_off" }, { entity_id: "select.s1_boiler_override" }, false],
    ]);
  });

  it("calls switch.turn_off for a tier switch toggle", async () => {
    const fx = build();
    site(fx.hass, "s1", "Home");
    const el = await mk(fx);
    root(el)
      .querySelector("ls-tiers-card")!
      .dispatchEvent(
        new CustomEvent("ls-switch-toggle", {
          detail: { entityId: "switch.s1_t", on: false },
          bubbles: true,
          composed: true,
        })
      );
    await settle(el);
    expect(fx.calls).toEqual([["switch", "turn_off", {}, { entity_id: "switch.s1_t" }, false]]);
  });

  it("navigates to the admin panel of the site from the empty tiers state", async () => {
    const fx = build();
    site(fx.hass, "s1", "Home", false);
    fx.hass.devices["s1"]!.identifiers = [["load_shedder", "e1"]];
    fx.hass.user = { id: "u", is_admin: true };
    const el = await mk(fx);
    fx.push(feed());
    await settle(el);
    const seen: Event[] = [];
    window.addEventListener("location-changed", (e) => seen.push(e), { once: true });
    root(el)
      .querySelector("ls-tiers-card")!
      .dispatchEvent(new CustomEvent("ls-open-admin", { detail: {}, bubbles: true, composed: true }));
    expect(window.location.pathname + window.location.search).toBe("/load-shedder-admin?config_entry=e1");
    expect(seen).toHaveLength(1);
  });

  it("shows an action failure of a tier switch in the shedding card", async () => {
    const fx = build();
    site(fx.hass, "s1", "Home");
    const el = await mk(fx);
    fx.hass.callService = async () => {
      throw { code: "x", message: "Denied" };
    };
    root(el)
      .querySelector("ls-tiers-card")!
      .dispatchEvent(
        new CustomEvent("ls-switch-toggle", {
          detail: { entityId: "switch.s1_t", on: true },
          bubbles: true,
          composed: true,
        })
      );
    await settle(el);
    const alert = root(el).querySelector("ls-shedding-card")!.shadowRoot!.querySelector("ls-alert")!;
    expect(alert.getAttribute("text")).toBe("The action failed: Denied");
  });

  it("still shows an action failure when no site can be shown", async () => {
    const fx = build();
    const el = await mk(fx);
    const controller = (el as unknown as { _actions: { error: string | undefined } })._actions;
    controller.error = "Denied";
    (el as unknown as { requestUpdate(): void }).requestUpdate();
    await settle(el);
    expect(root(el).querySelector("ls-alert")!.getAttribute("text")).toBe("The action failed: Denied");
    expect(root(el).querySelector("ls-shedding-card")).toBeNull();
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
    expect(root(el).querySelector("ls-tiers-card")).not.toBeNull();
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
    expect(root(el).querySelector("ls-tiers-card")).not.toBeNull();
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
    expect(root(el).querySelector("ls-tiers-card")).not.toBeNull();
    select.value = select.options[1]!.value;
    select.dispatchEvent(new Event("change"));
    await settle(el);
    expect(root(el).querySelector("ls-tiers-card")).not.toBeNull();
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

  const pause = async (el: Panel, option: string) => {
    const seg = root(el).querySelector("ls-shedding-card")!.shadowRoot!.querySelector("ls-segmented")!;
    seg.dispatchEvent(new CustomEvent("ls-segmented-change", { detail: { value: option } }));
    await settle(el);
  };

  it("calls the same services as the card and shows an action failure", async () => {
    const fx = build();
    site(fx.hass, "s1", "Home");
    const el = await mk(fx);
    await pause(el, "pause_60");
    expect(fx.calls).toEqual([
      ["select", "select_option", { option: "pause_60" }, { entity_id: "select.s1_pause" }, false],
    ]);
    fx.hass.callService = async () => {
      throw { code: "x", message: "Denied" };
    };
    await pause(el, "pause_60");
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
    await pause(el, "pause_60");
    await vi.advanceTimersByTimeAsync(60000);
    const allowed = new Set(["load_shedder/status", "load_shedder/subscribe_status", "load_shedder/version"]);
    expect(fx.messages.length).toBeGreaterThan(0);
    expect(fx.messages.every((m) => allowed.has(m.type))).toBe(true);
    expect(fx.calls.every(([domain]) => domain === "select")).toBe(true);
  });

  describe("wide layout and header", () => {
    const css = () => String(LoadShedderHouseholdPanel.styles instanceof Array ? LoadShedderHouseholdPanel.styles.map((s) => (s as { cssText: string }).cssText).join("") : "");
    const title = (el: Panel) => root(el).querySelector(".ls-header-title")!.textContent!.trim();

    it("puts the cards side by side from 870 px, the shedding card first and not stretched", async () => {
      const fx = build();
      site(fx.hass, "s1", "Home");
      const el = await mk(fx, { narrow: false });
      const sheet = css().replace(/\s+/g, " ");
      expect(sheet).toMatch(
        /@container \(min-width: 870px\) \{[^@]*\.ls-body \{[^}]*grid-template-columns: minmax\(0, 1fr\) minmax\(0, 1\.6fr\)/
      );
      expect(sheet).toMatch(/ls-shedding-card \{[^}]*align-self: start/);
      const cards = [...root(el).querySelectorAll("ls-shedding-card, ls-tiers-card")].map((c) => c.localName);
      expect(cards).toEqual(["ls-shedding-card", "ls-tiers-card"]);
      expect(physicalDeclarations(sheet)).toEqual([]);
    });

    it("spans banners and alerts over both columns", () => {
      expect(css().replace(/\s+/g, " ")).toMatch(/ls-banner,\s*ls-alert \{[^}]*grid-column: 1 \/ -1/);
    });

    it("titles the header 'Load Shedder' for one site and adds the site name for several", async () => {
      const fx = build();
      site(fx.hass, "s1", "Alpha");
      const el = await mk(fx);
      expect(title(el)).toBe("Load Shedder");
      site(fx.hass, "s2", "Beta", false);
      el.hass = { ...fx.hass, entities: { ...fx.hass.entities }, devices: { ...fx.hass.devices } };
      await settle(el);
      expect(title(el)).toBe("Load Shedder · Alpha");
    });

    it("draws the menu button plain, 48 px, with a visible focus outline", () => {
      const sheet = css().replace(/\s+/g, " ");
      const rule = /\.ls-header button \{([^}]*)\}/.exec(sheet)?.[1] ?? "";
      expect(rule).toMatch(/border:\s*0/);
      expect(rule).toMatch(/background:\s*transparent/);
      expect(rule).toMatch(/min-block-size:\s*48px/);
      expect(sheet).toMatch(/\.ls-header button:focus-visible[^{]*\{[^}]*outline:\s*2px solid var\(--ls-accent\)/);
    });

    it("focuses the admin link visibly", () => {
      expect(css().replace(/\s+/g, " ")).toMatch(
        /\.ls-admin-link:focus-visible \{[^}]*outline:\s*2px solid var\(--ls-accent\)[^}]*outline-offset:\s*2px/
      );
    });

    it("follows the panel's own width with a container query, not the viewport", () => {
      const sheet = css().replace(/\s+/g, " ");
      expect(sheet).toMatch(/container-type:\s*inline-size/);
      expect(sheet).toMatch(/@container \(min-width: 870px\) \{[^@]*grid-template-columns: minmax\(0, 1fr\) minmax\(0, 1\.6fr\)/);
      expect(sheet).not.toMatch(/@media \(min-width: 870px\)/);
    });

    it("renders the admin link as a 48 px icon only link named Admin", async () => {
      const fx = build();
      site(fx.hass, "s1", "Home", false);
      fx.hass.user = { id: "u", is_admin: true };
      const el = await mk(fx);
      const a = root(el).querySelector("a.ls-admin-link") as HTMLAnchorElement;
      expect(a.getAttribute("aria-label")).toBe("Admin");
      expect(a.textContent).not.toContain("Admin");
      expect([...a.children].map((c) => c.className)).toEqual(["ls-icon"]);
      expect(css().replace(/\s+/g, " ")).toMatch(/\.ls-admin-link \{[^}]*min-block-size: 48px[^}]*min-inline-size: 48px/);
    });
  });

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
      expect(link(el)!.getAttribute("aria-label")).toBe("Admin");
      select.value = select.options[0]!.value; // Cottage = e2
      select.dispatchEvent(new Event("change"));
      await settle(el);
      expect(link(el)!.getAttribute("href")).toBe("/load-shedder-admin?config_entry=e2");
    });

    it("links an admin to the admin panel without an entry before the feed knows the site", async () => {
      const fx = build();
      site(fx.hass, "s1", "Home", false);
      fx.hass.devices["s1"]!.identifiers = [["load_shedder", "e1"]];
      fx.hass.user = { id: "u", is_admin: true };
      const el = await mk(fx);
      expect(link(el)!.getAttribute("href")).toBe("/load-shedder-admin");
    });

    it("opens the admin panel without an entry from the empty tiers state before the feed arrives", async () => {
      const fx = build();
      site(fx.hass, "s1", "Home", false);
      fx.hass.user = { id: "u", is_admin: true };
      const el = await mk(fx);
      root(el)
        .querySelector("ls-tiers-card")!
        .dispatchEvent(new CustomEvent("ls-open-admin", { detail: {}, bubbles: true, composed: true }));
      expect(window.location.pathname + window.location.search).toBe("/load-shedder-admin");
    });

    it("does not open the admin panel for a non-admin", async () => {
      const fx = build();
      site(fx.hass, "s1", "Home", false);
      const el = await mk(fx);
      root(el)
        .querySelector("ls-tiers-card")!
        .dispatchEvent(new CustomEvent("ls-open-admin", { detail: {}, bubbles: true, composed: true }));
      expect(window.location.pathname).toBe("/");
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

  it("hands each site the feed site with the same entry id, not the one with the same name", async () => {
    const fx = build();
    site(fx.hass, "s1", "Home", false);
    site(fx.hass, "s2", "Home", false);
    fx.hass.devices["s1"]!.identifiers = [["load_shedder", "e1"]];
    fx.hass.devices["s2"]!.identifiers = [["load_shedder", "e2"]];
    fx.hass.devices["s2"]!.name_by_user = "Cottage";
    const el = await mk(fx);
    const payload = feed();
    payload.sites = [
      { ...payload.sites[0]!, entry_id: "e2", name: "Home" },
      { ...payload.sites[0]!, entry_id: "e1", name: "Other" },
    ];
    fx.push(payload);
    await settle(el);
    const fed = () => (root(el).querySelector("ls-tiers-card") as unknown as { feed?: { entry_id: string } }).feed;
    const select = root(el).querySelector("select") as HTMLSelectElement;
    expect([...select.options].map((o) => o.textContent!.trim())).toEqual(["Cottage", "Home"]);
    select.value = select.options[1]!.value; // "Home" = e1 although the feed calls e1 "Other"
    select.dispatchEvent(new Event("change"));
    await settle(el);
    expect(fed()?.entry_id).toBe("e1");
    select.value = select.options[0]!.value; // "Cottage" = e2
    select.dispatchEvent(new Event("change"));
    await settle(el);
    expect(fed()?.entry_id).toBe("e2");
  });

  it("survives a feed site without loads or tier arrays", async () => {
    const fx = build();
    site(fx.hass, "s1", "Home");
    const el = await mk(fx);
    fx.push({ version: "1.0.0", sites: [{ entry_id: "e1", name: "Home" }, null, 5] } as unknown as StatusPayload);
    await settle(el);
    expect(root(el).querySelector("ls-tiers-card")).not.toBeNull();
    expect(root(el).querySelector("ls-shedding-card")).not.toBeNull();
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
      expect(root(el).querySelector("ls-tiers-card")).not.toBeNull();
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
      expect(root(el).querySelector("ls-tiers-card")).not.toBeNull();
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
      expect(root(el).querySelector("ls-tiers-card")).not.toBeNull();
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

describe("normaliseSite limit mark", () => {
  it("keeps valid values", () => {
    expect(normaliseSite({ limit_mark_pct: 90, limit_missing: "battery" })).toMatchObject({ limit_mark_pct: 90, limit_missing: "battery" });
  });
  it("maps junk to null", () => {
    expect(normaliseSite({ limit_mark_pct: "90", limit_missing: "grid" })).toMatchObject({ limit_mark_pct: null, limit_missing: null });
    expect(normaliseSite({ limit_mark_pct: Number.NaN })).toMatchObject({ limit_mark_pct: null, limit_missing: null });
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
