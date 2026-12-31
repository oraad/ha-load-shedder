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
    expect(p!.label).toBe(en.t(`state.${state}`));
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
    expect(pill(el)!.label).toBe("On");
  });
  it("shows no buttons when the override select is unavailable or has no options", async () => {
    expect(buttons(await row({ override: select({ available: false, current: "" }) }))).toHaveLength(0);
    expect(buttons(await row({ override: select({ options: [] }) }))).toHaveLength(0);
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
  describe("turn on now", () => {
    const opts = (...keepOn: number[]) => ["automatic", ...keepOn.map((m) => `keep_on_${m}`), "keep_off"];
    const withOpts = (state: string, options: string[], extra = {}) => ({
      state,
      override: select({ entityId: "select.heater_override", options }),
      ...extra,
    });
    it("offers the primary button for a shed load with two durations", async () => {
      const el = await row(withOpts("shed", opts(60, 120)));
      expect(labels(el)).toEqual(["Turn on now · 1 h", "Keep on 2 h", "Automatic", "Keep off"]);
    });
    it("offers no primary button for a restoring load, which is already coming back", async () => {
      const el = await row(withOpts("restoring", opts(60, 120)));
      expect(labels(el)).toEqual(["Automatic", "Keep on 1 h", "Keep on 2 h", "Keep off"]);
      expect(el.shadowRoot!.textContent).toContain("May be switched off again if the supply is overloaded.");
    });
    it("offers no secondary group with a single duration", async () => {
      const el = await row(withOpts("shed", opts(45)));
      expect(labels(el)).toEqual(["Turn on now · 45 min", "Automatic", "Keep off"]);
    });
    it("keeps today's buttons when there is no keep-on option", async () => {
      const el = await row(withOpts("shed", ["automatic", "keep_off"]));
      expect(labels(el)).toEqual(["Automatic", "Keep off"]);
    });
    it.each(["on", "override", "unmanaged", "undetermined"])("does not offer it for a %s load", async (state) => {
      const el = await row(withOpts(state, opts(60, 120)));
      expect(labels(el)).toEqual(["Automatic", "Keep on 1 h", "Keep on 2 h", "Keep off"]);
    });
    it("does not offer it when locked out", async () => {
      expect(labels(await row(withOpts("locked_out", opts(60, 120))))).toEqual(["Automatic", "Keep off"]);
    });
    it("does not offer it when unavailable", async () => {
      const el = await row(withOpts("unavailable", opts(60), { available: false }));
      expect(buttons(el)).toHaveLength(0);
    });
    it("does not offer it when the override select is unavailable", async () => {
      const el = await row({ state: "shed", override: select({ available: false, options: opts(60) }) });
      expect(buttons(el)).toHaveLength(0);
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
    });
    it("names the load in the accessible name and contains the visible label", async () => {
      const el = await row(withOpts("shed", opts(60)));
      const primary = buttons(el)[0]!;
      expect(primary.getAttribute("aria-label")).toBe("Turn on now · 1 h, Water heater");
      expect(primary.getAttribute("aria-label")).toContain(primary.textContent!.trim());
    });
    it("lists only the longer durations in the secondary group", async () => {
      const el = await row(withOpts("shed", opts(240, 30, 60, 120)));
      expect(labels(el)).toEqual([
        "Turn on now · 30 min",
        "Keep on 1 h",
        "Keep on 2 h",
        "Keep on 4 h",
        "Automatic",
        "Keep off",
      ]);
    });
    it("ignores a malformed keep-on option", async () => {
      const el = await row(withOpts("shed", ["automatic", "keep_on_x", "keep_on_60", "keep_off"]));
      const { seen, stop } = listen("ls-select-option");
      buttons(el)[0]!.click();
      stop();
      expect(seen[0]!.detail.option).toBe("keep_on_60");
      expect(labels(el)).not.toContain("keep_on_x");
    });
    it("shows today's buttons when every keep-on option is malformed", async () => {
      const el = await row(withOpts("shed", ["automatic", "keep_on_x", "keep_off"]));
      expect(labels(el)).toEqual(["Automatic", "keep_on_x", "Keep off"]);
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
    });
    it("marks the primary button aria-disabled and ignores clicks while requested", async () => {
      const el = await row(withOpts("shed", opts(60), { turnOnRequested: true }));
      const primary = buttons(el)[0]!;
      expect(primary.getAttribute("aria-disabled")).toBe("true");
      expect(primary.disabled).toBe(false);
      const { seen, stop } = listen("ls-select-option");
      primary.click();
      stop();
      expect(seen).toHaveLength(0);
      const idle = await row(withOpts("shed", opts(60)));
      expect(buttons(idle)[0]!.hasAttribute("aria-disabled")).toBe(false);
    });
    it("emphasises the primary button", async () => {
      const el = await row(withOpts("shed", opts(60)));
      expect(buttons(el)[0]!.classList.contains("ls-primary")).toBe(true);
    });
    it("labels the secondary group", async () => {
      const el = await row(withOpts("shed", opts(60, 120)));
      const groups = [...el.shadowRoot!.querySelectorAll("[role=group]")].map((g) => g.getAttribute("aria-label"));
      expect(groups).toContain("Water heater: Or keep on longer");
    });
    it("shows Requested only when the backend says so, politely announced, with an icon", async () => {
      const idle = await row(
        withOpts("shed", opts(60), { override: select({ current: "keep_on_60", options: opts(60) }) })
      );
      expect(idle.shadowRoot!.textContent).not.toContain("Requested");
      const el = await row(withOpts("shed", opts(60), { turnOnRequested: true }));
      const live = el.shadowRoot!.querySelector("[aria-live=polite]")!;
      expect(live.textContent).toContain("Requested…");
      expect(live.querySelector(".ls-icon")).not.toBeNull();
    });
    it("keeps the reason and ETA lines while requested", async () => {
      const el = await row(
        withOpts("shed", opts(60), { turnOnRequested: true, reasonText: "Battery low", etaIso: "2026-12-19T12:12:00Z" })
      );
      expect(el.shadowRoot!.textContent).toContain("Battery low");
      expect(el.shadowRoot!.textContent).toMatch(/Back .*12/);
    });
    const standing = "May be switched off again if the supply is overloaded.";
    it.each([
      ["a pending request", withOpts("shed", opts(60), { turnOnRequested: true }), true],
      ["a restoring load", withOpts("restoring", opts(60)), true],
      ["a shed load without a request", withOpts("shed", opts(60)), false],
      ["a running load", withOpts("on", opts(60)), false],
    ])("standing line for %s", async (_n, over, shown) => {
      const text = (await row(over)).shadowRoot!.textContent!;
      expect(text.includes(standing)).toBe(shown);
      expect(text).not.toContain("Kept on");
    });
    it.each([
      ["fr", "Allumer maintenant · 1 h", "Demandé…"],
      ["ar", "تشغيل الآن · 1 س", "تم الطلب…"],
    ])("is translated in %s", async (lang, turnOn, requested) => {
      const tr = createTranslator(lang);
      const el = await row(withOpts("shed", opts(60), { turnOnRequested: true }), { t: tr.t, lang: tr.lang });
      expect(labels(el)[0]).toBe(turnOn);
      expect(el.shadowRoot!.textContent).toContain(requested);
      expect(el.shadowRoot!.textContent).toContain(tr.t("load.may_shed_again"));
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
