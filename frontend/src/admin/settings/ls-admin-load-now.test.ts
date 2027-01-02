import { afterEach, describe, expect, it, vi } from "vitest";
import { listen, mount } from "../../components/helpers.test-util";
import { createTranslator } from "../../i18n";
import { physicalDeclarations } from "../../lib/css-guard.test-util";
import type { HomeAssistant } from "../../types/hass";
import { deepText } from "../overview/deep-text.test-util";
import { adminLoad } from "../fixtures.test-util";
import type { AdminLoad } from "../ws";
import { LsAdminLoadNow } from "./ls-admin-load-now";

type El = HTMLElement & { shadowRoot: ShadowRoot; updateComplete: Promise<boolean> };
const t = createTranslator("en").t;
const NOW = new Date("2027-01-02T12:00:00Z");
const hass = (state: string): HomeAssistant =>
  ({ states: { "select.water_heater_override": { state } } }) as unknown as HomeAssistant;

async function card(load: AdminLoad, over: Record<string, unknown> = {}): Promise<El> {
  return mount<El>("ls-admin-load-now", {
    load,
    hass: hass("automatic"),
    t,
    lang: "en",
    now: NOW,
    draftAllowed: load.override_allowed,
    ...over,
  });
}
const segmented = (el: El) =>
  el.shadowRoot.querySelector("ls-segmented") as
    (HTMLElement & { options: { value: string; label: string }[]; value: string; disabled: boolean }) | null;

afterEach(() => void (document.body.innerHTML = ""));

describe("ls-admin-load-now", () => {
  it("one segment per override option in order", async () => {
    const el = await card(adminLoad());
    expect(segmented(el)!.options).toEqual([
      { value: "automatic", label: "Automatic" },
      { value: "keep_on_60", label: "On for 1 h" },
      { value: "keep_off", label: "Off" },
    ]);
    expect(deepText(el)).toContain("Takes effect at once. It is not part of your unsaved changes.");
  });

  it("choosing a segment fires select_override with the option", async () => {
    const el = await card(adminLoad());
    const seen = listen("ls-admin-action");
    segmented(el)!.dispatchEvent(
      new CustomEvent("ls-segmented-change", { detail: { value: "keep_on_60" }, bubbles: true, composed: true })
    );
    seen.stop();
    expect(seen.seen.map((e) => [e.detail.action, e.detail.entityId, e.detail.option])).toEqual([
      ["select_override", "select.water_heater_override", "keep_on_60"],
    ]);
  });

  it("highlight follows the select state, not the click", async () => {
    const el = await card(adminLoad(), { hass: hass("keep_off") });
    expect(segmented(el)!.value).toBe("keep_off");
    segmented(el)!.dispatchEvent(
      new CustomEvent("ls-segmented-change", { detail: { value: "keep_on_60" }, bubbles: true, composed: true })
    );
    await el.updateComplete;
    expect(segmented(el)!.value).toBe("keep_off");
  });

  it("busy while the call runs", async () => {
    const el = await card(adminLoad());
    let finish: (() => void) | undefined;
    el.addEventListener("ls-admin-action", (e) => {
      finish = (e as CustomEvent<{ done: () => void }>).detail.done;
    });
    segmented(el)!.dispatchEvent(
      new CustomEvent("ls-segmented-change", { detail: { value: "keep_off" }, bubbles: true, composed: true })
    );
    await el.updateComplete;
    expect(segmented(el)!.disabled).toBe(true);
    expect(el.shadowRoot.querySelector("[aria-busy='true']")).not.toBeNull();
    finish!();
    await el.updateComplete;
    expect(segmented(el)!.disabled).toBe(false);
  });

  it("no override entity shows the text", async () => {
    const el = await card(adminLoad({ override_entity_id: null, override_allowed: false }));
    expect(segmented(el)).toBeNull();
    expect(deepText(el)).toContain("People can't keep this device on or off by hand. Turn that on under Advanced.");
  });

  it("unsaved override_allowed adds the save line", async () => {
    const same = await card(adminLoad());
    expect(deepText(same)).not.toContain("Save to apply your change to this.");
    const el = await card(adminLoad(), { draftAllowed: false });
    expect(deepText(el)).toContain("Save to apply your change to this.");
  });

  it("locked out shows Clear lockout", async () => {
    const el = await card(adminLoad({ state: "locked_out", reason_text: "it failed to switch 3 times" }));
    expect(deepText(el)).toContain("Locked out · it failed to switch 3 times");
    expect(deepText(el)).toContain("Load Shedder leaves it alone until you clear the lockout.");
    const button = el.shadowRoot.querySelector("ls-button") as HTMLElement;
    const seen = listen("ls-admin-action");
    button.click();
    seen.stop();
    expect(seen.seen.map((e) => [e.detail.action, e.detail.entityId])).toEqual([
      ["clear_lockout", "sensor.heater_status"],
    ]);
  });

  it("Clear lockout hands focus on when the lockout clears: to Keep it, else to Why now", async () => {
    const el = await card(adminLoad({ state: "locked_out", reason_text: "it failed to switch 3 times" }));
    const seen = listen("ls-admin-action");
    (el.shadowRoot.querySelector("ls-button") as HTMLElement).click();
    seen.stop();
    const fallback = seen.seen[0]!.detail.fallback as () => HTMLElement | null | undefined;
    expect(typeof fallback).toBe("function");
    expect(fallback()).toBe(el.shadowRoot.querySelector("summary"));
    (el as El & { load: AdminLoad }).load = adminLoad({ state: "shed" });
    await el.updateComplete;
    expect(fallback()).toBe(segmented(el));
    const noKeep = await card(adminLoad({ state: "shed", override_entity_id: null, override_options: [] }));
    expect(segmented(noKeep)).toBeNull();
    expect(noKeep.shadowRoot.querySelector("summary")).not.toBeNull();
  });

  it("a locked-out load has no Keep it control or its lines, and gets them back once cleared", async () => {
    const locked = await card(adminLoad({ state: "locked_out", reason_text: "it failed to switch 3 times" }), {
      draftAllowed: false,
    });
    expect(segmented(locked)).toBeNull();
    expect(locked.shadowRoot.querySelector("ls-button")).not.toBeNull();
    const text = deepText(locked);
    expect(text).not.toContain("Keep it");
    expect(text).not.toContain("Takes effect at once");
    expect(text).not.toContain("Save to apply");
    expect(text).toContain("Load Shedder leaves it alone until you clear the lockout.");
    const cleared = await card(adminLoad({ state: "shed" }));
    expect(segmented(cleared)).not.toBeNull();
  });

  it("kept on reads the time", async () => {
    const el = await card(
      adminLoad({ state: "override", override_mode: "keep_on_120", override_until: "2027-01-02T14:00:00Z" })
    );
    expect(deepText(el)).toMatch(/Kept on until/);
  });

  it("only the state word is bold and every case reads with one separator", async () => {
    const line = (el: El) => el.shadowRoot.querySelector("p.state")!.textContent;
    const shed = await card(adminLoad({ state: "shed", reason_text: "the generator is near its limit" }));
    expect([...shed.shadowRoot.querySelectorAll("b")].map((b) => b.textContent)).toEqual(["Switched off"]);
    expect(line(shed)).toBe("Switched off · the generator is near its limit");
    const locked = await card(adminLoad({ state: "locked_out", reason_text: "it failed to switch 3 times" }));
    expect(line(locked)).toBe("Locked out · it failed to switch 3 times");
    const kept = await card(
      adminLoad({ state: "override", override_mode: "keep_on_120", override_until: "2027-01-02T14:00:00Z" })
    );
    expect([...kept.shadowRoot.querySelectorAll("b")].map((b) => b.textContent)).toEqual(["Kept on"]);
    expect(line(kept)).toMatch(/^Kept on until \d/);
    const off = await card(adminLoad({ state: "override", override_mode: "keep_off" }));
    expect(line(off)).toBe("Kept off");
  });

  it("an override entity with no options is unavailable, not switched off by hand", async () => {
    const el = await card(adminLoad({ override_options: [] }));
    expect(segmented(el)!.disabled).toBe(true);
    expect(deepText(el)).toContain("Keeping it on or off isn't available right now.");
    expect(deepText(el)).not.toContain("Turn that on");
  });

  it("focus goes back to the control once the call is over", async () => {
    const el = await card(adminLoad());
    let finish: (() => void) | undefined;
    el.addEventListener("ls-admin-action", (e) => {
      finish = (e as CustomEvent<{ done: () => void }>).detail.done;
    });
    const seg = segmented(el)!;
    const focus = vi.spyOn(seg, "focus");
    // A browser drops focus from a control that becomes disabled; the card hands it back after the call.
    seg.shadowRoot!.querySelector<HTMLButtonElement>("button")!.focus();
    seg.dispatchEvent(
      new CustomEvent("ls-segmented-change", { detail: { value: "keep_off" }, bubbles: true, composed: true })
    );
    await el.updateComplete;
    expect(focus).not.toHaveBeenCalled();
    finish!();
    await el.updateComplete;
    await new Promise((r) => setTimeout(r, 0));
    expect(segmented(el)!.disabled).toBe(false);
    expect(focus).toHaveBeenCalledTimes(1);
  });

  it("does not steal focus when the control was not focused", async () => {
    const el = await card(adminLoad());
    let finish: (() => void) | undefined;
    el.addEventListener("ls-admin-action", (e) => {
      finish = (e as CustomEvent<{ done: () => void }>).detail.done;
    });
    const focus = vi.spyOn(segmented(el)!, "focus");
    segmented(el)!.dispatchEvent(
      new CustomEvent("ls-segmented-change", { detail: { value: "keep_off" }, bubbles: true, composed: true })
    );
    finish!();
    await el.updateComplete;
    await new Promise((r) => setTimeout(r, 0));
    expect(focus).not.toHaveBeenCalled();
  });

  it("the control has one accessible name", async () => {
    const el = await card(adminLoad());
    expect(el.shadowRoot.querySelector("[id='keep-label']")).toBeNull();
    expect(segmented(el)!.getAttribute("aria-labelledby")).toBeNull();
  });

  it("an unavailable select keeps the control disabled and says so", async () => {
    for (const state of ["unavailable", undefined]) {
      const el = await card(adminLoad(), {
        hass: state === undefined ? ({ states: {} } as unknown as HomeAssistant) : hass(state),
      });
      expect(segmented(el)!.disabled).toBe(true);
      expect(deepText(el)).toContain("Keeping it on or off isn't available right now.");
      expect(deepText(el)).not.toContain("Turn that on");
    }
  });

  it("why now is collapsed", async () => {
    const el = await card(adminLoad());
    const details = el.shadowRoot.querySelector("details") as HTMLDetailsElement;
    expect(details.open).toBe(false);
    expect(details.querySelector("summary")!.textContent).toContain("Why now");
    expect(el.shadowRoot.querySelector("ls-admin-load-why")).not.toBeNull();
  });

  it("uses logical CSS properties only", () => {
    const ctor = customElements.get("ls-admin-load-now") as unknown as { elementStyles: { cssText: string }[] };
    expect(ctor.elementStyles.flatMap((s) => physicalDeclarations(s.cssText))).toEqual([]);
  });

  it("Why now carries a disclosure marker that follows the state", async () => {
    const el = await card(adminLoad());
    const summary = el.shadowRoot.querySelector("summary")!;
    expect(summary.textContent).toContain("▸");
    const details = el.shadowRoot.querySelector("details")!;
    details.open = true;
    details.dispatchEvent(new Event("toggle"));
    await el.updateComplete;
    expect(el.shadowRoot.querySelector("summary")!.textContent).toContain("▾");
  });

  it("the closed marker is mirrored in rtl, the open one never", async () => {
    const el = await card(adminLoad());
    const css = (LsAdminLoadNow.styles as unknown as { cssText: string }[]).map((x) => x.cssText).join("\n");
    expect(css).toMatch(/\.ls-marker\[data-closed\]:dir\(rtl\)\s*\{\s*transform:\s*scaleX\(-1\)/);
    const marker = () => el.shadowRoot.querySelector(".ls-marker")!;
    expect(marker().hasAttribute("data-closed")).toBe(true);
    const details = el.shadowRoot.querySelector("details")!;
    details.open = true;
    details.dispatchEvent(new Event("toggle"));
    await el.updateComplete;
    expect(marker().hasAttribute("data-closed")).toBe(false);
  });
});
