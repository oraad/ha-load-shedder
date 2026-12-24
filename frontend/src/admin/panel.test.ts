import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "./load-shedder-admin-panel";
import { adminLoad, overview, record } from "./fixtures.test-util";
import type { AdminOverview, AdminSite, TraceEvent } from "./ws";
import type { HomeAssistant } from "../types/hass";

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
    await press(el, /^Trace/);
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
    await press(el, /^Trace/);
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
    const fx = build();
    const el = await mkLive(fx);
    await press(el, /Export/);
    await press(el, /Release all/);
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
  it("renders the overview, the status line and the trace tab", async () => {
    const fx = build();
    const el = await mkLive(fx, { overload: true, shed_level: 2, paused_until: "2026-12-20T14:30:00+00:00" });
    expect(root(el).querySelector("ls-admin-overview")).not.toBeNull();
    expect(text(el)).toContain("Overload");
    expect(text(el)).toContain("Shed level 2");
    expect(text(el)).toContain("Paused until");
    await press(el, /^Trace/);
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

  it("shows the monitor-only banner and a no-overload status", async () => {
    const el = await mkLive(build(), { monitor_only: true });
    expect(text(el)).toContain("Monitor only is on");
    expect(text(el)).toContain("No overload");
  });

  it("keeps rendering when a reload changes the overview (monitor_only flips)", async () => {
    const fx = build();
    const el = await mkLive(fx);
    const sub = fx.overviewSub();
    sub.emit(overview({ monitor_only: true }));
    await settle(el);
    expect(root(el).querySelector("ls-admin-overview")).not.toBeNull();
    expect(text(el)).toContain("Monitor only is on");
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
    (el as unknown as { _toolbar: () => never })._toolbar = () => {
      throw new Error("boom");
    };
    (el as unknown as { requestUpdate(): void }).requestUpdate();
    await settle(el);
    expect(text(el)).toContain("load_shedder.* actions");
  });
});

describe("toolbar actions", () => {
  it("Release all asks first and calls the action once", async () => {
    const fx = build();
    const el = await mkLive(fx);
    await press(el, /Release all/);
    expect(confirm(el).open).toBe(true);
    expect(fx.calls).toEqual([]);
    await answer(el, "ls-confirm");
    expect(fx.calls).toEqual([["load_shedder", "release_all", { config_entry_id: "e1" }, undefined]]);
    expect(confirm(el).open).toBe(false);
  });

  it("cancelling the confirmation calls nothing and returns focus to the button", async () => {
    const fx = build();
    const el = await mkLive(fx);
    await press(el, /Release all/);
    await answer(el, "ls-cancel");
    expect(fx.calls).toEqual([]);
    expect(root(el).activeElement).toBe(button(el, /Release all/));
  });

  it("returns focus to the button after a confirmation too", async () => {
    const el = await mkLive(build());
    await press(el, /Release all/);
    await answer(el, "ls-confirm");
    expect(root(el).activeElement).toBe(button(el, /Release all/));
  });

  it("disables Release all with a hint when no load is shed", async () => {
    const el = await mkLive(build(), {
      loads: [adminLoad({ state: "on" }), adminLoad({ id: "l3", state: "locked_out" })],
    });
    expect((button(el, /Release all/) as HTMLButtonElement).disabled).toBe(true);
    expect(text(el)).toContain("No load is shed");
  });

  it("shows Cancel release instead of Release all while a release is active", async () => {
    const fx = build();
    const el = await mkLive(fx, { release_active: true });
    expect(button(el, /Release all/)).toBeUndefined();
    expect(text(el)).toContain("Release in progress");
    await press(el, /Cancel release/);
    expect(fx.calls).toEqual([["load_shedder", "cancel_release", { config_entry_id: "e1" }, undefined]]);
  });

  it("hides Cancel release while no release is active", async () => {
    const el = await mkLive(build());
    expect(button(el, /Cancel release/)).toBeUndefined();
  });

  it("the monitor-only switch confirms, then calls the action with the new value", async () => {
    const fx = build();
    const el = await mkLive(fx);
    const toggle = root(el).querySelector("[role=switch]") as HTMLElement;
    expect(toggle.getAttribute("aria-checked")).toBe("false");
    await press(el, /Monitor only/);
    expect(confirm(el).open).toBe(true);
    expect(fx.calls).toEqual([]);
    await answer(el, "ls-confirm");
    expect(fx.calls).toEqual([
      ["load_shedder", "set_monitor_only", { config_entry_id: "e1", enabled: true }, undefined],
    ]);
    // The entry reloads: the same subscription goes on and the panel does not tear down.
    fx.overviewSub().emit(overview({ monitor_only: true }));
    await settle(el);
    expect((root(el).querySelector("[role=switch]") as HTMLElement).getAttribute("aria-checked")).toBe("true");
    expect(fx.subs.filter((s) => s.unsubscribe.mock.calls.length > 0)).toEqual([]);
    await press(el, /Monitor only/);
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
    await settle(el);
    expect(fx.calls).toEqual([
      ["load_shedder", "clear_lockout", {}, { entity_id: "sensor.x" }],
      ["load_shedder", "clear_failed_start", {}, { entity_id: "sensor.x" }],
    ]);
  });

  it("shows a service rejection as a banner and never throws", async () => {
    const fx = build({ serviceError: { code: "x", message: "denied here" } });
    const el = await mkLive(fx);
    await press(el, /Release all/);
    await answer(el, "ls-confirm");
    expect(text(el)).toContain("denied here");
  });

  it("clears the error banner after a later success", async () => {
    const fx = build({ serviceError: { code: "x", message: "denied here" } });
    const el = await mkLive(fx);
    await press(el, /Release all/);
    await answer(el, "ls-confirm");
    expect(text(el)).toContain("denied here");
    fx.hass.callService = async () => undefined;
    await press(el, /Release all/);
    await answer(el, "ls-confirm");
    expect(text(el)).not.toContain("denied here");
  });

  it("shows a generic error text for a rejection without a message", async () => {
    const fx = build({ serviceError: {} });
    const el = await mkLive(fx);
    await press(el, /Release all/);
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
    await press(el, /Export/);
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
    await press(el, /Export|تصدير/);
    await settle(el);
    expect(dl.names).toEqual(["load-shedder-site-2026-01-02.json"]);
  });

  it("shows a banner when the export fails", async () => {
    stubDownload();
    const fx = build({ exportError: true });
    const el = await mkLive(fx);
    await press(el, /Export/);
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
