import { describe, expect, it, vi } from "vitest";
import type { HomeAssistant } from "../types/hass";
import {
  configImport,
  entryState,
  errorCode,
  exportConfig,
  getConfig,
  inferGroup,
  inferSource,
  isInferErrors,
  listSites,
  liveValues,
  normaliseOverview,
  saveConfig,
  subscribeOverview,
  subscribeTrace,
  suggestInverter,
  suggestLoad,
  suggestSource,
  validateConfig,
} from "./ws";

function fakeHass() {
  const callWS = vi.fn(async (message: { type: string }) =>
    message.type === "load_shedder/admin/sites"
      ? { sites: [{ entry_id: "e1", name: "Home" }, { bad: 1 }] }
      : { format: "x" }
  );
  const stop = vi.fn();
  const subscribeMessage = vi.fn(async (_cb: (m: unknown) => void, _msg: unknown, _opts?: unknown) => stop);
  const hass = { callWS, connection: { subscribeMessage } } as unknown as HomeAssistant;
  return { hass, callWS, subscribeMessage, stop };
}

describe("admin ws calls", () => {
  it("lists the sites and drops malformed ones", async () => {
    const { hass, callWS } = fakeHass();
    expect(await listSites(hass)).toEqual([{ entry_id: "e1", name: "Home" }]);
    expect(callWS).toHaveBeenCalledWith({ type: "load_shedder/admin/sites" });
  });

  it("exports with the entry id", async () => {
    const { hass, callWS } = fakeHass();
    await exportConfig(hass, "e1");
    expect(callWS).toHaveBeenCalledWith({ type: "load_shedder/admin/export", entry_id: "e1" });
  });

  it("subscribes to the overview without resubscribe and normalises events", async () => {
    const { hass, subscribeMessage, stop } = fakeHass();
    const seen: unknown[] = [];
    const unsub = await subscribeOverview(hass, "e1", (o) => seen.push(o));
    const [cb, msg, opts] = subscribeMessage.mock.calls[0] ?? [];
    expect(msg).toEqual({ type: "load_shedder/admin/subscribe_overview", entry_id: "e1" });
    expect(opts).toEqual({ resubscribe: false });
    cb?.({ removed: true });
    cb?.({ entry_id: "e1", loads: "nope" });
    expect(seen[0]).toEqual({ removed: true });
    expect((seen[1] as { loads: unknown[] }).loads).toEqual([]);
    expect(unsub).toBe(stop);
  });

  it("subscribes to the trace and passes the whole event", async () => {
    const { hass, subscribeMessage } = fakeHass();
    const seen: unknown[] = [];
    await subscribeTrace(hass, "e1", (e) => seen.push(e));
    const [cb, msg, opts] = subscribeMessage.mock.calls[0] ?? [];
    expect(msg).toEqual({ type: "load_shedder/admin/subscribe_trace", entry_id: "e1" });
    expect(opts).toEqual({ resubscribe: false });
    const record = { seq: 1, text: "t", time: "2026-01-01T00:00:00Z", reason_params: {} };
    const withReason = { ...record, seq: 2, reason_text: "the supply limit was exceeded" };
    cb?.({ records: [record, 5], reset: true });
    cb?.({ records: [withReason] });
    cb?.({ records: [], removed: true });
    cb?.({});
    // An older server sends no reason_text: the second line falls back to the whole text.
    expect(seen).toEqual([
      { records: [{ ...record, reason_text: "t" }], reset: true },
      { records: [withReason] },
      { records: [], removed: true },
      { records: [] },
    ]);
  });
});

describe("admin config calls", () => {
  it("sends each command with its payload", async () => {
    const { hass, callWS } = fakeHass();
    const changes = { items: [{ op: "remove" as const, id: "l1" }] };
    await getConfig(hass, "e1");
    await validateConfig(hass, "e1", changes);
    await saveConfig(hass, "e1", changes, "rev1");
    await liveValues(hass, [{ entity_id: "sensor.a", sign: -1 }, { entity_id: "sensor.b" }]);
    await suggestLoad(hass, "e1", { entity_id: "switch.a", tier_id: "t1", staged_entities: ["switch.b"] });
    expect(callWS.mock.calls.map(([m]) => m)).toEqual([
      { type: "load_shedder/admin/config/get", entry_id: "e1" },
      { type: "load_shedder/admin/config/validate", entry_id: "e1", changes },
      { type: "load_shedder/admin/config/save", entry_id: "e1", changes, base_revision: "rev1" },
      {
        type: "load_shedder/admin/live_values",
        entities: [{ entity_id: "sensor.a", sign: -1 }, { entity_id: "sensor.b" }],
      },
      {
        type: "load_shedder/admin/config/suggest_load",
        entry_id: "e1",
        entity_id: "switch.a",
        tier_id: "t1",
        staged_entities: ["switch.b"],
      },
    ]);
  });

  it("unwraps the live values", async () => {
    const values = [{ entity_id: "sensor.a", text: "5 W", numeric: true, states: [] }];
    const hass = { callWS: vi.fn(async () => ({ values })) } as unknown as HomeAssistant;
    expect(await liveValues(hass, [{ entity_id: "sensor.a" }])).toEqual(values);
  });

  it("reads the state of the entry, and null when the call fails", async () => {
    const ok = { callWS: vi.fn(async () => ({ config_entry: { state: "loaded" } })) } as unknown as HomeAssistant;
    expect(await entryState(ok, "e1")).toBe("loaded");
    expect(ok.callWS).toHaveBeenCalledWith({ type: "config_entries/get_single", entry_id: "e1" });
    const bad = { callWS: vi.fn(async () => Promise.reject(new Error("no"))) } as unknown as HomeAssistant;
    expect(await entryState(bad, "e1")).toBeNull();
  });

  it("reads the code of a rejected call", () => {
    expect(errorCode({ code: "conflict", message: "m" })).toBe("conflict");
    expect(errorCode(new Error("x"))).toBeUndefined();
    expect(errorCode(null)).toBeUndefined();
  });
});

describe("normaliseOverview", () => {
  it("survives an empty object", () => {
    const o = normaliseOverview({});
    expect(o.loads).toEqual([]);
    expect(o.sources).toEqual([]);
    expect(o.tiers).toEqual([]);
    expect(o.generators).toEqual([]);
  });

  it("gives a load without why an empty list and drops non-objects", () => {
    const o = normaliseOverview({ loads: [{ id: "a", name: "A" }, "junk", null] });
    expect(o.loads).toHaveLength(1);
    expect(o.loads[0]?.why).toEqual([]);
  });

  it("turns a non-array why into an empty list and drops malformed checks", () => {
    const o = normaliseOverview({
      loads: [
        { id: "a", why: "x" },
        { id: "b", why: [{ key: "tier", result: "ok" }, 3, { key: 1 }] },
      ],
    });
    expect(o.loads[0]?.why).toEqual([]);
    expect(o.loads[1]?.why).toHaveLength(1);
    expect(o.loads[1]?.why[0]?.key).toBe("tier");
  });

  it("parses override fields", () => {
    const options = [
      { option: "automatic", kind: "automatic", minutes: null },
      { option: "keep_on_60", kind: "keep_on", minutes: 60 },
      { option: "keep_off", kind: "keep_off", minutes: null },
    ];
    const o = normaliseOverview({
      loads: [{ id: "a", override_entity_id: "select.a_override", override_allowed: true, override_options: options }],
    });
    expect(o.loads[0]?.override_entity_id).toBe("select.a_override");
    expect(o.loads[0]?.override_allowed).toBe(true);
    expect(o.loads[0]?.override_options).toEqual(options);
  });

  it("defaults missing override fields", () => {
    const o = normaliseOverview({
      loads: [
        { id: "a" },
        { id: "b", override_allowed: "yes", override_options: [3, { option: "x", kind: "bogus", minutes: 5 }] },
      ],
    });
    expect(o.loads[0]).toMatchObject({ override_entity_id: null, override_allowed: false, override_options: [] });
    expect(o.loads[1]?.override_allowed).toBe(false);
    expect(o.loads[1]?.override_options).toEqual([]);
  });

  it("keeps good fields untouched", () => {
    const o = normaliseOverview({ entry_id: "e1", name: "Home", monitor_only: true, shed_level: 2, loads: [] });
    expect(o).toMatchObject({ entry_id: "e1", name: "Home", monitor_only: true, shed_level: 2 });
  });

  describe("hardening", () => {
    it("defaults a missing or malformed supply", () => {
      const empty = { state: "undetermined", source: "", candidates: [], evidence: "" };
      expect(normaliseOverview({}).supply).toEqual(empty);
      expect(normaliseOverview({ supply: "x" }).supply).toEqual(empty);
      expect(normaliseOverview({ supply: [] }).supply).toEqual(empty);
    });

    it("keeps a good supply and repairs its fields", () => {
      const o = normaliseOverview({ supply: { state: "battery", source: "s1", candidates: ["s1", 3], evidence: 5 } });
      expect(o.supply).toEqual({ state: "battery", source: "s1", candidates: ["s1"], evidence: "" });
    });

    it("drops sources, tiers, generators and loads without a string id", () => {
      const o = normaliseOverview({
        sources: [{ id: "s" }, { name: "x" }, { id: 1 }],
        tiers: [{ id: "t" }, { id: null }],
        generators: [{ id: "g" }, {}],
        loads: [{ id: "l" }, { id: 2 }],
      });
      expect(o.sources.map((s) => s.id)).toEqual(["s"]);
      expect(o.tiers.map((s) => s.id)).toEqual(["t"]);
      expect(o.generators.map((s) => s.id)).toEqual(["g"]);
      expect(o.loads.map((s) => s.id)).toEqual(["l"]);
    });

    it("fills nullable and scalar fields", () => {
      const o = normaliseOverview({
        loads: [{ id: "l", why: [{ key: "tier", result: "ok" }] }],
        generators: [{ id: "g" }],
      });
      expect(o.loads[0]).toMatchObject({
        reason_text: null,
        eta: null,
        override_mode: null,
        override_until: null,
        entity_id: null,
      });
      expect(o.loads[0]?.why[0]).toMatchObject({ reason: null, text: null, eta: null, params: {} });
      expect(o.generators[0]?.entity_id).toBeNull();
      expect(o).toMatchObject({ shed_level: 0, overload: false, monitor_only: false, release_active: false });
    });

    it("replaces wrongly typed scalars", () => {
      const o = normaliseOverview({ shed_level: "2", overload: 1, monitor_only: "yes", release_active: null });
      expect(o).toMatchObject({ shed_level: 0, overload: false, monitor_only: false, release_active: false });
    });

    it("defaults active_headroom to null and keeps a good one", () => {
      expect(normaliseOverview({}).active_headroom).toBeNull();
      expect(normaliseOverview({ active_headroom: "x" }).active_headroom).toBeNull();
      const good = {
        source_id: "s",
        room_w: 1,
        room_a: null,
        cap_w: 2,
        cap_a: 12,
        target_pct: 90,
        target_a: 10,
        target_w: 2300,
        limit_kind: "inverter",
        binding: "w",
      };
      expect(normaliseOverview({ active_headroom: good }).active_headroom).toEqual(good);
      const odd = normaliseOverview({ active_headroom: { ...good, binding: "x" } }).active_headroom;
      expect(odd?.binding).toBeNull();
    });

    it("keeps the battery limit and drops a junk one", () => {
      expect(normaliseOverview({}).battery_limit).toBeNull();
      expect(normaliseOverview({ battery_limit: "x" }).battery_limit).toBeNull();
      expect(normaliseOverview({ battery_limit: { state: "zz" } }).battery_limit).toBeNull();
      expect(normaliseOverview({ battery_limit: { state: "none" } }).battery_limit).toEqual({
        state: "none",
        entity_id: null,
        entity_name: null,
      });
      expect(normaliseOverview({ battery_limit: { state: "entered" } }).battery_limit?.state).toBe("entered");
      const given = { state: "number", entity_id: "sensor.x", entity_name: "Inverter rated power" };
      expect(normaliseOverview({ battery_limit: given }).battery_limit).toEqual(given);
    });

    it("fills missing new fields", () => {
      const o = normaliseOverview({
        active_headroom: { source_id: "s", room_w: 1, room_a: null, cap_w: 2 },
        sources: [{ id: "s" }, { id: "t", voltage_v: "x" }, { id: "u", voltage_v: 236 }],
        tiers: [{ id: "a" }, { id: "b", enabled: false }, { id: "c", enabled: true }],
      });
      expect(o.active_headroom).toEqual({
        source_id: "s",
        room_w: 1,
        room_a: null,
        cap_w: 2,
        cap_a: null,
        target_pct: null,
        target_a: null,
        target_w: null,
        limit_kind: "breaker",
        binding: null,
      });
      expect(o.paused_open_ended).toBe(false);
      expect(normaliseOverview({ paused_open_ended: true }).paused_open_ended).toBe(true);
      expect(o.sources.map((s) => s.voltage_v)).toEqual([null, null, 236]);
      expect(o.tiers.map((t) => t.enabled)).toEqual([true, false, true]);
      expect(o.tiers.map((t) => t.state)).toEqual(["on", "overload_only", "on"]);
      const given = normaliseOverview({
        tiers: [
          { id: "a", enabled: true, state: "switched_off" },
          { id: "b", state: "zz" },
        ],
      });
      expect(given.tiers.map((t) => t.state)).toEqual(["switched_off", "on"]);
    });

    it("coerces tier level and load tier_level to finite numbers", () => {
      const o = normaliseOverview({
        tiers: [
          { id: "a", level: "2" },
          { id: "b", level: 3 },
          { id: "c", level: Number.NaN },
        ],
        loads: [
          { id: "l", tier_level: null },
          { id: "m", tier_level: 4 },
        ],
      });
      expect(o.tiers.map((t) => t.level)).toEqual([0, 3, 0]);
      expect(o.loads.map((l) => l.tier_level)).toEqual([0, 4]);
    });
  });

  it("sends the source and group commands with their fields unchanged", async () => {
    const { hass, callWS } = fakeHass();
    const request = { kind: "grid" as const, name: "Mains", entity_ids: ["sensor.a"], source_id: "S1" };
    await suggestSource(hass, "e1", "battery");
    await inferSource(hass, "e1", request);
    const group = { members: [{ id: "S1", kind: "grid" as const }], input_entity: "sensor.v" };
    await inferGroup(hass, "e1", group);
    expect(callWS.mock.calls.map(([m]) => m)).toEqual([
      { type: "load_shedder/admin/config/suggest_source", entry_id: "e1", kind: "battery" },
      { type: "load_shedder/admin/config/infer_source", entry_id: "e1", ...request },
      { type: "load_shedder/admin/config/infer_group", entry_id: "e1", ...group },
    ]);
  });

  it("suggestInverter sends the battery's sensors", async () => {
    const { hass, callWS } = fakeHass();
    await suggestInverter(hass, "e1", ["sensor.soc", "sensor.bat_w"]);
    expect(callWS.mock.calls.map(([m]) => m)).toEqual([
      { type: "load_shedder/admin/config/suggest_inverter", entry_id: "e1", entity_ids: ["sensor.soc", "sensor.bat_w"] },
    ]);
  });

  it("tells the error answer from a real one", () => {
    expect(isInferErrors({ errors: { base: "battery_exists" }, sensor: null })).toBe(true);
    expect(isInferErrors({ name: "Mains", entity_ids: [] })).toBe(false);
    expect(isInferErrors(null)).toBe(false);
  });
});

describe("configImport", () => {
  it("sends a dry run with the document and normalises the preview", async () => {
    const callWS = vi.fn(async () => ({
      revision: "r1",
      blockers: [{ code: "id_clash", site: "Cabin", ids: ["a"] }, "junk", { nocode: 1 }],
      errors: { s1: { name: "name_required" } },
      diff: { added: [{ id: "t", type: "tier", title: "Night" }], changed: "bad" },
    }));
    const hass = { callWS } as unknown as HomeAssistant;
    const out = await configImport(hass, "e1", { format: "x" }, true);
    expect(callWS).toHaveBeenCalledWith({
      type: "load_shedder/admin/config/import",
      entry_id: "e1",
      document: { format: "x" },
      dry_run: true,
    });
    expect(out.blockers).toEqual([{ code: "id_clash", site: "Cabin", ids: ["a"] }]);
    expect(out.error_limits).toEqual({});
    expect(out.diff).toEqual({
      added: [{ id: "t", type: "tier", title: "Night" }],
      changed: [],
      removed: [],
      options: [],
    });
  });

  it("sends a real run with the base revision and returns the save result", async () => {
    const callWS = vi.fn(async () => ({ saved: true, revision: "r2" }));
    const hass = { callWS } as unknown as HomeAssistant;
    const out = await configImport(hass, "e1", { format: "x" }, false, "r1");
    expect(callWS).toHaveBeenCalledWith({
      type: "load_shedder/admin/config/import",
      entry_id: "e1",
      document: { format: "x" },
      dry_run: false,
      base_revision: "r1",
    });
    expect(out).toEqual({ saved: true, revision: "r2" });
  });
});

