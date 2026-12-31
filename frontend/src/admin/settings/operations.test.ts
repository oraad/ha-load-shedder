import { describe, expect, it } from "vitest";
import { ctx, siteConfig } from "./config.test-util";
import {
  addGroup,
  addLoad,
  addSource,
  addTier,
  applySuggestion,
  discard,
  formGroup,
  joinGroup,
  leaveGroup,
  moveTier,
  removeItem,
  reorderTiers,
  restore,
  revertItem,
  serialise,
  sourceDependants,
  stagingConflict,
  tierDependants,
  undoRemoval,
} from "./operations";
import { startDraft } from "./working-copy";
import type { InferSourceAnswer, LoadSuggestion } from "../ws";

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

const inferred = (over: Partial<InferSourceAnswer> = {}): InferSourceAnswer => ({
  data: { kind: "generator", name: "Gen 2", evidence: [{ entity_id: "sensor.gen2", role: "status" }] },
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

describe("sources and input groups", () => {
  it("startDraft keeps sources and groups apart from the stored copy", () => {
    const config = siteConfig();
    const draft = startDraft(config);
    expect(draft.working.sources).toEqual(config.sources);
    expect(draft.working.input_groups).toEqual(config.input_groups);
    expect(draft.working.sources).not.toBe(config.sources);
    expect(draft.addedWith).toEqual({});
  });

  it("addSource stages a source without items", () => {
    const draft = startDraft(siteConfig());
    const next = addSource(draft, "s1", inferred());
    expect(next.working.sources["s1"]).toEqual(inferred().data);
    expect(next.added["s1"]).toBe("source");
    expect(next.addedWith).toEqual({});
    expect(draft.working.sources["s1"]).toBeUndefined();
  });

  it("addSource with a new group stages the group and the other source's change", () => {
    const draft = startDraft(siteConfig({ input_groups: {} }));
    const group = {
      name: "Grid / Gen 2",
      members: ["grid", "s1"],
      mode: "manual",
      input_present: { entity_id: "binary_sensor.input", role: "line_live" },
    };
    const next = addSource(
      draft,
      "s1",
      inferred({
        items: [
          { op: "add", type: "input_group", id: "ng", data: group },
          { op: "update", id: "grid", set: { "cap.max_power_w": 2000, name: "Mains" }, unset: ["flow"] },
        ],
      })
    );
    expect(next.working.input_groups["ng"]).toEqual(group);
    expect(next.added["ng"]).toBe("input_group");
    expect(next.working.sources["grid"]).toEqual({
      kind: "grid",
      name: "Mains",
      evidence: [{ entity_id: "sensor.grid_status", role: "status" }],
      cap: { max_power_w: 2000, max_current_a: null },
    });
    expect(next.addedWith["s1"]?.keys).toEqual({
      grid: {
        "cap.max_power_w": { before: 1000, after: 2000 },
        name: { before: "Grid", after: "Mains" },
        flow: { before: { entity_id: "sensor.grid_w", role: "flow" } },
      },
    });
    expect(draft.working.sources["grid"]).toEqual(siteConfig().sources["grid"]);
  });

  it("removing an added shared source restores its bundle", () => {
    const draft = startDraft(siteConfig());
    const next = addSource(
      draft,
      "s1",
      inferred({
        items: [
          { op: "update", id: "g1", set: { members: ["grid", "gen", "s1"] }, unset: [] },
          { op: "add", type: "input_group", id: "ng", data: { name: "X", members: ["battery", "s1"] } },
          { op: "update", id: "battery", set: { name: "Bat" }, unset: [] },
        ],
      })
    );
    const removed = removeItem(next, "s1");
    expect(removed.working).toEqual(draft.working);
    expect(removed.added).toEqual(draft.added);
    expect(removed.addedWith).toEqual({});
    expect(removed.removed.size).toBe(0);

    const reverted = revertItem(next, "s1");
    expect(reverted.working).toEqual(draft.working);
    expect(reverted.added).toEqual({});
    expect(reverted.addedWith).toEqual({});
  });

  it("addGroup, joinGroup, leaveGroup and formGroup edit members", () => {
    const draft = startDraft(siteConfig({ input_groups: {} }));
    const added = addGroup(draft, "n1", { name: "", members: [] });
    expect(added.added["n1"]).toBe("input_group");
    const joined = joinGroup(joinGroup(added, "n1", "grid"), "n1", "grid");
    expect(joined.working.input_groups["n1"]?.["members"]).toEqual(["grid"]);
    expect(leaveGroup(joined, "n1", "grid").working.input_groups["n1"]?.["members"]).toEqual([]);
    expect(added.working.input_groups["n1"]?.["members"]).toEqual([]);
    const input = { entity_id: "binary_sensor.in", role: "line_live" };
    const formed = formGroup(draft, "n2", "grid", "gen", input, "Grid / Gen");
    expect(formed.working.input_groups["n2"]).toEqual({
      name: "Grid / Gen",
      members: ["grid", "gen"],
      mode: "manual",
      input_present: input,
    });
    expect(formed.added["n2"]).toBe("input_group");
    expect(joinGroup(draft, "missing", "grid")).toBe(draft);
  });

  it("lists a source's dependants", () => {
    const draft = startDraft(siteConfig());
    expect(sourceDependants(draft, "grid")).toEqual({ tiers: ["t1", "t2"], groups: ["g1"], dissolving: ["g1"] });
    expect(sourceDependants(draft, "battery")).toEqual({ tiers: [], groups: [], dissolving: [] });
    const three = joinGroup(draft, "g1", "battery");
    expect(sourceDependants(three, "grid").dissolving).toEqual([]);
    const gone = removeItem(draft, "t2");
    expect(sourceDependants(gone, "grid").tiers).toEqual(["t1"]);
  });

  it("remove source takes it out of tiers and groups, and undo restores it", () => {
    const draft = startDraft(siteConfig());
    const next = removeItem(draft, "grid", { removeGroups: [] });
    expect(next.removed.has("grid")).toBe(true);
    expect(next.working.tiers["t1"]?.["allowed_sources"]).toEqual(["gen"]);
    expect(next.working.tiers["t2"]?.["allowed_sources"]).toEqual([]);
    expect(next.working.input_groups["g1"]?.["members"]).toEqual(["gen"]);
    const undone = undoRemoval(next, "grid");
    expect(undone.working).toEqual(draft.working);
    expect(undone.removed.size).toBe(0);
    expect(undone.removalSets).toEqual({});
  });

  it("remove source with removeGroups drops the dissolving group", () => {
    const draft = startDraft(siteConfig());
    const next = removeItem(draft, "grid", { removeGroups: ["g1"] });
    expect([...next.removed].sort()).toEqual(["g1", "grid"]);
    const undone = undoRemoval(next, "grid");
    expect(undone.working).toEqual(draft.working);
    expect(undone.removed.size).toBe(0);
    const added = addGroup(draft, "n1", { name: "N", members: ["grid", "gen"] });
    const dropped = removeItem(added, "grid", { removeGroups: ["n1"] });
    expect(dropped.working.input_groups["n1"]).toBeUndefined();
    expect(dropped.added["n1"]).toBeUndefined();
  });

  it("revert of a stored source or group puts it back", () => {
    const draft = startDraft(siteConfig());
    const edited = leaveGroup(draft, "g1", "gen");
    expect(revertItem(edited, "g1").working.input_groups["g1"]).toEqual(siteConfig().input_groups["g1"]);
    const added = addGroup(draft, "n1", { name: "N", members: [] });
    expect(revertItem(added, "n1").working.input_groups["n1"]).toBeUndefined();
  });

  it("restore round-trips sources, groups and bundles", () => {
    const config = siteConfig();
    const draft = addSource(
      startDraft(config),
      "s1",
      inferred({ items: [{ op: "update", id: "g1", set: { members: ["grid", "gen", "s1"] }, unset: [] }] })
    );
    expect(restore(config, serialise(draft))).toEqual({ draft });
  });

  it("a v1 sessionStorage draft is dropped", () => {
    const config = siteConfig();
    const draft = startDraft(config);
    const v1 = JSON.stringify({
      v: 1,
      base_revision: config.revision,
      working: { options: draft.working.options, tiers: draft.working.tiers, loads: draft.working.loads },
      added: {},
      removed: [],
      removalSets: {},
    });
    expect(restore(config, v1)).toBeNull();
    const parsed = JSON.parse(serialise(draft)) as Record<string, unknown>;
    expect(parsed["v"]).toBe(2);
    delete parsed["addedWith"];
    expect(restore(config, JSON.stringify(parsed))).toBeNull();
  });

  const joining = (id: string, members: string[]): InferSourceAnswer =>
    inferred({
      data: { kind: "generator", name: id },
      items: [{ op: "update", id: "g1", set: { members }, unset: [] }],
    });

  it("undo of a source removal keeps a later edit and puts the source back in place", () => {
    const draft = startDraft(siteConfig());
    const removed = removeItem(draft, "grid");
    expect(removed.working.tiers["t1"]?.["allowed_sources"]).toEqual(["gen"]);
    const renamed = {
      ...removed,
      working: {
        ...removed.working,
        tiers: { ...removed.working.tiers, t1: { ...removed.working.tiers["t1"], name: "Cosy" } },
      },
    };
    const undone = undoRemoval(renamed, "grid");
    expect(undone.working.tiers["t1"]).toMatchObject({ name: "Cosy", allowed_sources: ["grid", "gen"] });
    expect(undone.working.tiers["t2"]?.["allowed_sources"]).toEqual(["grid"]);
    expect(undone.working.input_groups["g1"]?.["members"]).toEqual(["grid", "gen"]);
    expect(undone.removed.size).toBe(0);
  });

  it("overlapping bundles take back only their own member", () => {
    const one = addSource(startDraft(siteConfig()), "s1", joining("s1", ["grid", "gen", "s1"]));
    const two = addSource(one, "s2", joining("s2", ["grid", "gen", "s1", "s2"]));
    const withoutOne = removeItem(two, "s1");
    expect(withoutOne.working.input_groups["g1"]?.["members"]).toEqual(["grid", "gen", "s2"]);
    const withoutBoth = removeItem(withoutOne, "s2");
    expect(withoutBoth.working.input_groups["g1"]?.["members"]).toEqual(["grid", "gen"]);
    expect(revertItem(two, "s1").working.input_groups["g1"]?.["members"]).toEqual(["grid", "gen", "s2"]);
  });

  it("a bundle key the admin edited since is kept, one left alone is restored", () => {
    const draft = startDraft(siteConfig());
    const next = addSource(
      draft,
      "s1",
      inferred({
        items: [{ op: "update", id: "grid", set: { "cap.max_power_w": 2000, name: "Mains" }, unset: ["flow"] }],
      })
    );
    const edited = {
      ...next,
      working: {
        ...next.working,
        sources: { ...next.working.sources, grid: { ...next.working.sources["grid"], name: "Main grid" } },
      },
    };
    const removed = removeItem(edited, "s1");
    expect(removed.working.sources["grid"]).toEqual({ ...siteConfig().sources["grid"], name: "Main grid" });
    expect(removed.addedWith).toEqual({});
  });

  it("an added group with a second staged member survives removal of the first", () => {
    const draft = startDraft(siteConfig({ input_groups: {} }));
    const one = addSource(
      draft,
      "s1",
      inferred({ items: [{ op: "add", type: "input_group", id: "ng", data: { name: "N", members: ["grid", "s1"] } }] })
    );
    const two = addSource(
      one,
      "s2",
      inferred({ items: [{ op: "update", id: "ng", set: { members: ["grid", "s1", "s2"] }, unset: [] }] })
    );
    const removed = removeItem(two, "s1");
    expect(removed.working.input_groups["ng"]?.["members"]).toEqual(["grid", "s2"]);
    expect(removed.added["ng"]).toBe("input_group");
    expect(removeItem(one, "s1").working.input_groups["ng"]).toBeUndefined();
  });

  describe("an added group left with one member", () => {
    const input = { entity_id: "binary_sensor.in", role: "line_live" };
    const formed = () =>
      formGroup(
        addSource(startDraft(siteConfig({ input_groups: {} })), "s1", inferred()),
        "hg",
        "grid",
        "s1",
        input,
        "Grid / S1"
      );

    it("goes when the added source is removed or reverted", () => {
      const draft = formed();
      for (const next of [removeItem(draft, "s1"), revertItem(draft, "s1")]) {
        expect(next.working.input_groups["hg"]).toBeUndefined();
        expect(next.added["hg"]).toBeUndefined();
        expect(next.working.sources["s1"]).toBeUndefined();
      }
    });

    it("stays when two members are left, or when the source was never in it", () => {
      const three = joinGroup(formed(), "hg", "gen");
      expect(removeItem(three, "s1").working.input_groups["hg"]?.["members"]).toEqual(["grid", "gen"]);
      const empty = addGroup(formed(), "e1", { name: "", members: [] });
      expect(removeItem(empty, "s1").working.input_groups["e1"]).toEqual({ name: "", members: [] });
    });

    it("a stored group left with one member is not dropped", () => {
      const draft = addSource(startDraft(siteConfig()), "s1", inferred());
      const joined = leaveGroup(joinGroup(draft, "g1", "s1"), "g1", "gen");
      const removed = removeItem(joined, "s1");
      expect(removed.working.input_groups["g1"]?.["members"]).toEqual(["grid"]);
      expect(removed.removed.has("g1")).toBe(false);
    });
  });

  describe("staging next to the admin's own edits", () => {
    it("a joined group keeps the admin's staged leaves and joins; only the new id comes and goes", () => {
      const base = startDraft(siteConfig());
      const left = leaveGroup(base, "g1", "gen");
      const joined = joinGroup(left, "g1", "battery");
      const next = addSource(joined, "s1", joining("s1", ["grid", "gen", "s1"]));
      expect(next.working.input_groups["g1"]?.["members"]).toEqual(["grid", "battery", "s1"]);
      expect(removeItem(next, "s1").working.input_groups["g1"]?.["members"]).toEqual(["grid", "battery"]);
    });

    it("finds an edited or removed item the answer would change", () => {
      const update = { op: "update" as const, id: "grid", set: { flow: { entity_id: "sensor.x", role: "flow" } } };
      const answer = inferred({ items: [{ ...update, unset: ["evidence"] }] });
      const base = startDraft(siteConfig());
      expect(stagingConflict(base, answer)).toBeUndefined();
      const flowEdited = structuredClone(base);
      flowEdited.working.sources["grid"] = { ...flowEdited.working.sources["grid"], flow: { entity_id: "sensor.y" } };
      expect(stagingConflict(flowEdited, answer)).toBe("grid");
      const evidenceEdited = structuredClone(base);
      evidenceEdited.working.sources["grid"] = { ...evidenceEdited.working.sources["grid"], evidence: [] };
      expect(stagingConflict(evidenceEdited, answer)).toBe("grid");
      const renamed = structuredClone(base);
      renamed.working.sources["grid"] = { ...renamed.working.sources["grid"], name: "Mains" };
      expect(stagingConflict(renamed, answer)).toBeUndefined();
      expect(stagingConflict(removeItem(base, "grid"), answer)).toBe("grid");
      const membersOnly = joining("s1", ["grid", "gen", "s1"]);
      expect(stagingConflict(leaveGroup(base, "g1", "gen"), membersOnly)).toBeUndefined();
      expect(stagingConflict(removeItem(base, "g1"), membersOnly)).toBe("g1");
    });

    it("refuses to stage over a conflicting edit and changes nothing", () => {
      const base = startDraft(siteConfig());
      base.working.sources["grid"] = { ...base.working.sources["grid"], evidence: [] };
      const answer = inferred({ items: [{ op: "update", id: "grid", set: { evidence: [{ role: "x" }] }, unset: [] }] });
      expect(addSource(base, "s1", answer)).toBe(base);
    });
  });
});
