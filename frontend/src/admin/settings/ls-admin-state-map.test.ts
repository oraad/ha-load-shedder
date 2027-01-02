import { afterEach, describe, expect, it, vi } from "vitest";
import { listen, mount } from "../../components/helpers.test-util";
import { createTranslator } from "../../i18n";
import { physicalDeclarations } from "../../lib/css-guard.test-util";
import { LsAdminStateMap } from "./ls-admin-state-map";

type El = LsAdminStateMap & { updateComplete: Promise<boolean> };
const t = createTranslator("en").t;
const CHOICES = [
  { value: "grid", label: "Grid" },
  { value: "gen", label: "Generator" },
];

function props(over: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    key: "position.state_map",
    label: "Position",
    states: ["on", "off"],
    value: {},
    choices: CHOICES,
    t,
    lang: "en",
    ...over,
  };
}
const selects = (el: El): HTMLSelectElement[] => [...el.shadowRoot!.querySelectorAll("select")];
async function pick(el: El, index: number, value: string): Promise<void> {
  const s = selects(el)[index]!;
  s.value = value;
  s.dispatchEvent(new Event("change", { bubbles: true }));
  await el.updateComplete;
}
afterEach(() => void (document.body.innerHTML = ""));

describe("ls-admin-state-map", () => {
  it("shows one select per state with a blank option", async () => {
    const el = await mount<El>("ls-admin-state-map", props({ value: { on: "grid" } }));
    expect(selects(el)).toHaveLength(2);
    expect(selects(el)[0]!.value).toBe("grid");
    expect(selects(el)[1]!.value).toBe("");
    const first = [...selects(el)[0]!.options].map((o) => o.textContent);
    expect(first).toEqual(["Not mapped", "Grid", "Generator"]);
  });

  it("lists mapped keys first, then the rest of the states", async () => {
    const el = await mount<El>(
      "ls-admin-state-map",
      props({ states: ["on", "off"], value: { zzz: "gen", off: "grid" } })
    );
    const labels = [...el.shadowRoot!.querySelectorAll("bdi")].map((b) => b.textContent);
    expect(labels).toEqual(["zzz", "off", "on"]);
  });

  it("emits the whole map and a blank choice drops the state", async () => {
    const el = await mount<El>("ls-admin-state-map", props({ value: { on: "grid" } }));
    const update = listen("ls-piece-update");
    await pick(el, 1, "gen");
    expect(update.seen[0]!.detail).toEqual({ key: "position.state_map", value: { on: "grid", off: "gen" } });
    el.value = { on: "grid", off: "gen" };
    await el.updateComplete;
    await pick(el, 0, "");
    expect(update.seen[1]!.detail).toEqual({ key: "position.state_map", value: { off: "gen" } });
    update.stop();
  });

  it("an empty map emits null", async () => {
    const el = await mount<El>("ls-admin-state-map", props({ value: { on: "grid" } }));
    const update = listen("ls-piece-update");
    await pick(el, 0, "");
    expect(update.seen[0]!.detail).toEqual({ key: "position.state_map", value: null });
    update.stop();
  });

  it("state map keeps an Arabic state as the key", async () => {
    const el = await mount<El>("ls-admin-state-map", props({ states: ["شبكة"], value: {}, lang: "ar" }));
    expect(el.shadowRoot!.querySelector("bdi")!.textContent).toBe("شبكة");
    const update = listen("ls-piece-update");
    await pick(el, 0, "grid");
    expect(update.seen[0]!.detail.value).toEqual({ شبكة: "grid" });
    update.stop();
  });

  it("uses no physical CSS properties", () => {
    const css = LsAdminStateMap.styles
      .flat()
      .map((s) => (s as { cssText: string }).cssText)
      .join("\n");
    expect(physicalDeclarations(css)).toEqual([]);
  });

  it("is a table named after the sensor when it has a sensor name", async () => {
    const el = await mount<El>(
      "ls-admin-state-map",
      props({ sensorName: "Grid status", states: ["on", "off", "Break"], value: { on: "grid" } })
    );
    const root = el.shadowRoot!;
    expect(root.querySelector("fieldset")).toBeNull();
    expect(root.querySelector("caption")!.textContent!.replace(/\s+/g, " ").trim()).toBe(
      "What each state of Grid status means"
    );
    expect(root.querySelector("caption strong")!.textContent).toBe("Grid status");
    const rows = [...root.querySelectorAll("tr")];
    expect(rows.map((r) => r.querySelector("th")!.textContent!.trim())).toEqual(["on", "off", "Break"]);
    expect(selects(el)[0]!.value).toBe("grid");
    expect(root.querySelector(".ls-help")!.textContent).toBe('States left "Not mapped" are treated as unknown.');
  });

  it("the table keeps emitting the whole map", async () => {
    const el = await mount<El>("ls-admin-state-map", props({ sensorName: "Grid status", value: { on: "grid" } }));
    const update = listen("ls-piece-update");
    await pick(el, 1, "gen");
    expect(update.seen[0]!.detail).toEqual({ key: "position.state_map", value: { on: "grid", off: "gen" } });
    update.stop();
  });
});

describe("ls-admin-state-map asks for every state", () => {
  const flush = async (el: El): Promise<void> => {
    for (let i = 0; i < 4; i++) {
      await Promise.resolve();
      await el.updateComplete;
    }
  };
  function hassOf(answer: (msg: Record<string, unknown>) => string[]) {
    const callWS = vi.fn(async (msg: Record<string, unknown>) => ({
      values: [{ entity_id: "sensor.a", text: "", numeric: false, states: answer(msg) }],
    }));
    return { hass: { callWS }, callWS };
  }

  it("lists every state from live_values", async () => {
    const { hass, callWS } = hassOf(() => ["On", "Off", "Break"]);
    const el = await mount<El>(
      "ls-admin-state-map",
      props({ states: [], hass, entityId: "sensor.a", sensorName: "Grid status", value: { On: "grid" } })
    );
    await flush(el);
    expect(callWS.mock.calls[0]![0]).toMatchObject({
      type: "load_shedder/admin/live_values",
      entities: [{ entity_id: "sensor.a", mapped: ["On"] }],
    });
    const labels = [...el.shadowRoot!.querySelectorAll("bdi")].map((b) => b.textContent);
    expect(labels).toEqual(["Grid status", "On", "Off", "Break"]);
    expect(selects(el).map((s) => s.value)).toEqual(["grid", "", ""]);
  });

  it("empty list keeps adding by hand", async () => {
    const { hass } = hassOf(() => []);
    const el = await mount<El>(
      "ls-admin-state-map",
      props({ states: [], hass, entityId: "sensor.a", value: { zzz: "gen" } })
    );
    await flush(el);
    expect(selects(el)).toHaveLength(1);
    const update = listen("ls-piece-update");
    await pick(el, 0, "grid");
    expect(update.seen[0]!.detail).toEqual({ key: "position.state_map", value: { zzz: "grid" } });
  });

  it("refetches when the sensor changes, not on every render", async () => {
    const { hass, callWS } = hassOf(() => ["On"]);
    const el = await mount<El>("ls-admin-state-map", props({ states: [], hass, entityId: "sensor.a", value: {} }));
    await flush(el);
    el.label = "again";
    await flush(el);
    expect(callWS).toHaveBeenCalledTimes(1);
    el.entityId = "sensor.b";
    await flush(el);
    expect(callWS).toHaveBeenCalledTimes(2);
    expect(callWS.mock.calls[1]![0]).toMatchObject({ entities: [{ entity_id: "sensor.b" }] });
  });
});
