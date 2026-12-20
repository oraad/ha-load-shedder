import { describe, expect, it } from "vitest";
import "./ls-supply-header";
import { en, iconNames, mount, site, stubHaIcon } from "./helpers.test-util";

stubHaIcon();

type El = HTMLElement & { shadowRoot: ShadowRoot };
const mk = (s: unknown, t: unknown = en.t) => mount<El>("ls-supply-header", { site: s, t });
const text = (el: El) => el.shadowRoot.textContent!;

describe("ls-supply-header", () => {
  it("shows the supply text exactly as the entity reports it, with an icon", async () => {
    const el = await mk(site({ supplyText: "Battery" }));
    expect(text(el)).toContain("Supply: Battery");
    expect(el.shadowRoot.querySelector(".ls-icon")).not.toBeNull();
  });
  it.each(["battery", "off", "Grid", "grid_main", "الشبكة"])("shows %s unchanged with one neutral icon", async (s) => {
    const el = await mk(site({ supplyText: s }));
    expect(text(el)).toContain(`Supply: ${s}`);
    expect(iconNames(el)[0]).toBe("mdi:flash");
  });
  it("has no bundled supply words left", () => {
    for (const key of ["battery", "off", "undetermined", "ambiguous", "unknown"]) {
      expect(en.t(`supply.${key}`)).toBe(`supply.${key}`);
    }
  });
  it("shows Unavailable, like the rows, when there is no supply value", async () => {
    const el = await mk(site({ supplyText: "" }));
    expect(text(el)).toContain("Supply: Unavailable");
    expect(text(el)).not.toContain("Unknown");
    expect(iconNames(el)[0]).toBe("mdi:alert-circle-outline");
  });
  it("shows Unavailable in the language of the user", async () => {
    const fr = (await import("../i18n")).createTranslator("fr");
    expect(text(await mk(site({ supplyText: "" }), fr.t))).toContain(fr.t("common.unavailable"));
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
  it("rounds hours and minutes consistently", async () => {
    expect(text(await mk(site({ batteryRuntimeH: 0.995 })))).toContain("about 1 h left");
    expect(text(await mk(site({ batteryRuntimeH: 59.5 / 60 })))).toContain("about 1 h left");
    expect(text(await mk(site({ batteryRuntimeH: 59.4 / 60 })))).toContain("about 59 min left");
    expect(text(await mk(site({ batteryRuntimeH: 0.995 })))).not.toContain("60 min");
  });
  it.each([NaN, Infinity, -Infinity])("treats a runtime of %s as unknown", async (h) => {
    const el = await mk(site({ batteryRuntimeH: h }));
    expect(text(el)).not.toContain("left");
    expect(iconNames(el)).toHaveLength(1);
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
