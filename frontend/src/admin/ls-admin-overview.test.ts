import { describe, expect, it } from "vitest";
import { createTranslator } from "../i18n";
import { en, mount, stubHaIcon } from "../components/helpers.test-util";
import { physicalDeclarations } from "../lib/css-guard.test-util";
import "./ls-admin-overview";
import { overview } from "./fixtures.test-util";
import { deepText } from "./overview/deep-text.test-util";
import type { AdminOverview, SiteErrors } from "./ws";

stubHaIcon();
const NOW = new Date("2026-12-19T12:00:00Z");
type El = HTMLElement & { shadowRoot: ShadowRoot; updateComplete: Promise<boolean> };
const mountOverview = (over: Partial<AdminOverview> = {}, extra = {}) =>
  mount<El>("ls-admin-overview", { overview: overview(over), now: NOW, t: en.t, lang: en.lang, ...extra });
const tags = (el: El) => [...el.shadowRoot.querySelectorAll(".ls-cards > *")].map((node) => node.localName);

describe("ls-admin-overview", () => {
  it("shows the cards in the drawn order", async () => {
    expect(tags(await mountOverview())).toEqual([
      "ls-admin-power-card",
      "ls-admin-shedding-card",
      "ls-admin-sources-card",
      "ls-admin-tiers-card",
      "ls-admin-details-card",
    ]);
  });

  it("puts Finish setup first once the stored site is known and unfinished", async () => {
    const stored = { sources: {}, input_groups: {}, tiers: {}, loads: {}, options: {} } as never;
    const el = await mountOverview({}, { stored });
    expect(tags(el)[0]).toBe("ls-admin-setup-card");
  });

  it("shows no Problem pill until the stored site has loaded", async () => {
    const errors: SiteErrors = { s1: { sensor: "required" } };
    const before = await mountOverview({}, { storedErrors: errors });
    expect(deepText(before)).not.toContain("Problem");
    const stored = { sources: { s1: { name: "Grid" } }, input_groups: {}, tiers: {}, loads: {}, options: {} } as never;
    const after = await mountOverview({}, { storedErrors: errors, stored });
    expect(deepText(after)).toContain("Problem");
  });

  it("never throws without props", async () => {
    expect((await mount<El>("ls-admin-overview", {})).shadowRoot).not.toBeNull();
  });

  it("is translated", async () => {
    const fr = createTranslator("fr");
    const el = await mountOverview({}, { t: fr.t, lang: fr.lang });
    expect(deepText(el)).toContain(fr.t("admin.source.title"));
    expect(deepText(el)).toContain(fr.t("admin.tiers.title"));
  });

  it("uses logical CSS properties only", () => {
    const ctor = customElements.get("ls-admin-overview") as unknown as { elementStyles: { cssText: string }[] };
    expect(ctor.elementStyles.flatMap((s) => physicalDeclarations(s.cssText))).toEqual([]);
  });
});

describe("ls-admin-overview recommended", () => {
  const base = { sources: { b: { kind: "battery", name: "Battery", battery: {} } }, input_groups: {}, tiers: { t: {} }, loads: { l: {} }, options: {} };
  it("the note moves to Power now once setup is complete", async () => {
    const el = await mountOverview({ monitor_only: false }, { stored: base as never });
    expect(el.shadowRoot.querySelector("ls-admin-setup-card")).toBeNull();
    const power = el.shadowRoot.querySelector("ls-admin-power-card") as HTMLElement & { recommended?: { id: string } };
    expect(power.recommended).toEqual({ id: "b" });
  });
  it("while setup is open the card lists it and Power now has no note", async () => {
    const el = await mountOverview({ monitor_only: true }, { stored: base as never });
    const power = el.shadowRoot.querySelector("ls-admin-power-card") as HTMLElement & { recommended?: unknown };
    expect(power.recommended).toBeUndefined();
  });
});
