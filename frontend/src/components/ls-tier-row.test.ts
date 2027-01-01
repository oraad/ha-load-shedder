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
  it("keeps the switch label for assistive technology only", async () => {
    const sw = q(await mk({ tier: tier({ name: "Comfort" }) }), "ls-switch")!;
    expect(sw.hasAttribute("compact")).toBe(true);
    expect(sw.label).toContain("Comfort");
  });
  it("disables the switch of an unavailable tier", async () => {
    expect(q(await mk({ tier: tier({ available: false, state: "unknown" }) }), "ls-switch")!.disabled).toBe(true);
  });
  it("shows the help line", async () => {
    expect(text(await mk())).toContain(
      "Off: not switched off for low battery; still switched off last if the supply overloads"
    );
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
});
