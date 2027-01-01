import { describe, expect, it } from "vitest";
import { iconNames, mount, stubHaIcon } from "../../components/helpers.test-util";
import { createTranslator } from "../../i18n";
import { physicalDeclarations } from "../../lib/css-guard.test-util";
import { LsAdminItemHeader } from "./ls-admin-item-header";

type El = LsAdminItemHeader & { shadowRoot: ShadowRoot; updateComplete: Promise<boolean> };
const t = createTranslator("en").t;
stubHaIcon();
const trigger = (el: El) => el.shadowRoot.querySelector<HTMLButtonElement>("button[aria-haspopup=menu]")!;
const items = (el: El) => [...el.shadowRoot.querySelectorAll<HTMLElement>("[role=menuitem]")];
const make = (over: Record<string, unknown> = {}) =>
  mount<El>("ls-admin-item-header", {
    icon: "mdi:generator-stationary",
    name: "Generator",
    kind: "source",
    variant: "page",
    menu: { revert: true, openInHa: true, remove: true },
    pill: { text: "Running · 545 W", tone: "ok" },
    t,
    ...over,
  });

describe("ls-admin-item-header", () => {
  it("shows icon, name and pill", async () => {
    const el = await make();
    expect(iconNames(el)).toContain("mdi:generator-stationary");
    expect(el.shadowRoot.querySelector("h2")!.textContent).toContain("Generator");
    const pill = el.shadowRoot.querySelector("ls-status-pill") as HTMLElement & { label: string; tone: string };
    expect(pill.label).toBe("Running · 545 W");
    expect(pill.tone).toBe("ok");
  });

  it("a tier shows its level instead of an icon", async () => {
    const el = await make({ icon: undefined, level: 2, name: "Kitchen", kind: "tier", pill: undefined });
    expect(el.shadowRoot.querySelector("[data-level]")!.textContent).toBe("2");
    expect(el.shadowRoot.querySelector(".ico")).toBeNull();
    expect(el.shadowRoot.querySelector("ls-status-pill")).toBeNull();
  });

  it("the bar variant puts the pill under the bar", async () => {
    const el = await make({ variant: "bar" });
    expect(el.getAttribute("variant")).toBe("bar");
    expect(el.shadowRoot.querySelector(".bar ls-status-pill")).toBeNull();
    expect(el.shadowRoot.querySelector(".pill-row ls-status-pill")).not.toBeNull();
  });

  it("back fires ls-back", async () => {
    const el = await make();
    let fired = 0;
    el.addEventListener("ls-back", () => (fired += 1));
    const back = el.shadowRoot.querySelector<HTMLButtonElement>("button.back")!;
    expect(back.getAttribute("aria-label")).toBe("Back");
    back.click();
    expect(fired).toBe(1);
  });

  it("menu lists revert, open in Home Assistant and remove", async () => {
    const el = await make();
    expect(trigger(el).getAttribute("aria-label")).toBe("More actions for Generator");
    trigger(el).click();
    await el.updateComplete;
    expect(trigger(el).getAttribute("aria-expanded")).toBe("true");
    expect(items(el).map((i) => i.textContent!.trim())).toEqual([
      "Revert changes to this source",
      "Open in Home Assistant",
      "Remove",
    ]);
    const seen: Array<{ action: string; trigger: HTMLElement }> = [];
    el.addEventListener("ls-item-menu", (e) => seen.push((e as CustomEvent).detail));
    items(el)[2]!.click();
    await el.updateComplete;
    expect(seen.map((s) => s.action)).toEqual(["remove"]);
    expect(seen[0]!.trigger).toBe(trigger(el));
    expect(el.shadowRoot.querySelector("[role=menu]")).toBeNull();
  });

  it("names the kind in the revert entry", async () => {
    for (const [kind, word] of [
      ["tier", "tier"],
      ["load", "load"],
      ["input_group", "input group"],
    ] as const) {
      const el = await make({ kind });
      trigger(el).click();
      await el.updateComplete;
      expect(items(el)[0]!.textContent!.trim()).toBe(`Revert changes to this ${word}`);
    }
  });

  it("a new item has no Open in Home Assistant", async () => {
    const el = await make({ menu: { revert: true, openInHa: false, remove: true } });
    trigger(el).click();
    await el.updateComplete;
    expect(items(el).map((i) => i.dataset["action"])).toEqual(["revert", "remove"]);
  });

  it("Escape closes the menu and returns focus", async () => {
    const el = await make();
    trigger(el).focus();
    trigger(el).click();
    await el.updateComplete;
    expect(el.shadowRoot.activeElement).toBe(items(el)[0]);
    items(el)[0]!.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, composed: true }));
    await el.updateComplete;
    await el.updateComplete;
    expect(el.shadowRoot.querySelector("[role=menu]")).toBeNull();
    expect(el.shadowRoot.activeElement).toBe(trigger(el));
  });

  it("uses logical CSS only", () => {
    const css = (LsAdminItemHeader.styles as unknown as { cssText: string }[]).map((s) => s.cssText).join("\n");
    expect(physicalDeclarations(css)).toEqual([]);
  });
});
