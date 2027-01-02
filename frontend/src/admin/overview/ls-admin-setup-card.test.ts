import { describe, expect, it } from "vitest";
import { deepText } from "./deep-text.test-util";
import { en, listen, mount, stubHaIcon } from "../../components/helpers.test-util";
import "./ls-admin-setup-card";
import type { SetupState } from "./setup-steps";

stubHaIcon();
type El = HTMLElement & { shadowRoot: ShadowRoot; updateComplete: Promise<boolean> };

const problem = { id: "grid", name: "Grid", message: "No sensor tells whether grid power is there" };
const state = (over: Partial<SetupState> = {}): SetupState => ({
  done: 1,
  total: 5,
  complete: false,
  steps: [
    { key: "sources", done: true, summary: "Sources: 4" },
    { key: "problems", done: false, problems: [problem] },
    { key: "tiers", done: false },
    { key: "loads", done: false },
    { key: "monitor", done: false },
  ],
  ...over,
});
const card = (setup: SetupState | undefined) => mount<El>("ls-admin-setup-card", { setup, t: en.t });
const buttons = (el: El) =>
  [...el.shadowRoot.querySelectorAll("ls-button")] as (HTMLElement & { variant: string; label: string })[];
const byLabel = (el: El, label: string) => buttons(el).find((b) => b.label === label)!;

describe("ls-admin-setup-card", () => {
  it("names the step count and shows the done step with its summary", async () => {
    const el = await card(state());
    const text = deepText(el);
    expect(text).toContain("Finish setup");
    expect(text).toContain("1 of 5 done");
    expect(text).toContain("Add power sources");
    expect(text).toContain("Sources: 4");
  });

  it("Fix is filled and fires ls-fix", async () => {
    const el = await card(state());
    const seen = listen("ls-fix");
    const fix = byLabel(el, "Fix");
    expect(fix.variant).toBe("filled");
    expect(el.shadowRoot.textContent).toContain("Fix Grid");
    expect(el.shadowRoot.textContent).toContain(problem.message);
    fix.click();
    seen.stop();
    expect(seen.seen.map((e) => e.detail)).toEqual([{ id: "grid" }]);
  });

  it("the next step is a text Start while a problem exists, filled otherwise", async () => {
    const withProblem = await card(state());
    expect(byLabel(withProblem, "Start").variant).toBe("text");
    expect(withProblem.shadowRoot.textContent).toContain("groups that switch off together");
    const seen = listen("ls-navigate");
    byLabel(withProblem, "Start").click();
    const clean = await card(
      state({
        steps: [
          { key: "sources", done: true, summary: "Sources: 4" },
          { key: "problems", done: true },
          { key: "tiers", done: false },
          { key: "loads", done: false },
          { key: "monitor", done: false },
        ],
      })
    );
    byLabel(clean, "Start").click();
    seen.stop();
    expect(byLabel(clean, "Start").variant).toBe("filled");
    expect(seen.seen.map((e) => e.detail)).toEqual([{ section: "tiers" }, { section: "tiers" }]);
  });

  it("later steps are muted without a description", async () => {
    const el = await card(state());
    const rows = [...el.shadowRoot.querySelectorAll("[data-step]")] as HTMLElement[];
    const loads = rows.find((r) => r.dataset["step"] === "loads")!;
    expect(loads.classList.contains("muted")).toBe(true);
    expect(loads.textContent).toContain("Add loads");
    expect(loads.textContent).not.toContain("the devices Load Shedder switches");
    expect(loads.querySelector("ls-button")).toBeNull();
    expect(loads.textContent).toContain("4");
  });

  it("Fix, Start and Turn off have distinct accessible names", async () => {
    const el = await card(state());
    const names = (e: El) => buttons(e).map((b) => (b as unknown as { accessibleLabel: string }).accessibleLabel);
    expect(names(el)).toEqual(["Fix Grid", "Start: Create tiers"]);
    const last = await card(
      state({
        done: 4,
        steps: [
          { key: "sources", done: true },
          { key: "problems", done: true },
          { key: "tiers", done: true },
          { key: "loads", done: true },
          { key: "monitor", done: false },
        ],
      })
    );
    expect(names(last)).toEqual(["Turn off monitor only"]);
  });

  it("the monitor-only step reads Turn off and asks to turn it off", async () => {
    const el = await card(
      state({
        done: 4,
        steps: [
          { key: "sources", done: true },
          { key: "problems", done: true },
          { key: "tiers", done: true },
          { key: "loads", done: true },
          { key: "monitor", done: false },
        ],
      })
    );
    const seen = listen("ls-monitor-only");
    const turnOff = byLabel(el, "Turn off");
    expect(turnOff.variant).toBe("filled");
    expect(el.shadowRoot.textContent).toContain("let Load Shedder switch devices");
    turnOff.click();
    seen.stop();
    expect(seen.seen.map((e) => e.detail.enabled)).toEqual([false]);
  });

  it("no checklist until the site config is loaded", async () => {
    expect((await card(undefined)).shadowRoot.textContent!.trim()).toBe("");
  });

  it("no checklist when setup is complete", async () => {
    const el = await card(state({ done: 5, complete: true }));
    expect(el.shadowRoot.textContent!.trim()).toBe("");
  });
});

describe("ls-admin-setup-card recommended", () => {
  it("the card lists it under the steps", async () => {
    const el = await card(state({ recommended: { id: "battery" } }));
    const row = el.shadowRoot.querySelector('[data-step="recommended"]')!;
    expect(row).not.toBeNull();
    expect(row.textContent).toContain("Recommended: set your inverter's maximum output");
    expect(row.textContent).toContain("so Load Shedder can protect it while on battery");
    const rows = [...el.shadowRoot.querySelectorAll(".row")];
    expect(rows[rows.length - 1]).toBe(row);
    expect(deepText(el)).toContain("1 of 5 done");
  });

  it("Set it fires ls-fix with the battery and the field", async () => {
    const el = await card(state({ recommended: { id: "battery" } }));
    const seen = listen("ls-fix");
    const set = byLabel(el, "Set it");
    expect(set.variant).toBe("text");
    set.click();
    seen.stop();
    expect(seen.seen.map((e) => e.detail)).toEqual([
      { id: "battery", section: "sources", field: "battery.inverter_limit_w" },
    ]);
  });

  it("no row without a recommendation", async () => {
    const el = await card(state());
    expect(el.shadowRoot.querySelector('[data-step="recommended"]')).toBeNull();
  });
});
