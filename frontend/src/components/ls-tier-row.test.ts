import { describe, expect, it } from "vitest";
import "./ls-tier-row";
import { physicalDeclarations } from "../lib/css-guard.test-util";
import type { FeedTier } from "../panel/ws";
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
  it("shows the level and the name", async () => {
    expect(text(await mk({ tier: tier({ level: 2, name: "Extras" }) }))).toContain("Extras");
    expect(text(await mk({ tier: tier({ level: 2 }) }))).toContain("2");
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
  it("shows a short visible switch label and names the switch after the tier", async () => {
    const sw = q(await mk({ tier: tier({ name: "Comfort" }) }), "ls-switch")!;
    expect(sw.hasAttribute("compact")).toBe(false);
    expect(sw.label).toBe("Switch off on low battery");
    expect(sw.accessibleLabel).toBe("Switch off on low battery: Comfort");
    expect(sw.accessibleLabel.startsWith(sw.label)).toBe(true);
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
  it("does not repeat the help line in the row", async () => {
    expect(text(await mk())).not.toContain("Turn a tier's switch off");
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
    expect(text(el)).toContain("Back in about 12 min");
    expect(text(await mk({ feedTier: feedTier({ reason_text: "Battery low" }) }))).not.toContain("Battery low");
  });
  it("lists the device names", async () => {
    expect(text(await mk({ loads: [load({ name: "Heater" }), load({ deviceId: "d2", name: "Pump" })] }))).toContain("Heater, Pump");
  });
  it("names the loads that are still switched off when needed, only when the tier switch is off", async () => {
    const off = await mk({ tier: tier({ enabled: false, state: "overload_only" }), refusing: ["Heater", "Pump"] });
    expect(text(off)).toContain("Still switched off when needed: Heater, Pump");
    expect(text(await mk({ refusing: ["Heater"] }))).not.toContain("Still switched off when needed");
    expect(text(await mk({ tier: tier({ enabled: false, state: "overload_only" }) }))).not.toContain("Still switched off when needed");
  });
  it("is a disclosure that shows one load row per load", async () => {
    const el = await mk({ loads: [load({ name: "A" }), load({ deviceId: "d2", name: "B" })] });
    const btn = q(el, "button[aria-expanded]")!;
    expect(btn.getAttribute("aria-expanded")).toBe("false");
    expect(el.shadowRoot.querySelectorAll("ls-load-row")).toHaveLength(0);
    btn.click();
    await (el as any).updateComplete;
    expect(btn.getAttribute("aria-expanded")).toBe("true");
    expect(el.shadowRoot.querySelectorAll("ls-load-row")).toHaveLength(2);
    expect(el.shadowRoot.getElementById(btn.getAttribute("aria-controls")!)).not.toBeNull();
    btn.click();
    await (el as any).updateComplete;
    expect(btn.getAttribute("aria-expanded")).toBe("false");
  });
  it("uses logical CSS only", () => {
    expect(physicalDeclarations(String(LsTierRow.styles instanceof Array ? LsTierRow.styles.join("") : LsTierRow.styles))).toEqual([]);
  });
  it("lets the switch move under the name on a narrow screen", () => {
    const css = LsTierRow.styles.map((x) => x.cssText).join("");
    expect(css).toMatch(/\.top\s*\{[^}]*flex-wrap:\s*wrap;/);
    expect(css).toMatch(/button\.head\s*\{[^}]*flex:\s*1 1 12rem;/);
  });
});
