import { describe, expect, it } from "vitest";
import "./ls-shedding-card";
import { createTranslator } from "../i18n";
import type { FeedSite } from "../panel/ws";
import { en, generator, listen, mount, select, site, stubHaIcon, tier } from "./helpers.test-util";
import { physicalDeclarations } from "../lib/css-guard.test-util";
import { LsSheddingCard } from "./ls-shedding-card";

stubHaIcon();

type El = HTMLElement & { shadowRoot: ShadowRoot };
const NOW = new Date("2026-12-19T12:00:00Z");
const PAUSE = select({
  entityId: "select.pause",
  options: ["automatic", "pause_60", "pause_120", "pause_until_resumed"],
  current: "automatic",
});

function feed(over: Partial<FeedSite> = {}): FeedSite {
  return {
    entry_id: "e1",
    name: "Home",
    monitor_only: false,
    loads: [],
    tiers: [],
    limit_pct: 88,
    limit_mark_pct: 90,
    limit_missing: null,
    pause_open_ended: false,
    paused_until: null,
    ...over,
  };
}
const mk = (props: Record<string, unknown> = {}) =>
  mount<El>("ls-shedding-card", { site: site({ pause: PAUSE }), feed: feed(), t: en.t, lang: "en", now: NOW, ...props });
const text = (el: El) => el.shadowRoot.textContent!.replace(/\s+/g, " ");
const q = (el: El, sel: string) => el.shadowRoot.querySelector(sel) as (HTMLElement & Record<string, any>) | null;

describe("ls-shedding-card", () => {
  it("has the heading and the header switch on while no pause runs", async () => {
    const el = await mk();
    expect(q(el, "ls-card")!.hasAttribute("heading")).toBe(false);
    expect(q(el, "h2")!.textContent!.trim()).toBe("Load shedding");
    expect(q(el, "ls-switch")!.checked).toBe(true);
  });
  it("puts the status line under the title in a secondary element, with the switch unlabelled at the end", async () => {
    const el = await mk({ site: site({ pause: PAUSE, supplyText: "Generator", tiers: [tier({ state: "switched_off" })] }) });
    const h2 = q(el, "h2")!;
    const status = h2.nextElementSibling as HTMLElement;
    expect(status.classList.contains("status")).toBe(true);
    expect(status.textContent!.trim()).toBe("On Generator · Tiers switched off: 1");
    expect(status.querySelector("ha-icon")).toBeNull();
    const sw = q(el, "ls-switch")!;
    expect(sw.label).toBe("");
    expect(sw.accessibleLabel).toBe("Load shedding");
    expect(h2.parentElement!.parentElement!.contains(sw)).toBe(true);
    expect(h2.parentElement!.contains(sw)).toBe(false);
  });
  it("spaces the title 4 px from the status and sets it at 16 px, weight 700", () => {
    const css = String(LsSheddingCard.styles instanceof Array ? LsSheddingCard.styles.join("") : LsSheddingCard.styles).replace(/\s+/g, " ");
    expect(css).toMatch(/h2 \{[^}]*font-size: 16px[^}]*font-weight: 700/);
    expect(css).toMatch(/\.status \{[^}]*margin-block-start: 4px/);
  });
  it("passes the mark as warnAt to the meter", async () => {
    expect(q(await mk(), "ls-meter")!.warnAt).toBe(90);
  });
  it("has the header with no switch when the pause is not offered", async () => {
    const el = await mk({ showPause: false });
    expect(q(el, "h2")!.textContent!.trim()).toBe("Load shedding");
  });
  it("switch is off while paused", async () => {
    const el = await mk({ site: site({ pause: { ...PAUSE, current: "pause_60" } }) });
    expect(q(el, "ls-switch")!.checked).toBe(false);
  });
  it("turning the switch off asks for pause_until_resumed, on asks for automatic", async () => {
    const el = await mk();
    const { seen, stop } = listen("ls-select-option");
    q(el, "ls-switch")!.dispatchEvent(new CustomEvent("ls-switch-change", { detail: { checked: false }, bubbles: true }));
    q(el, "ls-switch")!.dispatchEvent(new CustomEvent("ls-switch-change", { detail: { checked: true }, bubbles: true }));
    stop();
    expect(seen.map((e) => e.detail)).toEqual([
      { entityId: "select.pause", option: "pause_until_resumed" },
      { entityId: "select.pause", option: "automatic" },
    ]);
  });
  it("labels the segmented choice On, Off 1 h, Off 2 h, Off", async () => {
    const el = await mk();
    expect(q(el, "ls-segmented")!.options.map((o: { label: string }) => o.label)).toEqual([
      "On",
      "Off 1 h",
      "Off 2 h",
      "Off",
    ]);
    expect(q(el, "ls-segmented")!.value).toBe("automatic");
  });
  it("puts automatic first and until-resumed last whatever the entity order", async () => {
    const el = await mk({ site: site({ pause: { ...PAUSE, options: ["pause_until_resumed", "pause_60", "automatic"] } }) });
    expect(q(el, "ls-segmented")!.options.map((o: { value: string }) => o.value)).toEqual([
      "automatic",
      "pause_60",
      "pause_until_resumed",
    ]);
  });
  it("selecting a segment fires ls-select-option", async () => {
    const el = await mk();
    const { seen, stop } = listen("ls-select-option");
    q(el, "ls-segmented")!.dispatchEvent(new CustomEvent("ls-segmented-change", { detail: { value: "pause_60" } }));
    stop();
    expect(seen[0]!.detail).toEqual({ entityId: "select.pause", option: "pause_60" });
  });
  it("shows the meter with the reading and its name", async () => {
    const m = q(await mk(), "ls-meter")!;
    expect(m.value).toBe(88);
    expect(m.label).toBe("88 % of the limit");
    expect(m.name).toBe("Supply load");
  });
  it("renders the real meter with aria-valuenow 88", async () => {
    const el = await mk();
    await q(el, "ls-meter")!.updateComplete;
    expect(q(el, "ls-meter")!.shadowRoot!.querySelector("[role=meter]")!.getAttribute("aria-valuenow")).toBe("88");
    expect(q(el, "ls-meter")!.shadowRoot!.textContent).toContain("88 % of the limit");
  });
  it("shows Limit unknown when the feed has no percentage", async () => {
    const el = await mk({ feed: feed({ limit_pct: null }) });
    expect(q(el, "ls-meter")!.value).toBeNull();
    expect(q(el, "ls-meter")!.label).toBe("Limit unknown");
  });
  it("marks where switching off starts and tones against the size", async () => {
    const m = q(await mk({ feed: feed({ limit_pct: 72, limit_mark_pct: 90 }) }), "ls-meter")!;
    expect(m.markAt).toBe(90);
    expect(m.warnAt).toBe(90);
    expect(m.errorAt).toBeGreaterThan(100);
    expect(m.label).toBe("72 % of the limit");
  });
  it("falls back to warnAt 80 with no mark", async () => {
    const m = q(await mk({ feed: feed({ limit_mark_pct: null }) }), "ls-meter")!;
    expect(m.warnAt).toBe(80);
    expect(m.markAt).toBeNull();
  });
  it("shows only a line when the battery's limit is missing", async () => {
    const el = await mk({ feed: feed({ limit_pct: null, limit_mark_pct: null, limit_missing: "battery" }) });
    expect(q(el, "ls-meter")).toBeNull();
    expect(text(el)).toContain("The battery's limit isn't known");
    expect(el.shadowRoot.querySelector(".line ha-icon")).toBeNull();
    // The same small size as the meter's label, as the mockup draws it (a style rule: jsdom cannot measure it).
    expect(el.shadowRoot.querySelector(".line.limit-missing")).not.toBeNull();
    expect(text(el)).not.toContain("Limit unknown");
  });
  it("shows Limit unknown when no limit is missing", async () => {
    const el = await mk({ feed: feed({ limit_pct: null, limit_mark_pct: null, limit_missing: null }) });
    expect(q(el, "ls-meter")!.label).toBe("Limit unknown");
  });
  it("shows no meter without a feed", async () => {
    const el = await mk({ feed: undefined });
    expect(q(el, "ls-meter")).toBeNull();
    expect(text(el)).not.toContain("Limit unknown");
  });
  it("shows the supply, tiers switched off and the monitor-only note", async () => {
    const el = await mk({
      site: site({
        pause: PAUSE,
        supplyText: "Battery",
        monitorOnly: true,
        tiers: [tier({ state: "switched_off" }), tier({ deviceId: "t2", state: "on" }), tier({ deviceId: "t3", state: "switched_off" })],
      }),
    });
    expect(text(el)).toContain("On Battery · Tiers switched off: 2");
    expect(text(el)).toContain("Tiers switched off: 2");
    expect(text(el)).toContain("Monitor only");
    expect(q(el, '[role="status"]')!.textContent).toContain("Monitor only");
  });
  it("counts one tier the same way, and says nothing when none is off", async () => {
    expect(text(await mk({ site: site({ pause: PAUSE, tiers: [tier({ state: "switched_off" })] }) }))).toContain("Tiers switched off: 1");
    expect(text(await mk())).not.toContain("switched off");
  });
  it("shows Unavailable for an empty supply", async () => {
    expect(text(await mk({ site: site({ pause: PAUSE, supplyText: "" }) }))).toContain("Supply unavailable");
  });
  it("shows the pause end, or that it lasts until turned back on", async () => {
    const paused = { ...PAUSE, current: "pause_60" };
    const until = text(await mk({ site: site({ pause: paused }), feed: feed({ paused_until: "2026-12-19T16:00:00Z" }) }));
    expect(until).toMatch(/Paused until \d{1,2}:\d{2}/);
    const open = text(
      await mk({ site: site({ pause: { ...PAUSE, current: "pause_until_resumed" } }), feed: feed({ pause_open_ended: true }) })
    );
    expect(open).toContain("Paused until turned back on");
    expect(text(await mk({ site: site({ pause: paused }), feed: undefined }))).toContain("Paused");
    expect(text(await mk())).not.toContain("Paused");
  });
  it("shows the battery runtime in words, and nothing when unknown", async () => {
    expect(text(await mk({ site: site({ pause: PAUSE, batteryRuntimeH: 5.2 }) }))).toContain("about 5 h left");
    expect(text(await mk({ site: site({ pause: PAUSE, batteryRuntimeH: 0.5 }) }))).toContain("about 30 min left");
    expect(text(await mk({ site: site({ pause: PAUSE, batteryRuntimeH: 0 }) }))).toContain("less than a minute left");
    expect(text(await mk({ site: site({ pause: PAUSE, batteryRuntimeH: NaN }) }))).not.toContain("left");
    expect(text(await mk())).not.toContain("left");
  });
  it("shows the error as an error alert", async () => {
    const el = await mk({ error: "Denied" });
    expect(q(el, "ls-alert")!.getAttribute("tone")).toBe("error");
    expect(q(el, "ls-alert")!.getAttribute("text")).toBe("The action failed: Denied");
    expect(q(await mk({ error: "" }), "ls-alert")!.getAttribute("text")).toBe("The action failed");
    expect(q(await mk(), "ls-alert")).toBeNull();
  });
  it("hides the pause control with showPause false, keeps the rest", async () => {
    const el = await mk({ showPause: false });
    expect(q(el, "ls-switch")).toBeNull();
    expect(q(el, "ls-segmented")).toBeNull();
    expect(q(el, "ls-meter")).not.toBeNull();
  });
  it("has no pause control when the site has no pause select or it is unavailable", async () => {
    expect(q(await mk({ site: site() }), "ls-segmented")).toBeNull();
    expect(q(await mk({ site: site({ pause: { ...PAUSE, available: false, current: "" } }) }), "ls-switch")).toBeNull();
  });
  it("explains an unavailable or empty pause instead of hiding it", async () => {
    for (const pause of [{ ...PAUSE, available: false, current: "" }, { ...PAUSE, options: [] }]) {
      const el = await mk({ site: site({ pause }) });
      expect(q(el, ".pause-unavailable")!.textContent).toContain("Pausing isn't available right now");
      expect(q(el, ".pause-unavailable ha-icon")).not.toBeNull();
      expect(q(el, "ls-switch")).toBeNull();
    }
    expect(q(await mk({ site: site() }), ".pause-unavailable")).toBeNull();
    expect(q(await mk({ showPause: false, site: site({ pause: { ...PAUSE, available: false } }) }), ".pause-unavailable")).toBeNull();
  });
  it("shows only the generators the household may start, when asked", async () => {
    const s = site({ pause: PAUSE, generators: [generator(), generator({ deviceId: "g2", mayStart: false })] });
    expect(((await mk({ site: s })).shadowRoot.querySelectorAll("ls-generator-controls")).length).toBe(1);
    expect((await mk({ site: s, showGenerators: false })).shadowRoot.querySelectorAll("ls-generator-controls").length).toBe(0);
  });
  it("uses logical CSS only", () => {
    expect(physicalDeclarations(String(LsSheddingCard.styles instanceof Array ? LsSheddingCard.styles.join("") : LsSheddingCard.styles))).toEqual([]);
  });
  it("translates", async () => {
    const fr = createTranslator("fr");
    expect(q(await mk({ t: fr.t, lang: "fr" }), "ls-meter")!.label).toBe(fr.t("shedding.limit_pct", { pct: 88 }));
  });
});
