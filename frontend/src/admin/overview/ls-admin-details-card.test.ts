import { describe, expect, it } from "vitest";
import { physicalDeclarations } from "../../lib/css-guard.test-util";
import { deepText } from "./deep-text.test-util";
import { en, mount, stubHaIcon } from "../../components/helpers.test-util";
import { overview, source } from "../fixtures.test-util";
import type { AdminOverview } from "../ws";
import "./ls-admin-details-card";

stubHaIcon();
type El = HTMLElement & { shadowRoot: ShadowRoot; updateComplete: Promise<boolean> };
const card = (over: Partial<AdminOverview> = {}) =>
  mount<El>("ls-admin-details-card", { overview: overview(over), t: en.t, lang: "en" });
const toggle = (el: El) => el.shadowRoot.querySelector("button.toggle") as HTMLButtonElement;
const open = async (el: El) => {
  toggle(el).click();
  await el.updateComplete;
  return deepText(el);
};

describe("ls-admin-details-card", () => {
  it("Details is closed by default", async () => {
    const el = await card();
    expect(toggle(el).getAttribute("aria-expanded")).toBe("false");
    const text = deepText(el);
    expect(text).toContain("Details");
    expect(text).toContain("How Load Shedder decided");
    expect(text).not.toContain("Supply");
    const opened = await open(el);
    expect(toggle(el).getAttribute("aria-expanded")).toBe("true");
    expect(opened).toContain("Supply");
    expect(opened).toContain("Battery: Grid voltage lost");
    expect(opened).toContain("Also possible");
  });

  it("names the candidates and never shows their ids", async () => {
    const el = await card({
      supply: {
        state: "ambiguous",
        source: "Grid / Generator",
        candidates: ["sub_grid", "sub_gone", "sub_gen"],
        evidence: "both read on",
      },
      sources: [source({ id: "sub_grid", name: "Grid" }), source({ id: "sub_gen", name: "Generator" })],
    });
    const text = await open(el);
    expect(text).toContain("Grid, Removed device or source, Generator");
    expect(text).toContain("Can't tell which source supplies the house: both read on");
    expect(text).not.toContain("sub_");
    expect(text).not.toContain("Grid / Generator");
  });

  it("says over by, not a negative room, when the limit is exceeded", async () => {
    const el = await card({
      active_headroom: {
        source_id: "s1",
        room_w: -120.4,
        room_a: -0.5,
        cap_w: null,
        cap_a: 10,
        target_pct: 90,
        target_a: 10,
        target_w: 2360,
        limit_kind: "breaker",
        binding: "a",
      },
    });
    const text = await open(el);
    expect(text).toContain("Grid room over by 0.5 A · 120 W past the 10 A target");
    expect(text).not.toMatch(/-\d/);
  });

  it("says None when nothing else is possible", async () => {
    const el = await card({ supply: { state: "s1", source: "Grid", candidates: [], evidence: "" } });
    const text = await open(el);
    expect(text).toContain("None");
    expect(text).not.toContain("Grid:");
  });

  it("shows the room and its target in words", async () => {
    const el = await card({
      sources: [source({ id: "s1", name: "Generator" })],
      active_headroom: {
        source_id: "s1",
        room_w: 280.4,
        room_a: 1.24,
        cap_w: null,
        cap_a: 10,
        target_pct: 90,
        target_a: 10,
        target_w: 2360,
        limit_kind: "breaker",
        binding: "a",
      },
    });
    expect(await open(el)).toContain("Generator room 1.2 A · 280 W left before the 10 A target");
  });

  it("flags a source over its target or active limit", async () => {
    const el = await card({
      sources: [source({ headroom: { watts: -1, amps: null, binding: "w", over_target: true, over_cap: true } })],
    });
    const text = await open(el);
    expect(text).toContain("Over target Grid");
    expect(text).toContain("Over the active limit Grid · Active limit: 3 kW");
  });

  it("shows the battery when present", async () => {
    expect(await open(await card({ battery: { soc: 78, runtime_h: 5 } }))).toContain("Battery 78 % · about 5 h left");
    expect(await open(await card({ battery: null }))).not.toContain("Battery 78");
  });

  it("readings update about every 3 min", async () => {
    const el = await card({
      sources: [source({ update_interval_s: 60 }), source({ id: "g", update_interval_s: 180 })],
    });
    expect(await open(el)).toContain("Readings update about every 3 min");
    const fast = await card({ sources: [source({ update_interval_s: 5.4 })] });
    expect(await open(fast)).toContain("about every 5 s");
    expect(await open(await card({ sources: [source({ update_interval_s: 30 })] }))).toContain("about every 30 s");
    expect(await open(await card({ sources: [source({ update_interval_s: 120 })] }))).toContain("about every 2 min");
  });

  it("no raw floats or ids in the details", async () => {
    const el = await card({
      sources: [source({ id: "src_9f", flow_w: 545.123456, update_interval_s: 179.7 })],
      active_headroom: {
        source_id: "src_9f",
        room_w: 280.123456,
        room_a: 1.2345678,
        cap_w: 3000,
        cap_a: null,
        target_pct: 90,
        target_a: 10.0001,
        target_w: 2360.5,
        limit_kind: "breaker",
        binding: "w",
      },
      battery: { soc: 77.777777, runtime_h: 4.6666 },
    });
    const text = await open(el);
    expect(text).not.toMatch(/\d\.\d{2,}/);
    expect(text).not.toContain("src_9f");
    expect(text).not.toMatch(/\b(null|undefined|true|false|NaN)\b/);
  });

  it("uses logical CSS properties only", () => {
    const ctor = customElements.get("ls-admin-details-card") as unknown as { elementStyles: { cssText: string }[] };
    expect(ctor.elementStyles.flatMap((s) => physicalDeclarations(s.cssText))).toEqual([]);
  });
});
