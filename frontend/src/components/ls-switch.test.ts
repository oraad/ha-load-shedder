import { describe, expect, it } from "vitest";
import { LsSwitch } from "./ls-switch";
import { physicalDeclarations } from "../lib/css-guard.test-util";
import { listen, mount } from "./helpers.test-util";

type El = HTMLElement & { shadowRoot: ShadowRoot; checked: boolean; updateComplete: Promise<boolean> };
const sw = (el: El) => el.shadowRoot.querySelector("button")!;

describe("ls-switch", () => {
  it("mirrors checked and labels the switch", async () => {
    const el = await mount<El>("ls-switch", { checked: true, label: "Comfort" });
    expect(sw(el).getAttribute("role")).toBe("switch");
    expect(sw(el).getAttribute("aria-checked")).toBe("true");
    const id = sw(el).getAttribute("aria-labelledby")!;
    expect(el.shadowRoot.getElementById(id)!.textContent).toContain("Comfort");
    el.checked = false;
    await el.updateComplete;
    expect(sw(el).getAttribute("aria-checked")).toBe("false");
  });
  it("shows the visible label and names the switch with accessibleLabel when given", async () => {
    const el = await mount<El>("ls-switch", { checked: true, label: "Short", accessibleLabel: "Long name for screen readers" });
    expect(sw(el).getAttribute("aria-label")).toBe("Long name for screen readers");
    expect(sw(el).hasAttribute("aria-labelledby")).toBe(false);
    expect(el.shadowRoot.textContent).toContain("Short");
  });
  it("renders no visible text with an empty label and names the switch with accessibleLabel", async () => {
    const el = await mount<El>("ls-switch", { checked: true, label: "", accessibleLabel: "Load shedding" });
    expect(sw(el).getAttribute("aria-label")).toBe("Load shedding");
    expect(el.shadowRoot.querySelector("#label")).toBeNull();
    expect(sw(el).textContent!.trim()).toBe("");
  });
  it("uses the visible label as the name without accessibleLabel", async () => {
    const el = await mount<El>("ls-switch", { checked: true, label: "Short" });
    expect(sw(el).hasAttribute("aria-label")).toBe(false);
  });
  it.each([[true], [false]])("click asks for the opposite of %s without flipping itself", async (checked) => {
    const el = await mount<El>("ls-switch", { checked, label: "x" });
    const l = listen("ls-switch-change");
    sw(el).click();
    l.stop();
    expect(l.seen.map((e) => e.detail)).toEqual([{ checked: !checked }]);
    await el.updateComplete;
    expect(el.checked).toBe(checked);
    expect(sw(el).getAttribute("aria-checked")).toBe(String(checked));
  });
  it("is a native type=button element (Space and Enter activate it as a click in browsers)", async () => {
    const el = await mount<El>("ls-switch", { checked: false, label: "x" });
    expect(sw(el).tagName).toBe("BUTTON");
    expect(sw(el).getAttribute("type")).toBe("button");
  });
  it("fires nothing while disabled", async () => {
    const el = await mount<El>("ls-switch", { checked: false, label: "x", disabled: true });
    const l = listen("ls-switch-change");
    sw(el).click();
    l.stop();
    expect(sw(el).disabled).toBe(true);
    expect(l.seen).toEqual([]);
  });
  it("uses logical CSS only", () => {
    expect(physicalDeclarations(LsSwitch.styles.cssText)).toEqual([]);
  });
  it("draws the off state as a solid grey track with a light knob and a shadow, with enough contrast", () => {
    const css = LsSwitch.styles.cssText;
    const rule = (sel: string) => new RegExp(`${sel}\\s*\\{([^}]*)\\}`).exec(css)?.[1] ?? "";
    const track = rule("\\.track");
    expect(track).toMatch(/background:\s*color-mix\(in srgb, var\(--ls-text\) 50%, var\(--ls-surface\)\)/);
    expect(track).not.toMatch(/background:\s*transparent/);
    expect(track).toMatch(/border:\s*0/);
    const thumb = rule("\\.thumb");
    expect(thumb).toMatch(/background:\s*var\(--switch-unchecked-button-color,\s*#fafafa\)/);
    expect(thumb).toMatch(/box-shadow:\s*0 1px 2px/);
    expect(css).toMatch(/aria-checked="true"\]\s*\.track\s*\{[^}]*background:\s*var\(--ls-accent\)/);
  });
});
