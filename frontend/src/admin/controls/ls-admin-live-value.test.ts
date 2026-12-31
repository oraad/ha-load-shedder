import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createTranslator } from "../../i18n";
import { mount } from "../../components/helpers.test-util";
import { physicalDeclarations } from "../../lib/css-guard.test-util";
import type { HassEntity, HomeAssistant } from "../../types/hass";
import { LsAdminLiveValue } from "./ls-admin-live-value";

type Live = LsAdminLiveValue & { updateComplete: Promise<boolean> };

const state = (id: string, value = "1"): HassEntity => ({ entity_id: id, state: value, attributes: {} });
function makeHass(states: HassEntity[], callWS: ReturnType<typeof vi.fn>): HomeAssistant {
  return { states: Object.fromEntries(states.map((s) => [s.entity_id, s])), callWS } as unknown as HomeAssistant;
}
const answer = (entities: { entity_id: string }[]) => ({
  values: entities.map((e) => ({ entity_id: e.entity_id, text: `v:${e.entity_id}`, numeric: true, states: [] })),
});
const flush = async (el: Live): Promise<void> => {
  for (let i = 0; i < 5; i++) await Promise.resolve();
  await el.updateComplete;
};
const lines = (el: Live): string[] =>
  [...el.shadowRoot!.querySelectorAll("li")].map((l) => (l.textContent ?? "").replace(/\s+/g, " ").trim());

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  document.body.innerHTML = "";
});

describe("ls-admin-live-value", () => {
  it("asks once for all entities with their signs", async () => {
    const callWS = vi.fn(async (m: { entities: { entity_id: string }[] }) => answer(m.entities));
    const hass = makeHass([state("sensor.a"), state("sensor.b")], callWS);
    const el = await mount<Live>("ls-admin-live-value", {
      hass,
      t: createTranslator("en").t,
      entities: [{ entity_id: "sensor.a", sign: -1 }, { entity_id: "sensor.b" }],
    });
    await flush(el);
    expect(callWS).toHaveBeenCalledTimes(1);
    expect(callWS.mock.calls[0]![0]).toEqual({
      type: "load_shedder/admin/live_values",
      entities: [{ entity_id: "sensor.a", sign: -1 }, { entity_id: "sensor.b" }],
    });
    expect(lines(el)).toEqual(["sensor.a · v:sensor.a", "sensor.b · v:sensor.b"]);
  });

  it("makes no call for an empty list", async () => {
    const callWS = vi.fn();
    const el = await mount<Live>("ls-admin-live-value", { hass: makeHass([], callWS), entities: [] });
    await flush(el);
    expect(callWS).not.toHaveBeenCalled();
  });

  it("splits more than 50 entities into batches", async () => {
    const callWS = vi.fn(async (m: { entities: { entity_id: string }[] }) => answer(m.entities));
    const entities = Array.from({ length: 120 }, (_, i) => ({ entity_id: `sensor.s${i}` }));
    const hass = makeHass(
      entities.map((e) => state(e.entity_id)),
      callWS
    );
    const el = await mount<Live>("ls-admin-live-value", { hass, entities });
    await flush(el);
    expect(callWS.mock.calls.map((c) => (c[0] as { entities: unknown[] }).entities.length)).toEqual([50, 50, 20]);
  });

  it("does not ask again for the same state objects", async () => {
    const callWS = vi.fn(async (m: { entities: { entity_id: string }[] }) => answer(m.entities));
    const states = [state("sensor.a"), state("sensor.b")];
    const el = await mount<Live>("ls-admin-live-value", {
      hass: makeHass(states, callWS),
      entities: [{ entity_id: "sensor.a" }, { entity_id: "sensor.b" }],
    });
    await flush(el);
    el.hass = makeHass(states, callWS);
    await flush(el);
    expect(callWS).toHaveBeenCalledTimes(1);
  });

  it("asks again only for a changed state, at most once a second", async () => {
    const callWS = vi.fn(async (m: { entities: { entity_id: string }[] }) => answer(m.entities));
    const a = state("sensor.a");
    const b = state("sensor.b");
    const entities = [{ entity_id: "sensor.a" }, { entity_id: "sensor.b" }];
    const el = await mount<Live>("ls-admin-live-value", { hass: makeHass([a, b], callWS), entities });
    await flush(el);
    vi.advanceTimersByTime(1000);
    el.hass = makeHass([state("sensor.a", "2"), b], callWS);
    await flush(el);
    expect(callWS).toHaveBeenCalledTimes(2);
    expect((callWS.mock.calls[1]![0] as { entities: unknown[] }).entities).toEqual([{ entity_id: "sensor.a" }]);
    // Replaced again straight away: held back until a second has passed.
    el.hass = makeHass([state("sensor.a", "3"), b], callWS);
    await flush(el);
    expect(callWS).toHaveBeenCalledTimes(2);
    vi.advanceTimersByTime(1000);
    await flush(el);
    expect(callWS).toHaveBeenCalledTimes(3);
  });

  it("an entities change goes through the same gate and keeps unchanged values", async () => {
    const callWS = vi.fn(async (m: { entities: { entity_id: string }[] }) => answer(m.entities));
    const states = [state("sensor.a"), state("sensor.b"), state("sensor.c")];
    const hass = makeHass(states, callWS);
    const el = await mount<Live>("ls-admin-live-value", {
      hass,
      entities: [{ entity_id: "sensor.a" }, { entity_id: "sensor.b" }],
    });
    await flush(el);
    el.entities = [{ entity_id: "sensor.a" }, { entity_id: "sensor.c" }];
    await flush(el);
    expect(callWS).toHaveBeenCalledTimes(2);
    expect((callWS.mock.calls[1]![0] as { entities: unknown[] }).entities).toEqual([{ entity_id: "sensor.c" }]);
    expect(lines(el)).toEqual(["sensor.a · v:sensor.a", "sensor.c · v:sensor.c"]);
    // b comes back within a second of its last call: held back, not asked at once.
    el.entities = [{ entity_id: "sensor.a" }, { entity_id: "sensor.b" }];
    await flush(el);
    expect(callWS).toHaveBeenCalledTimes(2);
    expect(lines(el)[0]).toBe("sensor.a · v:sensor.a");
    vi.advanceTimersByTime(1000);
    await flush(el);
    expect(callWS).toHaveBeenCalledTimes(3);
    expect(lines(el)).toEqual(["sensor.a · v:sensor.a", "sensor.b · v:sensor.b"]);
  });

  it("a changed sign asks again for that id", async () => {
    const callWS = vi.fn(async (m: { entities: { entity_id: string }[] }) => answer(m.entities));
    const el = await mount<Live>("ls-admin-live-value", {
      hass: makeHass([state("sensor.a")], callWS),
      entities: [{ entity_id: "sensor.a", sign: 1 }],
    });
    await flush(el);
    vi.advanceTimersByTime(1000);
    el.entities = [{ entity_id: "sensor.a", sign: -1 }];
    await flush(el);
    expect(callWS).toHaveBeenCalledTimes(2);
  });

  it("an older answer never overwrites a newer one", async () => {
    const resolvers: ((v: unknown) => void)[] = [];
    const callWS = vi.fn(() => new Promise((resolve) => resolvers.push(resolve)));
    const reply = (text: string) => ({ values: [{ entity_id: "sensor.a", text, numeric: true, states: [] }] });
    const el = await mount<Live>("ls-admin-live-value", {
      hass: makeHass([state("sensor.a")], callWS),
      entities: [{ entity_id: "sensor.a" }],
    });
    await flush(el);
    vi.advanceTimersByTime(1000);
    el.hass = makeHass([state("sensor.a", "2")], callWS);
    await flush(el);
    expect(resolvers).toHaveLength(2);
    resolvers[1]!(reply("new"));
    await flush(el);
    resolvers[0]!(reply("old"));
    await flush(el);
    expect(lines(el)).toEqual(["sensor.a · new"]);
  });

  it("an id the answer omits is marked unavailable", async () => {
    const callWS = vi.fn(async () => ({ values: [] }));
    const el = await mount<Live>("ls-admin-live-value", {
      hass: makeHass([state("sensor.a")], callWS),
      t: createTranslator("en").t,
      entities: [{ entity_id: "sensor.a" }],
    });
    await flush(el);
    expect(lines(el)[0]).toContain("Unavailable");
  });

  it("asks once for a duplicated id", async () => {
    const callWS = vi.fn(async (m: { entities: { entity_id: string }[] }) => answer(m.entities));
    const el = await mount<Live>("ls-admin-live-value", {
      hass: makeHass([state("sensor.a")], callWS),
      entities: [{ entity_id: "sensor.a" }, { entity_id: "sensor.a" }],
    });
    await flush(el);
    expect((callWS.mock.calls[0]![0] as { entities: unknown[] }).entities).toEqual([{ entity_id: "sensor.a" }]);
  });

  it("shows unavailable when the call fails, without retrying", async () => {
    const callWS = vi.fn(async () => {
      throw new Error("boom");
    });
    const el = await mount<Live>("ls-admin-live-value", {
      hass: makeHass([state("sensor.a")], callWS),
      t: createTranslator("en").t,
      entities: [{ entity_id: "sensor.a" }],
    });
    await flush(el);
    vi.advanceTimersByTime(10_000);
    await flush(el);
    expect(callWS).toHaveBeenCalledTimes(1);
    expect(lines(el)[0]).toContain("Unavailable");
  });

  it("keeps logical CSS only", () => {
    const css = LsAdminLiveValue.styles
      .flat()
      .map((s) => (s as { cssText: string }).cssText)
      .join("\n");
    expect(physicalDeclarations(css)).toEqual([]);
  });
});
