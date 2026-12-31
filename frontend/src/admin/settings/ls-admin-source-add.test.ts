import { afterEach, describe, expect, it, vi } from "vitest";
import { en, listen, mount } from "../../components/helpers.test-util";
import type { HomeAssistant } from "../../types/hass";
import type { InferSourceAnswer, SourceSuggestion } from "../ws";
import { ctx, siteConfig } from "./config.test-util";
import "./ls-admin-source-add";
import { startDraft } from "./working-copy";

type El = HTMLElement & { updateComplete: Promise<boolean> };
type Msg = { type: string } & Record<string, unknown>;

const suggestion = (over: Partial<SourceSuggestion> = {}): SourceSuggestion => ({
  name: "Generator",
  entity_ids: ["sensor.gen_power"],
  signs: { "sensor.gen_power": 1 },
  shared_with: {},
  capacity_kwh: null,
  ...over,
});

function answer(over: Partial<InferSourceAnswer> = {}): InferSourceAnswer {
  return {
    data: { kind: "generator", name: "Generator", flow: { entity_id: "sensor.gen_power", role: "flow" } },
    roles: [{ entity_id: "sensor.gen_power", role: "flow", sign: 1, text: "820 W" }],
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

function setup(handler: (msg: Msg) => unknown, over: Record<string, unknown> = {}) {
  const callWS = vi.fn(async (msg: Msg) => handler(msg));
  const hass = { states: {}, callWS } as unknown as HomeAssistant;
  return {
    callWS,
    props: { hass, entryId: "e1", draft: startDraft(siteConfig()), ctx: ctx(), t: en.t, lang: "en", ...over },
  };
}
const router =
  (infer: (msg: Msg) => unknown, suggest: () => unknown = () => suggestion()) =>
  (msg: Msg) =>
    msg.type.endsWith("suggest_source") ? suggest() : msg.type.endsWith("infer_source") ? infer(msg) : { values: [] };

const flush = async (el: El): Promise<void> => {
  await new Promise((resolve) => setTimeout(resolve, 0));
  await el.updateComplete;
  await new Promise((resolve) => setTimeout(resolve, 0));
  await el.updateComplete;
};
const root = (el: El): ShadowRoot => el.shadowRoot!;
const kind = (el: El, value: string): HTMLInputElement =>
  root(el).querySelector<HTMLInputElement>(`input[name=kind][value=${value}]`)!;
async function choose(el: El, value: string): Promise<void> {
  kind(el, value).click();
  await flush(el);
}
const picker = (el: El, label?: string) =>
  [
    ...root(el).querySelectorAll<HTMLElement & { value: unknown; filter: unknown; label: string }>(
      "ls-admin-entity-picker"
    ),
  ].find((p) => label === undefined || p.label === label)!;
const addButton = (el: El): HTMLButtonElement =>
  root(el).querySelector<HTMLButtonElement>("button[data-action=add-to-changes]")!;
const inferCalls = (callWS: ReturnType<typeof vi.fn>): Msg[] =>
  callWS.mock.calls.map((c) => c[0] as Msg).filter((m) => m.type.endsWith("infer_source"));
async function pick(el: El, p: HTMLElement, value: unknown): Promise<void> {
  p.dispatchEvent(new CustomEvent("ls-field-change", { detail: { value }, bubbles: true }));
  await flush(el);
}

afterEach(() => void (document.body.innerHTML = ""));

describe("ls-admin-source-add", () => {
  it("lists the kinds and hides Battery when the site has one", async () => {
    const { props } = setup(router(() => answer()));
    const el = await mount<El>("ls-admin-source-add", props);
    expect([...root(el).querySelectorAll<HTMLInputElement>("input[name=kind]")].map((i) => i.value)).toEqual([
      "grid",
      "generator",
      "solar",
    ]);
    const { props: none } = setup(
      router(() => answer()),
      { ctx: ctx({ has_battery: false }) }
    );
    document.body.innerHTML = "";
    const again = await mount<El>("ls-admin-source-add", none);
    expect(kind(again, "battery")).not.toBeNull();
  });

  it("choosing Generator asks for a suggestion, fills name and sensors, and works out roles once", async () => {
    const { props, callWS } = setup(router(() => answer()));
    const el = await mount<El>("ls-admin-source-add", props);
    await choose(el, "generator");
    const types = callWS.mock.calls.map((c) => (c[0] as Msg).type);
    expect(types.filter((t) => t.endsWith("suggest_source"))).toHaveLength(1);
    expect(callWS.mock.calls.map((c) => c[0] as Msg).find((m) => m.type.endsWith("suggest_source"))).toMatchObject({
      kind: "generator",
      entry_id: "e1",
    });
    const calls = inferCalls(callWS);
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({
      kind: "generator",
      name: "Generator",
      entity_ids: ["sensor.gen_power"],
      signs: { "sensor.gen_power": 1 },
    });
    expect(String(calls[0]!["source_id"])).toHaveLength(26);
    expect(calls[0]).not.toHaveProperty("group_id");
    expect(picker(el, "Sensors").value).toEqual(["sensor.gen_power"]);
    const roles = root(el).querySelector<HTMLElement & { roles: { text: string }[] }>("ls-admin-roles")!;
    expect(roles.roles.map((r) => r.text)).toEqual(["820 W"]);
  });

  it("shows what the server could not suggest", async () => {
    const { props, callWS } = setup(
      router(
        () => answer(),
        () => ({ errors: { sensors: "sensor_unusable" }, sensor: "sensor.text" })
      )
    );
    const el = await mount<El>("ls-admin-source-add", props);
    await choose(el, "grid");
    expect(inferCalls(callWS)).toHaveLength(0);
    expect(root(el).textContent).toContain("sensor.text");
    expect(addButton(el).disabled).toBe(true);
  });

  it("an answer that asks for the output blocks Add to changes until the output is picked", async () => {
    const { props, callWS } = setup(
      router((msg) =>
        msg["output_entity"] === undefined
          ? answer({ asks: ["output_entity"] })
          : answer({ data: { kind: "generator", name: "Generator", generator: { output_entity: "switch.gen" } } })
      )
    );
    const el = await mount<El>("ls-admin-source-add", props);
    await choose(el, "generator");
    expect(addButton(el).disabled).toBe(true);
    const output = picker(el, "Start output");
    expect(output.filter).toEqual({ domains: ["switch", "input_boolean", "button", "input_button", "script"] });
    await pick(el, output, "switch.gen");
    const last = inferCalls(callWS).at(-1)!;
    expect(last).toMatchObject({ output_entity: "switch.gen", can_start: true });
    expect(addButton(el).disabled).toBe(false);
  });

  it("the may-start toggle goes with the next request", async () => {
    const { props, callWS } = setup(router(() => answer({ asks: ["output_entity"] })));
    const el = await mount<El>("ls-admin-source-add", props);
    await choose(el, "generator");
    const toggle = root(el).querySelector<HTMLElement>("ls-admin-field[data-field=may_start]")!;
    toggle.dispatchEvent(new CustomEvent("ls-field-change", { detail: { value: true }, bubbles: true }));
    await flush(el);
    expect(inferCalls(callWS).at(-1)).toMatchObject({ household_may_start: true });
  });

  it("a shared candidate asks the question; Does not share re-asks with none", async () => {
    const { props, callWS } = setup(
      router((msg) =>
        msg["shared_with"] === undefined
          ? answer({ asks: ["shared_with"], shared_candidate: { id: "grid", name: "Mains" } })
          : answer()
      )
    );
    const el = await mount<El>("ls-admin-source-add", props);
    await choose(el, "generator");
    expect(root(el).textContent).toContain("Shares an input with Mains");
    expect(addButton(el).disabled).toBe(true);
    root(el).querySelector<HTMLInputElement>("input[name=shared][value=none]")!.click();
    await flush(el);
    const last = inferCalls(callWS).at(-1)!;
    expect(last).toMatchObject({ shared_with: "none" });
    expect(addButton(el).disabled).toBe(false);
  });

  it("sharing sends the candidate id and one group id for the panel's whole life", async () => {
    const { props, callWS } = setup(
      router((msg) =>
        msg["shared_with"] === undefined
          ? answer({ asks: ["shared_with"], shared_candidate: { id: "grid", name: "Mains" } })
          : msg["input_entity"] === undefined
            ? answer({ asks: ["input_entity"], shared_candidate: { id: "grid", name: "Mains" } })
            : answer({ shared_candidate: { id: "grid", name: "Mains" } })
      )
    );
    const el = await mount<El>("ls-admin-source-add", props);
    await choose(el, "generator");
    root(el).querySelector<HTMLInputElement>("input[name=shared][value=grid]")!.click();
    await flush(el);
    const input = picker(el, "Sensor that shows the shared input is live");
    expect(input.filter).toEqual({ domains: ["sensor", "binary_sensor"] });
    await pick(el, input, "binary_sensor.input");
    const calls = inferCalls(callWS);
    expect(calls.at(-1)).toMatchObject({ shared_with: "grid", input_entity: "binary_sensor.input" });
    const groupId = String(calls.at(-1)!["group_id"]);
    expect(groupId).toHaveLength(26);
    expect(calls.at(-2)!["group_id"]).toBe(groupId);
    expect(groupId).not.toBe(calls.at(-1)!["source_id"]);
  });

  it("a position question shows a state map of the members and sends the map", async () => {
    const { props, callWS } = setup(
      router((msg) =>
        answer({
          asks: msg["position_map"] === undefined ? ["position_map"] : [],
          shared_candidate: { id: "grid", name: "Mains" },
          position: {
            entity_id: "select.ac",
            states: ["grid", "gen"],
            map: { grid: "grid" },
            members: [
              { id: "grid", name: "Mains" },
              { id: "S1", name: "Generator" },
            ],
          },
        })
      )
    );
    const el = await mount<El>("ls-admin-source-add", props);
    await choose(el, "generator");
    const map = root(el).querySelector<HTMLElement & { choices: { value: string; label: string }[]; states: string[] }>(
      "ls-admin-state-map[key=position_map]"
    )!;
    expect(map.states).toEqual(["grid", "gen"]);
    expect(map.choices).toEqual([
      { value: "grid", label: "Mains" },
      { value: "S1", label: "Generator" },
    ]);
    expect(addButton(el).disabled).toBe(true);
    root(el).querySelector<HTMLButtonElement>("button[data-action=use-map]")!.click();
    await flush(el);
    expect(inferCalls(callWS).at(-1)).toMatchObject({ position_map: { grid: "grid" } });
    expect(addButton(el).disabled).toBe(false);
  });

  it("unmatched states open a state map with the status words and re-ask with the answers", async () => {
    const { props, callWS } = setup(
      router((msg) =>
        answer({
          unmatched_states: ["Mains OK"],
          asks: msg["state_map"] === undefined ? ["state_map"] : [],
        })
      )
    );
    const el = await mount<El>("ls-admin-source-add", props);
    await choose(el, "grid");
    const map = root(el).querySelector<HTMLElement & { choices: { value: string; label: string }[] }>(
      "ls-admin-state-map[key=state_map]"
    )!;
    expect(map.choices.map((c) => c.value)).toEqual(["connected", "running", "starting", "off"]);
    expect(map.choices[0]!.label).toBe("Connected");
    map.dispatchEvent(
      new CustomEvent("ls-piece-update", {
        detail: { key: "state_map", value: { "Mains OK": "connected" } },
        bubbles: true,
      })
    );
    await flush(el);
    expect(inferCalls(callWS).at(-1)).toMatchObject({ state_map: { "Mains OK": "connected" } });
  });

  it("reversing a direction re-asks with signs", async () => {
    const { props, callWS } = setup(router(() => answer()));
    const el = await mount<El>("ls-admin-source-add", props);
    await choose(el, "generator");
    const roles = root(el).querySelector("ls-admin-roles")!;
    roles.dispatchEvent(
      new CustomEvent("ls-reverse", { detail: { entity_id: "sensor.gen_power", sign: -1 }, bubbles: true })
    );
    await flush(el);
    expect(inferCalls(callWS).at(-1)).toMatchObject({ signs: { "sensor.gen_power": -1 } });
  });

  it("changing the sensors marks the roles stale and Work out roles asks again", async () => {
    const { props, callWS } = setup(router(() => answer()));
    const el = await mount<El>("ls-admin-source-add", props);
    await choose(el, "generator");
    await pick(el, picker(el, "Sensors"), ["sensor.gen_power", "sensor.gen_v"]);
    expect(inferCalls(callWS)).toHaveLength(1);
    expect(root(el).textContent).toContain("Sensors changed — work out roles again");
    expect(addButton(el).disabled).toBe(true);
    root(el).querySelector<HTMLButtonElement>("button[data-action=work-out]")!.click();
    await flush(el);
    expect(inferCalls(callWS).at(-1)).toMatchObject({ entity_ids: ["sensor.gen_power", "sensor.gen_v"] });
    expect(addButton(el).disabled).toBe(false);
  });

  it("a late answer for an earlier choice is not shown or applied", async () => {
    let release: (value: unknown) => void = () => undefined;
    const slow = new Promise((resolve) => (release = resolve));
    let n = 0;
    const { props, callWS } = setup((msg) => {
      if (msg.type.endsWith("suggest_source")) return suggestion();
      n += 1;
      return n === 1 ? slow : answer({ data: { kind: "solar", name: "Fast" }, roles: [] });
    });
    const el = await mount<El>("ls-admin-source-add", props);
    kind(el, "generator").click();
    await flush(el);
    kind(el, "solar").click();
    await flush(el);
    release(
      answer({
        data: { kind: "generator", name: "Late" },
        roles: [{ entity_id: "sensor.late", role: "flow", sign: 1, text: "1 W" }],
      })
    );
    await flush(el);
    expect(inferCalls(callWS)).toHaveLength(2);
    expect(root(el).textContent).not.toContain("sensor.late");
    const staged = listen("ls-source-staged");
    addButton(el).click();
    expect((staged.seen[0] as CustomEvent).detail.answer.data.kind).toBe("solar");
    staged.stop();
  });

  it("a late answer after a sensor change is dropped", async () => {
    let release: (value: unknown) => void = () => undefined;
    const slow = new Promise((resolve) => (release = resolve));
    let n = 0;
    const { props } = setup((msg) => {
      if (msg.type.endsWith("suggest_source")) return suggestion();
      n += 1;
      return n === 1 ? answer() : slow;
    });
    const el = await mount<El>("ls-admin-source-add", props);
    await choose(el, "generator");
    await pick(el, picker(el, "Sensors"), ["sensor.other"]);
    root(el).querySelector<HTMLButtonElement>("button[data-action=work-out]")!.click();
    await flush(el);
    await pick(el, picker(el, "Sensors"), ["sensor.third"]);
    release(answer({ asks: [], roles: [{ entity_id: "sensor.other", role: "flow", sign: 1, text: "9 W" }] }));
    await flush(el);
    expect(root(el).textContent).not.toContain("9 W");
    expect(addButton(el).disabled).toBe(true);
  });

  it("Add to changes emits the id and the last answer; Cancel emits ls-cancel", async () => {
    const last = answer({ asks: [] });
    const { props, callWS } = setup(router(() => last));
    const el = await mount<El>("ls-admin-source-add", props);
    await choose(el, "generator");
    const staged = listen("ls-source-staged");
    const cancelled = listen("ls-cancel");
    expect(addButton(el).disabled).toBe(false);
    addButton(el).click();
    const detail = (staged.seen[0] as CustomEvent).detail as { id: string; answer: InferSourceAnswer };
    expect(detail.id).toBe(String(inferCalls(callWS)[0]!["source_id"]));
    expect(detail.answer).toEqual(last);
    root(el).querySelector<HTMLButtonElement>("button[data-action=cancel]")!.click();
    expect(cancelled.seen).toHaveLength(1);
    staged.stop();
    cancelled.stop();
  });

  it("the name typed by the admin goes into the staged data", async () => {
    const { props } = setup(router(() => answer()));
    const el = await mount<El>("ls-admin-source-add", props);
    await choose(el, "generator");
    const name = root(el).querySelector<HTMLElement>("ls-admin-field[data-field=name]")!;
    name.dispatchEvent(new CustomEvent("ls-field-change", { detail: { value: "Backup" }, bubbles: true }));
    await flush(el);
    const staged = listen("ls-source-staged");
    addButton(el).click();
    expect((staged.seen[0] as CustomEvent).detail.answer.data.name).toBe("Backup");
    staged.stop();
  });
});
