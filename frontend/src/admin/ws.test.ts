import { describe, expect, it, vi } from "vitest";
import type { HomeAssistant } from "../types/hass";
import { exportConfig, listSites, normaliseOverview, subscribeOverview, subscribeTrace } from "./ws";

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
    cb?.({ records: [record, 5], reset: true });
    cb?.({ records: [], removed: true });
    cb?.({});
    expect(seen).toEqual([{ records: [record], reset: true }, { records: [], removed: true }, { records: [] }]);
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

  it("keeps good fields untouched", () => {
    const o = normaliseOverview({ entry_id: "e1", name: "Home", monitor_only: true, shed_level: 2, loads: [] });
    expect(o).toMatchObject({ entry_id: "e1", name: "Home", monitor_only: true, shed_level: 2 });
  });
});
