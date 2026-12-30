import { describe, expect, it } from "vitest";
import { ctx, siteConfig } from "./config.test-util";
import {
  addLoad,
  addTier,
  applySuggestion,
  discard,
  moveTier,
  removeItem,
  reorderTiers,
  restore,
  revertItem,
  serialise,
  tierDependants,
  undoRemoval,
} from "./operations";
import { startDraft } from "./working-copy";
import type { LoadSuggestion } from "../ws";

const threeTiers = () =>
  startDraft(
    siteConfig({
      tiers: {
        a: { name: "A", level: 1 },
        b: { name: "B", level: 3 },
        c: { name: "C", level: 7 },
      },
      loads: {},
    })
  );

const suggestion = (over: Partial<LoadSuggestion> = {}): LoadSuggestion => ({
  name: "X",
  kinds: ["turn_off"],
  values: {},
  default_action: { kind: "turn_off" },
  defaults: {},
  power_entity: null,
  related_entities: [],
  next_order: 1,
  ...over,
});

const levels = (draft: ReturnType<typeof startDraft>) =>
  Object.fromEntries(Object.entries(draft.working.tiers).map(([id, t]) => [id, t["level"]]));

describe("operations", () => {
  it("new tier gets the next level", () => {
    const [draft, id] = addTier(startDraft(siteConfig()), ctx());
    expect(draft.working.tiers[id]).toMatchObject({ name: "", level: 4, allowed_sources: ["grid", "gen"] });
    expect(draft.added[id]).toBe("tier");
    const [first, firstId] = addTier(startDraft(siteConfig({ tiers: {}, loads: {} })), ctx());
    expect(first.working.tiers[firstId]?.["level"]).toBe(1);
  });

  it("adds a load to a tier", () => {
    const [draft, id] = addLoad(startDraft(siteConfig()), "t2");
    expect(draft.working.loads[id]).toEqual({ entity_id: "", tier_id: "t2", name: "" });
    expect(draft.added[id]).toBe("load");
  });

  it("reorder keeps used levels", () => {
    const draft = threeTiers();
    expect(levels(reorderTiers(draft, ["c", "a", "b"]))).toEqual({ c: 1, a: 3, b: 7 });
    expect(levels(moveTier(draft, "a", 1))).toEqual({ a: 3, b: 1, c: 7 });
  });

  it("move does nothing at the ends", () => {
    const draft = threeTiers();
    expect(moveTier(draft, "a", -1)).toBe(draft);
    expect(moveTier(draft, "c", 1)).toBe(draft);
  });

  it("reorder five tiers reversed", () => {
    const tiers = Object.fromEntries([1, 2, 3, 4, 5].map((n) => [`t${n}`, { name: `T${n}`, level: n }]));
    const draft = startDraft(siteConfig({ tiers, loads: {} }));
    const next = reorderTiers(draft, ["t5", "t4", "t3", "t2", "t1"]);
    expect(levels(next)).toEqual({ t1: 5, t2: 4, t3: 3, t4: 2, t5: 1 });
  });

  it("does not change its input", () => {
    const draft = threeTiers();
    const before = structuredClone(draft.working);
    reorderTiers(draft, ["c", "a", "b"]);
    expect(draft.working).toEqual(before);
    const full = startDraft(siteConfig());
    const snapshot = structuredClone(full.working);
    removeItem(full, "t1", { moveTo: "t2" });
    removeItem(full, "t1", "remove-loads");
    expect(full.working).toEqual(snapshot);
    expect(full.removed.size).toBe(0);
    expect(full.removalSets).toEqual({});
  });

  it("remove tier with move", () => {
    const draft = startDraft(siteConfig());
    expect(tierDependants(draft, "t1")).toEqual(["l1", "l2"]);
    const next = removeItem(draft, "t1", { moveTo: "t2" });
    expect(next.removed.has("t1")).toBe(true);
    expect(next.working.loads["l1"]?.["tier_id"]).toBe("t2");
    expect(next.removalSets["t1"]?.moved).toEqual({ l1: "t1", l2: "t1" });
    const undone = undoRemoval(next, "t1");
    expect(undone.working).toEqual(draft.working);
    expect(undone.removed).toEqual(draft.removed);
    expect(undone.removalSets).toEqual({});
  });

  it("remove tier with its loads", () => {
    const draft = startDraft(siteConfig());
    const next = removeItem(draft, "t1", "remove-loads");
    expect([...next.removed].sort()).toEqual(["l1", "l2", "t1"]);
    expect(tierDependants(next, "t1")).toEqual([]);
    const undone = undoRemoval(next, "t1");
    expect(undone.removed.size).toBe(0);
    expect(undone.working).toEqual(draft.working);
  });

  it("added tier as move target", () => {
    const [withTier, newTier] = addTier(startDraft(siteConfig()), ctx());
    const next = removeItem(withTier, "t1", { moveTo: newTier });
    expect(next.working.loads["l1"]?.["tier_id"]).toBe(newTier);
    expect(next.removed.has("t1")).toBe(true);
  });

  it("an added item is dropped on removal", () => {
    const [withLoad, id] = addLoad(startDraft(siteConfig()), "t2");
    const next = removeItem(withLoad, id);
    expect(next.working.loads[id]).toBeUndefined();
    expect(next.added[id]).toBeUndefined();
    expect(next.removalSets[id]).toEqual({ moved: {}, removed: [id] });
  });

  it("revert puts the stored copy back", () => {
    const draft = startDraft(siteConfig());
    const edited = { ...draft, working: { ...draft.working, loads: { ...draft.working.loads, l1: { name: "X" } } } };
    expect(revertItem(edited, "l1").working.loads["l1"]).toEqual(siteConfig().loads["l1"]);
    const [withLoad, id] = addLoad(draft, "t1");
    const reverted = revertItem(withLoad, id);
    expect(reverted.working.loads[id]).toBeUndefined();
    expect(reverted.added).toEqual({});
  });

  it("discard starts over", () => {
    const [draft] = addTier(startDraft(siteConfig()), ctx());
    expect(discard(draft)).toEqual(startDraft(siteConfig()));
  });

  it("suggestion fills a new load", () => {
    const [d1, first] = addLoad(startDraft(siteConfig()), "t2");
    const withOrder = {
      ...d1,
      working: { ...d1.working, loads: { ...d1.working.loads, [first]: { tier_id: "t2", order: 2 } } },
    };
    const [d2, id] = addLoad(withOrder, "t2");
    const { draft, actionReset } = applySuggestion(
      d2,
      id,
      suggestion({ defaults: { surge_factor: 3 }, next_order: 2, power_entity: "sensor.p" }),
      { isNew: true }
    );
    expect(draft.working.loads[id]).toMatchObject({
      order: 3,
      surge_factor: 3,
      power_entity: "sensor.p",
      action: { kind: "turn_off" },
    });
    expect(actionReset).toBe(false);
  });

  it("target change resets an action no longer offered", () => {
    const draft = startDraft(siteConfig());
    const reset = applySuggestion(draft, "l2", suggestion(), { isNew: false });
    expect(reset.draft.working.loads["l2"]?.["action"]).toEqual({ kind: "turn_off" });
    expect(reset.actionReset).toBe(true);
    const kept = applySuggestion(
      draft,
      "l2",
      suggestion({ kinds: ["set_hvac_mode", "turn_off"], default_action: null, power_entity: "sensor.q" }),
      { isNew: false }
    );
    expect(kept.draft.working.loads["l2"]?.["action"]).toEqual({ kind: "set_hvac_mode", value: "off" });
    expect(kept.draft.working.loads["l2"]?.["power_entity"]).toBe("sensor.q");
    expect(kept.actionReset).toBe(false);
  });

  it("copies the suggested related entities into a new load", () => {
    const [d, id] = addLoad(startDraft(siteConfig()), "t2");
    const s = suggestion({ related_entities: ["sensor.x"], defaults: { surge_factor: 3 } });
    const { draft } = applySuggestion(d, id, s, { isNew: true });
    expect(draft.working.loads[id]?.["related_entities"]).toEqual(["sensor.x"]);
    expect(draft.working.loads[id]?.["related_entities"]).not.toBe(s.related_entities);
    expect(draft.working.loads[id]?.["surge_factor"]).toBe(3);
  });

  it("copies the suggested related entities into a retargeted load", () => {
    const s = suggestion({ related_entities: ["sensor.x"] });
    const { draft } = applySuggestion(startDraft(siteConfig()), "l1", s, { isNew: false });
    expect(draft.working.loads["l1"]?.["related_entities"]).toEqual(["sensor.x"]);
    expect(draft.working.loads["l1"]?.["related_entities"]).not.toBe(s.related_entities);
  });

  it("undo of a dropped added tier changes nothing", () => {
    const [withTier, tierId] = addTier(startDraft(siteConfig()), ctx());
    const onTier = {
      ...withTier,
      working: {
        ...withTier.working,
        loads: { ...withTier.working.loads, l1: { ...withTier.working.loads["l1"], tier_id: tierId } },
      },
    };
    const removed = removeItem(onTier, tierId, { moveTo: "t2" });
    expect(removed.working.loads["l1"]?.["tier_id"]).toBe("t2");
    const undone = undoRemoval(removed, tierId);
    expect(undone).toBe(removed);
    expect(undone.working.loads["l1"]?.["tier_id"]).toBe("t2");
    expect(undone.removalSets[tierId]).toBeDefined();
  });

  it("restore round-trips, and flags stale or unreadable input", () => {
    const config = siteConfig();
    const [draft] = addTier(removeItem(startDraft(config), "t1", { moveTo: "t2" }), ctx());
    expect(restore(config, serialise(draft))).toEqual({ draft });
    expect(restore(siteConfig({ revision: "rev2" }), serialise(draft))).toEqual({ stale: true });
    expect(restore(config, "{")).toBeNull();
    expect(restore(config, '{"v":9}')).toBeNull();
    expect(restore(config, null)).toBeNull();
  });
});
