import { describe, expect, it } from "vitest";
import type { LoadState, LoadView } from "../lib/hass-model";
import "./ls-load-row";
import { createTranslator } from "../i18n";
import { en, listen, load, mount, select, stubHaIcon } from "./helpers.test-util";

stubHaIcon();

const NOW = new Date("2026-12-19T12:00:00Z");
const STATES: LoadState[] = [
  "on",
  "shed",
  "restoring",
  "override",
  "locked_out",
  "unmanaged",
  "undetermined",
  "unavailable",
];

function row(over = {}, extra = {}) {
  return mount<HTMLElement & { shadowRoot: ShadowRoot }>("ls-load-row", {
    load: load(over),
    now: NOW,
    t: en.t,
    lang: en.lang,
    ...extra,
  });
}
const buttons = (el: HTMLElement) => [...el.shadowRoot!.querySelectorAll("button")];
const labels = (el: HTMLElement) => buttons(el).map((b) => b.textContent!.trim());

describe("ls-load-row", () => {
  const pill = (el: HTMLElement) => el.shadowRoot!.querySelector("ls-status-pill") as (HTMLElement & { label: string; icon: string; tone: string }) | null;
  it.each(STATES)("shows a text label and an icon for state %s", async (state) => {
    const p = pill(await row({ state, available: state !== "unavailable" }));
    expect(p).not.toBeNull();
    expect(p!.label).toBe(en.t(state === "override" ? "load.state_kept_on" : `state.${state}`));
    expect(en.t("load.state_kept_off")).toBe("Kept off");
    expect(p!.icon).toMatch(/^mdi:/);
  });
  it("uses a different mdi icon per state", async () => {
    const icons = new Set<string>();
    for (const state of STATES) icons.add(pill(await row({ state, available: state !== "unavailable" }))!.icon);
    expect(icons.size).toBe(STATES.length);
  });
  it("tones the pill by state", async () => {
    expect(pill(await row({ state: "on" }))!.tone).toBe("ok");
    expect(pill(await row({ state: "shed" }))!.tone).toBe("warning");
    expect(pill(await row({ state: "locked_out" }))!.tone).toBe("error");
    expect(pill(await row({ state: "unmanaged" }))!.tone).toBe("neutral");
  });
  it("falls back to a help icon for an unknown state", async () => {
    const el = await row({ state: "bogus" });
    expect(pill(el)!.icon).toBe("mdi:help-circle");
  });
  it("shows only the name and the state: no reason text, no ETA line", async () => {
    const el = await row({ state: "shed", reasonText: "Battery low", etaIso: "2026-12-19T12:12:00Z" });
    const text = el.shadowRoot!.textContent!;
    expect(text).toContain("Water heater");
    expect(text).not.toContain("Battery low");
    expect(text).not.toContain("Back");
    for (const note of el.shadowRoot!.querySelectorAll(".note")) expect(note.textContent!.trim()).toBe("");
  });
  it("shows no buttons for a running load, whatever the options", async () => {
    expect(buttons(await row())).toHaveLength(0);
    expect(buttons(await row({ state: "override" }))).toHaveLength(0);
  });
  it("shows no buttons without an override select", async () => {
    const el = await row({ override: undefined });
    expect(buttons(el)).toHaveLength(0);
    expect(pill(el)!.label).toBe("On");
  });
  it("shows no buttons when the override select is unavailable or has no options", async () => {
    expect(buttons(await row({ state: "shed", override: select({ available: false, current: "" }) }))).toHaveLength(0);
    expect(buttons(await row({ state: "shed", override: select({ options: [] }) }))).toHaveLength(0);
  });
  it("shows unavailable text and no buttons for an unavailable load", async () => {
    const el = await row({ state: "unavailable", available: false, reasonText: "", override: select() });
    expect(buttons(el)).toHaveLength(0);
    expect(pill(el)!.label).toBe("Unavailable");
    expect(el.shadowRoot!.textContent).toContain("Water heater");
  });
  it("never throws without props", async () => {
    const el = await mount<HTMLElement & { shadowRoot: ShadowRoot }>("ls-load-row", {});
    expect(el.shadowRoot).not.toBeNull();
  });
  it("sizes the note icon to its text", () => {
    const ctor = customElements.get("ls-load-row") as unknown as { styles: unknown };
    expect(JSON.stringify(ctor.styles)).toContain("--mdc-icon-size: 16px");
  });

  it("relies on shared 48 px styles", async () => {
    const ctor = customElements.get("ls-load-row") as unknown as { styles: unknown };
    expect(JSON.stringify(ctor.styles)).toContain("min-block-size: 48px");
  });
  describe("turn on now", () => {
    const opts = (...keepOn: number[]) => ["automatic", ...keepOn.map((m) => `keep_on_${m}`), "keep_off"];
    const withOpts = (state: string, options: string[], extra = {}) => ({
      state,
      override: select({ entityId: "select.heater_override", options }),
      ...extra,
    });
    it("offers one button, the shortest keep-on, for a shed load", async () => {
      const el = await row(withOpts("shed", opts(120, 60)));
      expect(labels(el)).toEqual(["Turn on now · 1 h"]);
      expect(buttons(el)[0]!.classList.contains("ls-primary")).toBe(false);
    });
    it.each([
      [[60, 120], "keep_on_60"],
      [[120, 30, 60], "keep_on_30"],
      [[45], "keep_on_45"],
    ])("sends the shortest option for %j", async (durations, expected) => {
      const el = await row(withOpts("shed", opts(...durations)));
      const { seen, stop } = listen("ls-select-option");
      buttons(el)[0]!.click();
      stop();
      expect(seen).toHaveLength(1);
      expect(seen[0]!.detail).toEqual({ entityId: "select.heater_override", option: expected });
      expect(seen[0]!.bubbles).toBe(true);
      expect(seen[0]!.composed).toBe(true);
    });
    it("names the load in the accessible name and contains the visible label", async () => {
      const primary = buttons(await row(withOpts("shed", opts(60))))[0]!;
      expect(primary.getAttribute("aria-label")).toBe("Turn on now · 1 h, Water heater");
      expect(primary.getAttribute("aria-label")).toContain(primary.textContent!.trim());
    });
    it.each(["on", "restoring", "override", "unmanaged", "undetermined", "locked_out", "unavailable"])(
      "does not offer it for a %s load",
      async (state) => {
        const el = await row(withOpts(state, opts(60, 120), { available: state !== "unavailable" }));
        expect(buttons(el)).toHaveLength(0);
      }
    );
    it("offers nothing without a keep-on option, or when every one is malformed", async () => {
      expect(buttons(await row(withOpts("shed", ["automatic", "keep_off"])))).toHaveLength(0);
      expect(buttons(await row(withOpts("shed", ["automatic", "keep_on_x", "keep_off"])))).toHaveLength(0);
    });
    it("ignores a malformed keep-on option", async () => {
      const el = await row(withOpts("shed", ["automatic", "keep_on_x", "keep_on_60", "keep_off"]));
      const { seen, stop } = listen("ls-select-option");
      buttons(el)[0]!.click();
      stop();
      expect(seen[0]!.detail.option).toBe("keep_on_60");
    });
    it("offers nothing for a load kept off: the state only", async () => {
      const el = await row(withOpts("shed", opts(60), { override: select({ current: "keep_off", options: opts(60) }) }));
      expect(buttons(el)).toHaveLength(0);
      expect(pill(el)!.label).toBe("Shed");
    });
    it("shows a device the engine reports as kept off (state override) as Kept off, with no button", async () => {
      const el = await row(
        withOpts("override", opts(60), {
          override: select({ current: "keep_off", options: opts(60) }),
          overrideUntilIso: "2026-12-19T14:00:00Z",
        })
      );
      expect(buttons(el)).toHaveLength(0);
      expect(pill(el)!.label).toBe("Kept off");
      expect(pill(el)!.tone).toBe("neutral");
      expect(pill(el)!.icon).not.toBe("mdi:check-circle");
      expect(el.shadowRoot!.textContent).not.toContain("Kept on");
    });
    it("keeps the same button element while Turn on now turns into Cancel", async () => {
      const el = await row(withOpts("shed", opts(60)));
      const button = buttons(el)[0]!;
      button.focus();
      (el as unknown as { load: unknown }).load = load({
        ...withOpts("shed", opts(60)),
        turnOnRequested: true,
        override: select({ entityId: "select.heater_override", current: "keep_on_60", options: opts(60) }),
      } as Partial<LoadView>);
      await (el as unknown as { updateComplete: Promise<boolean> }).updateComplete;
      expect(buttons(el)).toHaveLength(1);
      expect(buttons(el)[0]).toBe(button);
      expect(button.textContent!.trim()).toBe("Cancel");
      const { seen, stop } = listen("ls-select-option");
      button.click();
      stop();
      expect(seen[0]!.detail).toEqual({ entityId: "select.heater_override", option: "automatic" });
    });
    it("keeps the live region in place and fills it when the request starts", async () => {
      const el = await row(withOpts("shed", opts(60)));
      const region = el.shadowRoot!.querySelector("[aria-live=polite]")!;
      expect(region.textContent!.trim()).toBe("");
      (el as unknown as { load: unknown }).load = load({
        ...withOpts("shed", opts(60)),
        turnOnRequested: true,
      } as Partial<LoadView>);
      await (el as unknown as { updateComplete: Promise<boolean> }).updateComplete;
      expect(el.shadowRoot!.querySelector("[aria-live=polite]")).toBe(region);
      expect(region.textContent).toContain("Requested…");
      expect(region.querySelector(".ls-icon")).not.toBeNull();
    });
    const pending = (extra = {}) =>
      withOpts("shed", opts(60), {
        turnOnRequested: true,
        override: select({ entityId: "select.heater_override", current: "keep_on_60", options: opts(60) }),
        ...extra,
      });
    it("shows Requested… and Cancel, no Turn on now, while a request waits (backend sets keep_on_N)", async () => {
      for (const state of ["shed", "restoring"]) {
        const el = await row(pending({ state }));
        expect(labels(el)).toEqual(["Cancel"]);
        const live = el.shadowRoot!.querySelector("[aria-live=polite]")!;
        expect(live.textContent).toContain("Requested…");
        expect(el.shadowRoot!.textContent).not.toContain("Kept on until");
      }
    });
    it("Cancel of a pending request fires automatic", async () => {
      const el = await row(pending());
      const { seen, stop } = listen("ls-select-option");
      buttons(el)[0]!.click();
      stop();
      expect(seen[0]!.detail).toEqual({ entityId: "select.heater_override", option: "automatic" });
    });
    it("offers Turn on now again when the keep-on was refused (shed, no request)", async () => {
      const el = await row(pending({ turnOnRequested: false, overrideUntilIso: "2026-12-19T14:00:00Z" }));
      expect(labels(el)).toEqual(["Turn on now · 1 h"]);
      expect(el.shadowRoot!.textContent).not.toContain("Kept on until");
      expect(el.shadowRoot!.textContent).not.toContain("Requested");
    });
    it("shows Requested only when the backend says so", async () => {
      expect((await row(withOpts("shed", opts(60)))).shadowRoot!.textContent).not.toContain("Requested");
    });
    it("has no 'may be switched off again' line", async () => {
      const el = await row(withOpts("restoring", opts(60), { turnOnRequested: true }));
      expect(el.shadowRoot!.textContent).not.toContain("May be switched off again");
    });
    it.each([
      ["fr", "Allumer maintenant · 1 h", "Demandé…"],
      ["ar", "تشغيل الآن · 1 س", "تم الطلب…"],
    ])("is translated in %s", async (lang, turnOn, requested) => {
      const tr = createTranslator(lang);
      const idle = await row(withOpts("shed", opts(60)), { t: tr.t, lang: tr.lang });
      expect(labels(idle)[0]).toBe(turnOn);
      const el = await row(withOpts("shed", opts(60), { turnOnRequested: true }), { t: tr.t, lang: tr.lang });
      expect(el.shadowRoot!.textContent).toContain(requested);
    });
  });
  describe("cancel a manual keep-on", () => {
    const kept = (extra = {}) => ({
      state: "override",
      override: select({
        entityId: "select.heater_override",
        current: "keep_on_120",
        options: ["automatic", "keep_on_60", "keep_on_120", "keep_off"],
      }),
      overrideUntilIso: "2026-12-19T14:00:00Z",
      ...extra,
    });
    it("shows one Cancel button and the end time", async () => {
      const el = await row(kept());
      expect(labels(el)).toEqual(["Cancel"]);
      expect(buttons(el)[0]!.classList.contains("ls-primary")).toBe(false);
      expect(buttons(el)[0]!.getAttribute("aria-label")).toBe("Cancel: Water heater back to automatic");
      expect(el.shadowRoot!.textContent).toMatch(/Kept on until .*\d/);
      expect(el.shadowRoot!.textContent).not.toContain("Override until");
    });
    it("fires automatic", async () => {
      const el = await row(kept());
      const { seen, stop } = listen("ls-select-option");
      buttons(el)[0]!.click();
      stop();
      expect(seen).toHaveLength(1);
      expect(seen[0]!.detail).toEqual({ entityId: "select.heater_override", option: "automatic" });
    });
    it("omits the end time when unknown", async () => {
      const el = await row(kept({ overrideUntilIso: undefined }));
      expect(labels(el)).toEqual(["Cancel"]);
      expect(el.shadowRoot!.textContent).not.toContain("Kept on until");
    });
    it("shows the kept-on state word, not Override", async () => {
      expect(pill(await row(kept()))!.label).toBe("Kept on");
    });
    it("shows Cancel and the end time only while the load is in state override", async () => {
      const el = await row(kept({ state: "on" }));
      expect(buttons(el)).toHaveLength(0);
      expect(el.shadowRoot!.textContent).not.toContain("Kept on until");
    });
    it("offers no Cancel for an unavailable select", async () => {
      const el = await row(kept({ override: select({ current: "keep_on_60", available: false }) }));
      expect(buttons(el)).toHaveLength(0);
    });
    it("is translated", async () => {
      for (const lang of ["ar", "fr"] as const) {
        const tr = createTranslator(lang);
        const el = await row(kept(), { t: tr.t, lang: tr.lang });
        expect(labels(el)).toEqual([tr.t("load.cancel")]);
        expect(tr.t("load.cancel")).not.toBe("load.cancel");
        expect(buttons(el)[0]!.getAttribute("aria-label")).toBe(tr.t("load.cancel_named", { name: "Water heater" }));
      }
    });
  });
  describe("override select unavailable", () => {
    it("says so instead of silently dropping the buttons", async () => {
      const el = await row({ override: select({ available: false, current: "" }) });
      expect(buttons(el)).toHaveLength(0);
      expect(el.shadowRoot!.textContent).toContain("Override unavailable");
    });
    it("is translated", async () => {
      for (const lang of ["ar", "fr"] as const) {
        const tr = createTranslator(lang);
        const el = await row({ override: select({ available: false, current: "" }) }, { t: tr.t, lang: tr.lang });
        expect(tr.t("load.override_unavailable")).not.toBe("load.override_unavailable");
        expect(el.shadowRoot!.textContent).toContain(tr.t("load.override_unavailable"));
      }
    });
    it("is silent when the load itself is unavailable or has no override select", async () => {
      const gone = await row({ state: "unavailable", available: false, override: select({ available: false }) });
      expect(gone.shadowRoot!.textContent).not.toContain("Override unavailable");
      const none = await row({ override: undefined });
      expect(none.shadowRoot!.textContent).not.toContain("Override unavailable");
    });
    it("is not shown while the select works", async () => {
      expect((await row()).shadowRoot!.textContent).not.toContain("Override unavailable");
    });
  });
});
