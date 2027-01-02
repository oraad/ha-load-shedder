import { afterEach, describe, expect, it, vi } from "vitest";
import { listen, mount } from "../../components/helpers.test-util";
import { createTranslator } from "../../i18n";
import { physicalDeclarations } from "../../lib/css-guard.test-util";
import type { HomeAssistant } from "../../types/hass";
import type { LoadSuggestion, SiteErrors } from "../ws";
import { ctx, siteConfig } from "./config.test-util";
import { LsAdminSettings } from "./ls-admin-settings";
import type { InferSourceAnswer } from "../ws";
import { buildChanges, changeCount } from "./working-copy";
import { fieldRefs } from "./fields/index";
import { addLoad, addSource, addTier, formGroup, leaveGroup, removeItem } from "./operations";
import { startDraft, type Draft } from "./working-copy";
import { adminLoad, overview as makeOverview, source as makeSource } from "../fixtures.test-util";

type Settings = LsAdminSettings & { updateComplete: Promise<boolean>; draft: Draft };

const suggestion = (over: Partial<LoadSuggestion> = {}): LoadSuggestion => ({
  name: "Boiler 2",
  kinds: ["turn_off"],
  values: {},
  default_action: { kind: "turn_off" },
  defaults: { rated_w: 700, surge_factor: 1, min_on_s: 0, min_off_s: 0, override_allowed: true },
  power_entity: "sensor.boiler_power",
  related_entities: [],
  next_order: 3,
  ...over,
});

function makeHass(answer: LoadSuggestion = suggestion()) {
  const callWS = vi.fn(async (msg: { type: string }) => {
    if (msg.type.endsWith("suggest_load")) return answer;
    return { values: [] };
  });
  const hass = {
    callWS,
    states: {
      "switch.boiler": { entity_id: "switch.boiler", state: "off", attributes: { friendly_name: "Boiler" } },
      "switch.boiler2": { entity_id: "switch.boiler2", state: "off", attributes: {} },
    },
    entities: {},
    devices: {},
  } as unknown as HomeAssistant;
  return { hass, callWS };
}

async function mountSettings(
  over: Record<string, unknown> = {},
  draft: Draft = startDraft(siteConfig()),
  answer?: LoadSuggestion
) {
  const { hass, callWS } = makeHass(answer);
  const el = await mount<Settings>("ls-admin-settings", {
    hass,
    entryId: "e1",
    draft,
    ctx: ctx(),
    errors: {} as SiteErrors,
    narrow: false,
    resetKey: 0,
    t: createTranslator("en").t,
    lang: "en",
    ...over,
  });
  // The panel owns the draft: mirror what it does with each change.
  el.addEventListener("ls-draft-change", (e) => {
    el.draft = (e as CustomEvent<{ draft: Draft }>).detail.draft;
  });
  return { el, callWS };
}
async function mountSettingsWith(draft: Draft, friendly: string) {
  const made = await mountSettings({}, draft);
  const state = made.el.hass.states["switch.boiler2"]!;
  (state.attributes as Record<string, unknown>)["friendly_name"] = friendly;
  return { ...made, hass: made.el.hass };
}
const root = (el: Settings): ShadowRoot => el.shadowRoot!;
const row = (el: Settings, id: string): HTMLElement => root(el).querySelector<HTMLElement>(`[data-row="${id}"]`)!;
const pills = (el: Settings, id: string): string[] =>
  [...row(el, id).querySelectorAll("ls-status-pill")].map((p) => (p as unknown as { label: string }).label);
const act = (el: Settings, id: string, action: string): HTMLElement =>
  row(el, id).querySelector<HTMLElement>(`[data-action="${action}"]`)!;
const flush = async (el: Settings): Promise<void> => {
  for (let i = 0; i < 5; i++) {
    await Promise.resolve();
    await el.updateComplete;
  }
};
const settle = async (el: Settings): Promise<void> => {
  await new Promise((r) => setTimeout(r, 0));
  await flush(el);
};
const promptOf = (el: Settings) =>
  root(el).querySelector("ls-admin-remove-prompt") as unknown as HTMLElement & { open: boolean };
const editorOf = (el: Settings, id: string) => row(el, id).querySelector("ls-admin-item-editor") as HTMLElement;
const itemChange = (target: HTMLElement, id: string, key: string, value: unknown): void =>
  void target.dispatchEvent(
    new CustomEvent("ls-item-change", { detail: { id, key, value }, bubbles: true, composed: true })
  );

afterEach(() => void (document.body.innerHTML = ""));

describe("ls-admin-settings", () => {
  describe("section pages", () => {
    const sections = (el: Settings) =>
      [...root(el).querySelectorAll("[data-section]")].map((s) => s.getAttribute("data-section"));

    it("renders only the sources and input groups in the sources section", async () => {
      const { el } = await mountSettings({ section: "sources" });
      expect(sections(el)).toEqual(["sources", "input_groups"]);
      expect(row(el, "grid")).not.toBeNull();
      expect(root(el).querySelector('[data-row="l1"]')).toBeNull();
      const tiers = await mountSettings({ section: "tiers" });
      expect(sections(tiers.el)).toEqual(["tiers"]);
      const loads = await mountSettings({ section: "loads" });
      expect(sections(loads.el)).toEqual(["loads"]);
    });

    it("site options renders cards without a row", async () => {
      const { el } = await mountSettings({ section: "options" });
      expect(sections(el)).toEqual(["options"]);
      expect(row(el, "options").querySelector("ls-admin-item-editor")).not.toBeNull();
      expect(row(el, "options").querySelector(".ls-row-toggle")).toBeNull();
      expect(row(el, "options").querySelector("[aria-expanded]")).toBeNull();
      expect(row(el, "options").querySelector("ls-admin-item-header")).toBeNull();
      const editor = row(el, "options").querySelector("ls-admin-item-editor") as HTMLElement;
      expect(editor.shadowRoot!.querySelectorAll("[data-card]").length).toBeGreaterThanOrEqual(4);
    });

    it("openRow focuses a row in the section", async () => {
      const { el } = await mountSettings({ section: "loads" });
      expect(await el.openRow("l2")).toBe(true);
      expect(row(el, "l2").querySelector("ls-admin-item-editor")).toBeNull();
      expect(el.shadowRoot!.activeElement).toBe(row(el, "l2").querySelector(".ls-lrow-main"));
    });

    it("openRow returns false for an item of another section", async () => {
      const { el } = await mountSettings({ section: "loads" });
      expect(await el.openRow("grid")).toBe(false);
      expect(await el.openRow("nope")).toBe(false);
      expect(root(el).querySelector('[data-row="grid"]')).toBeNull();
    });
  });

  describe("sources page", () => {
    const ov = () =>
      makeOverview({
        sources: [
          makeSource({ id: "gen", name: "Gen", kind: "generator", flow_w: 545 }),
          makeSource({ id: "battery", name: "Battery", kind: "battery", flow_w: null }),
          makeSource({ id: "grid", name: "Grid", kind: "grid", available: false, flow_w: null }),
        ],
        battery: { soc: 78, runtime_h: null },
        generators: [{ id: "gen", name: "Gen", state: "running", entity_id: "sensor.gen_state" }],
      });
    const rowsIn = (el: Settings, section: string) =>
      [...root(el).querySelectorAll<HTMLElement>(`[data-section=${section}] .ls-lrow`)].map((r) => r.dataset["row"]);
    const line = (el: Settings, id: string) => row(el, id).querySelector(".ls-lrow-line")!.textContent!.trim();

    it("sources page lists power sources and input groups", async () => {
      const { el } = await mountSettings({ section: "sources", overview: ov() });
      expect(root(el).querySelector("[data-section=sources] h3")!.textContent).toBe("Power sources");
      expect(rowsIn(el, "sources")).toEqual(["gen", "battery", "grid", "solar"]);
      expect(rowsIn(el, "input_groups")).toEqual(["g1"]);
      expect(root(el).querySelector("[data-section=input_groups]")!.textContent).toContain(
        "Sources that reach the house through the same inverter input."
      );
      expect(line(el, "g1")).toBe("Grid · Gen");
      expect(root(el).querySelector("[data-action=add-source]")).not.toBeNull();
      expect(root(el).querySelector("[data-action=add-group]")).not.toBeNull();
    });

    it("a live source line has sensors and state", async () => {
      const { el } = await mountSettings({ section: "sources", overview: ov() });
      expect(line(el, "gen")).toBe("1 sensor · Running · 545 W");
      expect(line(el, "grid")).toBe("2 sensors · Not live");
      expect(row(el, "grid").querySelector(".ls-lrow-icon.ls-off")).not.toBeNull();
      expect(row(el, "gen").querySelector(".ls-lrow-icon.ls-off")).toBeNull();
    });

    it("an unsaved source line has sensors only", async () => {
      const draft = addSource(startDraft(siteConfig()), "S9", {
        data: { kind: "solar", name: "Roof", evidence: [{ entity_id: "sensor.r", role: "flow" }] },
        items: [],
      } as never);
      const { el } = await mountSettings({ section: "sources", overview: ov() }, draft);
      expect(rowsIn(el, "sources").at(-1)).toBe("S9");
      expect(line(el, "S9")).toBe("1 sensor");
      expect(row(el, "S9").querySelector(".ls-lrow-icon.ls-off")).not.toBeNull();
    });

    it("Add power source asks the panel for the new page and draws nothing inline", async () => {
      const { el } = await mountSettings({ section: "sources", overview: ov() });
      const heard = listen("ls-add-source");
      root(el).querySelector<HTMLElement>("[data-action=add-source]")!.click();
      await el.updateComplete;
      expect(heard.seen).toHaveLength(1);
      heard.stop();
      expect(root(el).querySelector("ls-admin-source-add")).toBeNull();
    });

    it("adding shows the add page alone", async () => {
      const { el } = await mountSettings({ section: "sources", overview: ov(), adding: true });
      expect(root(el).querySelector("ls-admin-source-add")).not.toBeNull();
      expect(root(el).querySelector("[data-section=sources]")).toBeNull();
      expect(root(el).querySelector("[data-section=input_groups]")).toBeNull();
    });

    it("the add page is a new element for another site, and a late answer for the first cannot land", async () => {
      const { el } = await mountSettings({ section: "sources", overview: ov(), adding: true });
      const first = root(el).querySelector("ls-admin-source-add")!;
      el.entryId = "e2";
      await settle(el);
      const second = root(el).querySelector("ls-admin-source-add")!;
      expect(second).not.toBe(first);
      expect((second as unknown as { kind: unknown }).kind).toBeNull();
      expect(first.isConnected).toBe(false);
    });

    it("Cancel on the add page asks the panel to close it and focus returns to the button", async () => {
      const { el } = await mountSettings({ section: "sources", overview: ov(), adding: true });
      const heard = listen("ls-add-cancel");
      root(el)
        .querySelector("ls-admin-source-add")!
        .dispatchEvent(new CustomEvent("ls-cancel", { bubbles: true, composed: true }));
      await el.updateComplete;
      expect(heard.seen).toHaveLength(1);
      heard.stop();
      el.adding = false;
      await settle(el);
      expect(root(el).activeElement?.getAttribute("data-action")).toBe("add-source");
    });

    it("no sources shows the empty state", async () => {
      const config = siteConfig({ sources: {}, input_groups: {}, tiers: {}, loads: {} });
      const { el } = await mountSettings({ section: "sources" }, startDraft(config));
      const empty = root(el).querySelector("ls-empty-state") as unknown as Record<string, string>;
      expect(empty["heading"]).toBe("No power sources yet");
      expect(empty["text"]).toBe(
        "Add the grid, a generator, a battery or solar so Load Shedder knows what supplies the house."
      );
      expect(empty["actionLabel"]).toBe("+ Add power source");
      empty["actionLabel"] = "+ Add power source";
      const heard = listen("ls-add-source");
      (empty as unknown as HTMLElement).dispatchEvent(new CustomEvent("ls-empty-action", { bubbles: true }));
      await el.updateComplete;
      expect(heard.seen).toHaveLength(1);
      heard.stop();
    });

    it("a source problem shows the page alert", async () => {
      const { el } = await mountSettings({
        section: "sources",
        overview: ov(),
        errors: { grid: { flow: "band_incomplete" } } as SiteErrors,
      });
      const alerts = [...root(el).querySelectorAll("ls-alert")] as unknown as { tone: string; text: string }[];
      expect(alerts).toHaveLength(1);
      expect(alerts[0]!.tone).toBe("error");
      expect((alerts[0] as unknown as { heading: string }).heading).toBe("Grid:");
      expect(alerts[0]!.text).not.toBe("");
      expect((row(el, "grid").querySelector("ls-status-pill") as unknown as { label: string }).label).toBe("Problem");
    });

    it("the source problem alert keeps the short range text, and the editor names the limits", async () => {
      const { el } = await mountSettings({
        section: "sources",
        overview: ov(),
        errors: { grid: { "cap.max_current_a": "out_of_range" } } as SiteErrors,
        errorLimits: { grid: { "cap.max_current_a": { min: 0.1, max: 10000, unit: "A" } } },
      });
      const alert = root(el).querySelector("ls-alert") as unknown as { text: string };
      expect(alert.text).toBe("Outside the allowed range.");
    });

    it("Add power source sits inside its card when wide and below it on a phone", async () => {
      const wide = await mountSettings({ section: "sources", overview: ov() });
      expect(root(wide.el).querySelector("[data-section=sources] [data-action=add-source]")).not.toBeNull();
      const narrow = await mountSettings({ section: "sources", overview: ov(), narrow: true });
      expect(root(narrow.el).querySelector("[data-section=sources] [data-action=add-source]")).toBeNull();
      const card = root(narrow.el).querySelector("[data-section=sources]")!;
      expect(card.nextElementSibling!.querySelector("[data-action=add-source]")).not.toBeNull();
      expect(root(narrow.el).querySelector("[data-section=input_groups] [data-action=add-group]")).not.toBeNull();
    });

    it("clicking a source row asks the panel to open it", async () => {
      const { el } = await mountSettings({ section: "sources", overview: ov() });
      const heard = vi.fn();
      el.addEventListener("ls-open-item", heard);
      row(el, "gen").querySelector<HTMLElement>(".ls-lrow-main")!.click();
      expect((heard.mock.calls[0]![0] as CustomEvent).detail).toEqual({ id: "gen" });
    });
  });

  describe("tiers page", () => {
    const rowIds = (el: Settings) =>
      [...root(el).querySelectorAll<HTMLElement>("[data-section=tiers] .ls-lrow")].map((r) => r.dataset["row"]);
    const nameOf = (el: Settings, id: string) => row(el, id).querySelector(".ls-lrow-name")!.textContent!.trim();

    it("tiers page lists tiers in level order with their line", async () => {
      const { el } = await mountSettings({ section: "tiers" });
      expect(rowIds(el)).toEqual(["t1", "t2"]);
      expect(nameOf(el, "t1")).toBe("Comfort");
      expect(row(el, "t1").querySelector(".ls-lrow-line")!.textContent!.trim()).toBe(
        "Off below 35 % battery, back on above 50 % · runs on Grid, Gen · 2 devices"
      );
      expect(row(el, "t1").querySelector("[data-level]")!.textContent!.trim()).toBe("1");
      expect(row(el, "t1").querySelector(".ls-lrow-icon")).toBeNull();
      expect(row(el, "t2").querySelector("[data-level]")!.textContent!.trim()).toBe("3");
      expect(root(el).querySelector("[data-action=add-tier]")).not.toBeNull();
      expect((root(el).querySelector("[data-action=add-tier]") as unknown as { label: string }).label).toBe(
        "+ Create tier"
      );
    });

    it("a tier row opens its page", async () => {
      const { el } = await mountSettings({ section: "tiers" });
      const heard = vi.fn();
      el.addEventListener("ls-open-item", heard);
      row(el, "t2").querySelector<HTMLElement>(".ls-lrow-main")!.click();
      expect((heard.mock.calls[0]![0] as CustomEvent).detail).toEqual({ id: "t2" });
    });

    it("reordering still works from the handle and the keyboard", async () => {
      const { el } = await mountSettings({ section: "tiers" });
      const list = root(el).querySelector("ls-admin-tier-list")!;
      const down = list.shadowRoot!.querySelector<HTMLElement>('button[aria-label="Move Comfort down"]')!;
      expect(down).not.toBeNull();
      expect(list.shadowRoot!.querySelector('[data-handle="t1"]')).not.toBeNull();
      down.click();
      await settle(el);
      expect(el.draft.working.tiers["t1"]!["level"]).toBe(3);
      expect(rowIds(el)).toEqual(["t2", "t1"]);
    });

    it("no tiers shows the empty state with Create tier", async () => {
      const config = siteConfig({ tiers: {}, loads: {} });
      const { el } = await mountSettings({ section: "tiers" }, startDraft(config));
      const empty = root(el).querySelector("ls-empty-state") as unknown as Record<string, string>;
      expect(empty["heading"]).toBe("No tiers yet");
      expect(empty["text"]).toBe(
        "A tier is a group of devices that Load Shedder switches off together. Create one to start."
      );
      expect(empty["actionLabel"]).toBe("+ Create tier");
      expect(empty["actionVariant"]).toBe("filled");
      const opened = listen("ls-open-item");
      (empty as unknown as HTMLElement).dispatchEvent(new CustomEvent("ls-empty-action", { bubbles: true }));
      await el.updateComplete;
      expect(Object.values(el.draft.added)).toEqual(["tier"]);
      expect(opened.seen).toHaveLength(1);
      opened.stop();
    });

    it("Create tier sits inside its card when wide and below it on a phone", async () => {
      const wide = await mountSettings({ section: "tiers" });
      expect(root(wide.el).querySelector("[data-section=tiers] [data-action=add-tier]")).not.toBeNull();
      const narrow = await mountSettings({ section: "tiers", narrow: true });
      expect(root(narrow.el).querySelector("[data-section=tiers] [data-action=add-tier]")).toBeNull();
      const card = root(narrow.el).querySelector("[data-section=tiers]")!;
      expect(card.nextElementSibling!.querySelector("[data-action=add-tier]")).not.toBeNull();
    });

    it("the tier list takes the phone layout only when narrow", async () => {
      const wide = await mountSettings({ section: "tiers" });
      expect(root(wide.el).querySelector("ls-admin-tier-list")!.hasAttribute("narrow")).toBe(false);
      const narrow = await mountSettings({ section: "tiers", narrow: true });
      expect(root(narrow.el).querySelector("ls-admin-tier-list")!.hasAttribute("narrow")).toBe(true);
      const css = (LsAdminSettings.styles as unknown as { cssText: string }[]).map((x) => x.cssText).join("\n");
      expect(css).toMatch(/ls-admin-tier-list\[narrow\] \.ls-lrow-chev\s*{[^}]*inset-inline-end:\s*0/);
    });

    it("a removed tier is muted with Undo and does not open", async () => {
      const draft = removeItem(startDraft(siteConfig()), "t2");
      const { el } = await mountSettings({ section: "tiers" }, draft);
      expect(pills(el, "t2")).toContain("Will be removed");
      expect(act(el, "t2", "undo")).not.toBeNull();
      expect(row(el, "t2").querySelector(".ls-lrow-main")).toBeNull();
    });
  });

  describe("loads page", () => {
    const loadsOverview = () =>
      makeOverview({
        loads: [
          adminLoad({ id: "l1", name: "Boiler", tier_id: "t1", state: "on" }),
          adminLoad({ id: "l2", name: "AC office", tier_id: "t1", state: "locked_out", reason_text: "" }),
        ],
      });
    const line = (el: Settings, id: string) => row(el, id).querySelector(".ls-lrow-line")!.textContent!.trim();
    const sequence = (el: Settings) =>
      [...root(el).querySelectorAll("[data-section=loads] [data-row], [data-section=loads] h4")].map(
        (n) => n.getAttribute("data-row") ?? `h:${n.textContent!.replace(/\s+/g, " ").trim()}`
      );

    it("loads are grouped by tier in order", async () => {
      const config = siteConfig();
      const draft = startDraft({
        ...config,
        loads: { ...config.loads, l3: { ...config.loads["l1"]!, name: "Oven", tier_id: "t2", order: 1 } },
      });
      draft.working.loads["l1"] = { ...draft.working.loads["l1"]!, order: 5 };
      const { el } = await mountSettings({ section: "loads" }, draft);
      expect(sequence(el)).toEqual(["h:1 Comfort", "l2", "l1", "h:3 Kitchen", "l3"]);
      expect(root(el).querySelector("[data-section=loads] h4 [data-level]")!.textContent!.trim()).toBe("1");
      expect(root(el).querySelector("[data-action=add-load]")).not.toBeNull();
      expect((root(el).querySelector("[data-action=add-load]") as unknown as { label: string }).label).toBe(
        "+ Add load"
      );
    });

    it("a tier with no name is titled by its fallback, never its id", async () => {
      const [withTier, tierId] = addTier(startDraft(siteConfig()), ctx());
      const [draft, loadId] = addLoad(withTier, tierId);
      const { el } = await mountSettings({ section: "loads" }, draft);
      const heads = [...root(el).querySelectorAll("[data-section=loads] h4")].map((h) => h.textContent!);
      expect(heads.some((h) => h.includes("New tier"))).toBe(true);
      expect(heads.some((h) => h.includes(tierId))).toBe(false);
      const tiers = await mountSettings({ section: "tiers", item: tierId }, draft);
      tiers.el.removeItem(tierId);
      await settle(tiers.el);
      const prompt = promptOf(tiers.el) as unknown as {
        tierName: string;
        loadNames: string[];
        targets: { id: string; label: string }[];
      };
      expect(prompt.tierName).toBe("New tier");
      expect(prompt.loadNames).toEqual(["New load"]);
      expect(prompt.targets.length).toBeGreaterThan(0);
      expect(loadId).not.toBe(prompt.loadNames[0]);
      // A target that is itself blank shows its fallback too.
      const [two, other] = addTier(draft, ctx());
      const again = await mountSettings({ section: "tiers", item: tierId }, two);
      again.el.removeItem(tierId);
      await settle(again.el);
      const labels = (promptOf(again.el) as unknown as { targets: { label: string }[] }).targets.map((x) => x.label);
      expect(labels).toContain("New tier");
      expect(labels).not.toContain(other);
    });

    it("a load line has its state and entity id", async () => {
      const { el } = await mountSettings({ section: "loads", overview: loadsOverview(), now: 0 });
      expect(line(el, "l1")).toBe("On · switch.boiler");
      expect(line(el, "l2")).toBe("Locked out · climate.office");
      expect(row(el, "l1").querySelector(".ls-lrow-icon")).not.toBeNull();
      expect(row(el, "l1").querySelector(".ls-lrow-icon.ls-off")).toBeNull();
      expect(row(el, "l2").querySelector(".ls-lrow-icon.ls-err")).not.toBeNull();
    });

    it("a load with no live state has its entity id and a grey icon", async () => {
      const { el } = await mountSettings({ section: "loads" });
      expect(line(el, "l1")).toBe("switch.boiler");
      expect(row(el, "l1").querySelector(".ls-lrow-icon.ls-off")).not.toBeNull();
      const [draft, id] = addLoad(startDraft(siteConfig()), "t1");
      const added = await mountSettings({ section: "loads", overview: loadsOverview() }, draft);
      expect(line(added.el, id)).toBe("No device chosen yet");
      expect(row(added.el, id).querySelector(".ls-lrow-icon.ls-off")).not.toBeNull();
    });

    it("loads of a missing tier come last", async () => {
      const config = siteConfig();
      const draft = startDraft({
        ...config,
        loads: { ...config.loads, l3: { ...config.loads["l1"]!, name: "Lost", tier_id: "gone", order: 1 } },
      });
      const { el } = await mountSettings({ section: "loads" }, draft);
      expect(sequence(el)).toEqual(["h:1 Comfort", "l1", "l2", "h:Tier missing", "l3"]);
    });

    it("a load row opens its page", async () => {
      const { el } = await mountSettings({ section: "loads" });
      const heard = vi.fn();
      el.addEventListener("ls-open-item", heard);
      row(el, "l2").querySelector<HTMLElement>(".ls-lrow-main")!.click();
      expect((heard.mock.calls[0]![0] as CustomEvent).detail).toEqual({ id: "l2" });
    });

    it("no tier shows Create a tier first with Go to Tiers", async () => {
      const config = siteConfig({ tiers: {}, loads: {} });
      const { el } = await mountSettings({ section: "loads" }, startDraft(config));
      const empty = root(el).querySelector("ls-empty-state") as unknown as Record<string, string>;
      expect(empty["heading"]).toBe("Create a tier first");
      expect(empty["text"]).toBe("Every load belongs to a tier, so the tier decides when it is switched off.");
      expect(empty["actionLabel"]).toBe("Go to Tiers");
      expect(empty["actionVariant"]).toBe("filled");
      const go = listen("ls-navigate");
      (empty as unknown as HTMLElement).dispatchEvent(new CustomEvent("ls-empty-action", { bubbles: true }));
      expect(go.seen.map((e) => e.detail)).toEqual([{ section: "tiers" }]);
      go.stop();
    });

    it("tiers but no loads shows No loads yet", async () => {
      const config = siteConfig({ loads: {} });
      const { el } = await mountSettings({ section: "loads" }, startDraft(config));
      const empty = root(el).querySelector("ls-empty-state") as unknown as Record<string, string>;
      expect(empty["heading"]).toBe("No loads yet");
      expect(empty["text"]).toBe("Add the devices Load Shedder may switch off.");
      expect(empty["actionLabel"]).toBe("+ Add load");
      const opened = listen("ls-open-item");
      (empty as unknown as HTMLElement).dispatchEvent(new CustomEvent("ls-empty-action", { bubbles: true }));
      await el.updateComplete;
      expect(opened.seen).toHaveLength(1);
      expect(Object.values(el.draft.added)).toEqual(["load"]);
      expect(Object.values(el.draft.working.loads)[0]!["tier_id"]).toBe("t1");
      opened.stop();
    });

    it("Add load sits inside its card when wide and below it on a phone", async () => {
      const wide = await mountSettings({ section: "loads" });
      expect(root(wide.el).querySelector("[data-section=loads] [data-action=add-load]")).not.toBeNull();
      const narrow = await mountSettings({ section: "loads", narrow: true });
      expect(root(narrow.el).querySelector("[data-section=loads] [data-action=add-load]")).toBeNull();
      const card = root(narrow.el).querySelector("[data-section=loads]")!;
      expect(card.nextElementSibling!.querySelector("[data-action=add-load]")).not.toBeNull();
    });

    it("a load with problems shows the count in its row", async () => {
      const { el } = await mountSettings({
        section: "loads",
        errors: { l1: { tier_id: "tier_missing", name: "name_required" } } as SiteErrors,
      });
      expect(pills(el, "l1")).toEqual(["2 problems"]);
    });

    it("a load removed with its tier has no Undo of its own", async () => {
      const draft = removeItem(startDraft(siteConfig()), "t1", "remove-loads");
      const { el } = await mountSettings({ section: "loads" }, draft);
      expect(pills(el, "l1")).toContain("Will be removed");
      expect(act(el, "l1", "undo")).toBeNull();
    });
  });

  describe("item page", () => {
    const page = (el: Settings) => root(el).querySelector<HTMLElement>("[data-row]")!;

    it("with an item it shows only that item's editor, open", async () => {
      const { el } = await mountSettings({ section: "loads", item: "l2" });
      expect([...root(el).querySelectorAll("[data-row]")].map((r) => (r as HTMLElement).dataset["row"])).toEqual([
        "l2",
      ]);
      expect(editorOf(el, "l2")).not.toBeNull();
      expect(root(el).querySelector(".ls-lrow-main")).toBeNull();
      expect(root(el).querySelector("[data-action=add-load]")).toBeNull();
      expect(root(el).querySelector("h3,h4")).toBeNull();
    });

    it("input groups belong to sources", async () => {
      const { el } = await mountSettings({ section: "sources", item: "g1" });
      expect(page(el).dataset["row"]).toBe("g1");
      expect(editorOf(el, "g1")).not.toBeNull();
      expect(root(el).querySelector("[data-action=add-group]")).toBeNull();
    });

    it("an item of another section shows the section page", async () => {
      const { el } = await mountSettings({ section: "loads", item: "t1" });
      expect(root(el).querySelector('[data-row="l1"] .ls-lrow-main')).not.toBeNull();
    });

    it("a removed item shows the section page", async () => {
      const draft = removeItem(startDraft(siteConfig()), "t2");
      const { el } = await mountSettings({ section: "tiers", item: "t2" }, draft);
      expect(root(el).querySelector('[data-row="t1"] .ls-lrow-main')).not.toBeNull();
    });

    it("keeps the item's notices", async () => {
      const { el } = await mountSettings({ section: "loads", item: "l1" });
      (el as unknown as { resetNotices: Set<string> }).resetNotices = new Set(["l1"]);
      await el.updateComplete;
      expect(root(el).querySelector(".ls-notice")?.textContent).toContain("reset");
    });

    it("openRow focuses the first field with a problem", async () => {
      const { el } = await mountSettings({
        section: "loads",
        item: "l1",
        errors: { l1: { rated_w: "required" } } as SiteErrors,
      });
      expect(await el.openRow("l1")).toBe(true);
      const editor = editorOf(el, "l1");
      const bad = editor.shadowRoot!.querySelector<HTMLElement>("[data-invalid]")!;
      expect(bad).not.toBeNull();
      const inner = bad.shadowRoot!.querySelector("input,select")!;
      expect(bad.shadowRoot!.activeElement).toBe(inner);
    });

    it("openRow focuses the first field without problems", async () => {
      const { el } = await mountSettings({ section: "loads", item: "l1" });
      expect(await el.openRow("l1")).toBe(true);
      const editor = editorOf(el, "l1");
      const first = editor.shadowRoot!.querySelector<HTMLElement>("ls-admin-field, ls-admin-entity-picker")!;
      expect(editor.shadowRoot!.activeElement).toBe(first);
    });

    it("openRow with focus none opens the page and leaves focus alone", async () => {
      const { el } = await mountSettings({ section: "loads", item: "l1" });
      (document.activeElement as HTMLElement | null)?.blur();
      expect(await el.openRow("l1", "none")).toBe(true);
      expect(editorOf(el, "l1").shadowRoot!.activeElement).toBeNull();
    });

    it("openRow is false for another item", async () => {
      const { el } = await mountSettings({ section: "loads", item: "l1" });
      expect(await el.openRow("l2")).toBe(false);
    });

    it("removing a tier with loads asks on the item page", async () => {
      const { el } = await mountSettings({ section: "tiers", item: "t1" });
      const gone = listen("ls-item-gone");
      el.removeItem("t1");
      await el.updateComplete;
      expect(promptOf(el).open).toBe(true);
      expect(gone.seen).toHaveLength(0);
      promptOf(el).dispatchEvent(new CustomEvent("ls-cancel", { bubbles: true, composed: true }));
      await el.updateComplete;
      expect(gone.seen).toHaveLength(0);
      expect(el.draft.removed.has("t1")).toBe(false);
      gone.stop();
    });

    it("removeItem fires ls-item-gone after the prompt", async () => {
      const { el } = await mountSettings({ section: "tiers", item: "t1" });
      const gone = listen("ls-item-gone");
      el.removeItem("t1");
      await el.updateComplete;
      promptOf(el).dispatchEvent(
        new CustomEvent("ls-remove-plan", { detail: { plan: { moveTo: "t2" } }, bubbles: true, composed: true })
      );
      await el.updateComplete;
      expect(el.draft.removed.has("t1")).toBe(true);
      expect(gone.seen.map((e) => e.detail)).toEqual([{ id: "t1" }]);
      gone.stop();
    });

    it("removing an item without dependants fires ls-item-gone at once", async () => {
      const { el } = await mountSettings({ section: "tiers", item: "t2" });
      const gone = listen("ls-item-gone");
      el.removeItem("t2");
      await el.updateComplete;
      expect(gone.seen.map((e) => e.detail)).toEqual([{ id: "t2" }]);
      expect(el.draft.removed.has("t2")).toBe(true);
      gone.stop();
    });

    it("revertItem restores the stored item", async () => {
      const { el } = await mountSettings({ section: "loads", item: "l1" });
      itemChange(editorOf(el, "l1"), "l1", "rated_w", 900);
      await el.updateComplete;
      expect(el.draft.working.loads["l1"]!["rated_w"]).toBe(900);
      el.revertItem("l1");
      await el.updateComplete;
      expect(el.draft.working.loads["l1"]!["rated_w"]).toBe(500);
    });

    it("adding a tier fires ls-open-item with its id", async () => {
      const { el } = await mountSettings({ section: "tiers" });
      const opened = listen("ls-open-item");
      root(el).querySelector<HTMLElement>("[data-action=add-tier]")!.click();
      await el.updateComplete;
      const id = Object.keys(el.draft.added)[0]!;
      expect(opened.seen.map((e) => e.detail)).toEqual([{ id, created: true }]);
      opened.stop();
    });

    it("adding a load and a group fire ls-open-item", async () => {
      const { el } = await mountSettings({ section: "loads" });
      const opened = listen("ls-open-item");
      root(el).querySelector<HTMLElement>("[data-action=add-load]")!.click();
      await el.updateComplete;
      expect(opened.seen).toHaveLength(1);
      expect(opened.seen[0]!.detail.id in el.draft.working.loads).toBe(true);
      const groups = await mountSettings({ section: "sources" });
      const more = listen("ls-open-item");
      root(groups.el).querySelector<HTMLElement>("[data-action=add-group]")!.click();
      await groups.el.updateComplete;
      expect(more.seen[0]!.detail.id in groups.el.draft.working.input_groups).toBe(true);
      opened.stop();
      more.stop();
    });

    it("a staged source fires ls-open-item", async () => {
      const { el } = await mountSettings({ section: "sources" });
      const opened = listen("ls-open-item");
      el.adding = true;
      await el.updateComplete;
      root(el)
        .querySelector("ls-admin-source-add")!
        .dispatchEvent(
          new CustomEvent("ls-source-staged", {
            detail: {
              id: "S9",
              answer: {
                data: { kind: "generator", name: "Backup", evidence: [{ entity_id: "sensor.b", role: "status" }] },
                roles: [],
                unmatched_states: [],
                notes: [],
                warnings: [],
                asks: [],
                shared_candidate: null,
                position: null,
                items: [],
              },
            },
            bubbles: true,
            composed: true,
          })
        );
      await el.updateComplete;
      expect(opened.seen.map((e) => e.detail)).toEqual([{ id: "S9", created: true }]);
      opened.stop();
    });
  });

  it("an edit on a stored source and a stored group changes the working copy", async () => {
    const source = await mountSettings({ section: "sources", item: "grid" });
    itemChange(editorOf(source.el, "grid"), "grid", "name", "Mains");
    await source.el.updateComplete;
    expect(source.el.draft.working.sources["grid"]!["name"]).toBe("Mains");
    const group = await mountSettings({ section: "sources", item: "g1" });
    itemChange(editorOf(group.el, "g1"), "g1", "name", "Box");
    await group.el.updateComplete;
    expect(group.el.draft.working.input_groups["g1"]!["name"]).toBe("Box");
  });

  it("a new group row without a name is titled by its kind", async () => {
    const { el } = await mountSettings({ section: "sources" });
    root(el).querySelector<HTMLElement>("[data-action=add-group]")!.click();
    await el.updateComplete;
    expect(root(el).querySelector("[data-section=input_groups]")!.textContent).toContain("New input group");
  });

  describe("removing a source", () => {
    const promptOfSource = (el: Settings) =>
      root(el).querySelector("ls-admin-source-remove-prompt") as
        | (HTMLElement & {
            updateComplete: Promise<boolean>;
            dissolving: { id: string; name: string }[];
            tierNames: string[];
            groupNames: string[];
          })
        | null;
    const removeSource = async (el: Settings, id: string): Promise<void> => {
      el.removeItem(id);
      await el.updateComplete;
    };
    const onItem = (id: string, draft?: Draft) => mountSettings({ section: "sources", item: id }, draft);

    it("a source nothing uses is staged at once", async () => {
      const { el } = await onItem("solar");
      await removeSource(el, "solar");
      expect(promptOfSource(el)).toBeNull();
      expect(el.draft.removed.has("solar")).toBe(true);
      expect(act(el, "solar", "undo")).not.toBeNull();
    });

    it("a source a tier and a group of two use asks first, with the group checked", async () => {
      const { el } = await onItem("gen");
      await removeSource(el, "gen");
      const prompt = promptOfSource(el)!;
      expect(prompt).not.toBeNull();
      expect(el.draft.removed.has("gen")).toBe(false);
      expect(prompt.tierNames).toEqual(["Comfort"]);
      expect(prompt.groupNames).toEqual(["Inverter"]);
      expect(prompt.dissolving).toEqual([{ id: "g1", name: "Inverter" }]);
      await prompt.updateComplete;
      expect(prompt.shadowRoot!.querySelector<HTMLInputElement>("input[data-group=g1]")!.checked).toBe(true);
    });

    it("confirming stages one set that Undo takes back whole", async () => {
      const { el } = await onItem("gen");
      await removeSource(el, "gen");
      promptOfSource(el)!.dispatchEvent(
        new CustomEvent("ls-remove-plan", {
          detail: { plan: { removeGroups: ["g1"] } },
          bubbles: true,
          composed: true,
        })
      );
      await settle(el);
      expect(promptOfSource(el)).toBeNull();
      expect([...el.draft.removed].sort()).toEqual(["g1", "gen"]);
      expect(el.draft.working.tiers["t1"]!["allowed_sources"]).toEqual(["grid"]);
      expect(root(el).activeElement).toBe(act(el, "gen", "undo"));
      act(el, "gen", "undo").click();
      await settle(el);
      expect(el.draft.removed.size).toBe(0);
      expect(el.draft.working.tiers["t1"]!["allowed_sources"]).toEqual(["grid", "gen"]);
      expect(el.draft.working.input_groups["g1"]!["members"]).toEqual(["grid", "gen"]);
    });

    it("an unchecked group stays, without the source", async () => {
      const { el } = await onItem("gen");
      await removeSource(el, "gen");
      promptOfSource(el)!.dispatchEvent(
        new CustomEvent("ls-remove-plan", { detail: { plan: { removeGroups: [] } }, bubbles: true, composed: true })
      );
      await settle(el);
      expect([...el.draft.removed]).toEqual(["gen"]);
      expect(el.draft.working.input_groups["g1"]!["members"]).toEqual(["grid"]);
    });

    it("an added source goes at once, with its bundle and every id of it", async () => {
      const base = startDraft(siteConfig());
      const staged = addSource(base, "fresh", {
        data: { kind: "generator", name: "Fresh", evidence: [] },
        items: [
          { op: "add", type: "input_group", id: "gfresh", data: { name: "Pair", members: ["grid", "fresh"] } },
          { op: "update", id: "t2", set: { allowed_sources: ["grid", "fresh"] }, unset: [] },
        ],
      } as unknown as InferSourceAnswer);
      staged.working.tiers["t1"] = { ...staged.working.tiers["t1"]!, allowed_sources: ["grid", "gen", "fresh"] };
      const { el } = await onItem("fresh", staged);
      await removeSource(el, "fresh");
      expect(promptOfSource(el)).toBeNull();
      expect("fresh" in el.draft.working.sources).toBe(false);
      expect("gfresh" in el.draft.working.input_groups).toBe(false);
      expect(el.draft.added["fresh"]).toBeUndefined();
      expect(el.draft.working.tiers["t2"]!["allowed_sources"]).toEqual(["grid"]);
      expect(el.draft.working.tiers["t1"]!["allowed_sources"]).toEqual(["grid", "gen"]);
      const everything = JSON.stringify([el.draft.working.tiers, el.draft.working.input_groups]);
      expect(everything).not.toContain("fresh");
    });

    it("Cancel stages nothing and tells the page to put focus back on the item menu", async () => {
      const { el } = await onItem("gen");
      const cancelled = listen("ls-item-prompt-cancel");
      await removeSource(el, "gen");
      promptOfSource(el)!.dispatchEvent(new CustomEvent("ls-cancel", { bubbles: true, composed: true }));
      await settle(el);
      expect(promptOfSource(el)).toBeNull();
      expect(el.draft.removed.size).toBe(0);
      expect(el.draft.removalSets).toEqual({});
      expect(cancelled.seen.map((e) => e.detail)).toEqual([{ id: "gen" }]);
      cancelled.stop();
    });
  });

  it("remove a tier asks where loads go, and Undo takes it back", async () => {
    const { el } = await mountSettings({ section: "tiers", item: "t1" });
    const changes = listen("ls-draft-change");
    const original = el.draft;
    el.removeItem("t1");
    await el.updateComplete;
    expect(promptOf(el).open).toBe(true);
    expect(changes.seen).toHaveLength(0);
    promptOf(el).dispatchEvent(
      new CustomEvent("ls-remove-plan", { detail: { plan: { moveTo: "t2" } }, bubbles: true, composed: true })
    );
    await el.updateComplete;
    expect(changes.seen).toHaveLength(1);
    const next = changes.seen[0]!.detail.draft as Draft;
    expect(next.working.loads["l1"]!["tier_id"]).toBe("t2");
    expect(next.removed.has("t1")).toBe(true);
    expect(pills(el, "t1")).toContain("Will be removed");
    act(el, "t1", "undo").click();
    await el.updateComplete;
    expect(changes.seen).toHaveLength(2);
    expect(changes.seen[1]!.detail.draft).toEqual(original);
    changes.stop();
  });

  it("add load takes the first tier", async () => {
    const { el } = await mountSettings({ section: "loads" });
    const changes = listen("ls-draft-change");
    (root(el).querySelector("[data-action=add-load]") as HTMLElement).click();
    await el.updateComplete;
    const draft = changes.seen[0]!.detail.draft as Draft;
    const loadId = Object.keys(draft.added).find((id) => draft.added[id] === "load")!;
    expect(draft.working.loads[loadId]!["tier_id"]).toBe("t1");
    changes.stop();
  });

  it("an added load shows only its target and tier until a target is picked", async () => {
    const [draft, id] = addLoad(startDraft(siteConfig()), "t1");
    const { el } = await mountSettings({ section: "loads", item: id }, draft);
    const fields = (editorOf(el, id) as unknown as { fields: { fields: { key: string }[]; special?: unknown[] } })
      .fields;
    expect(fields.fields.map((f) => f.key)).toEqual(["entity_id", "tier_id"]);
    expect(fields.special ?? []).toEqual([]);
  });

  it("add load asks suggest_load", async () => {
    const [draft, id] = addLoad(startDraft(siteConfig()), "t1");
    const { el, callWS } = await mountSettings({ section: "loads", item: id }, draft);
    const changes = listen("ls-draft-change");
    itemChange(editorOf(el, id), id, "entity_id", "switch.boiler2");
    await settle(el);
    const call = callWS.mock.calls
      .map((c) => c[0] as Record<string, unknown>)
      .find((m) => String(m["type"]).endsWith("suggest_load"))!;
    expect(call).toMatchObject({ entry_id: "e1", entity_id: "switch.boiler2", tier_id: "t1" });
    expect(call["load_id"]).toBeUndefined();
    expect(call["staged_entities"]).toEqual([]);
    expect(el.draft.working.loads[id]!["power_entity"]).toBe("sensor.boiler_power");
    expect(el.draft.working.loads[id]!["entity_id"]).toBe("switch.boiler2");
    expect(changes.seen.length).toBeGreaterThanOrEqual(2);
    const shown = [...editorOf(el, id).shadowRoot!.querySelectorAll("ls-admin-entity-picker")].map(
      (p) => (p as unknown as { value: unknown }).value
    );
    expect(shown).toContain("sensor.boiler_power");
    changes.stop();
  });

  it("staged_entities lists the other added and changed loads, not the load itself", async () => {
    let [draft, first] = addLoad(startDraft(siteConfig()), "t1");
    draft.working.loads[first] = { ...draft.working.loads[first]!, entity_id: "switch.other" };
    draft.working.loads["l1"] = { ...draft.working.loads["l1"]!, entity_id: "switch.boiler_changed" };
    let second: string;
    [draft, second] = addLoad(draft, "t1");
    const { el, callWS } = await mountSettings({ section: "loads", item: second }, draft);
    itemChange(editorOf(el, second), second, "entity_id", "switch.boiler2");
    await settle(el);
    const call = callWS.mock.calls
      .map((c) => c[0] as Record<string, unknown>)
      .find((m) => String(m["type"]).endsWith("suggest_load"))!;
    expect((call["staged_entities"] as string[]).sort()).toEqual(["switch.boiler_changed", "switch.other"]);
  });

  it("a failed suggest_load shows a notice and is not retried until the target changes", async () => {
    const { el, callWS } = await mountSettings({ section: "loads" });
    callWS.mockImplementation(async (msg: { type: string }) => {
      if (msg.type.endsWith("suggest_load")) throw new Error("nope");
      return { values: [] };
    });
    const asks = () =>
      callWS.mock.calls.filter((c) => String((c[0] as { type: string }).type).endsWith("suggest_load"));
    el.item = "l1";
    await settle(el);
    expect(asks()).toHaveLength(1);
    expect(row(el, "l1").textContent).toContain("Could not look up this target");
    el.item = undefined;
    await el.updateComplete;
    el.item = "l1";
    await settle(el);
    expect(asks()).toHaveLength(1);
    callWS.mockImplementation(async (msg: { type: string }) =>
      msg.type.endsWith("suggest_load") ? suggestion() : { values: [] }
    );
    itemChange(editorOf(el, "l1"), "l1", "entity_id", "switch.boiler2");
    await settle(el);
    expect(asks()).toHaveLength(2);
    expect(row(el, "l1").textContent).not.toContain("Could not look up this target");
  });

  it("stored load: opening asks once, with its own id, and changes nothing", async () => {
    const { el, callWS } = await mountSettings({ section: "loads", item: "l1" });
    const changes = listen("ls-draft-change");
    await settle(el);
    await settle(el);
    const calls = callWS.mock.calls
      .map((c) => c[0] as Record<string, unknown>)
      .filter((m) => String(m["type"]).endsWith("suggest_load"));
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({ entity_id: "switch.boiler", tier_id: "t1", load_id: "l1" });
    expect(changes.seen).toHaveLength(0);
    changes.stop();
  });

  it("target change resets action with notice", async () => {
    const { el } = await mountSettings({ section: "loads", item: "l2" });
    await settle(el);
    expect(row(el, "l2").textContent).not.toContain("the shed action was reset");
    itemChange(editorOf(el, "l2"), "l2", "entity_id", "switch.boiler2");
    await settle(el);
    expect(el.draft.working.loads["l2"]!["action"]).toEqual({ kind: "turn_off" });
    expect(row(el, "l2").textContent).toContain("shed action was reset");
  });

  it("two item changes in a row both land on the latest working copy", async () => {
    const { el } = await mountSettings({ section: "tiers", item: "t1" });
    const target = editorOf(el, "t1");
    itemChange(target, "t1", "shed_below", 20);
    itemChange(target, "t1", "restore_above", 70);
    await el.updateComplete;
    expect(el.draft.working.tiers["t1"]).toMatchObject({ shed_below: 20, restore_above: 70 });
  });

  it("changes to the site options reach the options item", async () => {
    const { el } = await mountSettings({ section: "options" });
    itemChange(editorOf(el, "options"), "options", "margin_w", 250);
    await el.updateComplete;
    expect(el.draft.working.options["margin_w"]).toBe(250);
  });

  it("a blank load name fills on blur of the name field only", async () => {
    const [draft, id] = addLoad(startDraft(siteConfig()), "t1");
    draft.working.loads[id] = { ...draft.working.loads[id]!, entity_id: "switch.boiler" };
    const { el } = await mountSettings({ section: "loads", item: id }, draft);
    const editor = editorOf(el, id);
    await (editor as unknown as { updateComplete: Promise<boolean> }).updateComplete;
    const blur = (target: Element): void =>
      void target.dispatchEvent(new FocusEvent("focusout", { bubbles: true, composed: true }));
    blur(editor.shadowRoot!.querySelector("ls-admin-entity-picker")!);
    await el.updateComplete;
    expect(el.draft.working.loads[id]!["name"]).toBe("");
    const name = [...editor.shadowRoot!.querySelectorAll("ls-admin-field")].find(
      (f) => (f as unknown as { label: string }).label === "Name"
    )!;
    blur(name);
    await el.updateComplete;
    expect(el.draft.working.loads[id]!["name"]).toBe("Boiler");
  });

  it("a blank group name fills on blur from its members' names", async () => {
    const { el } = await mountSettings({ section: "sources", item: "g1" });
    itemChange(row(el, "g1"), "g1", "name", "");
    await el.updateComplete;
    const field = [...row(el, "g1").querySelectorAll("ls-admin-item-editor")]
      .flatMap((e) => [...e.shadowRoot!.querySelectorAll("ls-admin-field")])
      .find((f) => (f as unknown as { label: string }).label === "Name")!;
    field.dispatchEvent(new FocusEvent("focusout", { bubbles: true, composed: true }));
    await el.updateComplete;
    expect(el.draft.working.input_groups["g1"]!["name"]).toBe("Grid / Gen");
  });

  it("a whitespace friendly name fills like the picker does: from the object id", async () => {
    const [draft, id] = addLoad(startDraft(siteConfig()), "t1");
    draft.working.loads[id] = { ...draft.working.loads[id]!, entity_id: "switch.boiler2" };
    const made = await mountSettingsWith(draft, "   ");
    made.el.section = "loads";
    made.el.item = id;
    await made.el.updateComplete;
    const { el, hass } = made;
    const editor = editorOf(el, id);
    await (editor as unknown as { updateComplete: Promise<boolean> }).updateComplete;
    const name = [...editor.shadowRoot!.querySelectorAll("ls-admin-field")].find(
      (f) => (f as unknown as { label: string }).label === "Name"
    )!;
    name.dispatchEvent(new FocusEvent("focusout", { bubbles: true, composed: true }));
    await el.updateComplete;
    expect(hass).toBeDefined();
    expect(el.draft.working.loads[id]!["name"]).toBe("boiler2");
  });

  it("Show focuses the first source with a problem", async () => {
    const { el } = await mountSettings({
      section: "sources",
      errors: { grid: { evidence: "role_taken" } } as SiteErrors,
    });
    await el.showFirstProblem();
    expect(root(el).activeElement).toBe(row(el, "grid").querySelector(".ls-lrow-main"));
  });

  describe("pending fields", () => {
    const pending = (target: HTMLElement, id: string, key: string, value: boolean): void =>
      void target.dispatchEvent(
        new CustomEvent("ls-item-pending", { detail: { id, key, pending: value }, bubbles: true, composed: true })
      );

    it("re-fires pending upward and clears it when the page is left", async () => {
      const { el } = await mountSettings({ section: "tiers", item: "t1" });
      const seen = listen("ls-item-pending");
      pending(editorOf(el, "t1"), "t1", "shed_below", true);
      expect(seen.seen.map((e) => e.detail)).toEqual([{ id: "t1", key: "shed_below", pending: true }]);
      el.item = undefined;
      await el.updateComplete;
      expect(seen.seen.map((e) => e.detail).slice(1)).toEqual([{ id: "t1", key: "shed_below", pending: false }]);
      expect(seen.seen).toHaveLength(2);
      seen.stop();
    });

    it("clears when an item is removed or reverted", async () => {
      const { el } = await mountSettings({ section: "tiers", item: "t2" });
      const seen = listen("ls-item-pending");
      pending(editorOf(el, "t2"), "t2", "name", true);
      el.removeItem("t2");
      await el.updateComplete;
      el.section = "loads";
      el.item = "l1";
      await el.updateComplete;
      pending(editorOf(el, "l1"), "l1", "name", true);
      el.revertItem("l1");
      await el.updateComplete;
      expect(seen.seen.map((e) => e.detail).filter((d) => !d.pending)).toEqual([
        { id: "t2", key: "name", pending: false },
        { id: "l1", key: "name", pending: false },
      ]);
      seen.stop();
    });

    it("clears every pair when resetKey changes", async () => {
      const { el } = await mountSettings({ section: "tiers", item: "t1" });
      const seen = listen("ls-item-pending");
      pending(editorOf(el, "t1"), "t1", "name", true);
      el.resetKey = 1;
      await el.updateComplete;
      expect(seen.seen.map((e) => e.detail).filter((d) => !d.pending)).toEqual([
        { id: "t1", key: "name", pending: false },
      ]);
      seen.stop();
    });
  });

  it("removing a stored load stages it and offers Undo", async () => {
    const { el } = await mountSettings({ section: "loads", item: "l1" });
    el.removeItem("l1");
    await el.updateComplete;
    expect(el.draft.removed.has("l1")).toBe(true);
    expect(pills(el, "l1")).toContain("Will be removed");
    expect(act(el, "l1", "undo")).not.toBeNull();
  });

  describe("adding a source", () => {
    const answer = (over: Partial<InferSourceAnswer> = {}): InferSourceAnswer => ({
      data: { kind: "generator", name: "Backup", evidence: [{ entity_id: "sensor.b", role: "status" }] },
      roles: [],
      unmatched_states: [],
      notes: [],
      warnings: [],
      asks: [],
      shared_candidate: null,
      position: null,
      items: [],
      ...over,
    });
    const panel = (el: Settings) => root(el).querySelector("ls-admin-source-add") as HTMLElement | null;
    const count = (el: Settings): number =>
      changeCount(
        el.draft,
        (type, item) => fieldRefs(type, item, ctx()),
        (entity) => entity
      );
    async function openPanel(el: Settings): Promise<HTMLElement> {
      el.adding = true;
      await el.updateComplete;
      return panel(el)!;
    }
    const stage = (p: HTMLElement, id: string, a: InferSourceAnswer): void =>
      void p.dispatchEvent(
        new CustomEvent("ls-source-staged", { detail: { id, answer: a }, bubbles: true, composed: true })
      );

    it("the add page gets the page's context", async () => {
      const { el } = await mountSettings({ section: "sources" });
      expect(panel(el)).toBeNull();
      const p = await openPanel(el);
      expect((p as unknown as { entryId: string }).entryId).toBe("e1");
      expect((p as unknown as { ctx: unknown }).ctx).toEqual(ctx());
    });

    it("staging adds the source and asks the panel to open its page", async () => {
      const { el } = await mountSettings({ section: "sources" });
      const before = count(el);
      const opened = listen("ls-open-item");
      stage(await openPanel(el), "S9", answer());
      await el.updateComplete;
      expect(opened.seen.map((e) => e.detail)).toEqual([{ id: "S9", created: true }]);
      opened.stop();
      expect(el.draft.added["S9"]).toBe("source");
      expect(el.draft.working.sources["S9"]?.["name"]).toBe("Backup");
      expect(count(el)).toBe(before + 1);
      el.adding = false;
      await settle(el);
      expect(row(el, "S9").textContent).toContain("Backup");
    });

    it("staging also adds the group the answer brings", async () => {
      const { el } = await mountSettings({ section: "sources" });
      const before = count(el);
      const items = [
        {
          op: "add" as const,
          type: "input_group" as const,
          id: "G9",
          data: { name: "Grid / Backup", members: ["grid", "S9"] },
        },
      ];
      stage(await openPanel(el), "S9", answer({ items }));
      await el.updateComplete;
      expect(el.draft.added["G9"]).toBe("input_group");
      expect(count(el)).toBe(before + 2);
      el.adding = false;
      await settle(el);
      expect(row(el, "G9")).not.toBeNull();
    });

    it("Cancel stages nothing", async () => {
      const { el } = await mountSettings({ section: "sources" });
      const heard = listen("ls-draft-change");
      const p = await openPanel(el);
      p.dispatchEvent(new CustomEvent("ls-cancel", { bubbles: true, composed: true }));
      await settle(el);
      expect(heard.seen).toEqual([]);
      expect(Object.keys(el.draft.added)).toEqual([]);
      heard.stop();
    });

    it("an edit on an added source's row changes the working copy", async () => {
      const { el } = await mountSettings({ section: "sources" });
      stage(await openPanel(el), "S9", answer());
      await el.updateComplete;
      el.adding = false;
      el.item = "S9";
      await el.updateComplete;
      itemChange(editorOf(el, "S9"), "S9", "name", "Renamed");
      await el.updateComplete;
      expect(el.draft.working.sources["S9"]?.["name"]).toBe("Renamed");
    });
  });

  describe("staged sources and groups reach Save as the admin left them", () => {
    const answer = (over: Partial<InferSourceAnswer> = {}): InferSourceAnswer => ({
      data: { kind: "generator", name: "Backup", flow: { entity_id: "sensor.gen_power", role: "flow", sign: 1 } },
      roles: [],
      unmatched_states: [],
      notes: [],
      warnings: [],
      asks: [],
      shared_candidate: null,
      position: null,
      items: [],
      ...over,
    });
    const changesOf = (el: Settings) =>
      buildChanges(
        el.draft,
        (type, item) => fieldRefs(type, item, ctx()),
        (entity) => entity
      );
    const panel = (el: Settings) =>
      root(el).querySelector("ls-admin-source-add") as (HTMLElement & { updateComplete: Promise<boolean> }) | null;
    const stage = (el: Settings, id: string, a: InferSourceAnswer): void =>
      void panel(el)!.dispatchEvent(
        new CustomEvent("ls-source-staged", { detail: { id, answer: a }, bubbles: true, composed: true })
      );
    async function openPanel(el: Settings): Promise<void> {
      el.adding = true;
      await el.updateComplete;
    }
    function sourceHass(infer: (msg: Record<string, unknown>) => unknown, shared: Record<string, string> = {}) {
      const callWS = vi.fn(async (msg: { type: string } & Record<string, unknown>) => {
        if (msg.type.endsWith("suggest_source")) {
          return {
            name: "Backup",
            entity_ids: ["sensor.gen_power"],
            signs: {},
            shared_with: shared,
            capacity_kwh: null,
          };
        }
        if (msg.type.endsWith("infer_source")) return infer(msg);
        return { values: [] };
      });
      return { hass: { callWS, states: {}, entities: {}, devices: {} } as unknown as HomeAssistant, callWS };
    }
    const infers = (callWS: ReturnType<typeof vi.fn>) =>
      callWS.mock.calls
        .map((c) => c[0] as { type: string } & Record<string, unknown>)
        .filter((m) => m.type.endsWith("infer_source"));
    async function chooseGenerator(el: Settings): Promise<void> {
      await openPanel(el);
      const p = panel(el)!;
      await p.updateComplete;
      p.shadowRoot!.querySelector<HTMLInputElement>("[data-kind=generator]")!.click();
      await settle(el);
      await settle(el);
    }

    it("removing an added source drops the group formed by hand that it leaves with one member", async () => {
      const apart = startDraft(siteConfig({ input_groups: {} }));
      const input = { entity_id: "binary_sensor.input", role: "line_live" };
      const formed = formGroup(addSource(apart, "s1", answer()), "hg", "grid", "s1", input, "Grid / Backup");
      const { el } = await mountSettings({ section: "sources", item: "s1" }, formed);
      expect(changesOf(el).items.map((c) => c.id)).toContain("hg");
      el.removeItem("s1");
      await el.updateComplete;
      expect(changesOf(el)).toEqual({ items: [] });
    });

    it("a joined group keeps a staged leave, and an answer over an unsaved edit stages nothing", async () => {
      const { el } = await mountSettings({ section: "sources" }, leaveGroup(startDraft(siteConfig()), "g1", "gen"));
      await openPanel(el);
      const join = { op: "update" as const, id: "g1", set: { members: ["grid", "gen", "S9"] }, unset: [] };
      stage(el, "S9", answer({ items: [join] }));
      await settle(el);
      const g1 = changesOf(el).items.find((c) => c.id === "g1");
      expect(g1).toEqual({ op: "update", id: "g1", set: { members: ["grid", "S9"] }, unset: [] });

      const edited = startDraft(siteConfig());
      edited.working.sources["grid"] = { ...edited.working.sources["grid"], evidence: [] };
      document.body.innerHTML = "";
      const again = (await mountSettings({ section: "sources" }, edited)).el;
      const before = changesOf(again);
      await openPanel(again);
      const touch = { op: "update" as const, id: "grid", set: { evidence: [{ role: "status" }] }, unset: [] };
      stage(again, "S9", answer({ items: [touch] }));
      await settle(again);
      expect(changesOf(again)).toEqual(before);
      expect(panel(again)).not.toBeNull();
    });

    it("a candidate staged for removal is not shared with, and nothing pairs with it", async () => {
      const removed = removeItem(startDraft(siteConfig({ input_groups: {} })), "grid");
      const { hass, callWS } = sourceHass((msg) =>
        msg["shared_with"] === undefined
          ? answer({ asks: ["shared_with"], shared_candidate: { id: "grid", name: "Grid" } })
          : answer()
      );
      const { el } = await mountSettings({ section: "sources", hass }, removed);
      await chooseGenerator(el);
      expect(infers(callWS).at(-1)).toMatchObject({ shared_with: "none" });
      panel(el)!.shadowRoot!.querySelector<HTMLButtonElement>("[data-action=add-to-changes]")!.click();
      await settle(el);
      const items = changesOf(el).items;
      expect(items.filter((c) => c.op === "add").map((c) => (c as { type: string }).type)).toEqual(["source"]);
      expect(items).toContainEqual({ op: "remove", id: "grid" });
    });

    it("a second added source cannot share with a stored source already paired with the first", async () => {
      const apart = startDraft(siteConfig({ input_groups: {} }));
      const pair = { op: "add" as const, type: "input_group" as const, id: "hg", data: { members: ["grid", "s0"] } };
      const first = addSource(apart, "s0", answer({ items: [{ ...pair, data: { ...pair.data, name: "Grid / A" } }] }));
      const { hass, callWS } = sourceHass(() => answer(), { "sensor.gen_power": "grid" });
      const { el } = await mountSettings({ section: "sources", hass }, first);
      await chooseGenerator(el);
      expect(infers(callWS)[0]).not.toHaveProperty("shared_with");
      panel(el)!.shadowRoot!.querySelector<HTMLButtonElement>("[data-action=add-to-changes]")!.click();
      await settle(el);
      const groups = changesOf(el).items.filter((c) => c.op === "add" && c.type === "input_group");
      expect(groups.map((c) => c.id)).toEqual(["hg"]);
    });
  });

  describe("input groups", () => {
    it("add group stages an empty group and asks the panel to open its page", async () => {
      const { el } = await mountSettings({ section: "sources" });
      const heard = listen("ls-draft-change");
      root(el).querySelector<HTMLElement>("[data-action=add-group]")!.click();
      await settle(el);
      const [id] = Object.entries(el.draft.added).find(([, type]) => type === "input_group")!;
      expect(el.draft.working.input_groups[id!]).toEqual({ name: "", members: [] });
      expect(row(el, id!)).not.toBeNull();
      expect(heard.seen).toHaveLength(1);
      heard.stop();
    });

    it("a group edit from a piece becomes the draft", async () => {
      const { el } = await mountSettings({ section: "sources" });
      const heard = listen("ls-draft-change");
      const next = structuredClone(el.draft);
      next.removed.add("g1");
      root(el)
        .querySelector("[data-section=input_groups]")!
        .dispatchEvent(new CustomEvent("ls-draft-edit", { detail: { draft: next }, bubbles: true, composed: true }));
      await settle(el);
      expect(el.draft.removed.has("g1")).toBe(true);
      expect(heard.seen).toHaveLength(1);
      heard.stop();
    });
  });

  it("uses logical CSS only", () => {
    const css = (LsAdminSettings.styles as unknown as { cssText: string }[]).map((s) => s.cssText).join("\n");
    expect(physicalDeclarations(css)).toEqual([]);
  });
});
