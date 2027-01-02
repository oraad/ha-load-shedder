import { describe, expect, it } from "vitest";
import { deepText } from "./deep-text.test-util";
import { en, mount, stubHaIcon } from "../../components/helpers.test-util";
import { overview, source } from "../fixtures.test-util";
import type { AdminActiveHeadroom, AdminBatteryLimit, AdminOverview } from "../ws";
import "./ls-admin-power-card";

stubHaIcon();
type El = HTMLElement & { shadowRoot: ShadowRoot; updateComplete: Promise<boolean> };

const gen = source({ id: "gen", name: "Generator", kind: "generator", flow_w: 545, voltage_v: 236 });
const active = (over: Partial<AdminActiveHeadroom> = {}): AdminActiveHeadroom => ({
  source_id: "gen",
  room_w: 1815,
  room_a: 1.8,
  cap_w: null,
  cap_a: 10,
  target_pct: 90,
  target_a: 9,
  target_w: null,
  limit_kind: "breaker",
  binding: "a",
  ...over,
});
const batteryActive = (over: Partial<AdminActiveHeadroom> = {}) =>
  active({
    source_id: "battery",
    limit_kind: "inverter",
    binding: "w",
    cap_a: null,
    cap_w: 12000,
    target_a: null,
    target_w: 10800,
    room_a: null,
    room_w: 4700,
    ...over,
  });
const bat = source({ id: "battery", name: "Battery", kind: "battery", flow_w: 6100, voltage_v: null });
const onBattery = (limit: AdminBatteryLimit | null, over: Partial<AdminOverview> = {}) => ({
  supply: { state: "battery", source: "Battery", candidates: [], evidence: "" },
  sources: [bat],
  active_headroom: batteryActive(),
  battery: { soc: 78, runtime_h: 5 },
  battery_limit: limit,
  ...over,
});
const card = (over: Partial<AdminOverview> = {}, recommended?: { id: string }) =>
  mount<El>("ls-admin-power-card", {
    overview: overview({
      supply: { state: "gen", source: "Generator", candidates: [], evidence: "" },
      sources: [gen],
      active_headroom: active(),
      ...over,
    }),
    recommended,
    t: en.t,
    lang: "en",
  });
const text = (el: El) => deepText(el);
const meter = (el: El) =>
  el.shadowRoot.querySelector("ls-meter") as (HTMLElement & { value: number; warnAt: number; errorAt: number; markAt: number | null }) | null;

describe("ls-admin-power-card", () => {
  it("shows 545 W · 236 V and 7.2 A of the generator's 10 A with the mark", async () => {
    const el = await card();
    expect(text(el)).toContain("Power now");
    expect(text(el)).toContain("Generator");
    expect(text(el)).toContain("545 W · 236 V");
    expect(text(el)).toContain("7.2 A of the generator's 10 A");
    expect(text(el)).toContain("Switches devices off from 9 A");
    expect(Math.round(meter(el)!.value)).toBe(72);
    expect(meter(el)!.markAt).toBe(90);
  });

  it("uses kW from 1000 W", async () => {
    const el = await card({ sources: [{ ...gen, flow_w: 1234 }] });
    expect(text(el)).toContain("1.2 kW · 236 V");
  });

  it("omits the voltage without a sensor", async () => {
    const el = await card({ sources: [{ ...gen, voltage_v: null }] });
    expect(text(el)).toContain("545 W");
    expect(text(el)).not.toContain("·  V");
    expect(text(el)).not.toContain("545 W ·");
  });

  it("uses the unit of the binding cap when both caps are set", async () => {
    const el = await card({
      active_headroom: active({ cap_w: 2300, binding: "w", target_w: 2070, room_w: 500, room_a: 9.9 }),
    });
    expect(text(el)).toContain("1.6 kW of the generator's 2.3 kW");
  });

  it("names the inverter on battery, with the battery line and no warning", async () => {
    const el = await card(onBattery({ state: "sensor", entity_id: "sensor.x", entity_name: "X" }));
    expect(text(el)).toContain("6.1 kW · 78 % · about 5 h left");
    expect(text(el)).toContain("6.1 kW of the inverter's 12 kW");
    expect(text(el)).toContain("Switches devices off from 10.8 kW");
    expect(el.shadowRoot.querySelector("ls-alert")).toBeNull();
  });

  it("warns from the mark and errors over 100 %", async () => {
    const el = await card();
    expect(meter(el)!.warnAt).toBe(90);
    const over = await card({ active_headroom: active({ room_a: -1.5 }) });
    expect(meter(over)!.value).toBeGreaterThan(100);
    expect(meter(over)!.errorAt).toBeLessThanOrEqual(100.001);
    expect(text(over)).toContain("Over the limit · switches devices off from 9 A");
  });

  it("explains an unknown supply the way the server sends it", async () => {
    const el = await card({
      supply: { state: "undetermined", source: "Undetermined", candidates: [], evidence: "No sensor reads on" },
      active_headroom: null,
    });
    expect(text(el)).toContain("Can't tell which source supplies the house");
    expect(text(el)).toContain("No sensor reads on");
    expect(text(el)).not.toContain("Undetermined");
    expect(meter(el)).toBeNull();
  });

  it("names ambiguous candidates instead of showing their ids", async () => {
    const el = await card({
      supply: {
        state: "ambiguous",
        source: "Grid / Generator",
        candidates: ["gen", "gone_id"],
        evidence: "both read on",
      },
      active_headroom: null,
    });
    expect(text(el)).toContain("Can't tell which source supplies the house");
    expect(text(el)).toContain("Candidates: Generator, Removed device or source");
    expect(text(el)).not.toContain("gone_id");
    expect(text(el)).not.toContain("Grid / Generator");
  });

  it("shows Battery and Off as a known supply", async () => {
    const el = await card({
      supply: { state: "battery", source: "Battery", candidates: [], evidence: "" },
      active_headroom: null,
      sources: [],
    });
    expect(text(el)).toContain("Battery");
    expect(text(el)).not.toContain("Can't tell");
  });

  it("shows only the name when the source has no power reading", async () => {
    const el = await card({ sources: [{ ...gen, flow_w: null, voltage_v: null }], active_headroom: null });
    expect(text(el)).toContain("Generator");
    expect(text(el)).not.toContain(" W");
  });

  it("warns at 89.6 % against a 90 % mark, the household panel's tone", async () => {
    const el = await card({ active_headroom: active({ room_a: 0.04 }) });
    const bar = meter(el) as unknown as { value: number; warnAt: number; shadowRoot: ShadowRoot };
    expect(bar.value).toBe(90);
    expect(bar.warnAt).toBe(90);
    expect(bar.shadowRoot.querySelector('[role="meter"]')!.classList.contains("warning")).toBe(true);
  });

  it("does not show the battery level", async () => {
    const el = await card();
    expect(text(el)).not.toContain("64");
  });
});

describe("ls-admin-power-card battery limit lines", () => {
  const alerts = (el: El) => [...el.shadowRoot.querySelectorAll("ls-alert")] as (HTMLElement & {
    tone: string;
    text: string;
    actionLabel: string;
  })[];
  const named = { entity_id: "sensor.inv", entity_name: "Inverter rated power" };

  it("A5: the entered number is used while the sensor is silent", async () => {
    const el = await card(onBattery({ state: "number", ...named }));
    const [alert] = alerts(el);
    expect(alerts(el)).toHaveLength(1);
    expect(alert!.tone).toBe("warning");
    expect(alert!.text).toBe("Inverter rated power isn't reading. Using the 12 kW you entered.");
    expect(alert!.actionLabel).toBe("Open");
    expect(meter(el)).not.toBeNull();
  });

  it("a number with no sensor configured shows the meter and no line", async () => {
    const el = await card(onBattery({ state: "entered", entity_id: null, entity_name: null }));
    expect(alerts(el)).toHaveLength(0);
    expect(meter(el)).not.toBeNull();
  });

  it("A6: no limit shows no meter and the Set it line instead of the Recommended note", async () => {
    const el = await card(onBattery({ state: "none", entity_id: null, entity_name: null }, { active_headroom: null }), {
      id: "battery",
    });
    const all = alerts(el);
    expect(all).toHaveLength(1);
    expect(all[0]!.tone).toBe("info");
    expect(all[0]!.text).toBe("No inverter limit: Load Shedder can't protect your inverter from overload.");
    expect(all[0]!.actionLabel).toBe("Set it");
    expect(meter(el)).toBeNull();
    expect(text(el)).toContain("6.1 kW · 78 % · about 5 h left");
  });

  it("A7: an unreadable sensor with no number shows no meter and a warning with Open", async () => {
    const el = await card(onBattery({ state: "unknown", ...named }, { active_headroom: null }));
    const [alert] = alerts(el);
    expect(alerts(el)).toHaveLength(1);
    expect(alert!.tone).toBe("warning");
    expect(alert!.text).toBe(
      "Inverter limit unknown: Inverter rated power isn't reading. Load Shedder can't protect your inverter until it does."
    );
    expect(alert!.actionLabel).toBe("Open");
    expect(meter(el)).toBeNull();
  });

  it("shows none of these lines while the generator supplies the house (R3)", async () => {
    for (const state of ["number", "none", "unknown"] as const) {
      const el = await card({ battery_limit: { state, ...named } });
      expect(alerts(el)).toHaveLength(0);
      expect(meter(el)).not.toBeNull();
    }
  });

  it("Open and Set it fire the event Set it fires today", async () => {
    for (const limit of [{ state: "number", ...named }, { state: "none", entity_id: null, entity_name: null }] as const) {
      const el = await card(onBattery(limit, limit.state === "none" ? { active_headroom: null } : {}), { id: "battery" });
      const seen: unknown[] = [];
      el.addEventListener("ls-fix", (e) => seen.push((e as CustomEvent).detail));
      el.shadowRoot.querySelector("ls-alert")!.dispatchEvent(new CustomEvent("ls-alert-action"));
      expect(seen).toEqual([{ id: "battery", section: "sources", field: "battery.inverter_limit_w" }]);
    }
  });

  it("Open finds the battery source without a recommendation", async () => {
    const el = await card(onBattery({ state: "number", ...named }));
    const seen: unknown[] = [];
    el.addEventListener("ls-fix", (e) => seen.push((e as CustomEvent).detail));
    el.shadowRoot.querySelector("ls-alert")!.dispatchEvent(new CustomEvent("ls-alert-action"));
    expect(seen).toEqual([{ id: "battery", section: "sources", field: "battery.inverter_limit_w" }]);
  });
});

describe("ls-admin-power-card recommended", () => {
  const withRec = async (recommended?: { id: string }) =>
    mount<El>("ls-admin-power-card", {
      overview: overview({
        supply: { state: "gen", source: "Generator", candidates: [], evidence: "" },
        sources: [gen],
        active_headroom: active(),
      }),
      recommended,
      t: en.t,
      lang: "en",
    });

  it("power now shows the note once setup is done", async () => {
    const el = await withRec({ id: "battery" });
    const alert = el.shadowRoot.querySelector("ls-alert") as HTMLElement & { tone: string; text: string; actionLabel: string };
    expect(alert.tone).toBe("info");
    expect(alert.text).toBe("Set your inverter's maximum output so Load Shedder can protect it.");
    expect(alert.actionLabel).toBe("Set it");
  });

  it("Set it fires ls-fix", async () => {
    const el = await withRec({ id: "battery" });
    const seen: unknown[] = [];
    el.addEventListener("ls-fix", (e) => seen.push((e as CustomEvent).detail));
    el.shadowRoot.querySelector("ls-alert")!.dispatchEvent(new CustomEvent("ls-alert-action"));
    expect(seen).toEqual([{ id: "battery", section: "sources", field: "battery.inverter_limit_w" }]);
  });

  it("no note without a recommendation", async () => {
    expect((await withRec()).shadowRoot.querySelector("ls-alert")).toBeNull();
  });
});
