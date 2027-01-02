import { describe, expect, it } from "vitest";
import { LsSwitch } from "./ls-switch";
import { physicalDeclarations } from "../lib/css-guard.test-util";
import { listen, mount } from "./helpers.test-util";

type El = HTMLElement & { shadowRoot: ShadowRoot; checked: boolean; updateComplete: Promise<boolean> };
const sw = (el: El) => el.shadowRoot.querySelector("button")!;

describe("ls-switch", () => {
  it("starts its label at the inline start", () => {
    const css = (LsSwitch.styles as unknown as { cssText: string }).cssText;
    expect(css).toMatch(/text-align:\s*start/);
  });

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
    const el = await mount<El>("ls-switch", {
      checked: true,
      label: "Short",
      accessibleLabel: "Long name for screen readers",
    });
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
  const css = () => LsSwitch.styles.cssText;
  const rule = (sel: string) => new RegExp(`${sel}\\s*\\{([^}]*)\\}`).exec(css())?.[1] ?? "";
  it("draws the off state as a solid grey track with a light knob and a shadow", () => {
    const track = rule("\\.track");
    expect(track).toMatch(/background:\s*color-mix\(in srgb, var\(--ls-text\) 50%, var\(--ls-surface\)\)/);
    expect(track).not.toMatch(/background:\s*transparent/);
    expect(track).toMatch(/border:\s*0/);
    const thumb = rule("\\.thumb");
    expect(thumb).toMatch(/background:\s*var\(--switch-unchecked-button-color,\s*#fafafa\)/);
    expect(thumb).toMatch(/box-shadow:\s*0 1px 2px/);
  });
  it("draws the on state HA-style: a light primary track and an overhanging primary knob", () => {
    expect(css()).toMatch(
      /aria-checked="true"\]\s*\.track\s*\{[^}]*background:\s*var\(--switch-checked-track-color,\s*color-mix\(in srgb, var\(--ls-accent\) 50%, transparent\)\)/
    );
    expect(css()).toMatch(
      /aria-checked="true"\]\s*\.thumb\s*\{[^}]*background:\s*var\(--switch-checked-button-color,\s*var\(--ls-accent\)\)/
    );
  });
  it("shares one geometry: a 34 x 14 track with a 20 px knob overhanging it in both states", () => {
    const track = rule("\\.track");
    expect(track).toMatch(/inline-size:\s*34px/);
    expect(track).toMatch(/block-size:\s*14px/);
    const thumb = rule("\\.thumb");
    expect(thumb).toMatch(/inline-size:\s*20px/);
    expect(thumb).toMatch(/block-size:\s*20px/);
    expect(thumb).toMatch(/inset-block-start:\s*-3px/);
    expect(thumb).toMatch(/inset-inline-start:\s*-2px/);
    expect(css()).toMatch(/aria-checked="true"\]\s*\.thumb\s*\{[^}]*inset-inline-start:\s*16px/);
    // Both states carry a ring so the knob stays 3:1 against the surface.
    expect(thumb).toMatch(/0 0 0 1px color-mix\(in srgb, var\(--ls-text\) 50%, var\(--ls-surface\)\)/);
  });
  it("keeps a 48 px target that does not set the height of the row it sits in", () => {
    expect(css()).toMatch(/:host\s*\{[^}]*display:\s*inline-flex[^}]*block-size:\s*24px/);
    expect(css()).toMatch(
      /button\s*\{[^}]*min-block-size:\s*48px[^}]*min-inline-size:\s*48px[^}]*margin-block:\s*-12px/
    );
    expect(css()).toMatch(/button:focus-visible\s*\{[^}]*outline:\s*2px solid var\(--ls-accent\)/);
  });

  it("links its description to the control and draws it in its own shadow", async () => {
    const el = await mount<El>("ls-switch", { label: "Limit", description: "Only while on" });
    const id = sw(el).getAttribute("aria-describedby")!;
    expect(el.shadowRoot.getElementById(id)!.textContent).toBe("Only while on");
    expect(sw(el).hasAttribute("aria-invalid")).toBe(false);
  });
  it("invalid and an error text set aria-invalid and describe the switch by the error", async () => {
    const el = await mount<El>("ls-switch", { label: "Limit", invalid: true });
    expect(sw(el).getAttribute("aria-invalid")).toBe("true");
    expect(sw(el).hasAttribute("aria-describedby")).toBe(false);
    const withText = await mount<El>("ls-switch", { label: "Limit", description: "Help", errorText: "Broken" });
    expect(sw(withText).getAttribute("aria-invalid")).toBe("true");
    const ids = sw(withText).getAttribute("aria-describedby")!.split(" ");
    expect(ids.map((id) => withText.shadowRoot.getElementById(id)!.textContent!.trim())).toEqual(["Help", "⚠Broken"]);
  });
  it("renders exactly as before without a description", async () => {
    const el = await mount<El>("ls-switch", { checked: true, label: "", accessibleLabel: "Tier" });
    expect(sw(el).hasAttribute("aria-describedby")).toBe(false);
    expect(sw(el).hasAttribute("aria-invalid")).toBe(false);
    expect(el.shadowRoot.querySelector(".description, .error")).toBeNull();
    expect(el.hasAttribute("described")).toBe(false);
  });
});
