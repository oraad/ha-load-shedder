import { describe, expect, it } from "vitest";
import { en } from "../../components/helpers.test-util";
import { overview, source } from "../fixtures.test-util";
import type { AdminActiveHeadroom, AdminOverview } from "../ws";
import { limitReading } from "./power";

const gen = source({ id: "gen", name: "My Gen 2", kind: "generator", flow_w: 545, voltage_v: 236 });
const grid = source({ id: "grid", name: "Mains", kind: "grid", flow_w: 900, voltage_v: 230 });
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
const read = (over: Partial<AdminOverview> = {}) =>
  limitReading(overview({ sources: [gen, grid], active_headroom: active(), ...over }), "en", en.t);

const battery = (over: Partial<AdminActiveHeadroom> = {}) =>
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

describe("limitReading", () => {
  it("measures the load against the cap and names the generator, not the user's source name", () => {
    const r = read()!;
    expect(r.pct).toBeCloseTo(72);
    expect(r.markPct).toBe(90);
    expect(r.label).toBe("7.2 A of the generator's 10 A");
    expect(r.markLine).toBe("Switches devices off from 9 A");
  });

  it("rounds the percent and the mark to whole percents, like the household feed", () => {
    const r = read({ active_headroom: active({ room_a: 0.04, target_pct: 89.6 }) })!;
    expect(r.pct).toBe(90);
    expect(r.markPct).toBe(90);
  });

  it("says when over the size", () => {
    const r = read({ active_headroom: active({ room_a: -1.6 }) })!;
    expect(r.pct).toBeGreaterThan(100);
    expect(r.label).toBe("10.6 A of the generator's 10 A");
    expect(r.markLine).toBe("Over the limit · switches devices off from 9 A");
  });

  it("names the grid's limit", () => {
    const r = read({ active_headroom: active({ source_id: "grid" }) })!;
    expect(r.label).toBe("7.2 A of the grid's 10 A");
  });

  it("names the inverter's limit in kW", () => {
    const r = read({ active_headroom: battery(), sources: [] })!;
    expect(r.pct).toBe(51);
    expect(r.label).toBe("6.1 kW of the inverter's 12 kW");
    expect(r.markLine).toBe("Switches devices off from 10.8 kW");
  });

  it("uses watts when the watt cap binds, though both caps are set", () => {
    const r = read({
      active_headroom: active({ cap_w: 2300, binding: "w", target_w: 2070, room_w: 500, room_a: 1.8 }),
    })!;
    expect(r.label).toBe("1.6 kW of the generator's 2.3 kW");
    expect(r.pct).toBe(68);
    expect(r.markLine).toBe("Switches devices off from 2.1 kW");
  });

  it("has no reading without a cap or a mark", () => {
    expect(read({ active_headroom: active({ cap_a: null }) })).toBeUndefined();
    expect(read({ active_headroom: active({ target_pct: null }) })).toBeUndefined();
    expect(read({ active_headroom: null })).toBeUndefined();
  });
});
