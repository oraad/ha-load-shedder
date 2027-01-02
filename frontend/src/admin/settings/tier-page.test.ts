import { afterEach, describe, expect, it, vi } from "vitest";
import { mount } from "../../components/helpers.test-util";
import { createTranslator } from "../../i18n";
import { physicalDeclarations } from "../../lib/css-guard.test-util";
import type { HomeAssistant } from "../../types/hass";
import { adminLoad, overview } from "../fixtures.test-util";
import type { Item, SiteErrors } from "../ws";
import { ctx, siteConfig } from "./config.test-util";
import { fieldRefs, fieldsOf } from "./fields/index";
import type { EditorEnv } from "./fields/types";
import "./ls-admin-item-editor";
import "./ls-admin-settings";
import type { LsAdminSettings } from "./ls-admin-settings";
import "./ls-admin-tier-devices";
import { LsAdminTierDevices } from "./ls-admin-tier-devices";
import { addLoad, moveTier } from "./operations";
import { tierPosition } from "./summaries";
import { buildChanges, startDraft, type Draft } from "./working-copy";

type El = HTMLElement & { updateComplete: Promise<boolean> };
type Settings = LsAdminSettings & { updateComplete: Promise<boolean>; draft: Draft };
const { t } = createTranslator("en");
const config = siteConfig();
const hass = { states: {}, callWS: vi.fn(), entities: {}, devices: {} } as unknown as HomeAssistant;

const threeTiers = (): Draft => {
  const draft = startDraft(config);
  draft.working.tiers["t3"] = { name: "Laundry", level: 5, allowed_sources: ["grid"] };
  return draft;
};

function envOf(draft: Draft, id: string, over: Partial<EditorEnv> = {}, siteCtx = ctx()): EditorEnv {
  return { ctx: siteCtx, draft, item: draft.working.tiers[id] as Item, id, hass, t, lang: "en", ...over };
}
async function editor(draft: Draft, id: string, over: Partial<EditorEnv> = {}, siteCtx = ctx()): Promise<El> {
  const env = envOf(draft, id, over, siteCtx);
  return mount<El>("ls-admin-item-editor", { fields: fieldsOf("tier", env.item), env, errors: {}, resetKey: 0 });
}
const cardsOf = (el: El): string[] =>
  [...el.shadowRoot!.querySelectorAll<HTMLElement>("[data-card]")].map((c) => c.dataset["card"]!);
function listen<T>(el: HTMLElement, name: string): CustomEvent<T>[] {
  const seen: CustomEvent<T>[] = [];
  el.addEventListener(name, (e) => void seen.push(e as CustomEvent<T>));
  return seen;
}
const flush = async (el: El): Promise<void> => {
  for (let i = 0; i < 4; i++) {
    await Promise.resolve();
    await el.updateComplete;
  }
};

afterEach(() => void (document.body.innerHTML = ""));

describe("the tier page as cards", () => {
  it("tier page has the drawn cards", async () => {
    expect(fieldsOf("tier", {}).cards).toBe(true);
    const el = await editor(threeTiers(), "t1");
    expect(cardsOf(el)).toEqual(["tier", "band", "devices", "advanced"]);
    const titles = [...el.shadowRoot!.querySelectorAll("ls-card[data-card]:not([data-card='advanced'])")].map(
      (c) => (c as unknown as { heading: string }).heading
    );
    expect(titles).toEqual(["Tier", "Battery", "Devices in this tier"]);
    const labels = [...el.shadowRoot!.querySelectorAll<HTMLElement & { label: string }>("ls-admin-field")].map(
      (f) => f.label
    );
    expect(labels).toContain("Name");
    expect(labels).toContain("Runs on");
    expect(labels).toContain("Switch off below");
    expect(labels).toContain("Back on above");
  });

  it("the advanced card is closed and holds the three rules", async () => {
    const el = await editor(threeTiers(), "t1");
    const card = el.shadowRoot!.querySelector("[data-card='advanced']")!;
    expect(card.querySelector("[data-toggle]")!.getAttribute("aria-expanded")).toBe("false");
    (card.querySelector("[data-toggle]") as HTMLElement).click();
    await flush(el);
    const labels = [
      ...el.shadowRoot!.querySelectorAll<HTMLElement & { label: string }>(
        "[data-card='advanced'] ls-admin-field, [data-card='advanced'] ls-admin-entity-picker"
      ),
    ].map((f) => f.label);
    expect(labels).toEqual(["Only while this is on", "Minimum solar surplus", "When readings are too old"]);
    const stale = el.shadowRoot!.querySelector("ls-admin-field[data-field='stale_policy']") as HTMLElement & {
      display: string;
    };
    expect(stale.display).toBe("segmented");
  });

  it("battery card only with a battery", async () => {
    const el = await editor(threeTiers(), "t1", {}, ctx({ has_battery: false }));
    expect(cardsOf(el)).toEqual(["tier", "devices", "advanced"]);
    expect(el.shadowRoot!.querySelector("ls-admin-tier-preset")).toBeNull();
  });

  it("battery card holds the preset, the pair, the band in words and More battery settings", async () => {
    const el = await editor(threeTiers(), "t1");
    const card = el.shadowRoot!.querySelector("[data-card='band']")!;
    expect(card.querySelector("ls-admin-tier-preset")).not.toBeNull();
    expect(card.querySelector(".ls-pair")).not.toBeNull();
    expect(card.querySelector("[data-band-line]")!.textContent).toContain(
      "Off below 35 % battery, back on above 50 %."
    );
    expect(card.querySelector("[data-field='band_applies_on']")).toBeNull();
    (card.querySelector("[data-more]") as HTMLElement).click();
    await flush(el);
    expect(card.querySelector("[data-field='band_applies_on']")).not.toBeNull();
  });

  it("no band line without a band", async () => {
    const draft = threeTiers();
    const el = await editor(draft, "t2");
    expect(el.shadowRoot!.querySelector("[data-band-line]")).toBeNull();
  });

  it("runs on toggles write the list", async () => {
    const draft = threeTiers();
    const el = await editor(draft, "t1");
    const field = el.shadowRoot!.querySelector("ls-admin-field[data-field='allowed_sources']") as El;
    await field.updateComplete;
    const buttons = [...field.shadowRoot!.querySelectorAll<HTMLButtonElement>("button[aria-pressed]")];
    expect(buttons.map((b) => [b.textContent!.trim(), b.getAttribute("aria-pressed")])).toEqual([
      ["✓ Grid", "true"],
      ["✓ Gen", "true"],
      ["Battery", "false"],
    ]);
    const seen = listen<{ key: string; value: unknown }>(el, "ls-item-change");
    buttons[2]!.click();
    expect(seen.at(-1)!.detail).toMatchObject({ id: "t1", key: "allowed_sources", value: ["grid", "gen", "battery"] });
    buttons[0]!.click();
    expect(seen.at(-1)!.detail.value).toEqual(["gen"]);
  });

  it("level field is gone from the page and level stays stored", async () => {
    const draft = threeTiers();
    const el = await editor(draft, "t1");
    const keys = [...el.shadowRoot!.querySelectorAll<HTMLElement>("[data-field]")].map((f) => f.dataset["field"]);
    expect(keys).not.toContain("level");
    // It is not drawn, but it is sent when it changes (below) and for a new tier.
    expect(fieldRefs("tier", draft.working.tiers["t1"]!, ctx()).map((r) => r.key)).toContain("level");
    const next = startDraft(config);
    next.working.tiers["t1"] = { ...next.working.tiers["t1"]!, name: "Comfort 2" };
    const changes = buildChanges(
      next,
      (type, item) => fieldRefs(type, item, ctx()),
      (id) => id
    );
    expect(JSON.stringify(changes)).not.toContain("level");
    expect(next.working.tiers["t1"]!["level"]).toBe(1);
  });

  it("a new tier is sent with its level, and a reorder writes the changed levels", () => {
    const fieldsOf = (type: "tier", item: Record<string, unknown>) => fieldRefs(type, item, ctx());
    const added = startDraft(config);
    added.working.tiers["new"] = { name: "Late", level: 9, allowed_sources: ["grid"] };
    added.added["new"] = "tier";
    const addOp = buildChanges(added, fieldsOf as never, (id) => id).items.find((c) => c.op === "add");
    expect(addOp).toMatchObject({ op: "add", type: "tier", data: { name: "Late", level: 9 } });
    const moved = startDraft(config);
    moved.working.tiers["t1"] = { ...moved.working.tiers["t1"]!, level: 7 };
    const updateOp = buildChanges(moved, fieldsOf as never, (id) => id).items.find((c) => c.op === "update");
    expect(updateOp).toMatchObject({ op: "update", id: "t1", set: { level: 7 } });
  });

  it("the position reads in words and the help points to the Tiers page", async () => {
    const el = await editor(threeTiers(), "t1");
    const card = el.shadowRoot!.querySelector("[data-card='tier']")!;
    expect(card.textContent).toContain("Switched off");
    expect(card.textContent).toContain("First, before Kitchen and Laundry");
    expect(card.textContent).toContain("Change the order on the Tiers page.");
  });
});

describe("the battery note", () => {
  it("offers the battery when a band is set without it, custom or preset, and the button adds it", async () => {
    const draft = threeTiers();
    draft.working.tiers["t1"] = {
      name: "Comfort",
      level: 1,
      allowed_sources: ["grid"],
      shed_below: 30,
      restore_above: 55,
    };
    const el = await editor(draft, "t1");
    const note = el.shadowRoot!.querySelector("[data-card='band'] ls-alert") as HTMLElement & {
      tone: string;
      text: string;
      updateComplete: Promise<boolean>;
    };
    expect(note.tone).toBe("info");
    expect(note.text).toBe("This only counts while Comfort may run on the battery.");
    await note.updateComplete;
    const seen = listen<{ key: string; value: unknown }>(el, "ls-item-change");
    note.shadowRoot!.querySelector("ls-button")!.dispatchEvent(new Event("click", { bubbles: true, composed: true }));
    expect(seen.at(-1)!.detail).toMatchObject({ key: "allowed_sources", value: ["grid", "battery"] });
  });

  it("no note without a band or with the battery allowed", async () => {
    const draft = threeTiers();
    draft.working.tiers["t1"] = { ...draft.working.tiers["t1"]!, allowed_sources: ["grid", "battery"] };
    const allowed = await editor(draft, "t1");
    expect(allowed.shadowRoot!.querySelector("[data-card='band'] ls-alert")).toBeNull();
    document.body.innerHTML = "";
    const none = await editor(threeTiers(), "t2");
    expect(none.shadowRoot!.querySelector("[data-card='band'] ls-alert")).toBeNull();
  });
});

describe("tierPosition", () => {
  it("first, last, middle and only wording", () => {
    const draft = threeTiers();
    expect(tierPosition(draft, "t1", t, "en")).toBe("First, before Kitchen and Laundry");
    expect(tierPosition(draft, "t3", t, "en")).toBe("Last, after Comfort and Kitchen");
    expect(tierPosition(draft, "t2", t, "en")).toBe("After Comfort, before Laundry");
    const single = startDraft(config);
    delete single.working.tiers["t2"];
    expect(tierPosition(single, "t1", t, "en")).toBe("The only tier");
  });

  it("follows an unsaved reorder", () => {
    const moved = moveTier(threeTiers(), "t1", 1);
    expect(tierPosition(moved, "t1", t, "en")).toBe("After Kitchen, before Laundry");
    expect(tierPosition(moved, "t2", t, "en")).toBe("First, before Comfort and Laundry");
  });

  it("skips tiers marked for removal", () => {
    const draft = threeTiers();
    draft.removed.add("t3");
    expect(tierPosition(draft, "t1", t, "en")).toBe("First, before Kitchen");
  });
});

describe("ls-admin-tier-devices", () => {
  const devices = (draft: Draft, feed = overview({ loads: [adminLoad({ id: "l1", state: "shed" })] })) =>
    mount<El>("ls-admin-tier-devices", { env: envOf(draft, "t1", { overview: feed, now: new Date() }) });
  const rows = (el: El): HTMLElement[] => [...el.shadowRoot!.querySelectorAll<HTMLElement>("[data-load]")];

  it("lists the tier's loads in order with their state words", async () => {
    const draft = startDraft(config);
    const el = await devices(draft);
    const names = rows(el).map((r) => r.querySelector(".name")!.textContent!.trim());
    expect(names).toEqual(expect.arrayContaining(["Boiler"]));
    const boiler = rows(el).find((r) => r.dataset["load"] === "l1")!;
    expect(boiler.querySelector(".line")!.textContent).toContain("Switched off");
  });

  it("device list follows unsaved tier changes", async () => {
    const draft = startDraft(config);
    draft.working.loads["l1"] = { ...draft.working.loads["l1"]!, tier_id: "t2" };
    const el = await devices(draft);
    expect(rows(el).map((r) => r.dataset["load"])).not.toContain("l1");
    draft.working.loads["l2"] = { ...draft.working.loads["l2"]!, tier_id: "t1" };
    const again = await devices(draft);
    expect(rows(again).map((r) => r.dataset["load"])).toContain("l2");
  });

  it("removed loads are left out and the order field decides", async () => {
    const draft = startDraft(config);
    draft.working.loads["l1"] = { ...draft.working.loads["l1"]!, tier_id: "t1", order: 5 };
    draft.working.loads["l2"] = { ...draft.working.loads["l2"]!, tier_id: "t1", order: 2 };
    const el = await devices(draft);
    expect(rows(el).map((r) => r.dataset["load"])).toEqual(["l2", "l1"]);
    draft.removed.add("l2");
    const again = await devices(draft);
    expect(rows(again).map((r) => r.dataset["load"])).toEqual(["l1"]);
  });

  it("a load with no order yet is listed last, as the server will save it", async () => {
    const draft = startDraft(config);
    const { order: _order, ...noOrder } = draft.working.loads["l1"]!;
    draft.working.loads["l1"] = { ...noOrder, tier_id: "t1" };
    draft.working.loads["l2"] = { ...draft.working.loads["l2"]!, tier_id: "t1", order: 2 };
    const el = await devices(draft);
    expect(rows(el).map((r) => r.dataset["load"])).toEqual(["l2", "l1"]);
  });

  it("a kept-on load reads Kept on until, and reasons stay off the row", async () => {
    const draft = startDraft(config);
    const until = new Date("2027-01-02T14:00:00Z").toISOString();
    const feed = overview({
      loads: [
        adminLoad({ id: "l1", state: "shed", reason_text: "the supply limit was exceeded" }),
        adminLoad({ id: "l2", state: "override", override_mode: "keep_on", override_until: until }),
      ],
    });
    const el = await devices(draft, feed);
    const line = (id: string): string =>
      rows(el)
        .find((r) => r.dataset["load"] === id)!
        .querySelector(".line")!
        .textContent!.trim();
    expect(line("l1")).toBe("Switched off");
    expect(line("l2")).toMatch(/^Kept on until /);
  });

  it("new load row has no state", async () => {
    const [draft, id] = addLoad(startDraft(config), "t1");
    const el = await devices(draft, overview({ loads: [] }));
    const row = rows(el).find((r) => r.dataset["load"] === id)!;
    expect(row.querySelector(".line")).toBeNull();
  });

  it("a row opens the load and + Add load names the tier", async () => {
    const draft = startDraft(config);
    const el = await devices(draft);
    const open = listen<{ id: string }>(el, "ls-open-item");
    (rows(el)[0]!.querySelector("button") as HTMLElement).click();
    expect(open[0]!.detail.id).toBe(rows(el)[0]!.dataset["load"]);
    const add = listen<{ tierId: string }>(el, "ls-add-load");
    (el.shadowRoot!.querySelector("[data-action='add-load']") as HTMLElement).click();
    expect(add[0]!.detail).toEqual({ tierId: "t1" });
  });
});

describe("css", () => {
  it("the device list uses logical CSS only", () => {
    const css = (LsAdminTierDevices.styles as unknown as { cssText: string }[]).map((x) => x.cssText).join("\n");
    expect(physicalDeclarations(css)).toEqual([]);
  });
});

describe("add load on the tier page", () => {
  it("add load creates a load in this tier and opens it", async () => {
    const el = await mount<Settings>("ls-admin-settings", {
      hass,
      entryId: "e1",
      draft: startDraft(config),
      ctx: ctx(),
      errors: {} as SiteErrors,
      narrow: false,
      resetKey: 0,
      t,
      lang: "en",
      section: "tiers",
      item: "t2",
    });
    el.addEventListener("ls-draft-change", (e) => {
      el.draft = (e as CustomEvent<{ draft: Draft }>).detail.draft;
    });
    const opened = listen<{ id: string; created?: boolean }>(el, "ls-open-item");
    const editor = el.shadowRoot!.querySelector("ls-admin-item-editor") as El;
    await flush(editor);
    const devices = editor.shadowRoot!.querySelector("ls-admin-tier-devices") as El;
    await devices.updateComplete;
    (devices.shadowRoot!.querySelector("[data-action='add-load']") as HTMLElement).click();
    const added = Object.entries(el.draft.working.loads).filter(([id]) => id in el.draft.added);
    expect(added).toHaveLength(1);
    expect(added[0]![1]["tier_id"]).toBe("t2");
    expect(opened.at(-1)!.detail).toEqual({ id: added[0]![0], created: true });
  });
});
