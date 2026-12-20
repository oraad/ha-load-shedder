import { describe, expect, it } from "vitest";
import type { LoadState } from "../lib/hass-model";
import "./ls-load-row";
import { createTranslator } from "../i18n";
import { en, iconNames, listen, load, mount, select, stubHaIcon } from "./helpers.test-util";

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
  it.each(STATES)("shows a text label and an icon for state %s", async (state) => {
    const el = await row({ state, available: state !== "unavailable" });
    const stateEl = el.shadowRoot!.querySelector(`.ls-state.ls-state-${state}`);
    expect(stateEl).not.toBeNull();
    expect(stateEl!.textContent).toContain(en.t(`state.${state}`));
    expect(stateEl!.querySelector(".ls-icon")).not.toBeNull();
  });
  it("uses a different mdi icon per state", async () => {
    const icons = new Set<string>();
    for (const state of STATES) {
      const names = iconNames(await row({ state, available: state !== "unavailable" }));
      expect(names[0]).toMatch(/^mdi:/);
      icons.add(names[0]!);
    }
    expect(icons.size).toBe(STATES.length);
  });
  it("falls back to a help icon for an unknown state", async () => {
    const el = await row({ state: "bogus" });
    expect(iconNames(el)[0]).toBe("mdi:help-circle");
  });
  it("shows name, reason and ETA", async () => {
    const el = await row({
      state: "shed",
      reasonText: "Battery low",
      etaIso: "2026-12-19T12:12:00Z",
    });
    const text = el.shadowRoot!.textContent!;
    expect(text).toContain("Water heater");
    expect(text).toContain("Battery low");
    expect(text).toMatch(/Back .*12/);
  });
  it("omits the ETA line without etaIso or when it is past", async () => {
    expect((await row({ state: "shed" })).shadowRoot!.textContent).not.toContain("Back");
    expect((await row({ etaIso: "2026-12-19T11:00:00Z" })).shadowRoot!.textContent).not.toContain("Back");
  });
  it("shows the override end time", async () => {
    const el = await row({ state: "override", overrideUntilIso: "2026-12-19T14:00:00Z" });
    expect(el.shadowRoot!.textContent).toContain("Override until");
  });
  it("offers override buttons derived from the options", async () => {
    const el = await row();
    expect(labels(el)).toEqual(["Automatic", "Keep on 30 min", "Keep on 2 h", "Keep off"]);
  });
  it("does not hard-code durations", async () => {
    const el = await row({ override: select({ options: ["automatic", "keep_on_45"] }) });
    expect(labels(el)).toEqual(["Automatic", "Keep on 45 min"]);
  });
  it("marks the current choice with aria-pressed", async () => {
    const el = await row({ override: select({ current: "keep_on_30" }) });
    const pressed = Object.fromEntries(buttons(el).map((b) => [b.textContent!.trim(), b.getAttribute("aria-pressed")]));
    expect(pressed).toEqual({
      Automatic: "false",
      "Keep on 30 min": "true",
      "Keep on 2 h": "false",
      "Keep off": "false",
    });
  });
  it("fires ls-select-option with entityId and option, composed and bubbling", async () => {
    const el = await row();
    const { seen: events, stop } = listen("ls-select-option");
    buttons(el)[1]!.click();
    stop();
    expect(events).toHaveLength(1);
    expect(events[0]!.detail).toEqual({ entityId: "select.heater_override", option: "keep_on_30" });
    expect(events[0]!.bubbles).toBe(true);
    expect(events[0]!.composed).toBe(true);
  });
  it("hides keep-on buttons when locked out, keeps keep_off and automatic", async () => {
    const el = await row({ state: "locked_out" });
    expect(labels(el)).toEqual(["Automatic", "Keep off"]);
  });
  it("shows no buttons without an override select", async () => {
    const el = await row({ override: undefined });
    expect(buttons(el)).toHaveLength(0);
    expect(el.shadowRoot!.textContent).toContain("On");
  });
  it("shows no buttons when the override select is unavailable or has no options", async () => {
    expect(buttons(await row({ override: select({ available: false, current: "" }) }))).toHaveLength(0);
    expect(buttons(await row({ override: select({ options: [] }) }))).toHaveLength(0);
  });
  it("shows unavailable text and no buttons for an unavailable load", async () => {
    const el = await row({ state: "unavailable", available: false, reasonText: "", override: select() });
    expect(buttons(el)).toHaveLength(0);
    expect(el.shadowRoot!.textContent).toContain("Unavailable");
    expect(el.shadowRoot!.textContent).toContain("Water heater");
  });
  it("never throws without props", async () => {
    const el = await mount<HTMLElement & { shadowRoot: ShadowRoot }>("ls-load-row", {});
    expect(el.shadowRoot).not.toBeNull();
  });
  it("gives every button an accessible name and relies on shared 48 px styles", async () => {
    const el = await row();
    for (const b of buttons(el)) expect((b.getAttribute("aria-label") ?? b.textContent!).trim()).not.toBe("");
    const ctor = customElements.get("ls-load-row") as unknown as { styles: unknown };
    expect(JSON.stringify(ctor.styles)).toContain("min-block-size: 48px");
  });
  it("is translated", async () => {
    const fr = (await import("../i18n")).createTranslator("fr");
    const el = await row({}, { t: fr.t, lang: fr.lang });
    expect(labels(el)[0]).toBe(fr.t("override.automatic"));
  });
  describe("kept-on explanation", () => {
    const keepOn = () => ({
      override: select({ current: "keep_on_60", options: ["automatic", "keep_on_60", "keep_off"] }),
    });
    it.each([
      ["en", "Kept on: it comes back when there is room."],
      ["fr", "Maintenue allumée : elle revient dès qu'il y a de la marge."],
      ["ar", "مُبقى مشغّلًا: يعود عند توفر القدرة المتاحة."],
    ])("is shown in %s for a shed load with keep-on", async (lang, text) => {
      const tr = createTranslator(lang);
      const el = await row({ state: "shed", ...keepOn() }, { t: tr.t, lang: tr.lang });
      expect(el.shadowRoot!.textContent).toContain(text);
    });
    it.each([
      ["a shed load with keep-off", { state: "shed", override: select({ current: "keep_off" }) }],
      ["a shed load on automatic", { state: "shed" }],
      ["an on load with keep-on", { state: "on", ...keepOn() }],
    ])("is not shown for %s", async (_name, over) => {
      const el = await row(over);
      expect(el.shadowRoot!.textContent).not.toContain("Kept on");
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
