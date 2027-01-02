import { describe, expect, it } from "vitest";
import { createTranslator } from "../../i18n";
import type { ImportPreview } from "../ws";
import { documentIndex, fieldInfoOf, previewModel } from "./import-preview";

const { t } = createTranslator("en");
const empty = (over: Partial<ImportPreview> = {}): ImportPreview => ({
  revision: "r1",
  blockers: [],
  errors: {},
  error_limits: {},
  diff: { added: [], changed: [], removed: [], options: [] },
  ...over,
});
const model = (preview: ImportPreview, titles: Record<string, string> = {}, types = {}) =>
  previewModel(preview, t, fieldInfoOf, { lang: "en", titles, types });

describe("previewModel", () => {
  it("groups the drawn example in order and allows Replace", () => {
    const m = model(
      empty({
        diff: {
          added: [
            { id: "t3", type: "tier", title: "Night" },
            { id: "l9", type: "load", title: "Pool pump" },
          ],
          changed: [{ id: "s2", type: "source", title: "Generator", keys: ["cap", "generator"] }],
          removed: [{ id: "l4", type: "load", title: "Water heater" }],
          options: ["margin_w", "notify_targets"],
        },
      })
    );
    expect(m.groups.added).toEqual([
      { title: "Night", kind: "tier", detail: "" },
      { title: "Pool pump", kind: "load", detail: "" },
    ]);
    expect(m.groups.changed).toEqual([
      { title: "Generator", kind: "power source", detail: "Breaker size, Start switch" },
    ]);
    expect(m.groups.removed).toEqual([{ title: "Water heater", kind: "load", detail: "" }]);
    expect(m.groups.options).toBe("Safety margin, Send alerts to");
    expect(m.canReplace).toBe(true);
    expect(m.blockerLines).toEqual([]);
  });

  it("names a key the panel has no label for once, as Other settings", () => {
    const m = model(
      empty({
        diff: {
          added: [],
          changed: [{ id: "l1", type: "load", title: "AC", keys: ["mystery", "also_unknown", "rated_w"] }],
          removed: [],
          options: ["nope", "nada"],
        },
      })
    );
    expect(m.groups.changed[0]?.detail).toBe("Other settings, Rated power");
    expect(m.groups.options).toBe("Other settings");
  });

  it("blocks on entities that do not exist and lists them", () => {
    const m = model(empty({ blockers: [{ code: "unknown_entities", entity_ids: ["sensor.a", "switch.b"] }] }));
    expect(m.blockerLines).toEqual(["These entities don't exist in Home Assistant: sensor.a, switch.b"]);
    expect(m.blockerHeading).toBe(true);
    expect(m.canReplace).toBe(false);
  });

  it("names clashing items by title, never by id", () => {
    const m = model(empty({ blockers: [{ code: "id_clash", site: "Cabin", ids: ["a1", "b2"] }] }), {
      a1: "Generator",
      b2: "Pool pump",
    });
    expect(m.blockerLines).toEqual(["Some of its items already belong to another site, Cabin: Generator, Pool pump"]);
    expect(m.blockerLines.join()).not.toContain("a1");
  });

  it("names items of another type by title", () => {
    const m = model(empty({ blockers: [{ code: "invalid_format", ids: ["x"] }] }), { x: "Dryer" });
    expect(m.blockerLines).toEqual(["Some items in the file have a different type here: Dryer"]);
    expect(m.blockerHeading).toBe(true);
  });

  it("words a broken file without a heading", () => {
    for (const blockers of [[{ code: "unsupported_format" }], [{ code: "invalid_format" }]]) {
      const m = model(empty({ blockers }));
      expect(m.blockerLines).toEqual(["This isn't a settings file from Load Shedder."]);
      expect(m.blockerHeading).toBe(false);
      expect(m.canReplace).toBe(false);
    }
    const newer = model(empty({ blockers: [{ code: "unsupported_version" }] }));
    expect(newer.blockerLines).toEqual([
      "This file comes from a newer version of Load Shedder. Update Load Shedder first.",
    ]);
  });

  it("groups item errors under the item title with field label and message, and blocks Replace", () => {
    const m = model(
      empty({
        diff: {
          added: [],
          changed: [{ id: "s2", type: "source", title: "Generator", keys: ["cap"] }],
          removed: [],
          options: [],
        },
        errors: {
          s2: { "cap.max_current_a": "out_of_range" },
          l7: { entity_id: "entity_in_use" },
          options: { margin_w: "out_of_range" },
        },
        error_limits: { s2: { "cap.max_current_a": { min: 1, max: 400, unit: "A" } } },
      }),
      { l7: "Dryer" },
      { l7: "load" }
    );
    expect(m.problemCount).toBe(3);
    expect(m.problemItems.map((p) => p.title)).toEqual(["Generator", "Dryer", "Site options"]);
    expect(m.problemItems[0]?.lines[0]).toMatch(/^.+: Enter a value from 1 to 400/);
    expect(m.problemItems[1]?.lines).toEqual(["Device to switch: Another load already manages this entity."]);
    expect(m.canReplace).toBe(false);
  });
});

describe("documentIndex", () => {
  it("reads titles and types of an exported document, and nothing from a stranger", () => {
    const doc = {
      subentries: [
        { subentry_id: "a", subentry_type: "load", data: { name: "Dryer" } },
        { subentry_id: "b", subentry_type: "tier", data: { name: "Night" } },
        "junk",
        { subentry_id: 5 },
      ],
    };
    expect(documentIndex(doc)).toEqual({ titles: { a: "Dryer", b: "Night" }, types: { a: "load", b: "tier" } });
    expect(documentIndex({})).toEqual({ titles: {}, types: {} });
  });

  it("marks the values inside a blocker line for the page: names, the other site and entity ids", () => {
    const m = model(
      empty({
        blockers: [
          { code: "unknown_entities", entity_ids: ["sensor.a", "switch.b"] },
          { code: "id_clash", site: "Cabin", ids: ["a1", "b2"] },
        ],
      }),
      { a1: "Generator", b2: "Pool pump" }
    );
    expect(m.blockerRich).toHaveLength(2);
    const [entities, clash] = m.blockerRich;
    expect(entities?.filter((p) => p.value).map((p) => [p.text, p.value])).toEqual([
      ["sensor.a", "id"],
      ["switch.b", "id"],
    ]);
    expect(clash?.filter((p) => p.value).map((p) => [p.text, p.value])).toEqual([
      ["Cabin", "site"],
      ["Generator", "name"],
      ["Pool pump", "name"],
    ]);
    expect(entities?.map((p) => p.text).join("")).toBe(m.blockerLines[0]);
    expect(clash?.map((p) => p.text).join("")).toBe(m.blockerLines[1]);
  });

  it("leaves the kind word out for an item of a type the panel has no word for", () => {
    const m = model(
      empty({
        diff: { added: [{ id: "x", type: "gadget" as never, title: "Thing" }], changed: [], removed: [], options: [] },
      })
    );
    expect(m.groups.added).toEqual([{ title: "Thing", kind: "", detail: "" }]);
  });
});
