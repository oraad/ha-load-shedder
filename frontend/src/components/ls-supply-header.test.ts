import { describe, expect, it } from "vitest";
import "./ls-supply-header";
import { en, mount, site } from "./helpers.test-util";

type El = HTMLElement & { shadowRoot: ShadowRoot };
const mk = (s: unknown, t: unknown = en.t) => mount<El>("ls-supply-header", { site: s, t });
const text = (el: El) => el.shadowRoot.textContent!;

describe("ls-supply-header", () => {
  it("shows the supply in words with an icon", async () => {
    const el = await mk(site({ supplyText: "battery" }));
    expect(text(el)).toContain("Battery");
    expect(el.shadowRoot.querySelector(".ls-icon")).not.toBeNull();
  });
  it.each(["off", "undetermined", "ambiguous", "unknown"])("translates supply %s", async (s) => {
    expect(text(await mk(site({ supplyText: s })))).toContain(en.t(`supply.${s}`));
  });
  it("shows a source without a bundled label as readable text", async () => {
    expect(text(await mk(site({ supplyText: "grid_main" })))).toContain("grid main");
  });
  it("shows unknown when there is no supply value", async () => {
    expect(text(await mk(site({ supplyText: "" })))).toContain("Unknown");
  });
  it("shows the battery runtime in words", async () => {
    expect(text(await mk(site({ batteryRuntimeH: 5.2 })))).toContain("about 5 h left");
    expect(text(await mk(site({ batteryRuntimeH: 0.5 })))).toContain("about 30 min left");
  });
  it("omits the runtime when unknown", async () => {
    expect(text(await mk(site()))).not.toContain("left");
  });
  it("shows the monitor-only notice only when monitorOnly", async () => {
    const on = await mk(site({ monitorOnly: true }));
    expect(on.shadowRoot.querySelector('[role="status"]')!.textContent).toContain("Monitor only: nothing is switched");
    expect(text(await mk(site()))).not.toContain("Monitor only");
  });
  it("never throws without a site", async () => {
    expect((await mk(undefined)).shadowRoot).not.toBeNull();
  });
});
