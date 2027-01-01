import { describe, expect, it } from "vitest";
import "./ls-tier-row";
import { physicalDeclarations } from "../lib/css-guard.test-util";
import type { FeedTier } from "../panel/ws";
import { timeOfDay } from "../lib/format";
import { en, listen, load, mount, stubHaIcon, tier } from "./helpers.test-util";
import type { TierState } from "../lib/hass-model";
import { LsTierRow } from "./ls-tier-row";

stubHaIcon();
type El = HTMLElement & { shadowRoot: ShadowRoot };
const NOW = new Date("2026-12-19T12:00:00Z");
const feedTier = (over: Partial<FeedTier> = {}): FeedTier => ({
  id: "tier-1",
  name: "Comfort",
  level: 1,
  state: "on",
  enabled: true,
  reason_text: "",
  eta: null,
  load_ids: [],
  band_text: "",
  ...over,
});
const mk = (props: Record<string, unknown> = {}) =>
  mount<El>("ls-tier-row", { tier: tier(), loads: [], t: en.t, lang: "en", now: NOW, ...props });
const text = (el: El) => el.shadowRoot.textContent!.replace(/\s+/g, " ");
const q = (el: El, sel: string) => el.shadowRoot.querySelector(sel) as (HTMLElement & Record<string, any>) | null;

describe("ls-tier-row", () => {
  it.each([
    ["on", "On", "ok"],
    ["switched_off", "Switched off", "warning"],
    ["overload_only", "Only on overload", "neutral"],
    ["unknown", "Unknown", "neutral"],
  ])("shows the pill for %s", async (state, label, tone) => {
    const pill = q(await mk({ tier: tier({ state: state as TierState }) }), "ls-status-pill")!;
    expect(pill.label).toBe(label);
    expect(pill.tone).toBe(tone);
  });
  it("header: round level badge, visually hidden tier text, name, pill, labelled switch, no chevron or head button", async () => {
    const el = await mk({ tier: tier({ level: 1, name: "Comfort", state: "switched_off" }) });
    const lvl = q(el, ".lvl")!;
    expect(lvl.textContent!.trim()).toBe("1");
    expect(lvl.getAttribute("aria-hidden")).toBe("true");
    expect(q(el, ".sr-only")!.textContent).toBe("Tier 1");
    expect(q(el, ".name")!.textContent).toBe("Comfort");
    expect(q(el, "ls-status-pill")!.label).toBe("Switched off");
    const sw = q(el, "ls-switch")!;
    expect(sw.label).toBe("");
    expect(sw.accessibleLabel).toBe("Switch off on low battery: Comfort");
    expect(el.shadowRoot.querySelectorAll("ha-icon")).toHaveLength(0);
    expect(q(el, "button.head")).toBeNull();
  });
  it("the switch reflects the tier and fires ls-switch-toggle", async () => {
    const el = await mk({ tier: tier({ enabled: false, state: "overload_only" }) });
    const sw = q(el, "ls-switch")!;
    expect(sw.checked).toBe(false);
    const { seen, stop } = listen("ls-switch-toggle");
    sw.dispatchEvent(new CustomEvent("ls-switch-change", { detail: { checked: true }, bubbles: true }));
    stop();
    expect(seen.map((e) => e.detail)).toEqual([{ entityId: "switch.comfort", on: true }]);
  });
  describe("without a switch entity", () => {
    const bare = (over: Record<string, unknown> = {}) =>
      tier({ switchEntityId: "", available: false, enabled: false, state: "unknown", ...over });
    it("renders no switch and no switch label", async () => {
      const el = await mk({ tier: bare() });
      expect(q(el, "ls-switch")).toBeNull();
      expect(text(el)).not.toContain("Switch off on low battery");
    });
    it("renders no pill without a feed tier", async () => {
      expect(q(await mk({ tier: bare() }), "ls-status-pill")).toBeNull();
    });
    it("takes the pill, reason and the refusing note from the feed tier", async () => {
      const el = await mk({
        tier: bare(),
        feedTier: feedTier({ state: "switched_off", reason_text: "Overload", eta: "2026-12-19T12:12:00Z" }),
        refusing: ["Heater"],
      });
      const pill = q(el, "ls-status-pill")!;
      expect(pill.label).toBe("Switched off");
      expect(text(el)).toContain("Overload");
      expect(text(el)).not.toContain("Still switched off when needed");
    });
  });
  it("disables the switch of an unavailable tier", async () => {
    expect(q(await mk({ tier: tier({ available: false, state: "unknown" }) }), "ls-switch")!.disabled).toBe(true);
  });
  it("shows the band text only when there is some", async () => {
    expect(text(await mk({ feedTier: feedTier({ band_text: "Switched off below 35 %" }) }))).toContain("Switched off below 35 %");
    expect(q(await mk({ feedTier: feedTier() }), ".band")).toBeNull();
  });
  it("shows the reason and the return time when switched off", async () => {
    const el = await mk({
      tier: tier({ state: "switched_off" }),
      feedTier: feedTier({ state: "switched_off", reason_text: "Battery low", eta: "2026-12-19T12:12:00Z" }),
    });
    expect(text(el)).toContain("Battery low");
    expect(text(el)).toContain("Back on in about 12 min");
    expect(text(await mk({ feedTier: feedTier({ reason_text: "Battery low" }) }))).not.toContain("Battery low");
  });
  it("lists the device names", async () => {
    expect(text(await mk({ loads: [load({ name: "Heater" }), load({ deviceId: "d2", name: "Pump" })] }))).toContain("Heater · Pump");
  });
  it("names the loads that are still switched off when needed, only when the tier switch is off", async () => {
    const off = await mk({ tier: tier({ enabled: false, state: "overload_only" }), refusing: ["Heater", "Pump"] });
    expect(text(off)).toContain("Still switched off when needed: Heater, Pump");
    expect(text(await mk({ refusing: ["Heater"] }))).not.toContain("Still switched off when needed");
    expect(text(await mk({ tier: tier({ enabled: false, state: "overload_only" }) }))).not.toContain("Still switched off when needed");
  });
  it("shows who turned the tier off and when, only when the switch is off", async () => {
    const since = "2026-12-19T12:40:00+00:00";
    const off = (over: Record<string, unknown>) => tier({ enabled: false, state: "overload_only", ...over });
    const at = timeOfDay(since, "en");
    expect(text(await mk({ tier: off({ disabledBy: "Omar", disabledSince: since }) }))).toContain(`Turned off by Omar at ${at}`);
    const anon = text(await mk({ tier: off({ disabledSince: since }) }));
    expect(anon).toContain(`Turned off at ${at}`);
    expect(anon).not.toContain("Turned off by");
    expect(text(await mk({ tier: off({ disabledBy: "Omar" }) }))).not.toContain("Turned off");
    expect(text(await mk({ tier: tier({ disabledBy: "Omar", disabledSince: since }) }))).not.toContain("Turned off");
  });
  it("renders no empty line elements", async () => {
    const el = await mk({ tier: tier(), loads: [] });
    expect(el.shadowRoot.querySelectorAll(".line")).toHaveLength(0);
    expect(q(el, "button.devices")).toBeNull();
  });
  it("the devices line is a disclosure button that shows one load row per load", async () => {
    const el = await mk({ loads: [load({ name: "A" }), load({ deviceId: "d2", name: "B" })] });
    const btn = q(el, "button.devices")!;
    expect(btn.getAttribute("aria-label")).toBe("Devices in Comfort: A · B");
    expect(btn.textContent).toContain("A · B");
    expect(btn.getAttribute("aria-expanded")).toBe("false");
    expect(el.shadowRoot.querySelectorAll("ls-load-row")).toHaveLength(0);
    expect(el.shadowRoot.getElementById(btn.getAttribute("aria-controls")!)!.hasAttribute("hidden")).toBe(true);
    btn.click();
    await (el as any).updateComplete;
    expect(btn.getAttribute("aria-expanded")).toBe("true");
    expect(el.shadowRoot.querySelectorAll("ls-load-row")).toHaveLength(2);
    btn.click();
    await (el as any).updateComplete;
    expect(btn.getAttribute("aria-expanded")).toBe("false");
  });
  it("keeps the devices target clear of the switch target and close under the header line", () => {
    const css = String(LsTierRow.styles instanceof Array ? LsTierRow.styles.join("") : LsTierRow.styles).replace(/\s+/g, " ");
    expect(css).toMatch(/button\.devices \{[^}]*margin-inline-end: 48px/);
    expect(css).not.toMatch(/button\.devices \{[^}]*inline-size: 100%/);
    expect(css).not.toMatch(/\.top \+ button\.devices/);
    // Text is top-aligned, so the gap above stays fixed however many lines the list wraps to.
    expect(css).toMatch(/button\.devices \{ display: flex; align-items: flex-start;/);
    expect(css).toMatch(/button\.devices \{[^}]*margin-block: -18px -6px;[^}]*padding-block: 22px 8px/);
    // One pitch for band, line and devices text: 12.5 px on a 1.45 line, 4 px apart.
    expect(css).toMatch(/\.band, \.line, button\.devices \{ font-size: 12\.5px; line-height: 1\.45; \}/);
    expect(css).toMatch(/\.band \{[^}]*margin-block: 4px 0/);
    expect(css).toMatch(/\.line \{ margin-block-start: 4px;/);
    // The name keeps its words whole and is capped on narrow rows, so the pill keeps its line.
    expect(css).toMatch(/\.name \{[^}]*overflow-wrap: break-word;[^}]*max-inline-size: 12ch/);
    expect(css).toMatch(/grid-template-columns: 22px minmax\(min-content, 1fr\) minmax\(0, auto\) auto/);
    expect(css).toMatch(/@container \(min-width: 520px\) \{.*\.name \{ max-inline-size: none/);
  });
  it("uses logical CSS only", () => {
    expect(physicalDeclarations(String(LsTierRow.styles instanceof Array ? LsTierRow.styles.join("") : LsTierRow.styles))).toEqual([]);
  });
  it("top-aligns the devices text in its 48 px box and positions the row for the hidden text", () => {
    const css = LsTierRow.styles.map((x) => x.cssText).join("");
    expect(css).toMatch(/button\.devices\s*\{[^}]*display:\s*flex;[^}]*align-items:\s*flex-start;/);
    expect(css).toMatch(/:host\s*\{[^}]*position:\s*relative;/);
  });
  it("is a container and lays the header out as a grid with a wide variant", () => {
    const css = LsTierRow.styles.map((x) => x.cssText).join("");
    expect(css).toMatch(/:host\s*\{[^}]*container-type:\s*inline-size;/);
    expect(css).toMatch(/@container \(min-width:\s*520px\)/);
  });
});
