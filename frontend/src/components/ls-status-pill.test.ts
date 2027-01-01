import { describe, expect, it } from "vitest";
import { LsStatusPill } from "./ls-status-pill";
import { physicalDeclarations } from "../lib/css-guard.test-util";
import { iconNames, mount, stubHaIcon } from "./helpers.test-util";

type El = HTMLElement & { shadowRoot: ShadowRoot };

describe("ls-status-pill", () => {
  it.each([
    ["ok", "mdi:check-circle"],
    ["warning", "mdi:alert-circle-outline"],
    ["error", "mdi:close-circle"],
    ["neutral", "mdi:information-outline"],
  ] as const)("shows the %s icon and the label", async (tone, icon) => {
    stubHaIcon();
    const el = await mount<El>("ls-status-pill", { tone, label: "Grid on" });
    expect(iconNames(el)).toEqual([icon]);
    expect(el.shadowRoot.textContent).toContain("Grid on");
  });
  it("lets the host choose the icon", async () => {
    stubHaIcon();
    const el = await mount<El>("ls-status-pill", { tone: "ok", label: "x", icon: "mdi:play" });
    expect(iconNames(el)).toEqual(["mdi:play"]);
  });
  it("uses logical CSS only", () => {
    expect(physicalDeclarations(LsStatusPill.styles.cssText)).toEqual([]);
  });
  it("is a filled tint with no border, and keeps its icon", () => {
    const css = LsStatusPill.styles.cssText;
    expect(css).toMatch(/\.pill\s*\{[^}]*background:[^;]*--ls-pill-tint/);
    expect(css).toMatch(/\.pill\s*\{[^}]*border:\s*0/);
    expect(css).toMatch(/\.pill\s*\{[^}]*color:\s*color-mix\(in srgb, var\(--ls-pill-color\) 40%, var\(--ls-text\)\)/);
  });
  it("breaks at word boundaries, not inside a word", () => {
    expect(LsStatusPill.styles.cssText).toMatch(/\.pill\s*\{[^}]*overflow-wrap:\s*break-word;/);
  });
});
