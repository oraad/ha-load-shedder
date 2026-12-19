import { describe, expect, it } from "vitest";
import "./ls-supply-header";
import { en, iconNames, mount, site, stubHaIcon } from "./helpers.test-util";

stubHaIcon();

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
  it("shows a source without a bundled label unchanged, with a neutral icon", async () => {
    const el = await mk(site({ supplyText: "grid_main" }));
    expect(text(el)).toContain("Supply: grid_main");
    expect(iconNames(el)[0]).toBe("mdi:flash");
  });
  it("shows a translated supply text unchanged with a neutral icon", async () => {
    const el = await mk(site({ supplyText: "Grid" }));
    expect(text(el)).toContain("Grid");
    expect(iconNames(el)[0]).toBe("mdi:flash");
  });
  it.each([
    ["battery", "mdi:battery"],
    ["off", "mdi:power-plug-off"],
    ["undetermined", "mdi:help-circle"],
    ["ambiguous", "mdi:help-circle"],
    ["", "mdi:help-circle"],
  ])("uses icon for known supply %s", async (supplyText, icon) => {
    expect(iconNames(await mk(site({ supplyText })))[0]).toBe(icon);
  });
  it("picks the icon by the known word in another language", async () => {
    const fr = (await import("../i18n")).createTranslator("fr");
    expect(iconNames(await mk(site({ supplyText: "battery" }), fr.t))[0]).toBe("mdi:battery");
  });
  it("shows unknown when there is no supply value", async () => {
    expect(text(await mk(site({ supplyText: "" })))).toContain("Unknown");
  });
  it("shows the battery runtime in words", async () => {
    expect(text(await mk(site({ batteryRuntimeH: 5.2 })))).toContain("about 5 h left");
    expect(text(await mk(site({ batteryRuntimeH: 0.5 })))).toContain("about 30 min left");
  });
  it.each([0, -3, 0.004])("never reads about 1 min left for runtime %s h", async (h) => {
    const t = text(await mk(site({ batteryRuntimeH: h })));
    expect(t).toContain("less than a minute left");
    expect(t).not.toContain("1 min");
  });
  it("shows one minute from half a minute up", async () => {
    expect(text(await mk(site({ batteryRuntimeH: 1 / 60 })))).toContain("about 1 min left");
  });
  it("translates the empty runtime", async () => {
    for (const lang of ["ar", "fr"] as const) {
      const tr = (await import("../i18n")).createTranslator(lang);
      expect(tr.t("supply.runtime_none")).not.toBe("supply.runtime_none");
      expect(text(await mk(site({ batteryRuntimeH: 0 }), tr.t))).toContain(tr.t("supply.runtime_none"));
    }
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
