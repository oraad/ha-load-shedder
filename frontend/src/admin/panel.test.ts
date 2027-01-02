import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "./load-shedder-admin-panel";
import { adminLoad, overview, record } from "./fixtures.test-util";
import type { AdminOverview, AdminSite, TraceEvent } from "./ws";
import type { HomeAssistant } from "../types/hass";
import { siteConfig } from "./settings/config.test-util";
import type { SiteConfig } from "./ws";
import { removeItem } from "./settings/operations";
import { setPath } from "./settings/working-copy";
import { physicalDeclarations } from "../lib/css-guard.test-util";

type Panel = HTMLElement & {
  shadowRoot: ShadowRoot;
  updateComplete: Promise<boolean>;
  hass: HomeAssistant;
  narrow: boolean;
  reload: () => void;
};

interface Sub {
  type: string;
  entryId: string;
  emit(event: unknown): void;
  unsubscribe: ReturnType<typeof vi.fn>;
  options: unknown;
}

interface Options {
  sites?: AdminSite[];
  build?: string;
  language?: string;
  isAdmin?: boolean;
  serviceError?: unknown;
  exportError?: boolean;
  subscribeFails?: number;
}

/** What the mocked configuration commands answer; tests change it between steps. */
interface ConfigMock {
  revision: string;
  getError: unknown;
  saveError: unknown;
  entryState: string;
  validateErrors: Record<string, Record<string, string>>;
  config: Partial<SiteConfig>;
  /** While set, `config/get` and the validate answer wait for it. */
  getGate: Promise<void> | undefined;
  validateGate: Promise<void> | undefined;
  validateError: unknown;
}

const SITES: AdminSite[] = [
  { entry_id: "e1", name: "Home" },
  { entry_id: "e2", name: "Zeta" },
];

function build(options: Options = {}) {
  const subs: Sub[] = [];
  const messages: Array<{ type: string; [key: string]: unknown }> = [];
  const calls: Array<[string, string, unknown, unknown]> = [];
  const listeners = new Map<string, Set<() => void>>();
  let failures = options.subscribeFails ?? 0;
  const mock: ConfigMock = {
    revision: "rev1",
    getError: undefined,
    saveError: undefined,
    entryState: "setup_retry",
    validateErrors: {},
    config: {},
    getGate: undefined,
    validateGate: undefined,
    validateError: undefined,
  };
  const hass = {
    states: {},
    entities: {},
    devices: {},
    language: options.language ?? "en",
    user: { id: "u", is_admin: options.isAdmin ?? true },
    callService: async (domain: string, service: string, data?: unknown, target?: unknown) => {
      calls.push([domain, service, data, target]);
      if (options.serviceError !== undefined) throw options.serviceError;
    },
    callWS: async (message: { type: string; entry_id?: string }) => {
      messages.push(message);
      if (message.type === "load_shedder/admin/sites") return { sites: options.sites ?? SITES };
      if (message.type === "load_shedder/version") return { version: "1.0.0", build: options.build ?? "test" };
      if (message.type === "load_shedder/admin/export") {
        if (options.exportError) throw { code: "x", message: "no export" };
        return { format: "load_shedder", version: 1, entry: { id: message.entry_id }, subentries: [] };
      }
      if (message.type === "load_shedder/admin/config/get") {
        if (mock.getGate !== undefined) await mock.getGate;
        if (mock.getError !== undefined) throw mock.getError;
        return siteConfig({ revision: mock.revision, ...mock.config });
      }
      if (message.type === "load_shedder/admin/config/validate") {
        if (mock.validateGate !== undefined) await mock.validateGate;
        if (mock.validateError !== undefined) throw mock.validateError;
        return { errors: mock.validateErrors, context: siteConfig().context };
      }
      if (message.type === "load_shedder/admin/config/save") {
        if (mock.saveError !== undefined) throw mock.saveError;
        return { saved: true, revision: "rev2" };
      }
      if (message.type === "config_entries/get_single") return { config_entry: { state: mock.entryState } };
      throw new Error(`unexpected ${message.type}`);
    },
    connection: {
      addEventListener: (event: string, fn: () => void) => {
        listeners.set(event, (listeners.get(event) ?? new Set()).add(fn));
      },
      removeEventListener: (event: string, fn: () => void) => listeners.get(event)?.delete(fn),
      subscribeMessage: async (
        cb: (event: unknown) => void,
        message: { type: string; entry_id: string },
        o: unknown
      ) => {
        messages.push(message);
        if (failures > 0) {
          failures -= 1;
          throw new Error("down");
        }
        const sub: Sub = {
          type: message.type,
          entryId: message.entry_id,
          emit: cb,
          unsubscribe: vi.fn(),
          options: o,
        };
        subs.push(sub);
        return sub.unsubscribe;
      },
    },
  } as unknown as HomeAssistant;
  const open = () => subs.filter((s) => s.unsubscribe.mock.calls.length === 0);
  return {
    hass,
    mock,
    subs,
    messages,
    calls,
    emit: (event: string) => listeners.get(event)?.forEach((fn) => fn()),
    listenerCount: () => [...listeners.values()].reduce((n, s) => n + s.size, 0),
    overviewSub: (entry = "e1") => open().find((s) => s.type.endsWith("subscribe_overview") && s.entryId === entry)!,
    traceSub: (entry = "e1") => open().find((s) => s.type.endsWith("subscribe_trace") && s.entryId === entry)!,
  };
}
type Fx = ReturnType<typeof build>;

const mounted: Panel[] = [];
async function settle(el: Panel): Promise<void> {
  for (let i = 0; i < 8; i += 1) {
    await Promise.resolve();
    await el.updateComplete;
  }
}
async function mk(fx: Fx, props: Record<string, unknown> = {}): Promise<Panel> {
  const el = document.createElement("load-shedder-admin-panel") as Panel;
  el.reload = vi.fn();
  Object.assign(el, props);
  el.hass = fx.hass;
  document.body.append(el);
  mounted.push(el);
  await settle(el);
  return el;
}
async function mkLive(fx: Fx, over: Partial<AdminOverview> = {}, props: Record<string, unknown> = {}) {
  const el = await mk(fx, props);
  fx.overviewSub().emit(overview(over));
  await settle(el);
  return el;
}
const root = (el: Panel) => el.shadowRoot;
const allBanners = (el: Panel) => [...root(el).querySelectorAll("ls-banner")] as unknown as Array<{ text: string }>;
const text = (el: Panel) =>
  root(el).textContent! +
  allBanners(el)
    .map((b) => b.text)
    .join(" ");
const button = (el: Panel, label: RegExp): HTMLButtonElement | undefined =>
  [...root(el).querySelectorAll("button")].find((b) =>
    label.test(`${b.textContent!.trim()} ${b.getAttribute("aria-label") ?? ""}`)
  );
async function press(el: Panel, label: RegExp): Promise<void> {
  const b = button(el, label);
  expect(b, `button ${label}`).toBeDefined();
  b!.focus();
  b!.click();
  await settle(el);
}
/** Pick a section in the navigation list. */
async function go(el: Panel, section: string): Promise<void> {
  const nav = root(el).querySelector("ls-admin-nav")!;
  const row = nav.shadowRoot!.querySelector<HTMLElement>(`[data-section="${section}"]`);
  expect(row, `nav row ${section}`).not.toBeNull();
  row!.click();
  await settle(el);
}
const menuEl = (el: Panel) => root(el).querySelector("ls-admin-menu") as HTMLElement & { shadowRoot: ShadowRoot };
const menuTrigger = (el: Panel) =>
  menuEl(el).shadowRoot.querySelector<HTMLButtonElement>("button[aria-haspopup=menu]")!;
const menuItem = (el: Panel, label: RegExp) =>
  [...menuEl(el).shadowRoot.querySelectorAll<HTMLElement>("[role=menuitem]")].find((i) => label.test(i.textContent!));
/** Open the ⋮ menu and choose an entry. */
async function pressMenu(el: Panel, label: RegExp): Promise<void> {
  menuTrigger(el).focus();
  menuTrigger(el).click();
  await settle(el);
  const item = menuItem(el, label);
  expect(item, `menu item ${label}`).toBeDefined();
  item!.click();
  await settle(el);
}
const confirm = (el: Panel) => root(el).querySelector("ls-admin-confirm") as unknown as HTMLElement & { open: boolean };
async function answer(el: Panel, event: "ls-confirm" | "ls-cancel"): Promise<void> {
  confirm(el).dispatchEvent(new CustomEvent(event, { bubbles: true, composed: true }));
  await settle(el);
}

beforeEach(() => {
  document.body.innerHTML = "";
  window.history.replaceState(null, "", "/");
});
afterEach(() => {
  for (const el of mounted.splice(0)) el.remove();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("site and subscriptions", () => {
  it("lists the sites, picks the first by name and subscribes to both feeds without resubscribe", async () => {
    const fx = build();
    const el = await mkLive(fx);
    expect(fx.overviewSub("e1")).toBeDefined();
    expect(fx.traceSub("e1")).toBeDefined();
    expect(fx.overviewSub("e1").options).toEqual({ resubscribe: false });
    expect(fx.subs.some((s) => s.entryId === "e2")).toBe(false);
    expect(text(el)).toContain("Home");
  });

  it("picks the site named by ?config_entry=", async () => {
    window.history.replaceState(null, "", "/load-shedder-admin?config_entry=e2");
    const fx = build();
    await mk(fx);
    expect(fx.overviewSub("e2")).toBeDefined();
    expect(fx.subs.some((s) => s.entryId === "e1")).toBe(false);
  });

  it("opens the first site and says so when ?config_entry= names a site that is not loaded", async () => {
    window.history.replaceState(null, "", "/?config_entry=zzz");
    const fx = build();
    const el = await mk(fx);
    expect(fx.overviewSub("e1")).toBeDefined();
    expect(text(el)).toContain("The requested site is not loaded");
  });

  it("shows no such banner when ?config_entry= names a loaded site or is absent", async () => {
    window.history.replaceState(null, "", "/?config_entry=e2");
    expect(text(await mk(build()))).not.toContain("not loaded");
    window.history.replaceState(null, "", "/");
    expect(text(await mk(build()))).not.toContain("not loaded");
  });

  it("does not repeat the trace after a reconnect, however the backend sends the first event", async () => {
    const fx = build();
    const el = await mkLive(fx);
    await go(el, "activity");
    const trace = root(el).querySelector("ls-admin-trace") as unknown as { records: Array<{ seq: number }> };
    fx.traceSub().emit({ records: [record({ seq: 1 }), record({ seq: 2 })] } satisfies TraceEvent);
    await settle(el);
    fx.emit("ready");
    await settle(el);
    expect(trace.records).toEqual([]);
    fx.traceSub().emit({ records: [record({ seq: 1 }), record({ seq: 2 })] } satisfies TraceEvent);
    await settle(el);
    expect(trace.records.map((r) => r.seq)).toEqual([1, 2]);
  });

  it("does not repeat the trace after a failed attempt is retried", async () => {
    vi.useFakeTimers();
    const fx = build({ subscribeFails: 1 });
    const el = await mk(fx);
    await go(el, "activity");
    const trace = root(el).querySelector("ls-admin-trace") as unknown as { records: Array<{ seq: number }> };
    const stale = fx.subs.find((s) => s.type.endsWith("subscribe_trace"))!;
    stale.emit({ records: [record({ seq: 1 }), record({ seq: 2 })] } satisfies TraceEvent);
    await settle(el);
    await vi.advanceTimersByTimeAsync(1000);
    await settle(el);
    fx.traceSub().emit({ records: [record({ seq: 1 }), record({ seq: 2 })] } satisfies TraceEvent);
    await settle(el);
    expect(trace.records.map((r) => r.seq)).toEqual([1, 2]);
  });

  it("moves rows from Today to Yesterday once the clock passes midnight", async () => {
    vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval"] });
    vi.setSystemTime(new Date(2026, 11, 19, 23, 59, 0));
    const fx = build();
    const el = await mkLive(fx);
    await go(el, "activity");
    fx.traceSub().emit({
      records: [record({ seq: 1, time: new Date(2026, 11, 19, 23, 50).toISOString() })],
      reset: true,
    } satisfies TraceEvent);
    await settle(el);
    const heading = () => root(el).querySelector("ls-admin-trace")!.shadowRoot!.querySelector(".ls-day")!.textContent;
    expect(heading()).toContain("Today");
    await vi.advanceTimersByTimeAsync(90_000);
    await settle(el);
    expect(heading()).toContain("Yesterday");
  });

  it("a site switch closes the old subscriptions and opens new ones", async () => {
    const fx = build();
    const el = await mkLive(fx);
    const oldOverview = fx.overviewSub("e1");
    const oldTrace = fx.traceSub("e1");
    const select = root(el).querySelector("select") as HTMLSelectElement;
    select.value = "e2";
    select.dispatchEvent(new Event("change"));
    await settle(el);
    expect(oldOverview.unsubscribe).toHaveBeenCalledTimes(1);
    expect(oldTrace.unsubscribe).toHaveBeenCalledTimes(1);
    expect(fx.overviewSub("e2")).toBeDefined();
    expect(fx.traceSub("e2")).toBeDefined();
  });

  it("shows no picker with a single site, and an empty state with none", async () => {
    const one = await mk(build({ sites: [SITES[0]!] }));
    expect(root(one).querySelector("select")).toBeNull();
    const none = await mk(build({ sites: [] }));
    expect(text(none)).toContain("No sites are set up");
  });

  it("closes the subscriptions and listeners on disconnect", async () => {
    const fx = build();
    const el = await mkLive(fx);
    const subs = fx.subs.slice();
    el.remove();
    for (const s of subs) expect(s.unsubscribe).toHaveBeenCalledTimes(1);
    expect(fx.listenerCount()).toBe(0);
  });

  it("closes a subscription that resolves after the panel went away", async () => {
    const fx = build();
    const el = document.createElement("load-shedder-admin-panel") as Panel;
    el.hass = fx.hass;
    document.body.append(el);
    el.remove();
    await settle(el);
    for (const s of fx.subs) expect(s.unsubscribe).toHaveBeenCalled();
  });

  it("uses only load_shedder/admin/* and load_shedder/version websocket types", async () => {
    Object.assign(URL, { createObjectURL: () => "blob:x", revokeObjectURL: () => undefined });
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => undefined);
    const fx = build();
    const el = await mkLive(fx);
    await pressMenu(el, /Export/);
    await pressMenu(el, /Release all/);
    await answer(el, "ls-confirm");
    for (const m of fx.messages) expect(m.type).toMatch(/^load_shedder\/(admin\/|version$)/);
  });

  it("shows nothing admin to a non-administrator", async () => {
    const fx = build({ isAdmin: false });
    const el = await mk(fx);
    expect(text(el)).toContain("administrators only");
    expect(fx.subs).toEqual([]);
  });
});

describe("overview and trace feeds", () => {
  it("renders the overview and the activity page", async () => {
    const fx = build();
    const el = await mkLive(fx, { overload: true, shed_level: 2, paused_until: "2026-12-20T14:30:00+00:00" });
    expect(root(el).querySelector("ls-admin-overview")).not.toBeNull();
    await go(el, "activity");
    const trace = root(el).querySelector("ls-admin-trace") as unknown as { records: unknown[] };
    expect(trace).not.toBeNull();
    expect(root(el).querySelector("ls-admin-overview")).toBeNull();
    fx.traceSub().emit({ records: [record({ seq: 1 })], reset: true } satisfies TraceEvent);
    fx.traceSub().emit({ records: [record({ seq: 2, text: "second" })] } satisfies TraceEvent);
    await settle(el);
    expect(trace.records.map((r) => (r as { seq: number }).seq)).toEqual([1, 2]);
    fx.traceSub().emit({ records: [record({ seq: 9 })], reset: true } satisfies TraceEvent);
    await settle(el);
    expect(trace.records.map((r) => (r as { seq: number }).seq)).toEqual([9]);
  });

  it("no tab row and no status chips", async () => {
    const el = await mkLive(build(), { monitor_only: true, overload: true, shed_level: 2 });
    expect(root(el).querySelector("[role=tab], [role=tablist]")).toBeNull();
    expect(root(el).querySelector(".ls-status, .ls-toolbar")).toBeNull();
    expect(text(el)).not.toContain("Shed level");
    expect(text(el)).not.toContain("Monitor only is on");
    expect(root(el).querySelector("[role=switch]")).toBeNull();
  });

  it("keeps rendering when a reload changes the overview (monitor_only flips)", async () => {
    const fx = build();
    const el = await mkLive(fx);
    const sub = fx.overviewSub();
    sub.emit(overview({ monitor_only: true }));
    await settle(el);
    expect(root(el).querySelector("ls-admin-overview")).not.toBeNull();
    sub.emit(overview({ monitor_only: false, loads: [] }));
    await settle(el);
    expect(root(el).querySelector("ls-admin-overview")).not.toBeNull();
    expect(sub.unsubscribe).not.toHaveBeenCalled();
    expect(
      allBanners(el)
        .map((b) => b.text)
        .join(" ")
    ).not.toContain("could not be drawn");
  });

  it("shows 'site removed' on a removed event", async () => {
    const fx = build();
    const el = await mkLive(fx);
    fx.overviewSub().emit({ removed: true });
    await settle(el);
    expect(text(el)).toContain("This site was removed");
    expect(root(el).querySelector("ls-admin-overview")).toBeNull();
  });

  it("shows the error text when rendering fails", async () => {
    const el = await mkLive(build());
    (el as unknown as { _content: () => never })._content = () => {
      throw new Error("boom");
    };
    (el as unknown as { requestUpdate(): void }).requestUpdate();
    await settle(el);
    expect(text(el)).toContain("load_shedder.* actions");
  });
});

describe("menu actions", () => {
  it("Release all asks first and calls the action once", async () => {
    const fx = build();
    const el = await mkLive(fx);
    await pressMenu(el, /Release all/);
    expect(confirm(el).open).toBe(true);
    expect(fx.calls).toEqual([]);
    await answer(el, "ls-confirm");
    expect(fx.calls).toEqual([["load_shedder", "release_all", { config_entry_id: "e1" }, undefined]]);
    expect(confirm(el).open).toBe(false);
  });

  it("cancelling the confirmation calls nothing and returns focus to the button", async () => {
    const fx = build();
    const el = await mkLive(fx);
    await pressMenu(el, /Release all/);
    await answer(el, "ls-cancel");
    expect(fx.calls).toEqual([]);
    expect(menuEl(el).shadowRoot.activeElement).toBe(menuTrigger(el));
  });

  it("returns focus to the button after a confirmation too", async () => {
    const el = await mkLive(build());
    await pressMenu(el, /Release all/);
    await answer(el, "ls-confirm");
    expect(menuEl(el).shadowRoot.activeElement).toBe(menuTrigger(el));
  });

  it("disables Release all in the menu when no load is shed", async () => {
    const fx = build();
    const el = await mkLive(fx, {
      loads: [adminLoad({ state: "on" }), adminLoad({ id: "l3", state: "locked_out" })],
    });
    menuTrigger(el).click();
    await settle(el);
    expect(menuItem(el, /Release all/)!.getAttribute("aria-disabled")).toBe("true");
    menuItem(el, /Release all/)!.click();
    await settle(el);
    expect(confirm(el).open).toBe(false);
  });

  it("shows Cancel release instead of Release all while a release is active", async () => {
    const fx = build();
    const el = await mkLive(fx, { release_active: true });
    menuTrigger(el).click();
    await settle(el);
    expect(menuItem(el, /Release all/)).toBeUndefined();
    menuItem(el, /Cancel release/)!.click();
    await settle(el);
    expect(fx.calls).toEqual([["load_shedder", "cancel_release", { config_entry_id: "e1" }, undefined]]);
  });

  it("hides Cancel release while no release is active", async () => {
    const el = await mkLive(build());
    menuTrigger(el).click();
    await settle(el);
    expect(menuItem(el, /Cancel release/)).toBeUndefined();
  });

  // The toolbar button is gone; Task 5 wires "Turn off" and the Shedding card to this path. Until then it has no
  // button, so the confirmation is asked for the way those buttons will.
  it("the monitor-only confirmation still calls the action with the new value", async () => {
    const fx = build();
    const el = await mkLive(fx);
    const ask = (enabled: boolean) =>
      (el as unknown as { _ask(p: unknown, e: unknown): void })._ask(
        { kind: "monitor_only", enabled },
        { currentTarget: document.body }
      );
    ask(true);
    await settle(el);
    expect(confirm(el).open).toBe(true);
    expect(fx.calls).toEqual([]);
    await answer(el, "ls-confirm");
    expect(fx.calls).toEqual([
      ["load_shedder", "set_monitor_only", { config_entry_id: "e1", enabled: true }, undefined],
    ]);
    // The entry reloads: the same subscription goes on and the panel does not tear down.
    fx.overviewSub().emit(overview({ monitor_only: true }));
    await settle(el);
    expect(fx.subs.filter((s) => s.unsubscribe.mock.calls.length > 0)).toEqual([]);
    ask(false);
    await settle(el);
    await answer(el, "ls-confirm");
    expect(fx.calls[1]).toEqual([
      "load_shedder",
      "set_monitor_only",
      { config_entry_id: "e1", enabled: false },
      undefined,
    ]);
  });

  it("clear actions of the overview call the services with an entity target", async () => {
    const fx = build();
    const el = await mkLive(fx);
    const ov = root(el).querySelector("ls-admin-overview")!;
    const fire = (action: string) =>
      ov.dispatchEvent(
        new CustomEvent("ls-admin-action", { detail: { action, entityId: "sensor.x" }, bubbles: true, composed: true })
      );
    fire("clear_lockout");
    fire("clear_failed_start");
    fire("generator_start");
    fire("generator_stop");
    await settle(el);
    expect(fx.calls).toEqual([
      ["load_shedder", "clear_lockout", {}, { entity_id: "sensor.x" }],
      ["load_shedder", "clear_failed_start", {}, { entity_id: "sensor.x" }],
      ["load_shedder", "generator_start", {}, { entity_id: "sensor.x" }],
      ["load_shedder", "generator_stop", {}, { entity_id: "sensor.x" }],
    ]);
  });

  it("select_override calls select.select_option on the entity", async () => {
    const fx = build();
    const el = await mkLive(fx);
    const ov = root(el).querySelector("ls-admin-overview")!;
    const done = vi.fn();
    ov.dispatchEvent(
      new CustomEvent("ls-admin-action", {
        detail: { action: "select_override", entityId: "select.x", option: "keep_on_60", done },
        bubbles: true,
        composed: true,
      })
    );
    await settle(el);
    expect(fx.calls).toEqual([["select", "select_option", { option: "keep_on_60" }, { entity_id: "select.x" }]]);
    expect(done).toHaveBeenCalledTimes(1);
  });

  it("settings actions reach the panel", async () => {
    const fx = build();
    const el = await mkLive(fx);
    await go(el, "loads");
    const page = root(el).querySelector("ls-admin-settings")!;
    page.dispatchEvent(
      new CustomEvent("ls-admin-action", {
        detail: { action: "clear_lockout", entityId: "sensor.x" },
        bubbles: true,
        composed: true,
      })
    );
    await settle(el);
    expect(fx.calls).toEqual([["load_shedder", "clear_lockout", {}, { entity_id: "sensor.x" }]]);
  });

  it("a refused select_override shows the banner and still calls done", async () => {
    const fx = build({ serviceError: { code: "x", message: "denied here" } });
    const el = await mkLive(fx);
    const ov = root(el).querySelector("ls-admin-overview")!;
    const done = vi.fn();
    ov.dispatchEvent(
      new CustomEvent("ls-admin-action", {
        detail: { action: "select_override", entityId: "select.x", option: "keep_off", done },
        bubbles: true,
        composed: true,
      })
    );
    await settle(el);
    expect(text(el)).toContain("denied here");
    expect(done).toHaveBeenCalledTimes(1);
  });

  it("shows a service rejection as a banner and never throws", async () => {
    const fx = build({ serviceError: { code: "x", message: "denied here" } });
    const el = await mkLive(fx);
    await pressMenu(el, /Release all/);
    await answer(el, "ls-confirm");
    expect(text(el)).toContain("denied here");
  });

  it("clears the error banner after a later success", async () => {
    const fx = build({ serviceError: { code: "x", message: "denied here" } });
    const el = await mkLive(fx);
    await pressMenu(el, /Release all/);
    await answer(el, "ls-confirm");
    expect(text(el)).toContain("denied here");
    fx.hass.callService = async () => undefined;
    await pressMenu(el, /Release all/);
    await answer(el, "ls-confirm");
    expect(text(el)).not.toContain("denied here");
  });

  it("shows a generic error text for a rejection without a message", async () => {
    const fx = build({ serviceError: {} });
    const el = await mkLive(fx);
    await pressMenu(el, /Release all/);
    await answer(el, "ls-confirm");
    expect(text(el)).toContain("The action failed");
  });
});

describe("export", () => {
  function stubDownload() {
    const blobs: Blob[] = [];
    const created = vi.fn((blob: Blob) => {
      blobs.push(blob);
      return "blob:x";
    });
    const revoked = vi.fn();
    Object.assign(URL, { createObjectURL: created, revokeObjectURL: revoked });
    const names: string[] = [];
    const attached: boolean[] = [];
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      names.push(this.download);
      attached.push(this.isConnected);
    });
    return { blobs, names, revoked, attached };
  }

  it("downloads load-shedder-<slug>-<date>.json with the exported JSON", async () => {
    vi.useFakeTimers({ toFake: ["Date", "setTimeout"] });
    vi.setSystemTime(new Date(2026, 11, 5, 23, 59));
    const dl = stubDownload();
    const fx = build({ sites: [{ entry_id: "e1", name: "  My Home #1! " }] });
    const el = await mkLive(fx, { entry_id: "e1", name: "My Home #1!" });
    await pressMenu(el, /Export/);
    await settle(el);
    expect(dl.names).toEqual(["load-shedder-my-home-1-2026-12-05.json"]);
    expect(dl.attached).toEqual([true]);
    expect(document.querySelectorAll("a[download]")).toHaveLength(0);
    expect(JSON.parse(await dl.blobs[0]!.text())).toMatchObject({ format: "load_shedder", entry: { id: "e1" } });
    expect(dl.revoked).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1000);
    expect(dl.revoked).toHaveBeenCalledWith("blob:x");
    expect(fx.messages.some((m) => m.type === "load_shedder/admin/export" && m.entry_id === "e1")).toBe(true);
  });

  it("falls back to 'site' for a name without latin letters", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(2026, 0, 2, 12));
    const dl = stubDownload();
    const fx = build({ sites: [{ entry_id: "e1", name: "منزل" }] });
    const el = await mkLive(fx, { name: "منزل" });
    await pressMenu(el, /Export|تصدير/);
    await settle(el);
    expect(dl.names).toEqual(["load-shedder-site-2026-01-02.json"]);
  });

  it("shows a banner when the export fails", async () => {
    stubDownload();
    const fx = build({ exportError: true });
    const el = await mkLive(fx);
    await pressMenu(el, /Export/);
    await settle(el);
    expect(text(el)).toContain("The export failed: no export");
  });
});

describe("banners and connection", () => {
  it("shows the reload banner on a build mismatch and reloads", async () => {
    const fx = build({ build: "other" });
    const el = await mkLive(fx);
    expect(text(el)).toContain("Reload this page");
    const banner = root(el).querySelector("ls-banner[kind=warning]")!;
    banner.dispatchEvent(new CustomEvent("ls-banner-action", { bubbles: true, composed: true }));
    expect(el.reload).toHaveBeenCalledTimes(1);
  });

  it("shows no reload banner when the build matches", async () => {
    const el = await mkLive(build({ build: "test" }));
    expect(text(el)).not.toContain("Reload this page");
  });

  it("survives a failing version read", async () => {
    const fx = build();
    const original = fx.hass.callWS.bind(fx.hass);
    fx.hass.callWS = (async (m: { type: string }) => {
      if (m.type === "load_shedder/version") throw new Error("nope");
      return original(m);
    }) as HomeAssistant["callWS"];
    const el = await mkLive(fx);
    expect(text(el)).not.toContain("Reload this page");
  });

  it("shows connection lost on disconnect and resubscribes on ready", async () => {
    const fx = build();
    const el = await mkLive(fx);
    const first = fx.overviewSub();
    fx.emit("disconnected");
    await settle(el);
    expect(text(el)).toContain("Connection lost");
    fx.emit("ready");
    await settle(el);
    expect(first.unsubscribe).toHaveBeenCalled();
    const second = fx.overviewSub();
    expect(second).not.toBe(first);
    second.emit(overview());
    await settle(el);
    expect(text(el)).not.toContain("Connection lost");
  });

  it("retries a failed subscribe with backoff", async () => {
    vi.useFakeTimers();
    const fx = build({ subscribeFails: 1 });
    const el = document.createElement("load-shedder-admin-panel") as Panel;
    el.hass = fx.hass;
    document.body.append(el);
    mounted.push(el);
    for (let i = 0; i < 8; i += 1) {
      await Promise.resolve();
      await el.updateComplete;
    }
    expect(text(el)).toContain("Connection lost");
    expect(fx.subs.filter((s) => s.unsubscribe.mock.calls.length === 0)).toEqual([]);
    await vi.advanceTimersByTimeAsync(1000);
    for (let i = 0; i < 8; i += 1) {
      await Promise.resolve();
      await el.updateComplete;
    }
    expect(fx.overviewSub()).toBeDefined();
    expect(fx.traceSub()).toBeDefined();
    expect(text(el)).not.toContain("Connection lost");
  });
});

describe("sections and the address", () => {
  const nav = (el: Panel) =>
    root(el).querySelector("ls-admin-nav") as HTMLElement & { variant: string; current: string | undefined };

  it("wide opens on Overview with the side list", async () => {
    const push = vi.spyOn(window.history, "pushState");
    const replace = vi.spyOn(window.history, "replaceState");
    const el = await mkLive(build());
    expect(nav(el).variant).toBe("side");
    expect(nav(el).current).toBe("overview");
    expect(root(el).querySelector("ls-admin-overview")).not.toBeNull();
    expect(text(el)).toContain("Load Shedder · Home");
    expect(push).not.toHaveBeenCalled();
    expect(replace).not.toHaveBeenCalled();
  });

  it("narrow without a section opens on the list", async () => {
    const el = await mkLive(build(), {}, { narrow: true });
    expect(nav(el).variant).toBe("list");
    expect(nav(el).current).toBeUndefined();
    expect(root(el).querySelector("ls-admin-overview")).toBeNull();
    expect(root(el).querySelector("ls-admin-settings")).toBeNull();
    expect(button(el, /Menu/)).toBeDefined();
    expect(menuEl(el)).not.toBeNull();
  });

  it("narrow on a section shows the back bar, and back goes to the list route", async () => {
    window.history.replaceState(null, "", "/?config_entry=e1&section=activity");
    const el = await mkLive(build(), {}, { narrow: true });
    expect(root(el).querySelector("ls-admin-trace")).not.toBeNull();
    expect(root(el).querySelector("ls-admin-nav")).toBeNull();
    expect(button(el, /Menu/)).toBeUndefined();
    const back = button(el, /Back/)!;
    expect(back.closest(".ls-header")!.textContent).toContain("Activity");
    await press(el, /Back/);
    expect(location.search).toBe("?config_entry=e1");
    expect(nav(el).variant).toBe("list");
  });

  it("the Activity page has its heading and intro", async () => {
    window.history.replaceState(null, "", "/?config_entry=e1&section=activity");
    const el = await mkLive(build());
    expect(root(el).querySelector(".ls-page-title")!.textContent).toBe("Activity");
    expect(root(el).querySelector(".ls-page-intro")!.textContent).toBe("What Load Shedder did, and why. Newest first.");
  });

  it("picking a section pushes ?section=", async () => {
    window.history.replaceState(null, "", "/?config_entry=e1");
    const push = vi.spyOn(window.history, "pushState");
    const el = await mkLive(build());
    await go(el, "loads");
    expect(push).toHaveBeenCalledTimes(1);
    expect(location.search).toBe("?config_entry=e1&section=loads");
    expect(nav(el).current).toBe("loads");
    expect(root(el).querySelector("ls-admin-overview")).toBeNull();
    expect(root(el).querySelector("ls-admin-settings")).not.toBeNull();
  });

  it("popstate restores the section", async () => {
    const el = await mkLive(build());
    await go(el, "activity");
    expect(root(el).querySelector("ls-admin-trace")).not.toBeNull();
    window.history.replaceState(null, "", "/");
    window.dispatchEvent(new PopStateEvent("popstate"));
    await settle(el);
    expect(nav(el).current).toBe("overview");
    expect(root(el).querySelector("ls-admin-overview")).not.toBeNull();
    window.history.replaceState(null, "", "/?section=tiers");
    window.dispatchEvent(new PopStateEvent("popstate"));
    await settle(el);
    expect(nav(el).current).toBe("tiers");
  });

  it("route falls back when the item is gone", async () => {
    window.history.replaceState(null, "", "/?config_entry=e1&section=loads&item=l1");
    const replace = vi.spyOn(window.history, "replaceState");
    const el = await mkLive(build());
    expect(location.search).toBe("?config_entry=e1&section=loads&item=l1");
    expect(replace).not.toHaveBeenCalled();
    {
      window.history.replaceState(null, "", "/?config_entry=e1&section=loads&item=gone");
      replace.mockClear();
      window.dispatchEvent(new PopStateEvent("popstate"));
      await settle(el);
      expect(replace).toHaveBeenCalledTimes(1);
      expect(location.search).toBe("?config_entry=e1&section=loads");
      expect(nav(el).current).toBe("loads");
      expect(root(el).querySelector("ls-admin-settings")).not.toBeNull();
    }
  });

  it("a gone item in the initial address is dropped once the site config arrives", async () => {
    window.history.replaceState(null, "", "/?config_entry=e1&section=loads&item=gone");
    const replace = vi.spyOn(window.history, "replaceState");
    const fx = build();
    const el = await mk(fx);
    await settle(el);
    expect(replace).toHaveBeenCalledTimes(1);
    expect(location.search).toBe("?config_entry=e1&section=loads");
    expect(nav(el).current).toBe("loads");
  });

  it("a site switch clears the item", async () => {
    window.history.replaceState(null, "", "/?config_entry=e1&section=loads&item=l1");
    const el = await mkLive(build());
    expect(location.search).toContain("item=l1");
    const select = root(el).querySelector("select") as HTMLSelectElement;
    select.value = "e2";
    select.dispatchEvent(new Event("change", { bubbles: true }));
    await settle(el);
    expect(location.search).toBe("?config_entry=e2&section=loads");
  });

  it("an unknown section is dropped from the address", async () => {
    window.history.replaceState(null, "", "/?config_entry=e1&section=bogus");
    const el = await mkLive(build());
    expect(location.search).toBe("?config_entry=e1");
    expect(nav(el).current).toBe("overview");
  });

  it("moving between sections never asks", async () => {
    const el = await mkLive(build());
    await go(el, "options");
    const node = root(el).querySelector("ls-admin-settings") as unknown as HTMLElement & {
      draft: { working: { options: Record<string, unknown> } };
    };
    node.dispatchEvent(
      new CustomEvent("ls-draft-change", {
        detail: {
          draft: {
            ...node.draft,
            working: { ...node.draft.working, options: setPath(node.draft.working.options, "margin_w", 300) },
          },
        },
        bubbles: true,
        composed: true,
      })
    );
    await settle(el);
    await go(el, "overview");
    expect(confirm(el).open).toBe(false);
    expect(root(el).querySelector("ls-admin-change-bar")).not.toBeNull();
  });
});

describe("layout and language", () => {
  it("shows the menu button when narrow and fires hass-toggle-menu", async () => {
    const fx = build();
    const el = await mkLive(fx, {}, { narrow: true });
    const toggled = vi.fn();
    el.addEventListener("hass-toggle-menu", toggled);
    await press(el, /Menu/);
    expect(toggled).toHaveBeenCalledTimes(1);
  });

  it("hides the menu button when not narrow", async () => {
    const el = await mkLive(build());
    expect(button(el, /Menu/)).toBeUndefined();
  });

  it("sets dir=rtl for Arabic", async () => {
    const el = await mkLive(build({ language: "ar" }));
    expect(el.getAttribute("dir")).toBe("rtl");
    const ltr = await mkLive(build({ language: "fr" }));
    expect(ltr.getAttribute("dir")).toBe("ltr");
  });
});

describe("settings", () => {
  const settings = (el: Panel) =>
    root(el).querySelector("ls-admin-settings") as unknown as HTMLElement & {
      draft: { working: { options: Record<string, unknown> } };
      resetKey: unknown;
    };
  const bar = (el: Panel) => root(el).querySelector("ls-admin-change-bar") as HTMLElement | null;
  const barText = (el: Panel) => bar(el)?.shadowRoot?.textContent ?? "";
  /** The change bar keeps its buttons in its own shadow root. */
  async function pressBar(el: Panel, label: RegExp): Promise<void> {
    const b = [...bar(el)!.shadowRoot!.querySelectorAll("button")].find((x) => label.test(x.textContent!.trim()));
    expect(b, `bar button ${label}`).toBeDefined();
    b!.click();
    await settle(el);
  }
  async function openSettings(fx: Fx): Promise<Panel> {
    const el = await mkLive(fx);
    await go(el, "options");
    await settle(el);
    return el;
  }
  /** Edit like the Settings element does: fire `ls-draft-change` with the draft changed. */
  async function edit(el: Panel, value = 300): Promise<void> {
    const node = settings(el);
    const draft = node.draft as unknown as { working: { options: Record<string, unknown> } };
    const next = {
      ...draft,
      working: { ...draft.working, options: setPath(draft.working.options, "margin_w", value) },
    };
    node.dispatchEvent(new CustomEvent("ls-draft-change", { detail: { draft: next }, bubbles: true, composed: true }));
    await settle(el);
  }

  it("the controller opens with the site, not with a section", async () => {
    const fx = build();
    const el = await mkLive(fx);
    expect(root(el).querySelector("ls-admin-overview")).not.toBeNull();
    expect(settings(el)).toBeNull();
    expect(fx.messages.filter((m) => m.type.endsWith("config/get"))).toHaveLength(1);
    await go(el, "loads");
    expect(fx.messages.filter((m) => m.type.endsWith("config/get"))).toHaveLength(1);
  });

  it("Show goes to the section of the first problem and focuses its row", async () => {
    const fx = build();
    fx.mock.validateErrors = { l2: { name: "name_required" } };
    const el = await openSettings(fx);
    await edit(el);
    await pressBar(el, /^Show/);
    await settle(el);
    expect(location.search).toContain("section=loads");
    const node = settings(el) as unknown as HTMLElement & { shadowRoot: ShadowRoot };
    expect(node.shadowRoot.querySelector('[data-row="l2"] ls-admin-item-editor')).not.toBeNull();
    expect(root(el).querySelector("ls-admin-item-header")?.getAttribute("data-item")).toBe("l2");
  });

  describe("Overview cards", () => {
    const overviewEl = (el: Panel) =>
      root(el).querySelector("ls-admin-overview") as unknown as HTMLElement & { shadowRoot: ShadowRoot };
    const inCard = (el: Panel, tag: string, label: string) => {
      const card = overviewEl(el).shadowRoot.querySelector(tag) as HTMLElement & { shadowRoot: ShadowRoot };
      return [...card.shadowRoot.querySelectorAll<HTMLElement & { label: string }>("ls-button")].find(
        (b) => b.label === label
      );
    };

    it("Fix goes to the section of the item and opens its row", async () => {
      const fx = build();
      fx.mock.validateErrors = { l2: { name: "name_required" } };
      const el = await mkLive(fx);
      await settle(el);
      inCard(el, "ls-admin-setup-card", "Fix")!.click();
      await settle(el);
      expect(location.search).toContain("section=loads");
      const node = settings(el) as unknown as HTMLElement & { shadowRoot: ShadowRoot };
      expect(node.shadowRoot.querySelector('[data-row="l2"] ls-admin-item-editor')).not.toBeNull();
    });

    it("Start goes to the section of the next step", async () => {
      const fx = build();
      fx.mock.config = { tiers: {} };
      const el = await mkLive(fx);
      await settle(el);
      inCard(el, "ls-admin-setup-card", "Start")!.click();
      await settle(el);
      expect(location.search).toContain("section=tiers");
    });

    it("no checklist before the site config is loaded", async () => {
      const fx = build();
      fx.mock.getError = { code: "x", message: "down" };
      const el = await mkLive(fx);
      expect(overviewEl(el).shadowRoot.querySelector("ls-admin-setup-card")).toBeNull();
      expect(overviewEl(el).shadowRoot.querySelector("ls-admin-power-card")).not.toBeNull();
    });

    it("the monitor-only switch asks before calling the action", async () => {
      const fx = build();
      const el = await mkLive(fx, { monitor_only: true });
      await settle(el);
      const card = overviewEl(el).shadowRoot.querySelector("ls-admin-shedding-card") as HTMLElement & {
        shadowRoot: ShadowRoot;
      };
      card.shadowRoot
        .querySelector("ls-switch")!
        .dispatchEvent(
          new CustomEvent("ls-switch-change", { detail: { checked: false }, bubbles: true, composed: true })
        );
      await settle(el);
      expect(confirm(el).open).toBe(true);
      expect(fx.calls).toEqual([]);
      await answer(el, "ls-confirm");
      expect(fx.calls).toEqual([
        ["load_shedder", "set_monitor_only", { config_entry_id: "e1", enabled: false }, undefined],
      ]);
    });

    it("Release all in the card asks first, then calls the action", async () => {
      const fx = build();
      const el = await mkLive(fx, { loads: [adminLoad({ state: "shed" })] });
      inCard(el, "ls-admin-shedding-card", "Release all")!.click();
      await settle(el);
      expect(confirm(el).open).toBe(true);
      await answer(el, "ls-confirm");
      expect(fx.calls).toEqual([["load_shedder", "release_all", { config_entry_id: "e1" }, undefined]]);
    });

    it("focus returns to the card's control after confirm and after cancel", async () => {
      const fx = build();
      const el = await mkLive(fx, { loads: [adminLoad({ state: "shed" })] });
      const card = overviewEl(el).shadowRoot.querySelector("ls-admin-shedding-card") as HTMLElement & {
        shadowRoot: ShadowRoot;
      };
      const release = card.shadowRoot.querySelector("ls-button") as HTMLElement & { shadowRoot: ShadowRoot };
      for (const reply of ["ls-confirm", "ls-cancel"] as const) {
        release.click();
        await settle(el);
        await answer(el, reply);
        await settle(el);
        expect(release.shadowRoot.activeElement?.tagName).toBe("BUTTON");
      }
      const sw = card.shadowRoot.querySelector("ls-switch") as HTMLElement & { shadowRoot: ShadowRoot };
      sw.dispatchEvent(
        new CustomEvent("ls-switch-change", { detail: { checked: true }, bubbles: true, composed: true })
      );
      await settle(el);
      await answer(el, "ls-cancel");
      await settle(el);
      expect(sw.shadowRoot.activeElement?.tagName).toBe("BUTTON");
    });

    it("focus moves to the row's own control when the control that was used disappears", async () => {
      const fx = build();
      const locked = adminLoad({ id: "l1", state: "locked_out", entity_id: "sensor.x" });
      const el = await mkLive(fx, { loads: [locked] });
      const tiers = overviewEl(el).shadowRoot.querySelector("ls-admin-tiers-card") as HTMLElement & {
        shadowRoot: ShadowRoot;
      };
      const clear = tiers.shadowRoot.querySelector("ls-button") as HTMLElement;
      clear.focus();
      clear.click();
      await settle(el);
      fx.overviewSub().emit(overview({ loads: [adminLoad({ id: "l1", state: "on", entity_id: "sensor.x" })] }));
      await settle(el);
      const why = tiers.shadowRoot.querySelector('[data-load="l1"] button.why') as HTMLElement;
      expect(tiers.shadowRoot.querySelector("ls-button")).toBeNull();
      expect(tiers.shadowRoot.activeElement).toBe(why);
    });

    it("a generator button that disappears hands focus to its row", async () => {
      const fx = build();
      const gens = (state: string) => [{ id: "s1", name: "Generator", state, entity_id: "sensor.g" }];
      const el = await mkLive(fx, { generators: gens("running") });
      const sources = overviewEl(el).shadowRoot.querySelector("ls-admin-sources-card") as HTMLElement & {
        shadowRoot: ShadowRoot;
      };
      const stop = sources.shadowRoot.querySelector("ls-button") as HTMLElement;
      stop.focus();
      stop.click();
      await settle(el);
      fx.overviewSub().emit(overview({ generators: gens("cooldown") }));
      await settle(el);
      expect(sources.shadowRoot.querySelector("ls-button")).toBeNull();
      expect(sources.shadowRoot.activeElement).toBe(sources.shadowRoot.querySelector('[data-source="s1"] button.open'));
    });

    it("Cancel release in the card calls the action at once", async () => {
      const fx = build();
      const el = await mkLive(fx, { release_active: true });
      inCard(el, "ls-admin-shedding-card", "Cancel release")!.click();
      await settle(el);
      expect(fx.calls).toEqual([["load_shedder", "cancel_release", { config_entry_id: "e1" }, undefined]]);
    });

    it("the phone list shows the status card", async () => {
      const el = await mkLive(build(), { monitor_only: true }, { narrow: true });
      const card = root(el).querySelector("ls-admin-status-card") as HTMLElement & { shadowRoot: ShadowRoot };
      expect(card).not.toBeNull();
      expect(card.shadowRoot.textContent).toContain("monitor only");
    });
  });

  it("the change bar shows on Overview and Activity while there are changes", async () => {
    const el = await openSettings(build());
    await edit(el);
    await go(el, "overview");
    expect(bar(el)).not.toBeNull();
    await go(el, "activity");
    expect(bar(el)).not.toBeNull();
    expect(barText(el)).toContain("1 change");
  });

  it("badges: problem count on Sources, Set up on Tiers and Loads, none before the site config loads", async () => {
    const badges = (el: Panel) => {
      const n = root(el).querySelector("ls-admin-nav") as unknown as HTMLElement & {
        shadowRoot: ShadowRoot;
        badges: Record<string, { tone: string; label: string; accessible?: string }>;
      };
      return n.badges;
    };
    const failing = build();
    failing.mock.getError = { code: "unknown_error", message: "boom" };
    expect(badges(await mkLive(failing))).toEqual({});
    const fx = build();
    fx.mock.validateErrors = { grid: { cap: "x" } };
    fx.mock.config = { tiers: {}, loads: {} };
    const el = await mkLive(fx);
    expect(badges(el)).toEqual({
      sources: { tone: "error", label: "1", accessible: "1 problem" },
      tiers: { tone: "warning", label: "Set up" },
      loads: { tone: "warning", label: "Set up" },
    });
    const pill = root(el)
      .querySelector("ls-admin-nav")!
      .shadowRoot!.querySelector("[data-section=sources] ls-status-pill");
    expect(pill).not.toBeNull();
  });

  it("an item in the address opens its row", async () => {
    window.history.replaceState(null, "", "/?config_entry=e1&section=loads&item=l2");
    const el = await mkLive(build());
    await settle(el);
    const node = settings(el) as unknown as HTMLElement & { shadowRoot: ShadowRoot };
    expect(node.shadowRoot.querySelector('[data-row="l2"] ls-admin-item-editor')).not.toBeNull();
  });

  it("an item of another section corrects the address to that section", async () => {
    window.history.replaceState(null, "", "/?config_entry=e1&section=tiers&item=l2");
    const el = await mkLive(build());
    await settle(el);
    expect(location.search).toBe("?config_entry=e1&section=loads&item=l2");
    const node = settings(el) as unknown as HTMLElement & { shadowRoot: ShadowRoot };
    expect(node.shadowRoot.querySelector('[data-row="l2"] ls-admin-item-editor')).not.toBeNull();
  });

  it("an item on Overview moves to its own section and opens there", async () => {
    window.history.replaceState(null, "", "/?config_entry=e1&section=overview&item=l1");
    const el = await mkLive(build());
    await settle(el);
    expect(location.search).toBe("?config_entry=e1&section=loads&item=l1");
    const node = settings(el) as unknown as HTMLElement & { shadowRoot: ShadowRoot };
    expect(node.shadowRoot.querySelector('[data-row="l1"] ls-admin-item-editor')).not.toBeNull();
  });

  it("section pages show a heading and one line under it", async () => {
    const el = await mkLive(build());
    await go(el, "tiers");
    expect(root(el).querySelector("h2.ls-page-title")?.textContent).toBe("Tiers");
    expect(text(el)).toContain("Groups of devices that are switched off together, in order.");
    await go(el, "options");
    expect(text(el)).toContain("Settings for the whole site.");
  });

  it("opens the Settings tab with no change bar while clean", async () => {
    const fx = build();
    const el = await openSettings(fx);
    expect(settings(el)).not.toBeNull();
    expect(bar(el)).toBeNull();
    expect(fx.messages.filter((m) => m.type.endsWith("config/get"))).toHaveLength(1);
  });

  it("tab switch keeps the working copy", async () => {
    const fx = build();
    const el = await openSettings(fx);
    await edit(el);
    expect(barText(el)).toContain("1 change");
    await go(el, "overview");
    expect(confirm(el).open).toBe(false);
    await go(el, "options");
    expect(settings(el).draft.working.options["margin_w"]).toBe(300);
    expect(barText(el)).toContain("1 change");
    expect(fx.messages.filter((m) => m.type.endsWith("config/get"))).toHaveLength(1);
  });

  it("passes the generation as resetKey and makes the body inert only while busy", async () => {
    const fx = build();
    const el = await openSettings(fx);
    const key = settings(el).resetKey;
    expect(typeof key).toBe("number");
    await edit(el);
    expect(settings(el).resetKey).toBe(key);
    expect(settings(el).hasAttribute("inert")).toBe(false);
  });

  it("switching site with changes still asks", async () => {
    const fx = build();
    const el = await openSettings(fx);
    await edit(el);
    const select = root(el).querySelector("select") as HTMLSelectElement;
    select.value = "e2";
    select.dispatchEvent(new Event("change", { bubbles: true }));
    await settle(el);
    expect(confirm(el).open).toBe(true);
    expect(select.value).toBe("e1");
    await answer(el, "ls-cancel");
    expect(fx.subs.some((s) => s.entryId === "e2")).toBe(false);
    expect(sessionStorage.getItem("load_shedder.admin.draft.e1")).not.toBeNull();
    select.value = "e2";
    select.dispatchEvent(new Event("change", { bubbles: true }));
    await settle(el);
    await answer(el, "ls-confirm");
    expect(fx.overviewSub("e2")).toBeDefined();
    expect(sessionStorage.getItem("load_shedder.admin.draft.e1")).toBeNull();
  });

  it("site switch while clean does not ask", async () => {
    const fx = build();
    const el = await openSettings(fx);
    const select = root(el).querySelector("select") as HTMLSelectElement;
    select.value = "e2";
    select.dispatchEvent(new Event("change", { bubbles: true }));
    await settle(el);
    expect(confirm(el).open).toBe(false);
    expect(fx.overviewSub("e2")).toBeDefined();
    expect(fx.messages.some((m) => m.type.endsWith("config/get") && m.entry_id === "e2")).toBe(true);
  });

  it("Discard asks, then drops the edits", async () => {
    const el = await openSettings(build());
    await edit(el);
    await pressBar(el, /^Discard/);
    expect(confirm(el).open).toBe(true);
    await answer(el, "ls-confirm");
    expect(bar(el)).toBeNull();
    expect(settings(el).draft.working.options["margin_w"]).toBe(100);
  });

  it("beforeunload only while dirty", async () => {
    const el = await openSettings(build());
    const fire = () => {
      const event = new Event("beforeunload", { cancelable: true });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    };
    expect(fire()).toBe(false);
    await edit(el);
    expect(fire()).toBe(true);
    await pressBar(el, /^Discard/);
    await answer(el, "ls-confirm");
    expect(fire()).toBe(false);
    await edit(el);
    el.remove();
    expect(fire()).toBe(false);
  });

  it("leaving asks while dirty, then navigates", async () => {
    const el = await openSettings(build());
    const located = vi.fn();
    const push = vi.spyOn(window.history, "pushState").mockImplementation(() => undefined);
    window.addEventListener("location-changed", located);
    await edit(el);
    (el as unknown as { _leave(href: string): void })._leave("/config/x");
    await settle(el);
    expect(confirm(el).open).toBe(true);
    expect(confirm(el).getAttribute("body") ?? (confirm(el) as unknown as { body: string }).body).toContain(
      "stay in this browser tab"
    );
    expect(located).not.toHaveBeenCalled();
    await answer(el, "ls-confirm");
    expect(push).toHaveBeenCalledWith(null, "", "/config/x");
    expect(located).toHaveBeenCalledTimes(1);
    window.removeEventListener("location-changed", located);
  });

  it("save with removal confirms and lists the names", async () => {
    const fx = build();
    const el = await openSettings(fx);
    const node = settings(el) as unknown as { draft: Parameters<typeof removeItem>[0] };
    const next = removeItem(node.draft, "l1");
    settings(el).dispatchEvent(
      new CustomEvent("ls-draft-change", { detail: { draft: next }, bubbles: true, composed: true })
    );
    await settle(el);
    await pressBar(el, /^Save/);
    expect(confirm(el).open).toBe(true);
    expect((confirm(el) as unknown as { body: string }).body).toContain("Boiler");
    expect(fx.messages.some((m) => m.type.endsWith("config/save"))).toBe(false);
    await answer(el, "ls-confirm");
    expect(fx.messages.some((m) => m.type.endsWith("config/save"))).toBe(true);
  });

  it("Save without removal saves at once", async () => {
    const fx = build();
    const el = await openSettings(fx);
    await edit(el);
    await pressBar(el, /^Save/);
    expect(confirm(el).open).toBe(false);
    expect(fx.messages.filter((m) => m.type.endsWith("config/save"))).toHaveLength(1);
  });

  it("disables Save while a validate answer says there are problems and shows the count", async () => {
    const fx = build();
    fx.mock.validateErrors = { options: { margin_w: "too_low" } };
    vi.useFakeTimers();
    const el = await openSettings(fx);
    await edit(el);
    await vi.advanceTimersByTimeAsync(600);
    await settle(el);
    expect(barText(el)).toContain("1 problem");
    expect(
      [...bar(el)!.shadowRoot!.querySelectorAll("button")].find((b) => /^Save/.test(b.textContent!.trim()))!.disabled
    ).toBe(true);
  });

  it("banner when the site does not come back", async () => {
    vi.useFakeTimers();
    const fx = build();
    const el = await openSettings(fx);
    await edit(el);
    fx.mock.getError = { code: "not_found", message: "gone" };
    await pressBar(el, /^Save/);
    await vi.advanceTimersByTimeAsync(11_000);
    await settle(el);
    const banner = allBanners(el).find((b) => b.text.includes("has not come back"));
    expect(banner?.text).toContain("Waiting to retry setup");
    expect(root(el).querySelector('a[href="/config/integrations/integration/load_shedder"]')).not.toBeNull();
  });

  it("says it is reloading between Save and the refetch, and stops once the notice shows", async () => {
    vi.useFakeTimers();
    const fx = build();
    const el = await openSettings(fx);
    await edit(el);
    fx.mock.getError = { code: "not_found", message: "gone" };
    await pressBar(el, /^Save/);
    expect(settings(el)).toBeNull();
    expect(allBanners(el).some((b) => b.text === "Saved. Reloading the site…")).toBe(true);
    await vi.advanceTimersByTimeAsync(11_000);
    await settle(el);
    expect(allBanners(el).some((b) => b.text === "Saved. Reloading the site…")).toBe(false);
    expect(allBanners(el).some((b) => b.text.includes("has not come back"))).toBe(true);
  });

  it("earlier problems notice", async () => {
    const fx = build();
    fx.mock.validateErrors = { options: { margin_w: "too_low" } };
    const el = await openSettings(fx);
    expect(text(el)).toContain("problems saved earlier");
  });

  it("shows a banner, not an unhandled rejection, when the first open fails", async () => {
    vi.useFakeTimers();
    const fx = build();
    fx.mock.getError = { code: "unknown_error", message: "boom" };
    const el = await openSettings(fx);
    expect(text(el)).toContain("could not be read");
    fx.mock.getError = undefined;
    await vi.advanceTimersByTimeAsync(5500);
    await settle(el);
    expect(settings(el)).not.toBeNull();
    expect(text(el)).not.toContain("could not be read");
  });

  it("overview revision triggers refetch", async () => {
    const fx = build();
    const el = await openSettings(fx);
    fx.mock.revision = "rev9";
    fx.overviewSub().emit(overview({ revision: "rev9" }));
    await settle(el);
    expect(fx.messages.filter((m) => m.type.endsWith("config/get"))).toHaveLength(2);
  });

  it("a conflict stays visible with Reload after Keep my edits", async () => {
    const fx = build();
    const el = await openSettings(fx);
    await edit(el);
    fx.overviewSub().emit(overview({ revision: "rev9" }));
    await settle(el);
    expect(barText(el)).toContain("changed somewhere else");
    const inBar = (label: RegExp) =>
      [...bar(el)!.shadowRoot!.querySelectorAll("button")].find((b) => label.test(b.textContent!))!;
    inBar(/Keep my edits/).click();
    await settle(el);
    expect(barText(el)).toContain("changed somewhere else");
    expect(inBar(/Reload/)).toBeDefined();
    expect(inBar(/Keep my edits/)).toBeUndefined();
    inBar(/Reload/).click();
    await settle(el);
    expect(bar(el)).toBeNull();
  });

  it("renders under ar with dir rtl and no physical CSS", async () => {
    const el = await mkLive(build({ language: "ar" }));
    await go(el, "options");
    await edit(el);
    expect(el.getAttribute("dir")).toBe("rtl");
    expect(bar(el)).not.toBeNull();
    const css = (
      customElements.get("load-shedder-admin-panel") as unknown as { styles: Array<{ cssText: string }> }
    ).styles
      .map((s) => s.cssText)
      .join("\n");
    expect(physicalDeclarations(css)).toEqual([]);
  });
});

describe("final review fixes", () => {
  const overviewEl = (el: Panel) =>
    root(el).querySelector("ls-admin-overview") as unknown as HTMLElement & { shadowRoot: ShadowRoot };
  const cardOf = (el: Panel, tag: string) =>
    overviewEl(el).shadowRoot.querySelector(tag) as HTMLElement & { shadowRoot: ShadowRoot };
  const navOf = (el: Panel) =>
    root(el).querySelector("ls-admin-nav") as unknown as HTMLElement & {
      shadowRoot: ShadowRoot;
      badges: Record<string, unknown>;
    };
  const gate = () => {
    let open!: () => void;
    const promise = new Promise<void>((resolve) => (open = resolve));
    return { promise, open };
  };

  describe("the stored site is checked before the checklist and badges speak", () => {
    it("shows neither while the check is pending, then both", async () => {
      const fx = build();
      fx.mock.config = { tiers: {}, loads: {} };
      const g = gate();
      fx.mock.validateGate = g.promise;
      const el = await mkLive(fx);
      expect(overviewEl(el).shadowRoot.querySelector("ls-admin-setup-card")).toBeNull();
      expect(navOf(el).badges).toEqual({});
      g.open();
      await settle(el);
      expect(overviewEl(el).shadowRoot.querySelector("ls-admin-setup-card")).not.toBeNull();
      expect(Object.keys(navOf(el).badges)).toEqual(["tiers", "loads"]);
    });

    it("shows neither when the check fails", async () => {
      const fx = build();
      fx.mock.config = { tiers: {}, loads: {} };
      fx.mock.validateError = { code: "unknown_error", message: "boom" };
      const el = await mkLive(fx);
      expect(overviewEl(el).shadowRoot.querySelector("ls-admin-setup-card")).toBeNull();
      expect(navOf(el).badges).toEqual({});
      expect(overviewEl(el).shadowRoot.querySelector("ls-admin-power-card")).not.toBeNull();
    });
  });

  it("a Sources row opens its item before the site configuration has loaded", async () => {
    const fx = build();
    const g = gate();
    fx.mock.getGate = g.promise;
    const el = await mkLive(fx);
    fx.overviewSub().emit(overview({ sources: [{ ...overview().sources[0]!, id: "grid", name: "Grid" }] }));
    await settle(el);
    cardOf(el, "ls-admin-sources-card")
      .shadowRoot.querySelector<HTMLElement>("[data-source=grid] button.open")!
      .click();
    await settle(el);
    expect(location.search).toContain("section=sources");
    expect(location.search).toContain("item=grid");
    g.open();
    await settle(el);
    const page = root(el).querySelector("ls-admin-settings") as unknown as HTMLElement & { shadowRoot: ShadowRoot };
    expect(page.shadowRoot.querySelector('[data-row="grid"] ls-admin-item-editor')).not.toBeNull();
  });

  describe("the site in the address", () => {
    it("a site switch writes config_entry with a replace, not a new entry", async () => {
      window.history.replaceState(null, "", "/?config_entry=e1&section=loads");
      const push = vi.spyOn(window.history, "pushState");
      const el = await mkLive(build());
      const select = root(el).querySelector("select") as HTMLSelectElement;
      select.value = "e2";
      select.dispatchEvent(new Event("change", { bubbles: true }));
      await settle(el);
      expect(location.search).toBe("?config_entry=e2&section=loads");
      expect(push).not.toHaveBeenCalled();
    });

    it("back to another site goes through the picker and asks first when there are unsaved changes", async () => {
      window.history.replaceState(null, "", "/?config_entry=e1&section=options");
      const fx = build();
      const el = await mkLive(fx);
      const page = root(el).querySelector("ls-admin-settings") as unknown as HTMLElement & {
        draft: { working: { options: Record<string, unknown> } };
      };
      page.dispatchEvent(
        new CustomEvent("ls-draft-change", {
          detail: {
            draft: {
              ...page.draft,
              working: { ...page.draft.working, options: setPath(page.draft.working.options, "margin_w", 321) },
            },
          },
          bubbles: true,
          composed: true,
        })
      );
      await settle(el);
      window.history.replaceState(null, "", "/?config_entry=e2&section=options");
      window.dispatchEvent(new PopStateEvent("popstate"));
      await settle(el);
      expect(confirm(el).open).toBe(true);
      expect(fx.subs.some((s) => s.entryId === "e2")).toBe(false);
      expect(location.search).toBe("?config_entry=e1&section=options");
      await answer(el, "ls-confirm");
      expect(fx.overviewSub("e2")).toBeDefined();
      expect(location.search).toBe("?config_entry=e2&section=options");
    });

    it("back to another site without changes just switches", async () => {
      window.history.replaceState(null, "", "/?config_entry=e1");
      const fx = build();
      const el = await mkLive(fx);
      window.history.replaceState(null, "", "/?config_entry=e2");
      window.dispatchEvent(new PopStateEvent("popstate"));
      await settle(el);
      expect(fx.overviewSub("e2")).toBeDefined();
      expect(confirm(el).open).toBe(false);
    });
  });

  it("going to the section already shown adds no history entry", async () => {
    const el = await mkLive(build());
    await go(el, "tiers");
    const push = vi.spyOn(window.history, "pushState");
    await go(el, "tiers");
    expect(push).not.toHaveBeenCalled();
  });

  describe("focus never falls to the page", () => {
    const shedding = (el: Panel) => cardOf(el, "ls-admin-shedding-card");

    it("after Release all from the card it lands on Cancel release", async () => {
      const fx = build();
      const el = await mkLive(fx, { loads: [adminLoad({ state: "shed" })] });
      const release = shedding(el).shadowRoot.querySelector("ls-button") as HTMLElement;
      release.focus();
      release.click();
      await settle(el);
      await answer(el, "ls-confirm");
      fx.overviewSub().emit(overview({ release_active: true, loads: [adminLoad({ state: "shed" })] }));
      await settle(el);
      const cancel = shedding(el).shadowRoot.querySelector("ls-button") as HTMLElement & { label: string };
      expect(cancel.label).toBe("Cancel release");
      expect(shedding(el).shadowRoot.activeElement).toBe(cancel);
    });

    it("after Cancel release it lands on the Monitor only switch", async () => {
      const fx = build();
      const el = await mkLive(fx, { release_active: true, loads: [adminLoad({ state: "on" })] });
      const cancel = shedding(el).shadowRoot.querySelector("ls-button") as HTMLElement;
      cancel.focus();
      cancel.click();
      await settle(el);
      fx.overviewSub().emit(overview({ release_active: false, loads: [adminLoad({ state: "on" })] }));
      await settle(el);
      expect(shedding(el).shadowRoot.querySelector("ls-button")).toBeNull();
      expect(shedding(el).shadowRoot.activeElement).toBe(shedding(el).shadowRoot.querySelector("ls-switch"));
    });

    it("after the checklist's Turn off completes the setup it lands on the Monitor only switch", async () => {
      const fx = build();
      const el = await mkLive(fx, { monitor_only: true });
      const setup = cardOf(el, "ls-admin-setup-card");
      const off = [...setup.shadowRoot.querySelectorAll<HTMLElement & { label: string }>("ls-button")].find(
        (b) => b.label === "Turn off"
      )!;
      expect(off).toBeDefined();
      off.focus();
      off.click();
      await settle(el);
      await answer(el, "ls-confirm");
      fx.overviewSub().emit(overview({ monitor_only: false }));
      await settle(el);
      expect(overviewEl(el).shadowRoot.querySelector("ls-admin-setup-card")).toBeNull();
      expect(shedding(el).shadowRoot.activeElement).toBe(shedding(el).shadowRoot.querySelector("ls-switch"));
    });
  });

  it("the Activity filters start over on another site", async () => {
    const fx = build();
    const el = await mkLive(fx);
    await go(el, "activity");
    const trace = () =>
      root(el).querySelector("ls-admin-trace") as unknown as HTMLElement & { target: string; outcome: string };
    trace().target = "l1";
    trace().outcome = "failed";
    const select = root(el).querySelector("select") as HTMLSelectElement;
    select.value = "e2";
    select.dispatchEvent(new Event("change", { bubbles: true }));
    await settle(el);
    expect(trace().target).toBe("all");
    expect(trace().outcome).toBe("all");
  });
});

describe("item page", () => {
  type Settings = HTMLElement & {
    shadowRoot: ShadowRoot;
    draft: { working: { loads: Record<string, Record<string, unknown>> } };
  };
  const page = (el: Panel) => root(el).querySelector("ls-admin-settings") as unknown as Settings;
  type Header = HTMLElement & {
    shadowRoot: ShadowRoot;
    variant: string;
    name: string;
    pill?: { text: string; tone: string };
    icon?: string;
    level?: number;
    menu: { revert: boolean; openInHa: boolean; remove: boolean };
  };
  const header = (el: Panel) => root(el).querySelector<Header>("ls-admin-item-header");
  const bar = (el: Panel) => root(el).querySelector("ls-admin-change-bar") as HTMLElement | null;
  const barText = (el: Panel) => bar(el)?.shadowRoot?.textContent ?? "";
  const rows = (el: Panel) =>
    [...page(el).shadowRoot.querySelectorAll<HTMLElement>("[data-row]")].map((r) => r.dataset["row"]);
  async function openAt(search: string, props: Record<string, unknown> = {}, fx = build()) {
    window.history.replaceState(null, "", `/?config_entry=e1${search}`);
    const el = await mkLive(fx, {}, props);
    await settle(el);
    return { el, fx };
  }
  const back = async (el: Panel): Promise<void> => {
    header(el)!.shadowRoot.querySelector<HTMLButtonElement>("button.back")!.click();
    await settle(el);
  };
  async function editLoad(el: Panel, id: string, value: number): Promise<void> {
    const editor = page(el).shadowRoot.querySelector(`[data-row="${id}"] ls-admin-item-editor`)!;
    editor.dispatchEvent(
      new CustomEvent("ls-item-change", { detail: { id, key: "rated_w", value }, bubbles: true, composed: true })
    );
    await settle(el);
  }

  it("item in the address opens the item page", async () => {
    const { el } = await openAt("&section=loads&item=l2");
    expect(rows(el)).toEqual(["l2"]);
    expect(header(el)!.getAttribute("data-item")).toBe("l2");
    expect(header(el)!.name).toBe("AC office");
    expect(header(el)!.variant).toBe("page");
    expect(header(el)!.icon).toBe("mdi:power-plug");
    expect(page(el).shadowRoot.querySelector('[data-row="l2"] ls-admin-item-editor')).not.toBeNull();
    expect(root(el).querySelector("h2.ls-page-title")).toBeNull();
    expect(root(el).querySelector(".ls-page-intro")).toBeNull();
  });

  it("a tier shows its level and no pill; a source its live words", async () => {
    const tier = await openAt("&section=tiers&item=t1");
    expect(header(tier.el)!.level).toBe(1);
    expect(header(tier.el)!.pill).toBeUndefined();
    document.body.innerHTML = "";
    const fx = build();
    window.history.replaceState(null, "", "/?config_entry=e1&section=sources&item=grid");
    const el = await mkLive(fx, {
      sources: [{ ...overview().sources[0]!, id: "grid", name: "Grid", kind: "grid", available: true, flow_w: 545 }],
    });
    await settle(el);
    expect(header(el)!.icon).toBe("mdi:transmission-tower");
    expect(header(el)!.pill?.tone).toBe("ok");
    expect(header(el)!.pill?.text).toContain("545");
  });

  it("a load's header pill is the state word only; the reason and time live in the Right now card", async () => {
    document.body.innerHTML = "";
    const fx = build();
    window.history.replaceState(null, "", "/?config_entry=e1&section=loads&item=l2");
    const el = await mkLive(fx, {
      loads: [adminLoad({ id: "l2", state: "shed", reason_text: "the generator is near its limit" })],
    });
    await settle(el);
    expect(header(el)!.pill?.text).toBe("Switched off");
    expect(header(el)!.pill?.tone).toBe("warning");
  });

  it("Back goes to the section page", async () => {
    const { el } = await openAt("&section=loads&item=l2");
    const push = vi.spyOn(window.history, "pushState");
    await back(el);
    expect(push).toHaveBeenCalled();
    expect(location.search).toBe("?config_entry=e1&section=loads");
    expect(header(el)).toBeNull();
    expect(rows(el)).toContain("l1");
    expect(root(el).querySelector("h2.ls-page-title")?.textContent).toBe("Loads");
  });

  it("edits survive leaving the item page", async () => {
    const { el } = await openAt("&section=loads&item=l1");
    await editLoad(el, "l1", 900);
    expect(barText(el)).toContain("1 change");
    await back(el);
    expect(barText(el)).toContain("1 change");
    expect(page(el).draft.working.loads["l1"]!["rated_w"]).toBe(900);
    window.history.replaceState(null, "", "/?config_entry=e1&section=loads&item=l2");
    window.dispatchEvent(new PopStateEvent("popstate"));
    await settle(el);
    expect(header(el)!.getAttribute("data-item")).toBe("l2");
    expect(barText(el)).toContain("1 change");
    expect(page(el).draft.working.loads["l1"]!["rated_w"]).toBe(900);
  });

  it("a new item's page survives back and forward", async () => {
    const { el } = await openAt("&section=tiers");
    page(el).shadowRoot.querySelector<HTMLElement>("[data-action=add-tier]")!.click();
    await settle(el);
    const id = new URLSearchParams(location.search).get("item")!;
    expect(id).not.toBe("");
    expect(header(el)!.getAttribute("data-item")).toBe(id);
    const itemSearch = location.search;
    window.history.replaceState(null, "", "/?config_entry=e1&section=tiers");
    window.dispatchEvent(new PopStateEvent("popstate"));
    await settle(el);
    expect(header(el)).toBeNull();
    window.history.replaceState(null, "", `/${itemSearch}`);
    window.dispatchEvent(new PopStateEvent("popstate"));
    await settle(el);
    expect(header(el)!.getAttribute("data-item")).toBe(id);
    expect(location.search).toBe(itemSearch);
  });

  it("discard drops a new item's route", async () => {
    const { el } = await openAt("&section=tiers");
    page(el).shadowRoot.querySelector<HTMLElement>("[data-action=add-tier]")!.click();
    await settle(el);
    expect(location.search).toContain("item=");
    const discard = [...bar(el)!.shadowRoot!.querySelectorAll("button")].find((b) => /Discard/.test(b.textContent!))!;
    discard.click();
    await settle(el);
    await answer(el, "ls-confirm");
    expect(location.search).toBe("?config_entry=e1&section=tiers");
    expect(header(el)).toBeNull();
  });

  it("Fix opens the item page", async () => {
    const fx = build();
    fx.mock.validateErrors = { l2: { name: "name_required" } };
    const el = await mkLive(fx);
    await settle(el);
    const card = root(el).querySelector("ls-admin-overview")!.shadowRoot!.querySelector("ls-admin-setup-card")!;
    [...card.shadowRoot!.querySelectorAll<HTMLElement & { label: string }>("ls-button")]
      .find((b) => b.label === "Fix")!
      .click();
    await settle(el);
    expect(location.search).toContain("section=loads");
    expect(location.search).toContain("item=l2");
    expect(header(el)!.getAttribute("data-item")).toBe("l2");
    const editor = page(el).shadowRoot.querySelector('[data-row="l2"] ls-admin-item-editor')!;
    expect(editor.shadowRoot!.querySelector("[data-invalid]")).not.toBeNull();
  });

  it("the page line under the heading", async () => {
    const { el } = await openAt("&section=options");
    expect(root(el).querySelector("h2.ls-page-title")?.textContent).toBe("Site options");
    expect(root(el).querySelector(".ls-page-intro")?.textContent).toBe("Settings for the whole site.");
    expect(page(el).shadowRoot.querySelector('[data-row="options"] .ls-row-toggle')).toBeNull();
  });

  it("Show opens the first problem's item page", async () => {
    const fx = build();
    fx.mock.validateErrors = { l2: { name: "name_required" } };
    const { el } = await openAt("&section=options", {}, fx);
    const opts = page(el).shadowRoot.querySelector('[data-row="options"] ls-admin-item-editor')!;
    opts.dispatchEvent(
      new CustomEvent("ls-item-change", {
        detail: { id: "options", key: "margin_w", value: 300 },
        bubbles: true,
        composed: true,
      })
    );
    await settle(el);
    [...bar(el)!.shadowRoot!.querySelectorAll("button")].find((b) => /^Show/.test(b.textContent!.trim()))!.click();
    await settle(el);
    expect(location.search).toContain("section=loads");
    expect(location.search).toContain("item=l2");
    expect(header(el)!.getAttribute("data-item")).toBe("l2");
  });

  it("phone item page puts the header in the top bar", async () => {
    const { el } = await openAt("&section=loads&item=l2", { narrow: true });
    expect(header(el)!.variant).toBe("bar");
    expect(root(el).querySelector(".ls-header")).toBeNull();
    expect(root(el).querySelector("ls-admin-menu")).toBeNull();
    expect(header(el)!.closest(".ls-page")).toBeNull();
    await back(el);
    expect(location.search).toBe("?config_entry=e1&section=loads");
    expect(root(el).querySelector(".ls-header")).not.toBeNull();
    expect(header(el)).toBeNull();
  });

  it("an unknown item opens the section page", async () => {
    const { el } = await openAt("&section=loads&item=gone");
    expect(header(el)).toBeNull();
    expect(location.search).toBe("?config_entry=e1&section=loads");
    expect(rows(el)).toContain("l1");
  });

  it("cancelling the remove prompt returns focus to the item menu button", async () => {
    const { el } = await openAt("&section=tiers&item=t1");
    const h = header(el)!;
    const trigger = h.shadowRoot.querySelector<HTMLButtonElement>("button.trigger")!;
    trigger.focus();
    trigger.click();
    await settle(el);
    h.shadowRoot.querySelector<HTMLElement>('[data-action="remove"]')!.click();
    await settle(el);
    const prompt = page(el).shadowRoot.querySelector("ls-admin-remove-prompt") as HTMLElement & { open: boolean };
    expect(prompt.open).toBe(true);
    (document.activeElement as HTMLElement | null)?.blur();
    prompt.dispatchEvent(new CustomEvent("ls-cancel", { bubbles: true, composed: true }));
    await settle(el);
    expect(page(el).shadowRoot.querySelector("ls-admin-remove-prompt")).toBeNull();
    expect(h.shadowRoot.activeElement).toBe(h.shadowRoot.querySelector(".trigger"));
  });

  it("the menu's Remove goes back to the section with the row marked", async () => {
    const { el } = await openAt("&section=loads&item=l2");
    const h = header(el)!;
    h.shadowRoot.querySelector<HTMLButtonElement>("button.trigger")!.click();
    await settle(el);
    h.shadowRoot.querySelector<HTMLElement>('[data-action="remove"]')!.click();
    await settle(el);
    expect(location.search).toBe("?config_entry=e1&section=loads");
    expect(header(el)).toBeNull();
    const pills = [...page(el).shadowRoot.querySelectorAll('[data-row="l2"] ls-status-pill')].map(
      (p) => (p as unknown as { label: string }).label
    );
    expect(pills).toContain("Will be removed");
  });

  it("the menu's Revert restores the stored item and stays on the page", async () => {
    const { el } = await openAt("&section=loads&item=l1");
    await editLoad(el, "l1", 900);
    const h = header(el)!;
    h.shadowRoot.querySelector<HTMLButtonElement>("button.trigger")!.click();
    await settle(el);
    h.shadowRoot.querySelector<HTMLElement>('[data-action="revert"]')!.click();
    await settle(el);
    expect(page(el).draft.working.loads["l1"]!["rated_w"]).toBe(500);
    expect(header(el)).not.toBeNull();
  });

  describe("focus on opening an item page", () => {
    const titleOf = (el: Panel) => header(el)!.shadowRoot.querySelector<HTMLElement>("h2.name")!;
    const editorOf = (el: Panel, id: string) =>
      page(el).shadowRoot.querySelector(`[data-row="${id}"] ls-admin-item-editor`) as HTMLElement;

    it("a row tap focuses the item's title", async () => {
      const { el } = await openAt("&section=loads");
      page(el).shadowRoot.querySelector<HTMLElement>('[data-row="l2"] .ls-lrow-main')!.click();
      await settle(el);
      expect(header(el)!.getAttribute("data-item")).toBe("l2");
      expect(titleOf(el).tagName).toBe("H2");
      expect(titleOf(el).getAttribute("tabindex")).toBe("-1");
      expect(header(el)!.shadowRoot.activeElement).toBe(titleOf(el));
    });

    it("an address that names an item focuses the title, not a field", async () => {
      const { el } = await openAt("&section=loads&item=l2");
      expect(header(el)!.shadowRoot.activeElement).toBe(titleOf(el));
    });

    it("Back and Forward focus the title", async () => {
      const { el } = await openAt("&section=loads&item=l2");
      window.history.replaceState(null, "", "/?config_entry=e1&section=loads");
      window.dispatchEvent(new PopStateEvent("popstate"));
      await settle(el);
      expect(header(el)).toBeNull();
      window.history.replaceState(null, "", "/?config_entry=e1&section=loads&item=l2");
      window.dispatchEvent(new PopStateEvent("popstate"));
      await settle(el);
      expect(header(el)!.shadowRoot.activeElement).toBe(titleOf(el));
    });

    it("Fix focuses the first field with a problem", async () => {
      const fx = build();
      fx.mock.validateErrors = { l2: { name: "name_required" } };
      const el = await mkLive(fx);
      await settle(el);
      const card = root(el).querySelector("ls-admin-overview")!.shadowRoot!.querySelector("ls-admin-setup-card")!;
      [...card.shadowRoot!.querySelectorAll<HTMLElement & { label: string }>("ls-button")]
        .find((b) => b.label === "Fix")!
        .click();
      await settle(el);
      const editor = editorOf(el, "l2");
      const bad = editor.shadowRoot!.querySelector<HTMLElement>("[data-invalid]")!;
      expect(editor.shadowRoot!.activeElement).toBe(bad);
    });

    it("Fix with a field focuses that field", async () => {
      const fx = build();
      const el = await mkLive(fx);
      await settle(el);
      const overview = root(el).querySelector("ls-admin-overview")!;
      overview.dispatchEvent(
        new CustomEvent("ls-fix", { detail: { id: "l2", field: "rated_w" }, bubbles: true, composed: true })
      );
      await settle(el);
      const editor = editorOf(el, "l2");
      const target = editor.shadowRoot!.querySelector<HTMLElement>('[data-field="rated_w"]')!;
      expect(editor.shadowRoot!.activeElement).toBe(target);
    });

    it("Set it opens the battery at Maximum output", async () => {
      const fx = build();
      const el = await mkLive(fx);
      await settle(el);
      root(el)
        .querySelector("ls-admin-overview")!
        .dispatchEvent(
          new CustomEvent("ls-fix", {
            detail: { id: "battery", section: "sources", field: "battery.inverter_limit_w" },
            bubbles: true,
            composed: true,
          })
        );
      await settle(el);
      await settle(el);
      expect(new URLSearchParams(location.search).get("item")).toBe("battery");
      const editor = editorOf(el, "battery");
      const piece = editor.shadowRoot!.querySelector("ls-admin-inverter") as HTMLElement;
      const target = piece.shadowRoot!.querySelector<HTMLElement>('[data-field="battery.inverter_limit_w"]')!;
      expect(target).not.toBeNull();
      expect(piece.shadowRoot!.activeElement ?? editor.shadowRoot!.activeElement).not.toBeNull();
    });

    it("a new tier focuses its first field", async () => {
      const { el } = await openAt("&section=tiers");
      page(el).shadowRoot.querySelector<HTMLElement>("[data-action=add-tier]")!.click();
      await settle(el);
      const id = new URLSearchParams(location.search).get("item")!;
      const editor = editorOf(el, id);
      const first = editor.shadowRoot!.querySelector<HTMLElement>("ls-admin-field, ls-admin-entity-picker")!;
      expect(editor.shadowRoot!.activeElement).toBe(first);
    });
  });

  it("an address naming a removed item shows the section page and loses item=", async () => {
    const { el } = await openAt("&section=loads&item=l2");
    const h = header(el)!;
    h.shadowRoot.querySelector<HTMLButtonElement>("button.trigger")!.click();
    await settle(el);
    h.shadowRoot.querySelector<HTMLElement>('[data-action="remove"]')!.click();
    await settle(el);
    window.history.replaceState(null, "", "/?config_entry=e1&section=loads&item=l2");
    window.dispatchEvent(new PopStateEvent("popstate"));
    await settle(el);
    expect(header(el)).toBeNull();
    expect(location.search).toBe("?config_entry=e1&section=loads");
    const undo = page(el).shadowRoot.querySelector<HTMLElement>('[data-row="l2"] [data-action="undo"]')!;
    undo.click();
    await settle(el);
    expect(header(el)).toBeNull();
    expect(location.search).toBe("?config_entry=e1&section=loads");
  });

  it("the menu of an unsaved item has no Revert", async () => {
    const { el } = await openAt("&section=tiers");
    page(el).shadowRoot.querySelector<HTMLElement>("[data-action=add-tier]")!.click();
    await settle(el);
    const h = header(el)!;
    h.shadowRoot.querySelector<HTMLButtonElement>("button.trigger")!.click();
    await settle(el);
    expect(h.shadowRoot.querySelector('[data-action="revert"]')).toBeNull();
    expect(h.shadowRoot.querySelector('[data-action="remove"]')).not.toBeNull();
  });

  describe("the new power source page", () => {
    const adder = (el: Panel) => page(el).shadowRoot.querySelector<HTMLElement>("ls-admin-source-add");
    const addButton = (el: Panel) => page(el).shadowRoot.querySelector<HTMLElement>("[data-action=add-source]")!;
    const stagedAnswer = {
      data: { kind: "solar", name: "Roof", evidence: [{ entity_id: "sensor.r", role: "flow" }] },
      roles: [],
      unmatched_states: [],
      notes: [],
      warnings: [],
      asks: [],
      shared_candidate: null,
      position: null,
      items: [],
    };

    it("Add power source opens the new page", async () => {
      const { el } = await openAt("&section=sources");
      const push = vi.spyOn(window.history, "pushState");
      addButton(el).click();
      await settle(el);
      expect(push).toHaveBeenCalled();
      expect(location.search).toBe("?config_entry=e1&section=sources&add=source");
      const h = header(el)!;
      expect(h.name).toBe("New power source");
      expect(h.icon).toBe("mdi:plus");
      expect(h.pill).toBeUndefined();
      expect(h.menu).toEqual({ revert: false, openInHa: false, remove: false });
      expect(h.shadowRoot.querySelector("button.trigger")).toBeNull();
      expect(adder(el)).not.toBeNull();
      expect(page(el).shadowRoot.querySelector("[data-section=sources]")).toBeNull();
      expect(root(el).querySelector("h2.ls-page-title")).toBeNull();
    });

    it("a reload on the new page opens it fresh", async () => {
      const { el } = await openAt("&section=sources&add=source");
      expect(location.search).toBe("?config_entry=e1&section=sources&add=source");
      expect(header(el)!.name).toBe("New power source");
      expect((adder(el) as unknown as { kind: unknown }).kind).toBeNull();
    });

    it("the page is on a phone's top bar too", async () => {
      const { el } = await openAt("&section=sources&add=source", { narrow: true });
      expect(header(el)!.variant).toBe("bar");
      expect(header(el)!.name).toBe("New power source");
    });

    it("Cancel goes back to Sources", async () => {
      const { el } = await openAt("&section=sources");
      addButton(el).click();
      await settle(el);
      adder(el)!.shadowRoot!.querySelector<HTMLElement>("[data-action=cancel]")!.click();
      await settle(el);
      expect(location.search).toBe("?config_entry=e1&section=sources");
      expect(adder(el)).toBeNull();
      expect(header(el)).toBeNull();
    });

    it("Back goes to Sources", async () => {
      const { el } = await openAt("&section=sources&add=source");
      await back(el);
      expect(location.search).toBe("?config_entry=e1&section=sources");
      expect(adder(el)).toBeNull();
    });

    it("switching site on the add page goes to Sources", async () => {
      const { el } = await openAt("&section=sources&add=source");
      const select = root(el).querySelector("select") as HTMLSelectElement;
      select.value = "e2";
      select.dispatchEvent(new Event("change", { bubbles: true }));
      await settle(el);
      expect(location.search).toBe("?config_entry=e2&section=sources");
      expect(adder(el)).toBeNull();
    });

    it("other sections never keep add=", async () => {
      const { el } = await openAt("&section=loads&add=source");
      expect(location.search).toBe("?config_entry=e1&section=loads");
      expect(adder(el)).toBeNull();
    });

    it("after Add to changes the address names the new item", async () => {
      const { el } = await openAt("&section=sources");
      addButton(el).click();
      await settle(el);
      const push = vi.spyOn(window.history, "pushState");
      const replace = vi.spyOn(window.history, "replaceState");
      adder(el)!.dispatchEvent(
        new CustomEvent("ls-source-staged", {
          detail: { id: "S9", answer: stagedAnswer },
          bubbles: true,
          composed: true,
        })
      );
      await settle(el);
      expect(location.search).toBe("?config_entry=e1&section=sources&item=S9");
      expect(push).not.toHaveBeenCalled();
      expect(replace).toHaveBeenCalled();
      expect(header(el)!.getAttribute("data-item")).toBe("S9");
      expect(adder(el)).toBeNull();
    });
  });

  it("the menu's Open in Home Assistant leaves", async () => {
    const { el } = await openAt("&section=loads&item=l1");
    const h = header(el)!;
    h.shadowRoot.querySelector<HTMLButtonElement>("button.trigger")!.click();
    await settle(el);
    await editLoad(el, "l1", 900);
    h.shadowRoot.querySelector<HTMLElement>('[data-action="open_in_ha"]')!.click();
    await settle(el);
    expect(confirm(el).open).toBe(true);
  });
});

describe("Import page", () => {
  // Earlier tests leave drafts in the tab's storage; a left-over draft is a restore offer, which blocks Import.
  beforeEach(() => sessionStorage.clear());
  const page = (el: Panel) => root(el).querySelector("ls-admin-import") as unknown as HTMLElement & {
    shadowRoot: ShadowRoot;
    updateComplete: Promise<boolean>;
    dirty: boolean;
  };

  it("opens from the ⋮ menu with its own address, and Back returns to the Overview", async () => {
    const el = await mkLive(build());
    expect(page(el)).toBeNull();
    await pressMenu(el, /Import settings/);
    expect(location.search).toContain("page=import");
    expect(page(el)).not.toBeNull();
    expect(page(el).shadowRoot.textContent).toContain("Import settings");
    (page(el) as HTMLElement).dispatchEvent(new CustomEvent("ls-back", { bubbles: true, composed: true }));
    await settle(el);
    expect(page(el)).toBeNull();
    expect(location.search).not.toContain("page=import");
    expect(location.search).toContain("section=overview");
  });

  it("a direct address shows the page, and drops a stale section or item", async () => {
    window.history.replaceState(null, "", "/?config_entry=e1&page=import&section=loads&item=l1");
    const el = await mkLive(build());
    expect(page(el)).not.toBeNull();
    expect(location.search).toBe("?config_entry=e1&page=import");
  });

  it("an address with unsaved changes shows the page with Choose file disabled (R5)", async () => {
    const fx = build();
    const el = await mkLive(fx);
    await go(el, "options");
    await settle(el);
    const node = root(el).querySelector("ls-admin-settings") as unknown as { draft: { working: { options: object } } };
    const draft = node.draft;
    const next = { ...draft, working: { ...draft.working, options: setPath(draft.working.options as never, "margin_w", 300) } };
    (node as unknown as HTMLElement).dispatchEvent(
      new CustomEvent("ls-draft-change", { detail: { draft: next }, bubbles: true, composed: true })
    );
    await settle(el);
    // The menu refuses Import while dirty.
    menuTrigger(el).click();
    await settle(el);
    expect(menuItem(el, /Import settings/)!.getAttribute("aria-disabled")).toBe("true");
    menuItem(el, /Import settings/)!.click();
    await settle(el);
    expect(page(el)).toBeNull();
    // A direct address still shows the page, with the file choice disabled and the reason.
    window.history.pushState(null, "", "/?config_entry=e1&page=import");
    window.dispatchEvent(new PopStateEvent("popstate"));
    await settle(el);
    expect(page(el)).not.toBeNull();
    expect(page(el).dirty).toBe(true);
    const choose = page(el).shadowRoot.querySelector("ls-button") as HTMLElement & { disabled: boolean };
    expect(choose.disabled).toBe(true);
    expect(page(el).shadowRoot.textContent).toContain("Save or discard your changes first");
  });

  it("after a successful import it reloads the configuration, lands on the Overview and toasts", async () => {
    const fx = build();
    const el = await mkLive(fx);
    await pressMenu(el, /Import settings/);
    const toast = vi.fn();
    el.addEventListener("hass-notification", (e) => toast((e as CustomEvent).detail));
    const before = fx.messages.filter((c) => c.type === "load_shedder/admin/config/get").length;
    (page(el) as HTMLElement).dispatchEvent(new CustomEvent("ls-imported", { bubbles: true, composed: true }));
    await settle(el);
    expect(page(el)).toBeNull();
    expect(location.search).toContain("section=overview");
    expect(location.search).not.toContain("page=import");
    expect(toast).toHaveBeenCalledWith({ message: "Settings imported" });
    expect(fx.messages.filter((c) => c.type === "load_shedder/admin/config/get").length).toBeGreaterThan(before);
  });

  describe("a restore offer counts as unsaved work", () => {
    const withOffer = async () => {
      const el1 = await mkLive(build());
      await go(el1, "options");
      await settle(el1);
      const node = root(el1).querySelector("ls-admin-settings") as unknown as HTMLElement & {
        draft: { working: { options: object } };
      };
      const draft = node.draft;
      const next = { ...draft, working: { ...draft.working, options: setPath(draft.working.options as never, "margin_w", 300) } };
      node.dispatchEvent(new CustomEvent("ls-draft-change", { detail: { draft: next }, bubbles: true, composed: true }));
      await settle(el1);
      expect(sessionStorage.getItem("load_shedder.admin.draft.e1")).not.toBeNull();
      el1.remove();
      window.history.replaceState(null, "", "/?config_entry=e1&section=overview");
      return mkLive(build());
    };

    it("the menu refuses Import while an offer is pending", async () => {
      const el = await withOffer();
      menuTrigger(el).click();
      await settle(el);
      expect(menuItem(el, /Import settings/)!.getAttribute("aria-disabled")).toBe("true");
      menuItem(el, /Import settings/)!.click();
      await settle(el);
      expect(page(el)).toBeNull();
      expect(sessionStorage.getItem("load_shedder.admin.draft.e1")).not.toBeNull();
    });

    it("a direct address shows the page with Choose file disabled and the reason", async () => {
      await withOffer();
      window.history.replaceState(null, "", "/?config_entry=e1&page=import");
      const el = await mkLive(build());
      expect(page(el).dirty).toBe(true);
      const choose = page(el).shadowRoot.querySelector("ls-button") as HTMLElement & { disabled: boolean };
      expect(choose.disabled).toBe(true);
      expect(page(el).shadowRoot.textContent).toContain("Save or discard your changes first");
    });
  });
});
