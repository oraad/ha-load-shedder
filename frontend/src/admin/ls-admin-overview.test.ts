import { describe, expect, it } from "vitest";
import { createTranslator } from "../i18n";
import { en, listen, mount, stubHaIcon } from "../components/helpers.test-util";
import { physicalDeclarations } from "../lib/css-guard.test-util";
import "./ls-admin-overview";
import { adminLoad, check, overview, source } from "./fixtures.test-util";
import type { AdminOverview } from "./ws";

stubHaIcon();
const NOW = new Date("2026-12-19T12:00:00Z");
type El = HTMLElement & { shadowRoot: ShadowRoot; updateComplete: Promise<boolean> };
const mountOverview = (over: Partial<AdminOverview> = {}, extra = {}) =>
  mount<El>("ls-admin-overview", { overview: overview(over), now: NOW, t: en.t, lang: en.lang, ...extra });
const text = (el: El) => el.shadowRoot.textContent!;
const button = (el: El, label: string) =>
  [...el.shadowRoot.querySelectorAll("button")].find((b) => b.textContent!.trim().includes(label)) as HTMLButtonElement;
const toggles = (el: El) => [...el.shadowRoot.querySelectorAll("button[aria-expanded]")] as HTMLButtonElement[];

describe("ls-admin-overview", () => {
  it("shows the supply with evidence and candidates", async () => {
    const t = text(await mountOverview());
    expect(t).toContain("Battery");
    expect(t).toContain("Grid voltage lost");
    expect(t).toContain("Grid, Battery");
  });

  it("falls back to the supply state when the source text is empty", async () => {
    const el = await mountOverview({ supply: { state: "undetermined", source: "", candidates: [], evidence: "" } });
    expect(text(el)).toContain("undetermined");
  });

  it("shows a row per source with status as text and icon, flow and headroom", async () => {
    const el = await mountOverview({
      sources: [
        source(),
        source({ id: "s2", name: "Solar", available: false, connected: null, starting: true, headroom: null }),
      ],
    });
    const rows = [...el.shadowRoot.querySelectorAll("[data-source]")];
    expect(rows).toHaveLength(2);
    const first = rows[0]!.textContent!;
    expect(first).toContain("Grid");
    expect(first).toContain("Available");
    expect(first).toContain("Yes");
    expect(first).toContain("1200 W");
    expect(first).toContain("800 W");
    expect(first).toContain("3.5 A");
    expect(first).toContain("3000 W");
    expect(first).toContain("5 s");
    const second = rows[1]!.textContent!;
    expect(second).toContain("No");
    expect(second).toContain("Unknown");
    expect(second).toContain("Starting");
    expect(rows[1]!.querySelectorAll(".ls-icon").length).toBeGreaterThanOrEqual(3);
  });

  it("flags a source over its target or cap in words", async () => {
    const el = await mountOverview({
      sources: [source({ headroom: { watts: -100, amps: null, binding: "w", over_target: true, over_cap: true } })],
    });
    expect(text(el)).toContain("Over target");
    expect(text(el)).toContain("Over active limit");
    expect(text(el)).toContain("Limited by power");
    expect(text(el)).not.toContain("binding");
  });

  it("translates the bound quantity and shows an unknown one as received", async () => {
    const amps = source({ headroom: { watts: 1, amps: 2, binding: "a", over_target: false, over_cap: false } });
    expect(text(await mountOverview({ sources: [amps] }))).toContain("Limited by current");
    const odd = source({ headroom: { watts: 1, amps: 2, binding: "zz", over_target: false, over_cap: false } });
    expect(text(await mountOverview({ sources: [odd] }))).toContain("zz");
    const fr = createTranslator("fr");
    const el = await mountOverview({}, { t: fr.t, lang: fr.lang });
    expect(text(el)).toContain("Limité par la puissance");
  });

  it("renders without an active headroom", async () => {
    const el = await mountOverview({ active_headroom: undefined as never });
    expect(text(el)).toContain("Grid");
  });

  it("shows an empty state without sources", async () => {
    expect(text(await mountOverview({ sources: [], active_headroom: null }))).toContain("No sources");
  });

  it("shows the battery line, or none without a battery", async () => {
    expect(text(await mountOverview())).toContain("64 %");
    const none = await mountOverview({ battery: null });
    expect(none.shadowRoot.querySelector("[data-battery]")).toBeNull();
  });

  it("shows generators with a state and no button unless failed", async () => {
    const el = await mountOverview();
    expect(text(el)).toContain("Generator");
    expect(text(el)).toContain("Idle");
    expect(button(el, "Clear failed start")).toBeUndefined();
  });

  it("fires clear_failed_start with the entity id for a failed generator", async () => {
    const el = await mountOverview({
      generators: [{ id: "g1", name: "Generator", state: "failed", entity_id: "sensor.gen_state" }],
    });
    expect(text(el)).toContain("Failed");
    const { seen, stop } = listen("ls-admin-action");
    button(el, "Clear failed start").click();
    stop();
    expect(seen).toHaveLength(1);
    expect(seen[0]!.detail).toEqual({ action: "clear_failed_start", entityId: "sensor.gen_state" });
    expect(seen[0]!.bubbles && seen[0]!.composed).toBe(true);
  });

  it("offers no clear button without an entity", async () => {
    const el = await mountOverview({ generators: [{ id: "g1", name: "Generator", state: "failed", entity_id: null }] });
    expect(button(el, "Clear failed start")).toBeUndefined();
  });

  it("shows tiers in level order with allowed or shed and the reason", async () => {
    const el = await mountOverview();
    const tiers = [...el.shadowRoot.querySelectorAll("[data-tier]")];
    expect(tiers.map((t) => t.getAttribute("data-tier"))).toEqual(["t1", "t2"]);
    expect(tiers[0]!.textContent).toContain("Allowed");
    expect(tiers[0]!.textContent).toContain("Supply is fine");
    expect(tiers[1]!.textContent).toContain("Shed");
    expect(tiers[1]!.textContent).toContain("Battery low");
    expect(tiers[0]!.querySelector(".ls-icon")).not.toBeNull();
  });

  it("puts each load under its tier", async () => {
    const el = await mountOverview();
    const [comfort, luxury] = [...el.shadowRoot.querySelectorAll("[data-tier]")];
    expect(comfort!.textContent).toContain("Water heater");
    expect(comfort!.textContent).not.toContain("Pool pump");
    expect(luxury!.textContent).toContain("Pool pump");
  });

  it("shows load state as text and icon, reason and ETA", async () => {
    const el = await mountOverview({
      loads: [adminLoad({ state: "shed", reason_text: "Battery low", eta: "2026-12-19T12:12:00Z" })],
    });
    const row = el.shadowRoot.querySelector("[data-load]")!;
    expect(row.textContent).toContain("Shed");
    expect(row.textContent).toContain("Battery low");
    expect(row.textContent).toMatch(/Back .*12/);
    expect(row.querySelector(".ls-state .ls-icon")).not.toBeNull();
  });

  it("expands a load to show its checks, and collapses it again", async () => {
    const el = await mountOverview({
      loads: [adminLoad({ why: [check({ key: "guard", result: "blocks", text: "Guard active" })] })],
    });
    const toggle = toggles(el)[0]!;
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(el.shadowRoot.querySelector("ls-admin-load-why")).toBeNull();
    toggle.click();
    await el.updateComplete;
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    const why = el.shadowRoot.querySelector("ls-admin-load-why") as unknown as HTMLElement & {
      updateComplete: Promise<boolean>;
    };
    await why.updateComplete;
    expect(why.shadowRoot!.textContent).toContain("Guard active");
    expect(why.shadowRoot!.textContent).toContain("Blocks");
    expect(el.shadowRoot.getElementById(toggle.getAttribute("aria-controls")!)).not.toBeNull();
    toggle.click();
    await el.updateComplete;
    expect(el.shadowRoot.querySelector("ls-admin-load-why")).toBeNull();
  });

  it("keeps an expanded load open when the overview updates", async () => {
    const el = await mountOverview();
    toggles(el)[0]!.click();
    await el.updateComplete;
    (el as unknown as { overview: AdminOverview }).overview = overview({ shed_level: 1 });
    await el.updateComplete;
    expect(el.shadowRoot.querySelectorAll("ls-admin-load-why")).toHaveLength(1);
  });

  it("renders a load without why checks", async () => {
    const el = await mountOverview({ loads: [adminLoad({ why: [] })] });
    toggles(el)[0]!.click();
    await el.updateComplete;
    const why = el.shadowRoot.querySelector("ls-admin-load-why") as unknown as HTMLElement & {
      updateComplete: Promise<boolean>;
    };
    await why.updateComplete;
    expect(why.shadowRoot!.textContent).toContain("No checks");
  });

  it("renders a load whose tier is missing, and a load with an undefined why", async () => {
    const odd = { ...adminLoad({ id: "odd", name: "Odd", tier_id: "gone" }), why: undefined } as unknown as ReturnType<
      typeof adminLoad
    >;
    const el = await mountOverview({ loads: [odd] });
    expect(text(el)).toContain("Odd");
    expect(text(el)).toContain("Tier missing");
    toggles(el)[0]!.click();
    await el.updateComplete;
    expect(el.shadowRoot.querySelector("ls-admin-load-why")).not.toBeNull();
  });

  it("fires clear_lockout with the entity id for a locked-out load", async () => {
    const el = await mountOverview({ loads: [adminLoad({ state: "locked_out", entity_id: "sensor.heater_status" })] });
    const { seen, stop } = listen("ls-admin-action");
    button(el, "Clear lockout").click();
    stop();
    expect(seen[0]!.detail).toEqual({ action: "clear_lockout", entityId: "sensor.heater_status" });
  });

  it("offers clear lockout only when locked out and an entity exists", async () => {
    expect(button(await mountOverview(), "Clear lockout")).toBeUndefined();
    const none = await mountOverview({ loads: [adminLoad({ state: "locked_out", entity_id: null })] });
    expect(button(none, "Clear lockout")).toBeUndefined();
  });

  it("shows empty states for no tiers and no loads", async () => {
    const el = await mountOverview({ tiers: [], loads: [] });
    expect(text(el)).toContain("No tiers");
    expect(text(el)).toContain("No loads");
  });

  it("never throws without props", async () => {
    expect((await mount<El>("ls-admin-overview", {})).shadowRoot).not.toBeNull();
  });

  it("is translated", async () => {
    const fr = createTranslator("fr");
    const el = await mountOverview({}, { t: fr.t, lang: fr.lang });
    expect(text(el)).toContain(fr.t("admin.source.title"));
  });

  it("uses logical CSS properties only", () => {
    const ctor = customElements.get("ls-admin-overview") as unknown as { elementStyles: { cssText: string }[] };
    expect(ctor.elementStyles.flatMap((s) => physicalDeclarations(s.cssText))).toEqual([]);
  });
});
