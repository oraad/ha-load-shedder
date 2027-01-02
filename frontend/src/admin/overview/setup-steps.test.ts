import { describe, expect, it } from "vitest";
import { en } from "../../components/helpers.test-util";
import { siteConfig } from "../settings/config.test-util";
import { setupSteps } from "./setup-steps";

const t = en.t;

describe("setupSteps", () => {
  it("a site with sources and a grid problem is 1 of 5 done with one problem row", () => {
    const state = setupSteps(
      siteConfig({ tiers: {}, loads: {} }),
      { grid: { evidence: "evidence_required" } },
      true,
      t
    );
    expect(state.done).toBe(1);
    expect(state.total).toBe(5);
    expect(state.complete).toBe(false);
    expect(state.steps.map((s) => [s.key, s.done])).toEqual([
      ["sources", true],
      ["problems", false],
      ["tiers", false],
      ["loads", false],
      ["monitor", false],
    ]);
    expect(state.steps[0]?.summary).toBe("Sources: 4");
    expect(state.steps[1]?.problems).toEqual([
      { id: "grid", name: "Grid", message: t("admin.error.evidence_required") },
    ]);
  });

  it("complete when every step is done", () => {
    const state = setupSteps(siteConfig(), {}, false, t);
    expect(state).toMatchObject({ done: 5, total: 5, complete: true });
  });

  it("site options problems are named Site options", () => {
    const state = setupSteps(siteConfig(), { options: { margin_w: "out_of_range" } }, false, t);
    expect(state.steps[1]?.problems).toEqual([
      { id: "options", name: "Site options", message: t("admin.error.out_of_range") },
    ]);
    expect(state.complete).toBe(false);
  });

  it("an item without errors is not a problem", () => {
    const state = setupSteps(siteConfig(), { grid: {} }, false, t);
    expect(state.steps[1]?.done).toBe(true);
  });
});

describe("setupSteps recommended", () => {
  const withBattery = (battery: Record<string, unknown>) => {
    const base = siteConfig();
    return siteConfig({
      sources: { ...base.sources, battery: { kind: "battery", name: "Battery", evidence: [], battery } },
    });
  };

  it("a battery without a limit is recommended", () => {
    const state = setupSteps(withBattery({ soc_entity: "sensor.soc" }), {}, false, t);
    expect(state.recommended).toEqual({ id: "battery" });
  });

  it("a battery with a limit sensor is not", () => {
    const state = setupSteps(
      withBattery({ soc_entity: "sensor.soc", inverter_limit_entity: "sensor.limit" }),
      {},
      false,
      t
    );
    expect(state.recommended).toBeUndefined();
    expect(setupSteps(withBattery({ inverter_limit_w: 12000 }), {}, false, t).recommended).toBeUndefined();
  });

  it("the recommendation is not counted", () => {
    const state = setupSteps(withBattery({}), {}, false, t);
    expect(state).toMatchObject({ done: 5, total: 5, complete: true, recommended: { id: "battery" } });
    expect(state.steps).toHaveLength(5);
  });
});
