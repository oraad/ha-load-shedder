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
import { overview as makeOverview, source as makeSource } from "../fixtures.test-util";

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
const act = (el: Settings, id: string, action: string): HTMLElement =>
  row(el, id).querySelector<HTMLElement>(`[data-action="${action}"]`)!;
async function openRow(el: Settings, id: string): Promise<void> {
  row(el, id).querySelector<HTMLElement>(".ls-row-toggle")!.click();
  await el.updateComplete;
}
async function menu(el: Settings, id: string, action: string): Promise<void> {
  row(el, id).querySelector<HTMLElement>(".ls-menu-trigger")!.click();
  await el.updateComplete;
  act(el, id, action).click();
  await el.updateComplete;
}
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

    it("options section shows the options editor open", async () => {
      const { el } = await mountSettings({ section: "options" });
      expect(sections(el)).toEqual(["options"]);
      expect(row(el, "options").querySelector("ls-admin-item-editor")).not.toBeNull();
      expect(row(el, "options").querySelector(".ls-row-toggle")?.getAttribute("aria-expanded")).toBe("true");
    });

    it("openRow opens and focuses a row in the section", async () => {
      const { el } = await mountSettings({ section: "loads" });
      expect(await el.openRow("l2")).toBe(true);
      expect(row(el, "l2").querySelector("ls-admin-item-editor")).not.toBeNull();
      expect(el.shadowRoot!.activeElement).toBe(row(el, "l2").querySelector(".ls-row-toggle"));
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

    it("Add power source opens the add flow on the page", async () => {
      const { el } = await mountSettings({ section: "sources", overview: ov() });
      root(el).querySelector<HTMLElement>("[data-action=add-source]")!.click();
      await el.updateComplete;
      expect(root(el).querySelector("[data-section=sources] > ls-admin-source-add")).not.toBeNull();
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
      (empty as unknown as HTMLElement).dispatchEvent(new CustomEvent("ls-empty-action", { bubbles: true }));
      await el.updateComplete;
      expect(root(el).querySelector("ls-admin-source-add")).not.toBeNull();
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

  describe("item page", () => {
    const page = (el: Settings) => root(el).querySelector<HTMLElement>("[data-row]")!;

    it("with an item it shows only that item's editor, open", async () => {
      const { el } = await mountSettings({ section: "loads", item: "l2" });
      expect([...root(el).querySelectorAll("[data-row]")].map((r) => (r as HTMLElement).dataset["row"])).toEqual([
        "l2",
      ]);
      expect(editorOf(el, "l2")).not.toBeNull();
      expect(root(el).querySelector(".ls-row-toggle")).toBeNull();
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
      expect(root(el).querySelector('[data-row="l1"] .ls-row-toggle')).not.toBeNull();
    });

    it("a removed item shows the section page", async () => {
      const draft = removeItem(startDraft(siteConfig()), "t2");
      const { el } = await mountSettings({ section: "tiers", item: "t2" }, draft);
      expect(root(el).querySelector('[data-row="t1"] .ls-row-toggle')).not.toBeNull();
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
      expect(opened.seen.map((e) => e.detail)).toEqual([{ id }]);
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
      root(el).querySelector<HTMLElement>("[data-action=add-source]")!.click();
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
      expect(opened.seen.map((e) => e.detail)).toEqual([{ id: "S9" }]);
      opened.stop();
    });
  });

  it("sections in order", async () => {
    const { el } = await mountSettings();
    expect([...root(el).querySelectorAll("[data-section]")].map((s) => s.getAttribute("data-section"))).toEqual([
      "options",
      "sources",
      "input_groups",
      "tiers",
      "loads",
    ]);
  });

  it("sources and input groups are editable rows", async () => {
    const { el } = await mountSettings();
    expect(row(el, "grid").querySelector(".ls-row-toggle")).not.toBeNull();
    expect(row(el, "grid").querySelector(".ls-menu-trigger")).not.toBeNull();
    expect(row(el, "g1").querySelector(".ls-row-toggle")).not.toBeNull();
    await openRow(el, "grid");
    expect(row(el, "grid").querySelector("ls-admin-item-editor")).not.toBeNull();
    await openRow(el, "g1");
    expect(row(el, "g1").querySelector("ls-admin-item-editor")).not.toBeNull();
    expect(root(el).querySelector("[data-section=sources] [data-action=add-source]")).not.toBeNull();
    expect(root(el).querySelector("[data-section=input_groups] [data-action=add-group]")).not.toBeNull();
    expect(root(el).textContent).not.toContain("admin.settings.read_only_note");
  });

  it("an edit on a stored source and a stored group changes the working copy", async () => {
    const { el } = await mountSettings();
    itemChange(row(el, "grid"), "grid", "name", "Mains");
    itemChange(row(el, "g1"), "g1", "name", "Box");
    await el.updateComplete;
    expect(el.draft.working.sources["grid"]!["name"]).toBe("Mains");
    expect(el.draft.working.input_groups["g1"]!["name"]).toBe("Box");
  });

  it("a new source or group row without a name is titled by its kind", async () => {
    const { el } = await mountSettings();
    const click = (sel: string) => root(el).querySelector<HTMLElement>(sel)!.click();
    click("[data-action=add-group]");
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
    const removeSource = async (el: Settings, id: string): Promise<void> => menu(el, id, "remove");

    it("a source nothing uses is staged at once", async () => {
      const { el } = await mountSettings();
      await removeSource(el, "solar");
      expect(promptOfSource(el)).toBeNull();
      expect(el.draft.removed.has("solar")).toBe(true);
      expect(act(el, "solar", "undo")).not.toBeNull();
    });

    it("a source a tier and a group of two use asks first, with the group checked", async () => {
      const { el } = await mountSettings();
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
      const { el } = await mountSettings();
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
      const { el } = await mountSettings();
      await removeSource(el, "gen");
      promptOfSource(el)!.dispatchEvent(
        new CustomEvent("ls-remove-plan", { detail: { plan: { removeGroups: [] } }, bubbles: true, composed: true })
      );
      await settle(el);
      expect([...el.draft.removed]).toEqual(["gen"]);
      expect(el.draft.working.input_groups["g1"]!["members"]).toEqual(["grid"]);
    });

    it("Open in Home Assistant is in a stored source's menu and not in an added one's", async () => {
      const added = addSource(startDraft(siteConfig()), "fresh", {
        data: { kind: "generator", name: "Fresh", evidence: [] },
        items: [],
      } as unknown as InferSourceAnswer);
      const { el } = await mountSettings({}, added);
      row(el, "grid").querySelector<HTMLElement>(".ls-menu-trigger")!.click();
      await el.updateComplete;
      expect(act(el, "grid", "open-in-ha")).not.toBeNull();
      row(el, "fresh").querySelector<HTMLElement>(".ls-menu-trigger")!.click();
      await el.updateComplete;
      expect(act(el, "fresh", "remove")).not.toBeNull();
      expect(act(el, "fresh", "open-in-ha")).toBeNull();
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
      const { el } = await mountSettings({}, staged);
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

    it("Cancel stages nothing and puts focus back on the row's menu button", async () => {
      const { el } = await mountSettings();
      await removeSource(el, "gen");
      promptOfSource(el)!.dispatchEvent(new CustomEvent("ls-cancel", { bubbles: true, composed: true }));
      await settle(el);
      expect(promptOfSource(el)).toBeNull();
      expect(el.draft.removed.size).toBe(0);
      expect(el.draft.removalSets).toEqual({});
      expect(root(el).activeElement).toBe(row(el, "gen").querySelector(".ls-menu-trigger"));
    });

    it("a source removed at once has no menu and no link left", async () => {
      const { el } = await mountSettings();
      await removeSource(el, "solar");
      expect(row(el, "solar").querySelector("a[data-action=open-in-ha]")).toBeNull();
      expect(row(el, "solar").querySelector(".ls-menu-trigger")).toBeNull();
    });
  });

  it("loads grouped by tier and order", async () => {
    const config = siteConfig();
    const draft = startDraft({
      ...config,
      loads: { ...config.loads, l3: { ...config.loads["l1"]!, name: "Oven", tier_id: "t2", order: 1 } },
    });
    draft.working.loads["l1"] = { ...draft.working.loads["l1"]!, order: 5 };
    const { el } = await mountSettings({}, draft);
    const loads = root(el).querySelector("[data-section=loads]")!;
    expect([...loads.querySelectorAll("h4")].map((h) => h.textContent!.trim())).toEqual(["1 · Comfort", "3 · Kitchen"]);
    expect([...loads.querySelectorAll("[data-row],h4")].map((n) => n.getAttribute("data-row") ?? "h")).toEqual([
      "h",
      "l2",
      "l1",
      "h",
      "l3",
    ]);
  });

  it("remove tier asks where loads go", async () => {
    const { el } = await mountSettings();
    const changes = listen("ls-draft-change");
    await menu(el, "t1", "remove");
    expect(promptOf(el).open).toBe(true);
    expect(changes.seen).toHaveLength(0);

    promptOf(el).dispatchEvent(new CustomEvent("ls-cancel", { bubbles: true, composed: true }));
    await el.updateComplete;
    expect(promptOf(el)?.open ?? false).toBe(false);
    expect(changes.seen).toHaveLength(0);
    const original = el.draft;

    await menu(el, "t1", "remove");
    promptOf(el).dispatchEvent(
      new CustomEvent("ls-remove-plan", { detail: { plan: { moveTo: "t2" } }, bubbles: true, composed: true })
    );
    await el.updateComplete;
    expect(changes.seen).toHaveLength(1);
    const next = changes.seen[0]!.detail.draft as Draft;
    expect(next.working.loads["l1"]!["tier_id"]).toBe("t2");
    expect(next.removed.has("t1")).toBe(true);
    expect(row(el, "t1").textContent).toContain("will be removed");

    act(el, "t1", "undo").click();
    await el.updateComplete;
    expect(changes.seen).toHaveLength(2);
    expect(changes.seen[1]!.detail.draft).toEqual(original);
    changes.stop();
  });

  it("remove a tier without loads stages at once", async () => {
    const { el } = await mountSettings();
    const changes = listen("ls-draft-change");
    await menu(el, "t2", "remove");
    expect(changes.seen).toHaveLength(1);
    expect((changes.seen[0]!.detail.draft as Draft).removed.has("t2")).toBe(true);
    expect(promptOf(el)?.open ?? false).toBe(false);
    changes.stop();
  });

  it("open in HA is hidden on added rows and leaves through ls-leave", async () => {
    const [draft, id] = addTier(startDraft(siteConfig()), ctx());
    const { el } = await mountSettings({}, draft);
    row(el, id).querySelector<HTMLElement>(".ls-menu-trigger")!.click();
    await el.updateComplete;
    expect(act(el, id, "open-in-ha")).toBeNull();
    expect(act(el, id, "remove")).not.toBeNull();

    const leave = listen("ls-leave");
    row(el, "t1").querySelector<HTMLElement>(".ls-menu-trigger")!.click();
    await el.updateComplete;
    act(el, "t1", "open-in-ha").click();
    expect(leave.seen[0]!.detail).toEqual({ href: "/config/integrations/integration/load_shedder" });
    leave.stop();
  });

  it("add tier and add load", async () => {
    const { el } = await mountSettings();
    const changes = listen("ls-draft-change");
    (root(el).querySelector("[data-action=add-tier]") as HTMLElement).click();
    await el.updateComplete;
    const added = Object.keys((changes.seen[0]!.detail.draft as Draft).added);
    expect(added).toHaveLength(1);
    expect(row(el, added[0]!).querySelector("ls-admin-item-editor")).not.toBeNull();

    (root(el).querySelector("[data-action=add-load]") as HTMLElement).click();
    await el.updateComplete;
    const draft = changes.seen[1]!.detail.draft as Draft;
    const loadId = Object.keys(draft.added).find((id) => draft.added[id] === "load")!;
    expect(draft.working.loads[loadId]!["tier_id"]).toBe("t1");
    changes.stop();
  });

  it("an added load shows only its target and tier until a target is picked", async () => {
    const [draft, id] = addLoad(startDraft(siteConfig()), "t1");
    const { el } = await mountSettings({}, draft);
    await openRow(el, id);
    const fields = (editorOf(el, id) as unknown as { fields: { fields: { key: string }[]; special?: unknown[] } })
      .fields;
    expect(fields.fields.map((f) => f.key)).toEqual(["entity_id", "tier_id"]);
    expect(fields.special ?? []).toEqual([]);
  });

  it("add load asks suggest_load", async () => {
    const [draft, id] = addLoad(startDraft(siteConfig()), "t1");
    const { el, callWS } = await mountSettings({}, draft);
    await openRow(el, id);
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
    const { el, callWS } = await mountSettings({}, draft);
    await openRow(el, second);
    itemChange(editorOf(el, second), second, "entity_id", "switch.boiler2");
    await settle(el);
    const call = callWS.mock.calls
      .map((c) => c[0] as Record<string, unknown>)
      .find((m) => String(m["type"]).endsWith("suggest_load"))!;
    expect((call["staged_entities"] as string[]).sort()).toEqual(["switch.boiler_changed", "switch.other"]);
  });

  it("a failed suggest_load shows a notice and is not retried until the target changes", async () => {
    const { el, callWS } = await mountSettings();
    callWS.mockImplementation(async (msg: { type: string }) => {
      if (msg.type.endsWith("suggest_load")) throw new Error("nope");
      return { values: [] };
    });
    const asks = () =>
      callWS.mock.calls.filter((c) => String((c[0] as { type: string }).type).endsWith("suggest_load"));
    await openRow(el, "l1");
    await settle(el);
    expect(asks()).toHaveLength(1);
    expect(row(el, "l1").textContent).toContain("Could not look up this target");
    await openRow(el, "l1");
    await openRow(el, "l1");
    await settle(el);
    await el.updateComplete;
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
    const { el, callWS } = await mountSettings();
    const changes = listen("ls-draft-change");
    await openRow(el, "l1");
    await settle(el);
    await openRow(el, "l1");
    await openRow(el, "l1");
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
    const { el } = await mountSettings();
    await openRow(el, "l2");
    await settle(el);
    expect(row(el, "l2").textContent).not.toContain("the shed action was reset");
    itemChange(editorOf(el, "l2"), "l2", "entity_id", "switch.boiler2");
    await settle(el);
    expect(el.draft.working.loads["l2"]!["action"]).toEqual({ kind: "turn_off" });
    expect(row(el, "l2").textContent).toContain("shed action was reset");
  });

  it("row with errors shows count while collapsed", async () => {
    const { el } = await mountSettings({ errors: { l1: { tier_id: "tier_missing" } } });
    expect(row(el, "l1").textContent).toContain("1 problem");
    expect(row(el, "l1").querySelector("ls-admin-item-editor")).toBeNull();
    const many = await mountSettings({ errors: { l1: { tier_id: "tier_missing", name: "name_required" } } });
    expect(row(many.el, "l1").textContent).toContain("2 problems");
  });

  it("narrow is one column", async () => {
    const wide = await mountSettings();
    expect(root(wide.el).querySelectorAll(".ls-rows").length).toBeGreaterThan(0);
    expect(root(wide.el).querySelector(".ls-rows.ls-narrow")).toBeNull();
    const narrow = await mountSettings({ narrow: true });
    expect(root(narrow.el).querySelectorAll(".ls-rows").length).toBeGreaterThan(0);
    expect(root(narrow.el).querySelectorAll(".ls-rows:not(.ls-narrow)")).toHaveLength(0);
  });

  it("two item changes in a row both land on the latest working copy", async () => {
    const { el } = await mountSettings();
    await openRow(el, "t1");
    const target = editorOf(el, "t1");
    itemChange(target, "t1", "shed_below", 20);
    itemChange(target, "t1", "restore_above", 70);
    await el.updateComplete;
    expect(el.draft.working.tiers["t1"]).toMatchObject({ shed_below: 20, restore_above: 70 });
  });

  it("changes to the site options reach the options item", async () => {
    const { el } = await mountSettings();
    await openRow(el, "options");
    itemChange(editorOf(el, "options"), "options", "margin_w", 250);
    await el.updateComplete;
    expect(el.draft.working.options["margin_w"]).toBe(250);
    expect(row(el, "options").textContent).toContain("changed");
  });

  it("a blank load name fills on blur of the name field only", async () => {
    const [draft, id] = addLoad(startDraft(siteConfig()), "t1");
    draft.working.loads[id] = { ...draft.working.loads[id]!, entity_id: "switch.boiler" };
    const { el } = await mountSettings({}, draft);
    await openRow(el, id);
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
    const { el } = await mountSettings();
    itemChange(row(el, "g1"), "g1", "name", "");
    await el.updateComplete;
    await openRow(el, "g1");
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
    const { el, hass } = await mountSettingsWith(draft, "   ");
    await openRow(el, id);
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

  it("Show opens and focuses the first source with a problem", async () => {
    const { el } = await mountSettings({ errors: { grid: { evidence: "role_taken" } } as SiteErrors });
    await el.showFirstProblem();
    const toggle = row(el, "grid").querySelector(".ls-row-toggle")!;
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(root(el).activeElement).toBe(toggle);
  });

  describe("rows keep their editor when the order changes", () => {
    const pendingOf = (target: HTMLElement, id: string, key: string): void =>
      void target.dispatchEvent(
        new CustomEvent("ls-item-pending", { detail: { id, key, pending: true }, bubbles: true, composed: true })
      );

    it("a tier reorder keeps the open tier's editor and its pending field", async () => {
      const { el } = await mountSettings();
      await openRow(el, "t1");
      const before = editorOf(el, "t1");
      const seen = listen("ls-item-pending");
      pendingOf(before, "t1", "name");
      const list = root(el).querySelector("ls-admin-tier-list")!;
      list.shadowRoot!.querySelector<HTMLElement>('button[aria-label="Move Comfort down"]')!.click();
      await settle(el);
      expect(el.draft.working.tiers["t1"]!["level"]).toBe(3);
      expect(editorOf(el, "t1")).toBe(before);
      expect((before as unknown as { env: { id: string } }).env.id).toBe("t1");
      expect(seen.seen.map((e) => e.detail)).toEqual([{ id: "t1", key: "name", pending: true }]);
      seen.stop();
    });

    it("a load that changes tier keeps its editor and its pending field", async () => {
      const { el } = await mountSettings();
      await openRow(el, "l1");
      const before = editorOf(el, "l1");
      const seen = listen("ls-item-pending");
      pendingOf(before, "l1", "name");
      itemChange(before, "l1", "tier_id", "t2");
      await settle(el);
      expect(el.draft.working.loads["l1"]!["tier_id"]).toBe("t2");
      expect(editorOf(el, "l1")).toBe(before);
      expect(seen.seen.map((e) => e.detail)).toEqual([{ id: "l1", key: "name", pending: true }]);
      seen.stop();
    });
  });

  describe("focus", () => {
    it("the row menu takes focus and Escape closes it back to the trigger", async () => {
      const { el } = await mountSettings();
      const trigger = row(el, "t2").querySelector<HTMLElement>(".ls-menu-trigger")!;
      trigger.click();
      await el.updateComplete;
      expect(root(el).activeElement).toBe(act(el, "t2", "remove"));
      act(el, "t2", "remove").dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", bubbles: true, composed: true })
      );
      await settle(el);
      expect(row(el, "t2").querySelector(".ls-menu")).toBeNull();
      expect(root(el).activeElement).toBe(trigger);
    });

    it("focus returns to the row after the removal prompt closes", async () => {
      const { el } = await mountSettings();
      await menu(el, "t1", "remove");
      promptOf(el).dispatchEvent(new CustomEvent("ls-cancel", { bubbles: true, composed: true }));
      await settle(el);
      expect(root(el).activeElement).toBe(row(el, "t1").querySelector(".ls-menu-trigger"));
      await menu(el, "t1", "remove");
      promptOf(el).dispatchEvent(
        new CustomEvent("ls-remove-plan", { detail: { plan: "remove-loads" }, bubbles: true, composed: true })
      );
      await settle(el);
      expect(root(el).activeElement).toBe(act(el, "t1", "undo"));
    });
  });

  describe("pending fields", () => {
    const pending = (target: HTMLElement, id: string, key: string, value: boolean): void =>
      void target.dispatchEvent(
        new CustomEvent("ls-item-pending", { detail: { id, key, pending: value }, bubbles: true, composed: true })
      );

    it("re-fires pending upward and clears it when the row closes", async () => {
      const { el } = await mountSettings();
      await openRow(el, "t1");
      const seen = listen("ls-item-pending");
      pending(editorOf(el, "t1"), "t1", "shed_below", true);
      expect(seen.seen.map((e) => e.detail)).toEqual([{ id: "t1", key: "shed_below", pending: true }]);
      await openRow(el, "t1");
      expect(seen.seen.map((e) => e.detail).slice(1)).toEqual([{ id: "t1", key: "shed_below", pending: false }]);
      await openRow(el, "t1");
      await openRow(el, "t1");
      expect(seen.seen).toHaveLength(2);
      seen.stop();
    });

    it("clears when an item is removed or reverted", async () => {
      const { el } = await mountSettings();
      await openRow(el, "t2");
      await openRow(el, "l1");
      const seen = listen("ls-item-pending");
      pending(editorOf(el, "t2"), "t2", "name", true);
      pending(editorOf(el, "l1"), "l1", "name", true);
      await menu(el, "t2", "remove");
      await menu(el, "l1", "revert");
      expect(seen.seen.map((e) => e.detail).filter((d) => !d.pending)).toEqual([
        { id: "t2", key: "name", pending: false },
        { id: "l1", key: "name", pending: false },
      ]);
      seen.stop();
    });

    it("clears every pair when resetKey changes", async () => {
      const { el } = await mountSettings();
      await openRow(el, "t1");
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
    const { el } = await mountSettings();
    await menu(el, "l1", "remove");
    expect(el.draft.removed.has("l1")).toBe(true);
    expect(row(el, "l1").textContent).toContain("will be removed");
    expect(act(el, "l1", "undo")).not.toBeNull();
  });

  it("a load removed with its tier has no Undo of its own", async () => {
    const draft = removeItem(startDraft(siteConfig()), "t1", "remove-loads");
    const { el } = await mountSettings({}, draft);
    expect(row(el, "l1").textContent).toContain("will be removed");
    expect(act(el, "l1", "undo")).toBeNull();
    expect(act(el, "t1", "undo")).not.toBeNull();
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
      root(el).querySelector<HTMLElement>("[data-action=add-source]")!.click();
      await el.updateComplete;
      return panel(el)!;
    }
    const stage = (p: HTMLElement, id: string, a: InferSourceAnswer): void =>
      void p.dispatchEvent(
        new CustomEvent("ls-source-staged", { detail: { id, answer: a }, bubbles: true, composed: true })
      );

    it("the button opens the panel with the page's context", async () => {
      const { el } = await mountSettings();
      expect(panel(el)).toBeNull();
      const p = await openPanel(el);
      expect((p as unknown as { entryId: string }).entryId).toBe("e1");
      expect((p as unknown as { ctx: unknown }).ctx).toEqual(ctx());
    });

    it("the panel opens at the top of the Sources section, under its heading", async () => {
      const { el } = await mountSettings();
      const p = await openPanel(el);
      const section = root(el).querySelector("[data-section=sources]")!;
      expect(section.firstElementChild!.localName).toBe("h3");
      expect(section.children[1]).toBe(p);
    });

    it("staging adds the source and opens its row", async () => {
      const { el } = await mountSettings();
      const before = count(el);
      stage(await openPanel(el), "S9", answer());
      await el.updateComplete;
      expect(el.draft.added["S9"]).toBe("source");
      expect(el.draft.working.sources["S9"]?.["name"]).toBe("Backup");
      expect(count(el)).toBe(before + 1);
      expect(panel(el)).toBeNull();
      const added = row(el, "S9");
      expect(added.querySelector(".ls-row-toggle")!.getAttribute("aria-expanded")).toBe("true");
      expect(added.textContent).toContain("Backup");
    });

    it("staging also adds the group the answer brings", async () => {
      const { el } = await mountSettings();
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
      expect(row(el, "G9")).not.toBeNull();
    });

    it("Cancel stages nothing and puts focus back on the button", async () => {
      const { el } = await mountSettings();
      const heard = listen("ls-draft-change");
      const p = await openPanel(el);
      p.dispatchEvent(new CustomEvent("ls-cancel", { bubbles: true, composed: true }));
      await settle(el);
      expect(panel(el)).toBeNull();
      expect(heard.seen).toEqual([]);
      expect(Object.keys(el.draft.added)).toEqual([]);
      expect(root(el).activeElement?.getAttribute("data-action")).toBe("add-source");
      heard.stop();
    });

    it("a reset closes the panel", async () => {
      const { el } = await mountSettings();
      await openPanel(el);
      el.resetKey = 1;
      await el.updateComplete;
      expect(panel(el)).toBeNull();
    });

    it("an edit on an added source's row changes the working copy", async () => {
      const { el } = await mountSettings();
      stage(await openPanel(el), "S9", answer());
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
      root(el).querySelector<HTMLElement>("[data-action=add-source]")!.click();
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
      p.shadowRoot!.querySelector<HTMLInputElement>("input[name=kind][value=generator]")!.click();
      await settle(el);
      await settle(el);
    }

    it("removing an added source drops the group formed by hand that it leaves with one member", async () => {
      const apart = startDraft(siteConfig({ input_groups: {} }));
      const input = { entity_id: "binary_sensor.input", role: "line_live" };
      const formed = formGroup(addSource(apart, "s1", answer()), "hg", "grid", "s1", input, "Grid / Backup");
      const { el } = await mountSettings({}, formed);
      expect(changesOf(el).items.map((c) => c.id)).toContain("hg");
      await menu(el, "s1", "remove");
      expect(changesOf(el)).toEqual({ items: [] });
    });

    it("a joined group keeps a staged leave, and an answer over an unsaved edit stages nothing", async () => {
      const { el } = await mountSettings({}, leaveGroup(startDraft(siteConfig()), "g1", "gen"));
      await openPanel(el);
      const join = { op: "update" as const, id: "g1", set: { members: ["grid", "gen", "S9"] }, unset: [] };
      stage(el, "S9", answer({ items: [join] }));
      await settle(el);
      const g1 = changesOf(el).items.find((c) => c.id === "g1");
      expect(g1).toEqual({ op: "update", id: "g1", set: { members: ["grid", "S9"] }, unset: [] });

      const edited = startDraft(siteConfig());
      edited.working.sources["grid"] = { ...edited.working.sources["grid"], evidence: [] };
      document.body.innerHTML = "";
      const again = (await mountSettings({}, edited)).el;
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
      const { el } = await mountSettings({ hass }, removed);
      await chooseGenerator(el);
      expect(infers(callWS).at(-1)).toMatchObject({ shared_with: "none" });
      panel(el)!.shadowRoot!.querySelector<HTMLButtonElement>("button[data-action=add-to-changes]")!.click();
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
      const { el } = await mountSettings({ hass }, first);
      await chooseGenerator(el);
      expect(infers(callWS)[0]).not.toHaveProperty("shared_with");
      panel(el)!.shadowRoot!.querySelector<HTMLButtonElement>("button[data-action=add-to-changes]")!.click();
      await settle(el);
      const groups = changesOf(el).items.filter((c) => c.op === "add" && c.type === "input_group");
      expect(groups.map((c) => c.id)).toEqual(["hg"]);
    });
  });

  describe("input groups", () => {
    it("add group stages an empty group and opens its row", async () => {
      const { el } = await mountSettings();
      const heard = listen("ls-draft-change");
      root(el).querySelector<HTMLElement>("[data-action=add-group]")!.click();
      await settle(el);
      const [id] = Object.entries(el.draft.added).find(([, type]) => type === "input_group")!;
      expect(el.draft.working.input_groups[id!]).toEqual({ name: "", members: [] });
      expect(row(el, id!).querySelector("ls-admin-item-editor")).not.toBeNull();
      expect(heard.seen).toHaveLength(1);
      heard.stop();
    });

    it("a group edit from a piece becomes the draft", async () => {
      const { el } = await mountSettings();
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
