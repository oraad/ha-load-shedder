import { describe, expect, it } from "vitest";
import { LsSegmented } from "./ls-segmented";
import { physicalDeclarations } from "../lib/css-guard.test-util";
import { listen, mount } from "./helpers.test-util";

type El = HTMLElement & { shadowRoot: ShadowRoot; updateComplete: Promise<boolean> };
const options = [
  { value: "a", label: "A" },
  { value: "b", label: "B" },
  { value: "c", label: "C" },
];
const radios = (el: El) => [...el.shadowRoot.querySelectorAll<HTMLButtonElement>('[role="radio"]')];
const arrow = (el: El, index: number, key: string) =>
  radios(el)[index]!.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));

describe("ls-segmented", () => {
  it("renders a labelled radiogroup with one checked radio and roving tabindex", async () => {
    const el = await mount<El>("ls-segmented", { options, value: "b", label: "Mode" });
    const group = el.shadowRoot.querySelector('[role="radiogroup"]')!;
    expect(group.getAttribute("aria-label")).toBe("Mode");
    expect(radios(el).map((r) => r.getAttribute("aria-checked"))).toEqual(["false", "true", "false"]);
    expect(radios(el).map((r) => r.tabIndex)).toEqual([-1, 0, -1]);
  });
  it("makes the first radio tabbable when nothing matches", async () => {
    const el = await mount<El>("ls-segmented", { options, value: "zzz", label: "Mode" });
    expect(radios(el).map((r) => r.tabIndex)).toEqual([0, -1, -1]);
  });
  it("marks the chosen segment as a part and tints it instead of filling it solid", async () => {
    const el = await mount<El>("ls-segmented", { options, value: "b", label: "Mode" });
    expect(radios(el).map((r) => r.getAttribute("part"))).toEqual(["segment", "segment selected", "segment"]);
    const css = LsSegmented.styles.cssText.replace(/\s+/g, " ");
    expect(css).toContain("--rgb-primary-color");
    expect(css).toMatch(/aria-checked="true"\] \{[^}]*rgba\(var\(--rgb-primary-color/);
    expect(css).not.toMatch(/aria-checked="true"\] \{[^}]*var\(--ls-accent-text\)/);
  });
  it("fills its container and colours only the chosen segment primary", () => {
    const css = LsSegmented.styles.cssText.replace(/\s+/g, " ");
    expect(css).not.toContain("max-inline-size");
    expect(css).toMatch(/\.group \{[^}]*inline-size: 100%/);
    expect(css).toMatch(/.group \{[^}]*box-sizing: border-box/);
    expect(css).toMatch(/ button \{[^}]*color: var\(--ls-text\)/);
    expect(css).not.toMatch(/ button \{[^}]*color: var\(--ls-accent\)/);
    expect(css).toMatch(/aria-checked="true"\] \{[^}]*color: var\(--ls-accent\)/);
  });
  it("is a rounded pill of 18 px", () => {
    expect(LsSegmented.styles.cssText.replace(/\s+/g, " ")).toMatch(/\.group \{[^}]*border-radius: 18px/);
  });
  it("click fires the value", async () => {
    const el = await mount<El>("ls-segmented", { options, value: "a", label: "Mode" });
    const l = listen("ls-segmented-change");
    radios(el)[2]!.click();
    l.stop();
    expect(l.seen.map((e) => e.detail)).toEqual([{ value: "c" }]);
  });
  it("ArrowRight selects the next option in LTR", async () => {
    const el = await mount<El>("ls-segmented", { options, value: "a", label: "Mode" });
    const l = listen("ls-segmented-change");
    arrow(el, 0, "ArrowRight");
    arrow(el, 0, "ArrowLeft");
    l.stop();
    expect(l.seen.map((e) => e.detail)).toEqual([{ value: "b" }, { value: "c" }]);
  });
  it("moves focus with the selection after an arrow key", async () => {
    const el = await mount<El>("ls-segmented", { options, value: "a", label: "Mode" });
    arrow(el, 0, "ArrowRight");
    expect(el.shadowRoot.activeElement).toBe(radios(el)[1]);
  });
  it("omits aria-label on the group when the label is empty", async () => {
    const el = await mount<El>("ls-segmented", { options, value: "a" });
    expect(el.shadowRoot.querySelector('[role="radiogroup"]')!.hasAttribute("aria-label")).toBe(false);
  });
  it("ArrowRight selects the previous option under a dir=rtl ancestor", async () => {
    const wrap = document.createElement("div");
    wrap.setAttribute("dir", "rtl");
    document.body.append(wrap);
    const el = document.createElement("ls-segmented") as El & Record<string, unknown>;
    Object.assign(el, { options, value: "b", label: "Mode" });
    wrap.append(el);
    await el.updateComplete;
    const l = listen("ls-segmented-change");
    arrow(el, 1, "ArrowRight");
    arrow(el, 1, "ArrowLeft");
    l.stop();
    expect(l.seen.map((e) => e.detail)).toEqual([{ value: "a" }, { value: "c" }]);
    wrap.remove();
  });
  it("wraps around at the ends and Home/End jump", async () => {
    const el = await mount<El>("ls-segmented", { options, value: "a", label: "Mode" });
    const l = listen("ls-segmented-change");
    arrow(el, 0, "ArrowLeft");
    arrow(el, 0, "End");
    arrow(el, 2, "Home");
    l.stop();
    expect(l.seen.map((e) => e.detail)).toEqual([{ value: "c" }, { value: "c" }, { value: "a" }]);
  });
  it("fires nothing while disabled", async () => {
    const el = await mount<El>("ls-segmented", { options, value: "a", label: "Mode", disabled: true });
    const l = listen("ls-segmented-change");
    radios(el)[1]!.click();
    arrow(el, 0, "ArrowRight");
    l.stop();
    expect(l.seen).toEqual([]);
  });
  it("squares the segment buttons so the group's own border shapes the control", () => {
    expect(LsSegmented.styles.cssText).toMatch(/button\s*\{[^}]*border-radius:\s*0;/);
  });
  it("lets the segments share the width so they stay on one row", () => {
    expect(LsSegmented.styles.cssText).toMatch(/button\s*\{[^}]*flex:\s*1 1 0;[^}]*min-inline-size:\s*0;/);
  });
  it("uses logical CSS only", () => {
    expect(physicalDeclarations(LsSegmented.styles.cssText)).toEqual([]);
  });

  it("focus() lands on the selected segment, else the first", async () => {
    const host = document.createElement("div");
    document.body.append(host);
    const el = await mount<El>("ls-segmented", { options, value: "c", label: "Mode" });
    host.append(el);
    el.focus();
    expect(el.shadowRoot.activeElement).toBe(radios(el)[2]);
    const none = await mount<El>("ls-segmented", { options, value: "", label: "Mode" });
    host.append(none);
    none.focus();
    expect(none.shadowRoot.activeElement).toBe(radios(none)[0]);
  });
  it("wrap is opt-in and leaves the default row alone", async () => {
    const plain = await mount<El>("ls-segmented", { options, value: "a", label: "Mode" });
    expect(plain.hasAttribute("wrap")).toBe(false);
    const wrapped = await mount<El>("ls-segmented", { options, value: "a", label: "Mode", wrap: true });
    expect(wrapped.hasAttribute("wrap")).toBe(true);
    const css = LsSegmented.styles.cssText.replace(/\s+/g, " ");
    expect(css).toMatch(/:host\(\[wrap\]\) \.group \{[^}]*flex-wrap: wrap/);
  });
});
