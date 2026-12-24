import { describe, expect, it } from "vitest";
import { createTranslator } from "../i18n";
import { en, iconNames, mount, stubHaIcon } from "../components/helpers.test-util";
import { physicalDeclarations } from "../lib/css-guard.test-util";
import "./ls-admin-load-why";
import { check } from "./fixtures.test-util";

stubHaIcon();
const NOW = new Date("2026-12-19T12:00:00Z");

type El = HTMLElement & { shadowRoot: ShadowRoot };
const why = (checks: unknown, extra = {}) =>
  mount<El>("ls-admin-load-why", { checks, now: NOW, t: en.t, lang: en.lang, ...extra });
const lines = (el: El) => [...el.shadowRoot.querySelectorAll("li")];

describe("ls-admin-load-why", () => {
  it("shows one line per check with label, result text and icon", async () => {
    const el = await why([
      check({ key: "tier", result: "ok" }),
      check({ key: "guard", result: "blocks", text: "Overload guard is active" }),
      check({ key: "override", result: "info" }),
    ]);
    const rows = lines(el);
    expect(rows).toHaveLength(3);
    expect(rows[0]!.textContent).toContain("Tier");
    expect(rows[0]!.textContent).toContain("OK");
    expect(rows[1]!.textContent).toContain("Overload guard");
    expect(rows[1]!.textContent).toContain("Blocks");
    expect(rows[1]!.textContent).toContain("Overload guard is active");
    expect(rows[2]!.textContent).toContain("Note");
    for (const row of rows) expect(row.querySelector(".ls-icon")).not.toBeNull();
  });

  it("uses a different icon per result", async () => {
    const el = await why([check({ result: "ok" }), check({ result: "blocks" }), check({ result: "info" })]);
    const names = [...el.shadowRoot.querySelectorAll("li")].map((li) =>
      li.querySelector("ha-icon")!.getAttribute("icon")
    );
    expect(new Set(names).size).toBe(3);
    expect(iconNames(el)).toHaveLength(3);
  });

  it("shows the params when there is no text, and nothing when there are neither", async () => {
    const el = await why([check({ params: { soc: 12 } }), check({ key: "lockout" })]);
    const rows = lines(el);
    expect(rows[0]!.textContent).toContain("soc");
    expect(rows[0]!.textContent).toContain("12");
    expect(rows[1]!.textContent).not.toContain("undefined");
  });

  it("shows the ETA", async () => {
    const el = await why([check({ eta: "2026-12-19T12:12:00Z" })]);
    expect(el.shadowRoot.textContent).toMatch(/Expected .*12/);
  });

  it("ignores an invalid or past ETA", async () => {
    const el = await why([check({ eta: "nope" }), check({ eta: "2026-12-19T11:00:00Z" })]);
    expect(el.shadowRoot.textContent).not.toContain("Expected");
  });

  it("falls back to the raw key for an unknown check", async () => {
    const el = await why([check({ key: "mystery" })]);
    expect(lines(el)[0]!.textContent).toContain("mystery");
  });

  it("shows an empty state", async () => {
    expect((await why([])).shadowRoot.textContent).toContain("No checks");
  });

  it("never throws without props or with a non-array", async () => {
    expect((await mount<El>("ls-admin-load-why", {})).shadowRoot).not.toBeNull();
    expect((await why(undefined)).shadowRoot.textContent).toContain("No checks");
  });

  it("is translated", async () => {
    const fr = createTranslator("fr");
    const el = await why([check({ key: "guard", result: "blocks" })], { t: fr.t, lang: fr.lang });
    expect(lines(el)[0]!.textContent).toContain(fr.t("admin.check.guard"));
    expect(lines(el)[0]!.textContent).toContain(fr.t("admin.result.blocks"));
  });

  it("uses logical CSS properties only", () => {
    const ctor = customElements.get("ls-admin-load-why") as unknown as { elementStyles: { cssText: string }[] };
    expect(ctor.elementStyles.flatMap((s) => physicalDeclarations(s.cssText))).toEqual([]);
  });
});
