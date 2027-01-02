import { describe, expect, it } from "vitest";
import { LsMeter } from "./ls-meter";
import { physicalDeclarations } from "../lib/css-guard.test-util";
import { mount } from "./helpers.test-util";

type El = HTMLElement & { shadowRoot: ShadowRoot };
const meter = (el: El) => el.shadowRoot.querySelector('[role="meter"]');

describe("ls-meter", () => {
  it("warns from 90", async () => {
    const el = await mount<El>("ls-meter", { value: 95, label: "95 % of the limit" });
    const m = meter(el)!;
    expect(m.classList.contains("warning")).toBe(true);
    expect(m.getAttribute("aria-valuenow")).toBe("95");
    expect(m.getAttribute("aria-valuemin")).toBe("0");
    expect(m.getAttribute("aria-valuemax")).toBe("100");
    expect(m.getAttribute("aria-valuetext")).toBe("95 % of the limit");
    expect(el.shadowRoot.textContent).toContain("95 % of the limit");
  });
  it("names the meter with aria-label, and omits it when name is empty", async () => {
    const named = await mount<El>("ls-meter", { value: 10, label: "10 %", name: "Supply load" });
    expect(meter(named)!.getAttribute("aria-label")).toBe("Supply load");
    const unnamed = await mount<El>("ls-meter", { value: 10, label: "10 %" });
    expect(meter(unnamed)!.hasAttribute("aria-label")).toBe(false);
  });
  it("errors from 100 and clamps the value", async () => {
    const el = await mount<El>("ls-meter", { value: 130, label: "over" });
    expect(meter(el)!.classList.contains("error")).toBe(true);
    expect(meter(el)!.getAttribute("aria-valuenow")).toBe("100");
  });
  it("draws a normal level in the success colour", () => {
    expect(LsMeter.styles.toString().replace(/\s+/g, " ")).toMatch(/\.ok \.fill \{ background: var\(--ls-success\)/);
  });
  it("is ok below the thresholds and clamps negatives", async () => {
    const el = await mount<El>("ls-meter", { value: -5, label: "low" });
    expect(meter(el)!.classList.contains("ok")).toBe(true);
    expect(meter(el)!.getAttribute("aria-valuenow")).toBe("0");
  });
  it("honours custom thresholds", async () => {
    const el = await mount<El>("ls-meter", { value: 50, label: "x", warnAt: 40, errorAt: 60 });
    expect(meter(el)!.classList.contains("warning")).toBe(true);
  });
  it("renders only the label for null", async () => {
    const el = await mount<El>("ls-meter", { value: null, label: "No limit set" });
    expect(meter(el)).toBeNull();
    expect(el.shadowRoot.textContent).toContain("No limit set");
  });
  it("colours the mark with the theme's text colour, not a hex", () => {
    const css = LsMeter.styles.toString().replace(/\s+/g, " ");
    expect(css).toMatch(/\.mark \{[^}]*background: var\(--ls-text\)/);
    expect(/\.mark \{[^}]*#[0-9a-f]{3,6}/i.test(css)).toBe(false);
  });
  it("draws no mark by default", async () => {
    const el = await mount<El>("ls-meter", { value: 50, label: "x" });
    expect(el.shadowRoot.querySelector(".mark")).toBeNull();
  });
  it("draws a hidden mark at markAt with a logical inset", async () => {
    const el = await mount<El>("ls-meter", { value: 50, label: "x", markAt: 90 });
    const mark = el.shadowRoot.querySelector(".mark") as HTMLElement;
    expect(mark.getAttribute("style")).toContain("inset-inline-start: 90%");
    expect(mark.getAttribute("aria-hidden")).toBe("true");
    expect(el.shadowRoot.querySelector('[role="meter"]')).not.toBeNull();
  });
  it("keeps a mark at 100 % inside the bar", async () => {
    const el = await mount<El>("ls-meter", { value: 50, label: "x", markAt: 100 });
    const mark = el.shadowRoot.querySelector(".mark") as HTMLElement;
    expect(mark.getAttribute("style")).toContain("inset-inline-start: calc(100% - 2px)");
  });
  it("warns at the mark and errors only above 100", async () => {
    const at = await mount<El>("ls-meter", { value: 90, label: "x", markAt: 90, warnAt: 90, errorAt: 100.0001 });
    expect(meter(at)!.classList.contains("warning")).toBe(true);
    const full = await mount<El>("ls-meter", { value: 100, label: "x", warnAt: 90, errorAt: 100.0001 });
    expect(meter(full)!.classList.contains("warning")).toBe(true);
    const over = await mount<El>("ls-meter", { value: 100.5, label: "x", warnAt: 90, errorAt: 100.0001 });
    expect(meter(over)!.classList.contains("error")).toBe(true);
  });
  it("draws no mark without a reading", async () => {
    const el = await mount<El>("ls-meter", { value: null, label: "x", markAt: 90 });
    expect(el.shadowRoot.querySelector(".mark")).toBeNull();
  });
  it("uses logical CSS only", () => {
    expect(physicalDeclarations(LsMeter.styles.cssText)).toEqual([]);
  });
});
