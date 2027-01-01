import { describe, expect, it } from "vitest";
import { createTranslator } from "../../i18n";
import { mount, stubHaIcon } from "../../components/helpers.test-util";
import "./ls-admin-menu";

type El = HTMLElement & { shadowRoot: ShadowRoot; updateComplete: Promise<boolean> };
const t = createTranslator("en").t;
stubHaIcon();
const trigger = (el: El) => el.shadowRoot.querySelector<HTMLButtonElement>("button[aria-haspopup=menu]")!;
const items = (el: El) => [...el.shadowRoot.querySelectorAll<HTMLElement>("[role=menuitem]")];
const key = async (el: El, target: HTMLElement, k: string) => {
  target.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, composed: true }));
  await el.updateComplete;
};

describe("ls-admin-menu", () => {
  it("opens with Enter and closes with Escape returning focus", async () => {
    const el = await mount<El>("ls-admin-menu", { anyShed: true, releaseActive: false, t });
    expect(trigger(el).getAttribute("aria-label")).toBe("More actions");
    expect(trigger(el).getAttribute("aria-expanded")).toBe("false");
    expect(el.shadowRoot.querySelector("[role=menu]")).toBeNull();
    trigger(el).focus();
    trigger(el).click();
    await el.updateComplete;
    await el.updateComplete;
    expect(trigger(el).getAttribute("aria-expanded")).toBe("true");
    expect(items(el).map((i) => i.textContent!.trim())).toEqual([
      "Export settings",
      "Release all switched-off devices",
      "Open in Home Assistant",
    ]);
    expect(el.shadowRoot.activeElement).toBe(items(el)[0]);
    await key(el, items(el)[0]!, "ArrowDown");
    expect(el.shadowRoot.activeElement).toBe(items(el)[1]);
    await key(el, items(el)[1]!, "ArrowDown");
    await key(el, items(el)[2]!, "ArrowDown");
    expect(el.shadowRoot.activeElement).toBe(items(el)[0]);
    await key(el, items(el)[0]!, "Escape");
    expect(el.shadowRoot.querySelector("[role=menu]")).toBeNull();
    expect(el.shadowRoot.activeElement).toBe(trigger(el));
  });

  it("fires ls-menu with the action and closes", async () => {
    const el = await mount<El>("ls-admin-menu", { anyShed: true, releaseActive: false, t });
    const seen: unknown[] = [];
    el.addEventListener("ls-menu", (e) => seen.push((e as CustomEvent).detail));
    trigger(el).click();
    await el.updateComplete;
    items(el)[0]!.click();
    trigger(el).click();
    await el.updateComplete;
    items(el)[1]!.click();
    trigger(el).click();
    await el.updateComplete;
    items(el)[2]!.click();
    expect(seen).toEqual([{ action: "export" }, { action: "release_all" }, { action: "open_in_ha" }]);
  });

  it("Release all is disabled when nothing is shed", async () => {
    const el = await mount<El>("ls-admin-menu", { anyShed: false, releaseActive: false, t });
    trigger(el).click();
    await el.updateComplete;
    const release = items(el)[1]!;
    expect(release.getAttribute("aria-disabled")).toBe("true");
    const seen: unknown[] = [];
    el.addEventListener("ls-menu", (e) => seen.push(e));
    release.click();
    expect(seen).toEqual([]);
  });

  it("shows Cancel release while a release runs", async () => {
    const el = await mount<El>("ls-admin-menu", { anyShed: false, releaseActive: true, t });
    trigger(el).click();
    await el.updateComplete;
    expect(items(el)[1]!.textContent!.trim()).toBe("Cancel release");
    expect(items(el)[1]!.getAttribute("aria-disabled")).toBeNull();
    const seen: unknown[] = [];
    el.addEventListener("ls-menu", (e) => seen.push((e as CustomEvent).detail));
    items(el)[1]!.click();
    expect(seen).toEqual([{ action: "cancel_release" }]);
  });
});
