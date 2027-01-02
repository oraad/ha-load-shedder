import { afterEach, describe, expect, it, vi } from "vitest";
import { en, listen, mount } from "../../components/helpers.test-util";
import { createTranslator } from "../../i18n";
import type { HomeAssistant } from "../../types/hass";
import type { InferSourceAnswer, Item } from "../ws";
import { ctx, siteConfig } from "./config.test-util";
import type { EditorEnv } from "./fields/types";
import "./ls-admin-source-sensors";
import { sourceSensors } from "./summaries";
import { buildChanges, startDraft } from "./working-copy";

type El = HTMLElement & { updateComplete: Promise<boolean>; env: EditorEnv };
type Msg = { type: string } & Record<string, unknown>;

const GRID: Item = {
  kind: "grid",
  name: "Grid",
  evidence: [{ entity_id: "sensor.grid_status", role: "status" }],
  flow: { entity_id: "sensor.grid_w", role: "flow", threshold: 50, sign: 1, max_age_s: 120 },
  voltage: { voltage_entity: "sensor.v", nominal_v: 230, min_v: 195.5, pf_estimate: 0.85 },
};

function answer(over: Partial<InferSourceAnswer> = {}): InferSourceAnswer {
  return {
    data: GRID,
    roles: [],
    unmatched_states: [],
    notes: [],
    warnings: [],
    asks: [],
    shared_candidate: null,
    position: null,
    items: [],
    ...over,
  };
}

const NAMES: Record<string, string> = {
  "sensor.grid_status": "Grid status",
  "sensor.grid_w": "Grid power",
  "sensor.v": "Grid voltage",
};
const READINGS: Record<string, string> = {
  "sensor.grid_status": "Off",
  "sensor.grid_w": "1.4 kW",
  "sensor.v": "236 V",
};

function setup(handler: (msg: Msg) => unknown, item: Item = GRID, usedBy: Record<string, string> = {}) {
  const callWS = vi.fn(async (msg: Msg) => handler(msg));
  const draft = startDraft(siteConfig());
  draft.working.sources["grid"] = item;
  const env: EditorEnv = {
    ctx: ctx(),
    draft,
    item,
    id: "grid",
    hass: {
      states: Object.fromEntries(
        ["sensor.grid_status", "sensor.grid_w", "sensor.v", "sensor.new", "sensor.x", "sensor.y"].map((id) => [
          id,
          { entity_id: id, state: "1", attributes: { friendly_name: NAMES[id] ?? id } },
        ])
      ),
      callWS: async (msg: Msg) =>
        msg.type.endsWith("live_values")
          ? {
              values: (msg["entities"] as { entity_id: string }[]).map(({ entity_id }) => ({
                entity_id,
                text: READINGS[entity_id] ?? "",
                state: "",
              })),
            }
          : callWS(msg),
    } as unknown as HomeAssistant,
    t: en.t,
    lang: "en",
    usedBy,
    entryId: "entry1",
  };
  return { callWS, env };
}

const mountIt = (env: EditorEnv): Promise<El> => mount<El>("ls-admin-source-sensors", { env });
const flush = async (el: El): Promise<void> => {
  await new Promise((resolve) => setTimeout(resolve, 0));
  await el.updateComplete;
};
const picker = (el: El) =>
  el.shadowRoot!.querySelector<
    HTMLElement & {
      value: unknown;
      filter: unknown;
      usedBy: unknown;
      multiple: boolean;
      valueText: Record<string, string>;
    }
  >("ls-admin-entity-picker")!;
async function choose(el: El, ids: string[]): Promise<void> {
  picker(el).dispatchEvent(new CustomEvent("ls-field-change", { detail: { value: ids }, bubbles: true }));
  await el.updateComplete;
}
const button = (el: El, action: string): HTMLButtonElement | null =>
  el.shadowRoot!.querySelector<HTMLButtonElement>(`button[data-action=${action}]`);
async function workOut(el: El): Promise<void> {
  button(el, "work-out")!.click();
  await flush(el);
}

afterEach(() => void (document.body.innerHTML = ""));

describe("ls-admin-source-sensors", () => {
  it("a chip shows the friendly name and value", async () => {
    const { env } = setup(() => answer());
    const el = await mountIt(env);
    await flush(el);
    expect(picker(el).valueText).toEqual({
      "sensor.grid_status": "Off",
      "sensor.grid_w": "1.4 kW",
      "sensor.v": "236 V",
    });
    const chips = [...picker(el).shadowRoot!.querySelectorAll(".ls-chip")].map((c) => c.firstElementChild!.textContent);
    expect(chips).toEqual(["Grid status · Off", "Grid power · 1.4 kW", "Grid voltage · 236 V"]);
  });

  it("asks for the reading with the direction of each sensor", async () => {
    const item = { ...GRID, flow: { ...(GRID["flow"] as Item), sign: -1 } };
    const { env } = setup(() => answer(), item);
    const el = await mountIt(env);
    const live = el.shadowRoot!.querySelector("ls-admin-live-value") as unknown as { entities: unknown[] };
    expect(live.entities).toEqual([
      { entity_id: "sensor.grid_status" },
      { entity_id: "sensor.grid_w", sign: -1 },
      { entity_id: "sensor.v" },
    ]);
  });

  it("the value list is gone", async () => {
    const { env } = setup(() => answer());
    const el = await mountIt(env);
    await flush(el);
    const live = el.shadowRoot!.querySelector("ls-admin-live-value")!;
    expect(live.hasAttribute("silent")).toBe(true);
    expect(live.shadowRoot!.querySelector("ul")).toBeNull();
    expect(live.shadowRoot!.textContent!.trim()).toBe("");
  });

  it("an unavailable reading shows a warning in the chip", async () => {
    const { env } = setup(() => answer());
    const el = await mountIt(env);
    (el as unknown as { live: unknown }).live = { values: {}, failed: { "sensor.v": true } };
    await el.updateComplete;
    expect(picker(el).valueText["sensor.v"]).toBe("⚠ Unavailable");
  });

  it("shows the picker with the source's sensors, the used-by map and the sensor domains", async () => {
    const { env } = setup(() => answer(), GRID, { "sensor.other": "Generator" });
    const el = await mountIt(env);
    const p = picker(el);
    expect(p.multiple).toBe(true);
    expect(p.value).toEqual(["sensor.grid_status", "sensor.grid_w", "sensor.v"]);
    expect(p.filter).toEqual({ domains: ["sensor", "binary_sensor", "select"] });
    expect(p.usedBy).toEqual({ "sensor.other": "Generator" });
    expect(button(el, "work-out")).toBeNull();
  });

  it("a solar source only offers sensor entities", async () => {
    const { env } = setup(() => answer(), { kind: "solar", name: "Solar", solar_entities: ["sensor.pv"] });
    const el = await mountIt(env);
    expect(picker(el).filter).toEqual({ domains: ["sensor"] });
  });

  it("changing the list shows that roles are stale, offers the button and stages nothing", async () => {
    const { env, callWS } = setup(() => answer());
    const el = await mountIt(env);
    const heard = listen("ls-piece-update");
    await choose(el, ["sensor.grid_status", "sensor.new"]);
    expect(el.shadowRoot!.textContent).toContain("Sensors changed — work out roles again");
    expect(button(el, "work-out")!.textContent).toContain("Work out roles");
    expect(heard.seen).toEqual([]);
    expect(callWS).not.toHaveBeenCalled();
    heard.stop();
  });

  it("choosing the original list again clears the stale note", async () => {
    const { env } = setup(() => answer());
    const el = await mountIt(env);
    await choose(el, ["sensor.new"]);
    await choose(el, ["sensor.grid_status", "sensor.grid_w", "sensor.v"]);
    expect(button(el, "work-out")).toBeNull();
    expect(el.shadowRoot!.textContent).not.toContain("work out roles again");
  });

  it("works out the roles with the current item, the source id and the group, and stages the changes whole", async () => {
    const evidence = [
      { entity_id: "sensor.grid_status", role: "status" },
      { entity_id: "sensor.new", role: "line_live", threshold: 115, max_age_s: 120 },
    ];
    const { voltage: _voltage, ...plain } = GRID;
    const { env, callWS } = setup((msg) => {
      expect(msg.type).toBe("load_shedder/admin/config/infer_source");
      return answer({
        data: { ...plain, evidence },
        roles: [{ entity_id: "sensor.new", role: "line_live", sign: 1, text: "230 V" }],
      });
    }, plain);
    const el = await mountIt(env);
    await choose(el, ["sensor.grid_status", "sensor.grid_w", "sensor.new"]);
    const heard = listen("ls-piece-update");
    await workOut(el);
    const sent = callWS.mock.calls[0]![0];
    expect(sent).toMatchObject({
      entry_id: "entry1",
      kind: "grid",
      name: "Grid",
      source_id: "grid",
      entity_ids: ["sensor.grid_status", "sensor.grid_w", "sensor.new"],
      current: env.item,
      group: env.draft.working.input_groups["g1"],
    });
    expect(heard.seen.map((e) => e.detail)).toEqual([{ key: "evidence", value: evidence }]);
    expect(el.shadowRoot!.querySelector("ls-admin-roles")).toBeNull();
    heard.stop();
  });

  it("stages a blank for a key the answer lacks, and nothing for a key that did not change", async () => {
    const { env } = setup(() => answer({ data: { kind: "grid", name: "Grid", flow: GRID["flow"] } }));
    const el = await mountIt(env);
    await choose(el, ["sensor.grid_w"]);
    const heard = listen("ls-piece-update");
    await workOut(el);
    expect(heard.seen.map((e) => e.detail)).toEqual([
      { key: "evidence", value: null },
      { key: "voltage", value: null },
    ]);
    heard.stop();
  });

  it("sends no group when the source is in none", async () => {
    const { env, callWS } = setup(() => answer());
    env.draft.working.input_groups = {};
    const el = await mountIt(env);
    await choose(el, ["sensor.x"]);
    await workOut(el);
    expect(callWS.mock.calls[0]![0]).not.toHaveProperty("group");
  });

  it("an error answer shows the error and the sensor and stages nothing", async () => {
    const { env } = setup(() => ({ errors: { sensors: "sensor_unusable" }, sensor: "sensor.bad" }));
    const el = await mountIt(env);
    await choose(el, ["sensor.bad"]);
    const heard = listen("ls-piece-update");
    await workOut(el);
    const text = el.shadowRoot!.textContent!;
    expect(text).toContain("This sensor cannot be used here");
    expect(text).toContain("sensor.bad");
    expect(el.shadowRoot!.querySelector("[role=alert] bdi")!.textContent).toBe("sensor.bad");
    expect(heard.seen).toEqual([]);
    heard.stop();
  });

  it("a failed call says so and stages nothing", async () => {
    const { env } = setup(() => {
      throw new Error("boom");
    });
    const el = await mountIt(env);
    await choose(el, ["sensor.x"]);
    const heard = listen("ls-piece-update");
    await workOut(el);
    expect(el.shadowRoot!.querySelector("[role=alert]")).not.toBeNull();
    expect(heard.seen).toEqual([]);
    heard.stop();
  });

  it("unmatched states open a state map, and its answers re-ask with state_map", async () => {
    const evidence = [{ entity_id: "sensor.grid_status", role: "status", state_map: { Weird: "connected" } }];
    const { env, callWS } = setup((msg) =>
      "state_map" in msg
        ? answer({ data: { ...GRID, evidence } })
        : answer({ unmatched_states: ["Weird"], asks: ["state_map"] })
    );
    const el = await mountIt(env);
    await choose(el, ["sensor.grid_status"]);
    const heard = listen("ls-piece-update");
    await workOut(el);
    expect(heard.seen).toEqual([]);
    const map = el.shadowRoot!.querySelector<
      HTMLElement & { states: string[]; choices: { value: string; label: string }[] }
    >("ls-admin-state-map")!;
    expect(map.states).toEqual(["Weird"]);
    expect(map.choices[0]).toEqual({ value: "connected", label: "Connected" });
    map.dispatchEvent(
      new CustomEvent("ls-piece-update", { detail: { key: "state_map", value: { Weird: "connected" } }, bubbles: true })
    );
    await flush(el);
    expect(callWS).toHaveBeenCalledTimes(2);
    expect(callWS.mock.calls[1]![0]).toMatchObject({ state_map: { Weird: "connected" }, source_id: "grid" });
    expect(heard.seen.map((e) => e.detail)).toEqual([{ key: "evidence", value: evidence }]);
    expect(el.shadowRoot!.querySelector("ls-admin-state-map")).toBeNull();
    heard.stop();
  });

  it("the state map is a table named after the sensor", async () => {
    const { env } = setup(() => answer({ unmatched_states: ["Weird"], asks: ["state_map"] }));
    const el = await mountIt(env);
    await choose(el, ["sensor.grid_status"]);
    await workOut(el);
    const map = el.shadowRoot!.querySelector("ls-admin-state-map") as HTMLElement & {
      sensorName: string;
      updateComplete: Promise<boolean>;
    };
    expect(map.sensorName).toBe("Grid status");
    await map.updateComplete;
    expect(map.shadowRoot!.querySelector("table caption")!.textContent).toContain("Grid status");
  });

  it("the roles block shows only while it asks something", async () => {
    const roles = [{ entity_id: "sensor.grid_w", role: "flow", sign: 1 as const, text: "1 W" }];
    const none = setup(() => answer({ roles: [{ entity_id: "sensor.new", role: "line_live", sign: 1, text: "1 V" }] }));
    const quiet = await mountIt(none.env);
    await choose(quiet, ["sensor.new"]);
    await workOut(quiet);
    expect(quiet.shadowRoot!.querySelector("ls-admin-roles")).toBeNull();
    const asks = setup(() => answer({ roles }));
    const loud = await mountIt(asks.env);
    await choose(loud, ["sensor.grid_w"]);
    await workOut(loud);
    expect(loud.shadowRoot!.querySelector("ls-admin-roles")).not.toBeNull();
  });

  describe("reversing a direction", () => {
    const roleOf = (id: string, role: string, sign: 1 | -1) => ({ entity_id: id, role, sign, text: "1 W" });

    async function reverseSetup(item: Item, roles: ReturnType<typeof roleOf>[]) {
      const { env, callWS } = setup(() => answer({ roles }), item);
      env.draft.stored.sources["grid"] = item;
      const el = await mountIt(env);
      await choose(el, [...sourceSensors(item).map((s) => s.entity_id), "sensor.extra"]);
      await workOut(el);
      callWS.mockClear();
      const staged: Item[] = [];
      el.addEventListener("ls-piece-update", (e) => {
        const { key, value } = (e as CustomEvent<{ key: string; value: Item }>).detail;
        staged.push({ key, value });
        env.draft.working.sources["grid"] = { ...env.draft.working.sources["grid"]!, [key]: value };
        el.env = { ...env, item: env.draft.working.sources["grid"]! };
      });
      const reverse = async (id: string, sign: 1 | -1): Promise<void> => {
        el.shadowRoot!.querySelector("ls-admin-roles")!.dispatchEvent(
          new CustomEvent("ls-reverse", { detail: { entity_id: id, sign }, bubbles: true })
        );
        await el.updateComplete;
      };
      return { env, el, callWS, staged, reverse };
    }
    const plainFlow: Item = { ...GRID, flow: { entity_id: "sensor.grid_w", role: "flow", threshold: 50 } };

    it("stages flow.sign -1 for a stored flow without a sign, and a round trip sends nothing", async () => {
      const { env, callWS, staged, reverse } = await reverseSetup(plainFlow, [roleOf("sensor.grid_w", "flow", 1)]);
      await reverse("sensor.grid_w", -1);
      expect(staged).toEqual([{ key: "flow", value: { ...(plainFlow["flow"] as Item), sign: -1 } }]);
      await reverse("sensor.grid_w", 1);
      expect(staged[1]).toEqual({ key: "flow", value: plainFlow["flow"] });
      const refs = [{ key: "flow" }];
      expect(
        buildChanges(
          env.draft,
          () => refs,
          (id) => id
        )
      ).toEqual({ items: [] });
      expect(callWS).not.toHaveBeenCalled();
    });

    it("writes sign 1 explicitly when the stored flow had sign -1", async () => {
      const stored: Item = { ...GRID, flow: { entity_id: "sensor.grid_w", role: "flow", sign: -1 } };
      const { staged, reverse, callWS } = await reverseSetup(stored, [roleOf("sensor.grid_w", "flow", -1)]);
      await reverse("sensor.grid_w", 1);
      expect(staged).toEqual([{ key: "flow", value: { entity_id: "sensor.grid_w", role: "flow", sign: 1 } }]);
      expect(callWS).not.toHaveBeenCalled();
    });

    it("does the same for the battery power sign", async () => {
      const battery: Item = {
        kind: "battery",
        name: "Battery",
        battery: { soc_entity: "sensor.soc", power_entity: "sensor.bp" },
      };
      const { staged, reverse, callWS } = await reverseSetup(battery, [roleOf("sensor.bp", "battery_power", 1)]);
      await reverse("sensor.bp", -1);
      await reverse("sensor.bp", 1);
      expect(staged).toEqual([
        { key: "battery", value: { soc_entity: "sensor.soc", power_entity: "sensor.bp", power_sign: -1 } },
        { key: "battery", value: { soc_entity: "sensor.soc", power_entity: "sensor.bp" } },
      ]);
      expect(callWS).not.toHaveBeenCalled();
    });

    it("shows the toggle as pressed after reversing", async () => {
      const { el, reverse } = await reverseSetup(plainFlow, [roleOf("sensor.grid_w", "flow", 1)]);
      await reverse("sensor.grid_w", -1);
      await el.updateComplete;
      const roles = el.shadowRoot!.querySelector<HTMLElement & { updateComplete: Promise<boolean> }>("ls-admin-roles")!;
      await roles.updateComplete;
      expect(roles.shadowRoot!.querySelector("button")!.getAttribute("aria-pressed")).toBe("true");
    });
  });

  it("drops the answer of a request that the list changed under", async () => {
    let release: (value: unknown) => void = () => undefined;
    const { env, callWS } = setup(() => new Promise((resolve) => (release = resolve)));
    const el = await mountIt(env);
    await choose(el, ["sensor.a"]);
    const heard = listen("ls-piece-update");
    button(el, "work-out")!.click();
    await el.updateComplete;
    await choose(el, ["sensor.a", "sensor.b"]);
    release(answer({ data: { ...GRID, evidence: [{ entity_id: "sensor.a", role: "status" }] } }));
    await flush(el);
    expect(callWS).toHaveBeenCalledTimes(1);
    expect(heard.seen).toEqual([]);
    expect(button(el, "work-out")).not.toBeNull();
    expect(el.shadowRoot!.querySelector("ls-admin-roles")).toBeNull();
    heard.stop();
  });

  it("keeps the roles list when staging reorders the item's sensors", async () => {
    const evidence = [
      { entity_id: "sensor.grid_status", role: "status" },
      { entity_id: "sensor.new", role: "line_live", threshold: 115 },
    ];
    const { env } = setup(() =>
      answer({
        data: { ...GRID, evidence },
        roles: [{ entity_id: "sensor.new", role: "line_live", sign: 1, text: "230 V" }],
      })
    );
    const el = await mountIt(env);
    el.addEventListener("ls-piece-update", (e) => {
      const { key, value } = (e as CustomEvent<{ key: string; value: unknown }>).detail;
      env.draft.working.sources["grid"] = { ...env.draft.working.sources["grid"]!, [key]: value };
      el.env = { ...env, item: env.draft.working.sources["grid"]! };
    });
    await choose(el, ["sensor.grid_status", "sensor.grid_w", "sensor.new", "sensor.v"]);
    await workOut(el);
    expect(sourceSensors(el.env.item).map((s) => s.entity_id)[1]).toBe("sensor.new");
    expect(button(el, "work-out")).toBeNull();
    expect([...(picker(el).value as string[])].sort()).toEqual(
      ["sensor.grid_status", "sensor.grid_w", "sensor.new", "sensor.v"].sort()
    );
  });

  it("shows the notes and warnings of the answer in words", async () => {
    const { env } = setup(() => answer({ notes: ["cannot_tell_apart", "unheard_of"], warnings: ["slow_sensor"] }));
    const el = await mountIt(env);
    await choose(el, ["sensor.x"]);
    await workOut(el);
    const notes = [...el.shadowRoot!.querySelectorAll("[role=note]")].map((n) => n.textContent!.trim());
    expect(notes).toHaveLength(2);
    expect(notes[0]).toContain("cannot tell");
    expect(notes[1]).toContain("updates slowly");
  });

  it("drops its own state when the draft is reset", async () => {
    const { env } = setup(() => answer());
    const el = await mountIt(env);
    await choose(el, ["sensor.x"]);
    el.env = { ...env, resetKey: 1 };
    await el.updateComplete;
    expect(button(el, "work-out")).toBeNull();
    expect(picker(el).value).toEqual(["sensor.grid_status", "sensor.grid_w", "sensor.v"]);
  });

  it("a reset while a request is pending clears busy, so Work out roles is enabled", async () => {
    const { env } = setup(() => new Promise(() => undefined));
    const el = await mountIt(env);
    await choose(el, ["sensor.x"]);
    button(el, "work-out")!.click();
    await el.updateComplete;
    expect(button(el, "work-out")!.disabled).toBe(true);
    el.env = { ...env, resetKey: 1 };
    await el.updateComplete;
    expect((el as unknown as { busy: boolean }).busy).toBe(false);
    await choose(el, ["sensor.y"]);
    expect(button(el, "work-out")!.disabled).toBe(false);
  });

  it("renders in Arabic", async () => {
    const { env } = setup(() => answer());
    const el = await mountIt({ ...env, t: createTranslator("ar").t, lang: "ar" });
    await choose(el, ["sensor.x"]);
    expect(el.shadowRoot!.textContent).toContain("تغيّرت المستشعرات");
  });
});
