import { describe, expect, it } from "vitest";
import { siteConfig } from "./config.test-util";
import {
  buildChanges,
  changeCount,
  foldSectionRefs,
  getPath,
  isBlank,
  newId,
  sameValue,
  setPath,
  shownValue,
  startDraft,
  type Draft,
  type FieldRef,
} from "./working-copy";
import type { Item, ItemType } from "../ws";

const TIER_FIELDS: FieldRef[] = [
  { key: "name" },
  { key: "level" },
  { key: "allowed_sources" },
  { key: "group_id" },
  { key: "stale_policy", default: "hold" },
  { key: "permission_entity", clearable: true },
];
const LOAD_FIELDS: FieldRef[] = [
  { key: "name" },
  { key: "entity_id" },
  { key: "tier_id" },
  { key: "action" },
  { key: "rated_w" },
  { key: "surge_factor", clearable: false, default: 1 },
  { key: "override_allowed", default: true },
  { key: "permission_entity", clearable: true },
];
const OPTION_FIELDS: FieldRef[] = [{ key: "margin_w" }, { key: "monitor_only" }];

const fieldsOf = (type: ItemType | "options", _item: Item): FieldRef[] =>
  type === "tier" ? TIER_FIELDS : type === "load" ? LOAD_FIELDS : type === "options" ? OPTION_FIELDS : [];
const nameOf = (entityId: string): string => `Name of ${entityId}`;

const draft = (): Draft => startDraft(siteConfig());
const build = (d: Draft) => buildChanges(d, fieldsOf, nameOf);

function edit(d: Draft, kind: "tiers" | "loads", id: string, key: string, value: unknown): void {
  const item = d.working[kind][id];
  if (item) d.working[kind][id] = setPath(item, key, value);
}

describe("helpers", () => {
  it("knows blank values", () => {
    expect([isBlank(""), isBlank(null), isBlank(undefined), isBlank([])]).toEqual([true, true, true, true]);
    expect([isBlank(0), isBlank(false), isBlank("x"), isBlank([0])]).toEqual([false, false, false, false]);
  });

  it("compares deep and order-sensitive, with 1 equal to 1.0", () => {
    expect(sameValue(1, 1.0)).toBe(true);
    expect(sameValue({ a: [1, 2] }, { a: [1, 2] })).toBe(true);
    expect(sameValue([1, 2], [2, 1])).toBe(false);
    expect(sameValue({ a: 1 }, { a: 1, b: 2 })).toBe(false);
    expect(sameValue("a", 1)).toBe(false);
  });

  it("reads and writes plain and sectioned keys without touching the original", () => {
    const item: Item = { cap: { max_power_w: 1000 }, name: "x" };
    expect(getPath(item, "cap.max_power_w")).toBe(1000);
    expect(getPath(item, "cap.none")).toBeUndefined();
    const next = setPath(item, "cap.max_power_w", 500);
    expect(getPath(next, "cap.max_power_w")).toBe(500);
    expect(getPath(item, "cap.max_power_w")).toBe(1000);
    expect(setPath({ cap: { max_power_w: 1 } }, "cap.max_power_w", "")).toEqual({});
    expect(setPath({ name: "x", level: 1 }, "level", [])).toEqual({ name: "x" });
  });

  it("shows the stored value, else the default", () => {
    expect(shownValue({ stale_policy: "shed" }, { key: "stale_policy", default: "hold" })).toBe("shed");
    expect(shownValue({}, { key: "stale_policy", default: "hold" })).toBe("hold");
    expect(shownValue(undefined, { key: "stale_policy", default: "hold" })).toBe("hold");
    expect(shownValue({ rated_w: 0 }, { key: "rated_w", default: 5 })).toBe(0);
  });

  it("makes ULIDs", () => {
    const [a, b] = [newId(), newId()];
    expect(a).toMatch(/^[0-9A-HJKMNP-TV-Z]{26}$/);
    expect(a).not.toBe(b);
  });
});

describe("buildChanges", () => {
  it("sends nothing for an untouched working copy", () => {
    expect(build(draft())).toEqual({ items: [] });
    expect(changeCount(draft(), fieldsOf, nameOf)).toBe(0);
  });

  it("sends a new item with every non-blank value and no group_id", () => {
    const d = draft();
    d.added["n1"] = "tier";
    d.working.tiers["n1"] = {
      name: "N",
      level: 4,
      allowed_sources: ["grid"],
      stale_policy: "",
      group_id: "g1",
    };
    expect(build(d).items).toEqual([
      { op: "add", type: "tier", id: "n1", data: { name: "N", level: 4, allowed_sources: ["grid"] } },
    ]);
  });

  it("keeps a new load's reference to a new tier", () => {
    const d = draft();
    d.added["n1"] = "tier";
    d.working.tiers["n1"] = { name: "N", level: 4, allowed_sources: ["grid"] };
    d.added["n2"] = "load";
    d.working.loads["n2"] = { name: "L", entity_id: "switch.x", tier_id: "n1", action: { kind: "turn_off" } };
    const items = build(d).items;
    expect(items.map((i) => i.op)).toEqual(["add", "add"]);
    expect(items[1]).toMatchObject({ type: "load", id: "n2", data: { tier_id: "n1" } });
  });

  it("drops an added item that was removed again", () => {
    const d = draft();
    d.added["n1"] = "tier";
    d.working.tiers["n1"] = { name: "N", level: 4, allowed_sources: ["grid"] };
    d.removed.add("n1");
    expect(build(d)).toEqual({ items: [] });
  });

  it("sends a removed saved item", () => {
    const d = draft();
    d.removed.add("l1");
    expect(build(d).items).toEqual([{ op: "remove", id: "l1" }]);
  });

  it("sends a changed option, and 0 is a value", () => {
    const d = draft();
    d.working.options = setPath(d.working.options, "margin_w", 50);
    expect(build(d).options).toEqual({ set: { margin_w: 50 }, unset: [] });
    d.working.options = setPath(d.working.options, "margin_w", 0);
    expect(build(d).options).toEqual({ set: { margin_w: 0 }, unset: [] });
  });

  it("sends a default that was changed on a tier that stores none", () => {
    const d = draft();
    edit(d, "tiers", "t2", "stale_policy", "shed");
    expect(build(d).items).toEqual([{ op: "update", id: "t2", set: { stale_policy: "shed" }, unset: [] }]);
  });

  it("leaves a default alone, also when typed in", () => {
    const d = draft();
    expect(build(d).items).toEqual([]);
    edit(d, "tiers", "t2", "stale_policy", "hold");
    expect(build(d).items).toEqual([]);
  });

  it("unsets a blanked field that held a value", () => {
    const d = startDraft(
      siteConfig({
        tiers: { t1: { name: "C", level: 1, allowed_sources: ["grid"], permission_entity: "binary_sensor.ok" } },
      })
    );
    edit(d, "tiers", "t1", "permission_entity", "");
    expect(build(d).items).toEqual([{ op: "update", id: "t1", set: {}, unset: ["permission_entity"] }]);
  });

  it("sends a blank that was never stored as nothing", () => {
    const d = draft();
    edit(d, "tiers", "t1", "permission_entity", "");
    expect(build(d).items).toEqual([]);
  });

  it("sends the action whole when its kind changes", () => {
    const d = draft();
    edit(d, "loads", "l2", "action", { kind: "turn_off" });
    expect(build(d).items).toEqual([{ op: "update", id: "l2", set: { action: { kind: "turn_off" } }, unset: [] }]);
  });

  it("sends a section key as a path", () => {
    const d = draft();
    d.working.tiers["t1"] = setPath(d.working.tiers["t1"] ?? {}, "band.low", 30);
    const fields = (type: ItemType | "options") => (type === "tier" ? [{ key: "band.low" }] : []);
    expect(buildChanges(d, fields, nameOf).items).toEqual([
      { op: "update", id: "t1", set: { "band.low": 30 }, unset: [] },
    ]);
  });

  it("never sends monitor_only or a key that is not a field", () => {
    const d = draft();
    d.working.options = setPath(d.working.options, "monitor_only", false);
    d.working.options = setPath(d.working.options, "stray", 1);
    expect(build(d)).toEqual({ items: [] });
  });

  it("never unsets a field that is not clearable", () => {
    const d = draft();
    edit(d, "loads", "l1", "surge_factor", "");
    expect(build(d)).toEqual({ items: [] });
    expect(changeCount(d, fieldsOf, nameOf)).toBe(0);
  });

  it("sends nothing for the entity of a load that is missing, and keeps it in the working copy", () => {
    const base = siteConfig();
    const gone = { ...base.loads["l1"], entity_id: "switch.gone" };
    const d = startDraft(siteConfig({ loads: { ...base.loads, l1: gone } }));
    edit(d, "loads", "l1", "rated_w", 700);
    expect(build(d).items).toEqual([{ op: "update", id: "l1", set: { rated_w: 700 }, unset: [] }]);
    expect(d.working.loads["l1"]?.["entity_id"]).toBe("switch.gone");
  });

  it("sends the kind of a new source, which no field edits", () => {
    const d = draft();
    d.added["s1"] = "source";
    d.working.sources["s1"] = { kind: "generator", name: "Generator 2" };
    const sourceFields = (type: ItemType | "options", item: Item): FieldRef[] =>
      type === "source" ? [{ key: "name" }] : fieldsOf(type, item);
    const [add] = buildChanges(d, sourceFields, nameOf).items;
    expect(add).toEqual({ op: "add", type: "source", id: "s1", data: { name: "Generator 2", kind: "generator" } });
  });

  it("fills a blank name of a new load, and a blanked saved name that refills to the stored one", () => {
    const d = draft();
    d.added["n1"] = "load";
    d.working.loads["n1"] = { name: "", entity_id: "switch.x", tier_id: "t1", action: { kind: "turn_off" } };
    const [add] = build(d).items;
    expect(add).toMatchObject({ op: "add", data: { name: "Name of switch.x" } });

    const same = startDraft(siteConfig());
    edit(same, "loads", "l1", "name", "");
    const named = (entityId: string): string => (entityId === "switch.boiler" ? "Boiler" : "other");
    expect(buildChanges(same, fieldsOf, named)).toEqual({ items: [] });
    expect(changeCount(same, fieldsOf, named)).toBe(0);
  });

  it("orders adds, then updates, then removes", () => {
    const d = draft();
    d.removed.add("l2");
    edit(d, "loads", "l1", "rated_w", 700);
    d.added["n1"] = "tier";
    d.working.tiers["n1"] = { name: "N", level: 4, allowed_sources: ["grid"] };
    expect(build(d).items.map((i) => i.op)).toEqual(["add", "update", "remove"]);
  });

  it("counts each item once and the options once", () => {
    const d = draft();
    d.added["n1"] = "tier";
    d.working.tiers["n1"] = { name: "N", level: 4, allowed_sources: ["grid"] };
    edit(d, "loads", "l1", "rated_w", 700);
    edit(d, "loads", "l1", "name", "Other");
    d.removed.add("l2");
    d.working.options = setPath(setPath(d.working.options, "margin_w", 50), "monitor_only", false);
    d.working.options = setPath(d.working.options, "margin_w", 60);
    expect(changeCount(d, fieldsOf, nameOf)).toBe(4);
  });
});

describe("sources and input groups", () => {
  const SOURCE_REFS: FieldRef[] = [
    { key: "name" },
    { key: "evidence:status.entity_id" },
    { key: "evidence:line_live.entity_id" },
    { key: "evidence:line_live.threshold" },
    { key: "flow.entity_id" },
    { key: "flow.sign", default: 1 },
    { key: "cap.max_power_w" },
  ];
  const GROUP_REFS: FieldRef[] = [{ key: "name" }, { key: "members" }, { key: "input_present.entity_id" }];
  const withSources = (type: ItemType | "options", item: Item): FieldRef[] =>
    type === "source"
      ? foldSectionRefs("source", SOURCE_REFS)
      : type === "input_group"
        ? GROUP_REFS
        : fieldsOf(type, item);

  it("evidence path reads and writes the first item of a role", () => {
    const item: Item = {
      evidence: [
        { entity_id: "sensor.a", role: "status" },
        { entity_id: "sensor.hint", role: "hint" },
        { entity_id: "sensor.b", role: "status" },
      ],
    };
    expect(getPath(item, "evidence:status.entity_id")).toBe("sensor.a");
    expect(getPath(item, "evidence:line_live.threshold")).toBeUndefined();
    expect(getPath({}, "evidence:status.entity_id")).toBeUndefined();
    const live = setPath(item, "evidence:line_live.threshold", 120);
    expect(live["evidence"]).toEqual([...(item["evidence"] as Item[]), { role: "line_live", threshold: 120 }]);
    expect(setPath({}, "evidence:line_live.threshold", 120)).toEqual({
      evidence: [{ role: "line_live", threshold: 120 }],
    });
    const moved = setPath(item, "evidence:status.entity_id", "sensor.c");
    expect(moved["evidence"]).toEqual([
      { entity_id: "sensor.c", role: "status" },
      { entity_id: "sensor.hint", role: "hint" },
      { entity_id: "sensor.b", role: "status" },
    ]);
    expect(setPath(live, "evidence:line_live.threshold", null)["evidence"]).toEqual([
      ...(item["evidence"] as Item[]),
      { role: "line_live" },
    ]);
    expect(setPath(item, "evidence:hint.entity_id", "")["evidence"]).toEqual([
      { entity_id: "sensor.a", role: "status" },
      { entity_id: "sensor.b", role: "status" },
    ]);
    expect(setPath({ evidence: [{ entity_id: "sensor.hint", role: "hint" }] }, "evidence:hint.entity_id", "")).toEqual(
      {}
    );
    expect(setPath(item, "evidence:missing.entity_id", null)).toEqual(item);
    expect(item["evidence"]).toHaveLength(3);
  });

  it("folds source sections into whole refs", () => {
    expect(
      foldSectionRefs("source", [
        { key: "name" },
        { key: "flow.entity_id" },
        { key: "evidence:status.entity_id" },
        { key: "flow.sign", default: 1 },
        { key: "voltage.entity_id" },
        { key: "battery.soc_entity" },
        { key: "evidence:line_live.threshold" },
        { key: "solar_entities" },
        { key: "cap.max_power_w" },
        { key: "generator.min_run_s", default: 0 },
      ])
    ).toEqual([
      { key: "name" },
      { key: "flow" },
      { key: "evidence" },
      { key: "voltage" },
      { key: "battery" },
      { key: "solar_entities" },
      { key: "cap.max_power_w" },
      { key: "generator.min_run_s", default: 0 },
    ]);
    const refs: FieldRef[] = [{ key: "input_present.entity_id" }, { key: "flow.x" }];
    expect(foldSectionRefs("input_group", refs)).toEqual(refs);
    expect(foldSectionRefs("tier", refs)).toEqual(refs);
  });

  it("buildChanges sends evidence whole", () => {
    const d = startDraft(
      siteConfig({
        sources: {
          grid: {
            kind: "grid",
            name: "Grid",
            evidence: [
              { entity_id: "sensor.grid_status", role: "status" },
              { entity_id: "sensor.grid_v", role: "line_live", threshold: 100 },
            ],
          },
        },
        input_groups: {},
      })
    );
    d.working.sources["grid"] = setPath(d.working.sources["grid"] ?? {}, "evidence:line_live.threshold", 150);
    expect(buildChanges(d, withSources, nameOf).items).toEqual([
      {
        op: "update",
        id: "grid",
        set: {
          evidence: [
            { entity_id: "sensor.grid_status", role: "status" },
            { entity_id: "sensor.grid_v", role: "line_live", threshold: 150 },
          ],
        },
        unset: [],
      },
    ]);
  });

  it("adds are ordered source, group, tier, load", () => {
    const d = draft();
    d.added["n4"] = "load";
    d.working.loads["n4"] = { name: "L", entity_id: "switch.x", tier_id: "n3" };
    d.added["n3"] = "tier";
    d.working.tiers["n3"] = { name: "T", level: 9, allowed_sources: ["n1"] };
    d.added["n2"] = "input_group";
    d.working.input_groups["n2"] = { name: "G", members: ["n1", "grid"] };
    d.added["n1"] = "source";
    d.working.sources["n1"] = { name: "S", kind: "generator" };
    expect(buildChanges(d, withSources, nameOf).items.map((i) => [i.op, i.id])).toEqual([
      ["add", "n1"],
      ["add", "n2"],
      ["add", "n3"],
      ["add", "n4"],
    ]);
  });

  it("group name filled from members", () => {
    const d = startDraft(
      siteConfig({
        sources: { grid: { kind: "grid", name: "Grid" }, gen: { kind: "generator", name: "Generator" } },
        input_groups: {},
      })
    );
    d.added["n1"] = "input_group";
    d.working.input_groups["n1"] = { name: "", members: ["grid", "gen"] };
    expect(buildChanges(d, withSources, nameOf).items).toEqual([
      { op: "add", type: "input_group", id: "n1", data: { name: "Grid / Generator", members: ["grid", "gen"] } },
    ]);
  });

  it("a group name falls back to a member's stored name when its working name is blank, then to its id", () => {
    const d = startDraft(
      siteConfig({
        sources: { grid: { kind: "grid", name: "Grid" }, gen: { kind: "generator" } },
        input_groups: {},
      })
    );
    d.working.sources["grid"] = { kind: "grid", name: "" };
    d.added["n1"] = "input_group";
    d.working.input_groups["n1"] = { name: "", members: ["grid", "gen"] };
    expect(buildChanges(d, withSources, nameOf).items.filter((c) => c.op === "add")).toEqual([
      { op: "add", type: "input_group", id: "n1", data: { name: "Grid / gen", members: ["grid", "gen"] } },
    ]);
  });

  it("never sends a group_id of a source", () => {
    const d = draft();
    d.working.sources["grid"] = setPath(d.working.sources["grid"] ?? {}, "group_id", "g9");
    const refs = (type: ItemType | "options", item: Item): FieldRef[] =>
      type === "source" ? [{ key: "group_id" }, { key: "name" }] : withSources(type, item);
    expect(buildChanges(d, refs, nameOf)).toEqual({ items: [] });
  });

  it("sends a removed source and group", () => {
    const d = draft();
    d.removed.add("grid");
    d.removed.add("g1");
    expect(buildChanges(d, withSources, nameOf).items).toEqual([
      { op: "remove", id: "grid" },
      { op: "remove", id: "g1" },
    ]);
  });
});
