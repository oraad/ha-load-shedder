import { describe, expect, it } from "vitest";
import { LsButton } from "./ls-button";
import { physicalDeclarations } from "../lib/css-guard.test-util";
import { iconNames, mount, stubHaIcon } from "./helpers.test-util";

type El = HTMLElement & { shadowRoot: ShadowRoot };
const button = (el: El) => el.shadowRoot.querySelector("button")!;

describe("ls-button", () => {
  it("defaults to outlined and renders its label", async () => {
    const el = await mount<El>("ls-button", { label: "Save" });
    expect(button(el).classList.contains("outlined")).toBe(true);
    expect(button(el).textContent).toContain("Save");
    expect(button(el).getAttribute("type")).toBe("button");
  });
  it("sets the variant class", async () => {
    const el = await mount<El>("ls-button", { label: "Save", variant: "filled" });
    expect(button(el).classList.contains("filled")).toBe(true);
  });
  it("has an outlined danger variant for a destructive first step", async () => {
    const el = await mount<El>("ls-button", { label: "Replace", variant: "danger-outlined" });
    expect(button(el).classList.contains("danger-outlined")).toBe(true);
  });
  it("renders an icon next to the label", async () => {
    stubHaIcon();
    const el = await mount<El>("ls-button", { label: "Save", icon: "mdi:play" });
    expect(iconNames(el)).toEqual(["mdi:play"]);
  });
  it("is aria-busy and swallows clicks while busy", async () => {
    const el = await mount<El>("ls-button", { label: "Save", busy: true });
    expect(button(el).getAttribute("aria-busy")).toBe("true");
    let clicks = 0;
    document.body.addEventListener("click", () => (clicks += 1), { once: true });
    button(el).click();
    expect(clicks).toBe(0);
  });
  it.each([["busy"], ["disabled"]])("swallows a click dispatched on the host while %s", async (prop) => {
    const el = await mount<El>("ls-button", { label: "Save", [prop]: true });
    let clicks = 0;
    document.body.addEventListener("click", () => (clicks += 1), { once: true });
    el.click();
    expect(clicks).toBe(0);
  });
  it("passes clicks through when idle", async () => {
    const el = await mount<El>("ls-button", { label: "Save" });
    expect(button(el).hasAttribute("aria-busy")).toBe(false);
    let clicks = 0;
    document.body.addEventListener("click", () => (clicks += 1), { once: true });
    button(el).click();
    expect(clicks).toBe(1);
  });
  it("disables the native button and swallows clicks", async () => {
    const el = await mount<El>("ls-button", { label: "Save", disabled: true });
    expect(button(el).disabled).toBe(true);
    let clicks = 0;
    document.body.addEventListener("click", () => (clicks += 1), { once: true });
    button(el).click();
    expect(clicks).toBe(0);
  });
  it("names the button for assistive technology when asked", async () => {
    const plain = await mount<El>("ls-button", { label: "Fix" });
    expect(button(plain).hasAttribute("aria-label")).toBe(false);
    const named = await mount<El>("ls-button", { label: "Fix", accessibleLabel: "Fix Grid" });
    expect(button(named).getAttribute("aria-label")).toBe("Fix Grid");
  });
  it("focuses its inner button", async () => {
    const el = await mount<El>("ls-button", { label: "Save" });
    el.focus();
    expect(el.shadowRoot.activeElement).toBe(button(el));
  });
  it("uses logical CSS only", () => {
    expect(physicalDeclarations(LsButton.styles.cssText)).toEqual([]);
  });
});
