import { describe, expect, it } from "vitest";
import { deepText } from "./deep-text.test-util";
import { en, mount, stubHaIcon } from "../../components/helpers.test-util";
import { overview, source } from "../fixtures.test-util";
import type { AdminActiveHeadroom, AdminOverview } from "../ws";
import "./ls-admin-power-card";

stubHaIcon();
type El = HTMLElement & { shadowRoot: ShadowRoot; updateComplete: Promise<boolean> };

const gen = source({ id: "gen", name: "Generator", kind: "generator", flow_w: 545, voltage_v: 236 });
const active = (over: Partial<AdminActiveHeadroom> = {}): AdminActiveHeadroom => ({
  source_id: "gen",
  room_w: 1815,
  room_a: 1.2,
  cap_w: null,
  target_a: 10,
  target_w: 2360,
  limit_kind: "breaker",
  binding: "a",
  ...over,
});
const card = (over: Partial<AdminOverview> = {}) =>
  mount<El>("ls-admin-power-card", {
    overview: overview({
      supply: { state: "gen", source: "Generator", candidates: [], evidence: "" },
      sources: [gen],
      active_headroom: active(),
      ...over,
    }),
    t: en.t,
    lang: "en",
  });
const text = (el: El) => deepText(el);
const meter = (el: El) =>
  el.shadowRoot.querySelector("ls-meter") as (HTMLElement & { value: number; warnAt: number; errorAt: number }) | null;

describe("ls-admin-power-card", () => {
  it("shows 545 W · 236 V and 8.8 A of 10 A breaker target", async () => {
    const el = await card();
    expect(text(el)).toContain("Power now");
    expect(text(el)).toContain("Generator");
    expect(text(el)).toContain("545 W · 236 V");
    expect(text(el)).toContain("8.8 A of 10 A breaker target");
    expect(Math.round(meter(el)!.value)).toBe(88);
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

  it("falls back to watts without an amps target", async () => {
    const el = await card({ active_headroom: active({ target_a: null, room_a: null, binding: "w", room_w: 1815 }) });
    expect(text(el)).toContain("545 W of 2360 W breaker target");
    expect(Math.round(meter(el)!.value)).toBe(23);
  });

  it("uses the unit of the binding cap when both caps are set", async () => {
    const el = await card({ active_headroom: active({ binding: "w", room_w: 360, room_a: 9.9 }) });
    expect(text(el)).toContain("2000 W of 2360 W breaker target");
  });

  it("names the inverter limit on battery", async () => {
    const el = await card({
      active_headroom: active({
        source_id: "gen",
        limit_kind: "inverter",
        target_a: null,
        room_a: null,
        binding: "w",
        room_w: 500,
        target_w: 2000,
      }),
    });
    expect(text(el)).toContain("1500 W of 2000 W inverter limit");
  });

  it("warns from 80 % and errors over 100 %", async () => {
    const el = await card();
    expect(meter(el)!.warnAt).toBe(80);
    const over = await card({ active_headroom: active({ room_a: -1.5 }) });
    expect(meter(over)!.value).toBeGreaterThan(100);
    expect(meter(over)!.errorAt).toBeLessThanOrEqual(100.001);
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

  it("does not show the battery level", async () => {
    const el = await card();
    expect(text(el)).not.toContain("64");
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
