import { afterEach, describe, expect, it, vi } from "vitest";
import { en, listen, mount } from "../../components/helpers.test-util";
import type { HomeAssistant } from "../../types/hass";
import type { InferSourceAnswer, SourceSuggestion } from "../ws";
import { ctx, siteConfig } from "./config.test-util";
import { LsAdminSourceAdd } from "./ls-admin-source-add";
import { physicalDeclarations } from "../../lib/css-guard.test-util";
import { addSource, formGroup, leaveGroup } from "./operations";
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
const kind = (el: El, value: string): HTMLButtonElement =>
  root(el).querySelector<HTMLButtonElement>(`[data-kind=${value}]`)!;
async function choose(el: El, value: string): Promise<void> {
  kind(el, value).click();
  await flush(el);
}
const workOut = (el: El): HTMLButtonElement | null =>
  el.shadowRoot!.querySelector<HTMLButtonElement>("button[data-action=work-out]");
const picker = (el: El, label?: string) =>
  [
    ...root(el).querySelectorAll<HTMLElement & { value: unknown; filter: unknown; label: string; help: string }>(
      "ls-admin-entity-picker"
    ),
  ].find((p) => label === undefined || p.label === label)!;
const addButton = (el: El): HTMLButtonElement =>
  root(el).querySelector<HTMLButtonElement>("[data-action=add-to-changes]")!;
const inferCalls = (callWS: ReturnType<typeof vi.fn>): Msg[] =>
  callWS.mock.calls.map((c) => c[0] as Msg).filter((m) => m.type.endsWith("infer_source"));
async function pick(el: El, p: HTMLElement, value: unknown): Promise<void> {
  p.dispatchEvent(new CustomEvent("ls-field-change", { detail: { value }, bubbles: true }));
  await flush(el);
}

afterEach(() => void (document.body.innerHTML = ""));

describe("ls-admin-source-add", () => {
  it("only the kind card shows before a choice", async () => {
    const { props } = setup(router(() => answer()));
    const el = await mount<El>("ls-admin-source-add", props);
    const cards = [...root(el).querySelectorAll<HTMLElement>("ls-card")];
    expect(cards.map((c) => c.dataset["card"])).toEqual(["kind"]);
    expect((cards[0] as unknown as { heading: string }).heading).toBe("What kind of power source?");
    expect(root(el).querySelector("ls-admin-field[data-field=name]")).toBeNull();
    expect(addButton(el).disabled).toBe(true);
  });

  it("kinds are tiles with radio semantics", async () => {
    const { props } = setup(router(() => answer()));
    const el = await mount<El>("ls-admin-source-add", props);
    const group = root(el).querySelector<HTMLElement>('[role="radiogroup"]')!;
    expect(group.getAttribute("aria-label")).toBe("What kind of power source?");
    const tiles = [...group.querySelectorAll<HTMLElement>('[role="radio"]')];
    expect(tiles.map((tile) => tile.dataset["kind"])).toEqual(["grid", "generator", "solar"]);
    expect(tiles.map((tile) => tile.getAttribute("aria-checked"))).toEqual(["false", "false", "false"]);
    expect(tiles.map((tile) => tile.getAttribute("tabindex"))).toEqual(["0", "-1", "-1"]);
    tiles[0]!.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    await flush(el);
    // Arrows move focus and the tab stop only; nothing is chosen until Space, Enter or a click.
    expect(kind(el, "generator").getAttribute("aria-checked")).toBe("false");
    expect(kind(el, "generator").getAttribute("tabindex")).toBe("0");
    expect(kind(el, "grid").getAttribute("tabindex")).toBe("-1");
    expect(root(el).activeElement).toBe(kind(el, "generator"));
    kind(el, "generator").click();
    await flush(el);
    expect(kind(el, "generator").getAttribute("aria-checked")).toBe("true");
    kind(el, "generator").dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true }));
    await flush(el);
    expect(kind(el, "generator").getAttribute("aria-checked")).toBe("true");
    expect(root(el).activeElement).toBe(kind(el, "grid"));
    kind(el, "grid").dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true }));
    await flush(el);
    expect(root(el).activeElement).toBe(kind(el, "solar"));
  });

  it("arrow keys on the tiles keep the form already filled in", async () => {
    const { props } = setup(router(() => answer()));
    const el = await mount<El>("ls-admin-source-add", props);
    await choose(el, "generator");
    const field = () => root(el).querySelector<HTMLElement & { value: unknown }>("ls-admin-field[data-field=name]")!;
    field().dispatchEvent(new CustomEvent("ls-field-change", { detail: { value: "Backup" }, bubbles: true }));
    await flush(el);
    kind(el, "generator").dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }));
    await flush(el);
    expect(kind(el, "generator").getAttribute("aria-checked")).toBe("true");
    expect(field().value).toBe("Backup");
  });

  it("the battery tile is absent when a battery exists", async () => {
    const { props } = setup(router(() => answer()));
    const el = await mount<El>("ls-admin-source-add", props);
    expect(root(el).querySelector("[data-kind=battery]")).toBeNull();
  });

  it("a choice brings the cards that belong to the kind", async () => {
    const { props } = setup(router(() => answer()));
    const el = await mount<El>("ls-admin-source-add", props);
    const cards = () => [...root(el).querySelectorAll<HTMLElement>("ls-card")].map((c) => c.dataset["card"]);
    await choose(el, "generator");
    expect(cards()).toEqual(["kind", "sensors", "limit", "generator"]);
    await choose(el, "solar");
    expect(cards()).toEqual(["kind", "sensors"]);
    const sensors = root(el).querySelector("[data-card=sensors]")!;
    expect((sensors as unknown as { heading: string }).heading).toBe("Name and sensors");
    expect(picker(el, "Sensors").help).toBe(
      "Pre-filled with the sensors that look like they belong to this source. Load Shedder works out what each one tells it."
    );
  });

  it("chips show the roles worked out, and a reading beside the name", async () => {
    const { props } = setup(
      router(
        () =>
          answer({
            roles: [
              { entity_id: "sensor.gen_power", role: "flow", sign: 1, text: "820 W" },
              { entity_id: "sensor.gen_v", role: "line_voltage", sign: 1, text: "236 V" },
            ],
          }),
        () => suggestion({ entity_ids: ["sensor.gen_power", "sensor.gen_v"] })
      )
    );
    const el = await mount<El>("ls-admin-source-add", props);
    await choose(el, "generator");
    const chips = picker(el, "Sensors") as unknown as {
      roleText: Record<string, string>;
      valueText: Record<string, string>;
    };
    expect(chips.roleText).toEqual({
      "sensor.gen_power": "power it supplies",
      "sensor.gen_v": "shows it runs",
    });
    expect(chips.valueText).toEqual({ "sensor.gen_power": "820 W", "sensor.gen_v": "236 V" });
  });

  it("a grid's line voltage reads shows it's live", async () => {
    const { props } = setup(
      router(
        () => answer({ roles: [{ entity_id: "sensor.g_v", role: "line_voltage", sign: 1, text: "230 V" }] }),
        () => suggestion({ entity_ids: ["sensor.g_v"] })
      )
    );
    const el = await mount<El>("ls-admin-source-add", props);
    await choose(el, "grid");
    const chips = picker(el, "Sensors") as unknown as { roleText: Record<string, string> };
    expect(chips.roleText).toEqual({ "sensor.g_v": "shows it's live" });
  });

  it("the input question shows under the shared input", async () => {
    const { props } = setup(
      router((msg) => (msg["input_entity"] === undefined ? answer({ asks: ["input_entity"] }) : answer()))
    );
    const el = await mount<El>("ls-admin-source-add", props);
    await choose(el, "generator");
    expect(
      root(el).querySelector("ls-admin-entity-picker[label='Sensor that shows the shared input is live']")
    ).toBeNull();
    await selectShare(el, "gen");
    const limit = root(el).querySelector("[data-card=limit]")!;
    const question = [...limit.querySelectorAll<HTMLElement & { label: string }>("ls-admin-entity-picker")].find(
      (p) => p.label === "Sensor that shows the shared input is live"
    );
    expect(question).toBeDefined();
    expect(limit.querySelector("select[data-field=shared_with]")).not.toBeNull();
  });

  it("the status state map is in Name and sensors; the breaker help reads as drawn", async () => {
    const { props } = setup(router(() => answer({ asks: ["state_map"], unmatched_states: ["weird"] })));
    const el = await mount<El>("ls-admin-source-add", props);
    await choose(el, "generator");
    expect(root(el).querySelector("[data-card=sensors] ls-admin-state-map[key=state_map]")).not.toBeNull();
    expect(root(el).querySelector<HTMLElement & { help: string }>("[data-card=limit] [data-field=breaker]")!.help).toBe(
      "The rest of the limit settings are on the source's own page once it is added."
    );
  });

  it("the generator switch brings Start switch and the household permission", async () => {
    const { props } = setup(router(() => answer()));
    const el = await mount<El>("ls-admin-source-add", props);
    await choose(el, "generator");
    const card = root(el).querySelector("[data-card=generator]")!;
    expect(card.querySelector("ls-admin-entity-picker")).toBeNull();
    const toggle = card.querySelector<HTMLElement & { label: string; help: string }>(
      "ls-admin-field[data-field=can_start]"
    )!;
    expect(toggle.help).toBe("You can turn this on now or later on its page.");
    expect(toggle.label).toBe("Load Shedder starts and stops the generator");
    toggle.dispatchEvent(new CustomEvent("ls-field-change", { detail: { value: true }, bubbles: true }));
    await flush(el);
    expect(picker(el, "Start switch")).toBeDefined();
    expect(card.querySelector<HTMLElement & { label: string }>("ls-admin-field[data-field=may_start]")!.label).toBe(
      "The household may start it"
    );
  });

  it("Add to changes says what is missing", async () => {
    const { props } = setup(
      router(() => answer()),
      {}
    );
    const el = await mount<El>("ls-admin-source-add", props);
    expect(root(el).querySelector("[data-reason]")).toBeNull();
    const { props: unnamed } = setup(
      router(
        () => answer(),
        () => suggestion({ name: "" })
      )
    );
    document.body.innerHTML = "";
    const bare = await mount<El>("ls-admin-source-add", unnamed);
    await choose(bare, "generator");
    expect(addButton(bare).disabled).toBe(true);
    expect(root(bare).querySelector("[data-reason]")!.textContent).toContain("Enter a name.");
  });

  it("lists the kinds and hides Battery when the site has one", async () => {
    const { props } = setup(router(() => answer()));
    const el = await mount<El>("ls-admin-source-add", props);
    expect([...root(el).querySelectorAll<HTMLElement>("[data-kind]")].map((i) => i.dataset["kind"])).toEqual([
      "grid",
      "generator",
      "solar",
    ]);
    const bare = siteConfig();
    delete bare.sources["battery"];
    const { props: none } = setup(
      router(() => answer()),
      { draft: startDraft(bare) }
    );
    document.body.innerHTML = "";
    const again = await mount<El>("ls-admin-source-add", none);
    expect(kind(again, "battery")).not.toBeNull();
  });

  it("follows the working copy for Battery: a staged one hides it, one staged for removal shows it", async () => {
    const kinds = (el: El) => [...root(el).querySelectorAll<HTMLElement>("[data-kind]")].map((i) => i.dataset["kind"]);
    const removed = startDraft(siteConfig());
    removed.removed.add("battery");
    const { props } = setup(
      router(() => answer()),
      { draft: removed }
    );
    expect(kinds(await mount<El>("ls-admin-source-add", props))).toContain("battery");
    document.body.innerHTML = "";
    const bare = siteConfig();
    delete bare.sources["battery"];
    const staged = addSource(startDraft(bare), "b1", answer({ data: { kind: "battery", name: "Pack" } }));
    const { props: withStaged } = setup(
      router(() => answer()),
      { draft: staged, ctx: ctx({ has_battery: false }) }
    );
    expect(kinds(await mount<El>("ls-admin-source-add", withStaged))).not.toContain("battery");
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
    expect((picker(el, "Sensors") as unknown as { roleText: Record<string, string> }).roleText).toEqual({
      "sensor.gen_power": "power it supplies",
    });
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
    const output = picker(el, "Start switch");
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

  const select = (el: El): HTMLSelectElement =>
    root(el).querySelector<HTMLSelectElement>("select[data-field=shared_with]")!;
  async function selectShare(el: El, value: string): Promise<void> {
    const s = select(el);
    s.value = value;
    s.dispatchEvent(new Event("change", { bubbles: true }));
    await flush(el);
  }
  const candidateAnswer = (msg: Msg) =>
    msg["shared_with"] === undefined
      ? answer({ asks: ["shared_with"], shared_candidate: { id: "grid", name: "Mains" } })
      : answer();

  it("the share select offers stored grid and generator sources and Does not share, and stays after answering", async () => {
    const { props } = setup(router(() => answer()));
    const el = await mount<El>("ls-admin-source-add", props);
    await choose(el, "generator");
    expect([...select(el).options].map((o) => [o.value, o.textContent!.trim()])).toEqual([
      ["none", "Does not share"],
      ["grid", "Grid"],
      ["gen", "Gen"],
    ]);
    expect(select(el).value).toBe("none");
    await selectShare(el, "gen");
    expect(select(el).value).toBe("gen");
  });

  it("is hidden for battery and solar, and when nothing is stored to share with", async () => {
    const { props } = setup(
      router(() => answer()),
      { ctx: ctx({ has_battery: false }) }
    );
    const el = await mount<El>("ls-admin-source-add", props);
    await choose(el, "solar");
    expect(root(el).querySelector("select[data-field=shared_with]")).toBeNull();
    const config = siteConfig({ sources: {} });
    const { props: empty } = setup(
      router(() => answer()),
      { draft: startDraft(config) }
    );
    document.body.innerHTML = "";
    const bare = await mount<El>("ls-admin-source-add", empty);
    await choose(bare, "grid");
    expect(root(bare).querySelector("select[data-field=shared_with]")).toBeNull();
  });

  it("does not offer a source staged for removal", async () => {
    const draft = startDraft(siteConfig());
    draft.removed.add("gen");
    const { props } = setup(
      router(() => answer()),
      { draft }
    );
    const el = await mount<El>("ls-admin-source-add", props);
    await choose(el, "generator");
    expect([...select(el).options].map((o) => o.value)).toEqual(["none", "grid"]);
  });

  it("does not offer a source whose group membership is staged to change", async () => {
    const left = leaveGroup(startDraft(siteConfig()), "g1", "gen");
    const { props } = setup(
      router(() => answer()),
      { draft: left }
    );
    const el = await mount<El>("ls-admin-source-add", props);
    await choose(el, "generator");
    expect([...select(el).options].map((o) => o.value)).toEqual(["none", "grid"]);
    document.body.innerHTML = "";
    const apart = startDraft(siteConfig({ input_groups: {} }));
    const formed = formGroup(addSource(apart, "s0", answer()), "hg", "grid", "s0", {}, "Grid / S0");
    const { props: inAdded } = setup(
      router(() => answer()),
      { draft: formed }
    );
    const again = await mount<El>("ls-admin-source-add", inAdded);
    await choose(again, "generator");
    expect([...select(again).options].map((o) => o.value)).toEqual(["none", "gen"]);
  });

  it("a candidate the select does not offer is answered with Does not share", async () => {
    const draft = startDraft(siteConfig());
    draft.removed.add("grid");
    const { props, callWS } = setup(router(candidateAnswer), { draft });
    const el = await mount<El>("ls-admin-source-add", props);
    await choose(el, "generator");
    const calls = inferCalls(callWS);
    expect(calls).toHaveLength(2);
    expect(calls[1]).toMatchObject({ shared_with: "none" });
    expect(calls[1]).not.toHaveProperty("group_id");
    expect(select(el).value).toBe("none");
  });

  it("refuses to stage over another source's unsaved edit and says which", async () => {
    const draft = startDraft(siteConfig());
    draft.working.sources["grid"] = { ...draft.working.sources["grid"], evidence: [] };
    const touching = answer({
      items: [{ op: "update", id: "grid", set: { evidence: [{ entity_id: "sensor.x", role: "status" }] }, unset: [] }],
    });
    const { props } = setup(
      router(() => touching),
      { draft }
    );
    const el = await mount<El>("ls-admin-source-add", props);
    await choose(el, "generator");
    const staged = listen("ls-source-staged");
    addButton(el).click();
    await flush(el);
    expect(staged.seen).toHaveLength(0);
    expect(root(el).textContent).toContain("has unsaved changes");
    expect(root(el).textContent).toContain("\u2068Grid\u2069");
    staged.stop();
  });

  it("is prefilled from the suggestion and the first request carries it with a group id", async () => {
    const { props, callWS } = setup(
      router(
        () => answer(),
        () => suggestion({ shared_with: { "sensor.gen_power": "grid" } })
      )
    );
    const el = await mount<El>("ls-admin-source-add", props);
    await choose(el, "generator");
    const first = inferCalls(callWS)[0]!;
    expect(first).toMatchObject({ shared_with: "grid" });
    expect(String(first["group_id"])).toHaveLength(26);
    expect(select(el).value).toBe("grid");
  });

  it("ignores a suggestion that names a source that is not stored", async () => {
    const { props, callWS } = setup(
      router(
        () => answer(),
        () => suggestion({ shared_with: { "sensor.gen_power": "staged" } })
      )
    );
    const el = await mount<El>("ls-admin-source-add", props);
    await choose(el, "generator");
    expect(inferCalls(callWS)[0]).not.toHaveProperty("shared_with");
  });

  it("a candidate the server found is preselected and re-asked; Does not share re-asks with none", async () => {
    const { props, callWS } = setup(router(candidateAnswer));
    const el = await mount<El>("ls-admin-source-add", props);
    await choose(el, "generator");
    const calls = inferCalls(callWS);
    expect(calls).toHaveLength(2);
    expect(calls[1]).toMatchObject({ shared_with: "grid" });
    expect(select(el).value).toBe("grid");
    await selectShare(el, "none");
    expect(inferCalls(callWS).at(-1)).toMatchObject({ shared_with: "none" });
    expect(select(el).value).toBe("none");
    expect(addButton(el).disabled).toBe(false);
  });

  it("sharing sends one group id for the panel's whole life", async () => {
    const { props, callWS } = setup(
      router((msg) =>
        msg["shared_with"] === undefined
          ? answer({ asks: ["shared_with"], shared_candidate: { id: "grid", name: "Mains" } })
          : msg["input_entity"] === undefined
            ? answer({ asks: ["input_entity"] })
            : answer()
      )
    );
    const el = await mount<El>("ls-admin-source-add", props);
    await choose(el, "generator");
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
    root(el).querySelector<HTMLButtonElement>("[data-action=cancel]")!.click();
    expect(cancelled.seen).toHaveLength(1);
    staged.stop();
    cancelled.stop();
  });

  async function rename(el: El, value: string, commit = true): Promise<void> {
    const field = root(el).querySelector<HTMLElement>("ls-admin-field[data-field=name]")!;
    field.dispatchEvent(new CustomEvent("ls-field-change", { detail: { value }, bubbles: true }));
    await flush(el);
    if (commit) field.dispatchEvent(new CustomEvent("ls-field-blur", { bubbles: true }));
    await flush(el);
  }
  const named = (msg: Msg) =>
    answer({
      data: { kind: "generator", name: String(msg["name"]) },
      items: [
        {
          op: "add",
          type: "input_group",
          id: "G1",
          data: { name: `Mains / ${String(msg["name"])}`, members: ["grid", String(msg["source_id"])] },
        },
      ],
    });

  it("a committed name change re-asks and the staged group item carries the new name", async () => {
    const { props, callWS } = setup(router(named));
    const el = await mount<El>("ls-admin-source-add", props);
    await choose(el, "generator");
    await rename(el, "Backup");
    expect(inferCalls(callWS)).toHaveLength(2);
    expect(inferCalls(callWS).at(-1)).toMatchObject({ name: "Backup" });
    const staged = listen("ls-source-staged");
    addButton(el).click();
    const detail = (staged.seen[0] as CustomEvent).detail as { answer: InferSourceAnswer };
    expect(detail.answer.data["name"]).toBe("Backup");
    expect(detail.answer.items[0]).toMatchObject({ data: { name: "Mains / Backup" } });
    staged.stop();
  });

  it("typing a name does not ask until it is committed, and Add waits for the answer to that name", async () => {
    const { props, callWS } = setup(router(named));
    const el = await mount<El>("ls-admin-source-add", props);
    await choose(el, "generator");
    await rename(el, "Backup", false);
    expect(inferCalls(callWS)).toHaveLength(1);
    expect(addButton(el).disabled).toBe(true);
    root(el)
      .querySelector<HTMLElement>("ls-admin-field[data-field=name]")!
      .dispatchEvent(new CustomEvent("ls-field-blur", { bubbles: true }));
    await flush(el);
    expect(inferCalls(callWS)).toHaveLength(2);
    expect(addButton(el).disabled).toBe(false);
  });

  it("a name change while the answer is stale does not ask", async () => {
    const { props, callWS } = setup(router(named));
    const el = await mount<El>("ls-admin-source-add", props);
    await choose(el, "generator");
    await pick(el, picker(el, "Sensors"), ["sensor.other"]);
    await rename(el, "Backup");
    expect(inferCalls(callWS)).toHaveLength(1);
  });

  it("an empty suggestion leaves the way out: pick sensors and Work out roles", async () => {
    const { props, callWS } = setup(
      router(
        () => answer(),
        () => suggestion({ entity_ids: [], signs: {} })
      )
    );
    const el = await mount<El>("ls-admin-source-add", props);
    await choose(el, "solar");
    expect(inferCalls(callWS)).toHaveLength(0);
    expect(workOut(el)).toBeNull();
    await pick(el, picker(el, "Sensors"), ["sensor.pv"]);
    expect(workOut(el)).not.toBeNull();
    expect(root(el).textContent).not.toContain("Sensors changed");
    workOut(el)!.click();
    await flush(el);
    expect(inferCalls(callWS).at(-1)).toMatchObject({ entity_ids: ["sensor.pv"] });
    expect(addButton(el).disabled).toBe(false);
  });

  it("a failed suggestion leaves the way out too", async () => {
    const { props, callWS } = setup((msg) => {
      if (msg.type.endsWith("suggest_source")) throw new Error("down");
      return answer();
    });
    const el = await mount<El>("ls-admin-source-add", props);
    await choose(el, "solar");
    expect(root(el).textContent).toContain("could not work this out");
    await rename(el, "Solar", false);
    await pick(el, picker(el, "Sensors"), ["sensor.pv"]);
    workOut(el)!.click();
    await flush(el);
    expect(inferCalls(callWS)).toHaveLength(1);
    expect(addButton(el).disabled).toBe(false);
  });

  it("a suggestion error leaves the way out too", async () => {
    const { props, callWS } = setup(
      router(
        () => answer(),
        () => ({ errors: { sensors: "sensor_unusable" }, sensor: "sensor.text" })
      )
    );
    const el = await mount<El>("ls-admin-source-add", props);
    await choose(el, "grid");
    await rename(el, "Solar", false);
    await pick(el, picker(el, "Sensors"), ["sensor.pv"]);
    workOut(el)!.click();
    await flush(el);
    expect(inferCalls(callWS)).toHaveLength(1);
    expect(addButton(el).disabled).toBe(false);
  });

  it("a failed first infer leaves a Work out roles button that retries", async () => {
    let n = 0;
    const { props, callWS } = setup((msg) => {
      if (msg.type.endsWith("suggest_source")) return suggestion();
      n += 1;
      if (n === 1) throw new Error("down");
      return answer();
    });
    const el = await mount<El>("ls-admin-source-add", props);
    await choose(el, "generator");
    expect(addButton(el).disabled).toBe(true);
    expect(workOut(el)).not.toBeNull();
    workOut(el)!.click();
    await flush(el);
    expect(inferCalls(callWS)).toHaveLength(2);
    expect(addButton(el).disabled).toBe(false);
  });

  it("a failed re-ask drops the earlier answer so Add to changes cannot stage it", async () => {
    let n = 0;
    const { props } = setup(
      router(() => {
        n += 1;
        if (n > 1) throw new Error("down");
        return answer();
      })
    );
    const el = await mount<El>("ls-admin-source-add", props);
    await choose(el, "generator");
    expect(addButton(el).disabled).toBe(false);
    const roles = root(el).querySelector("ls-admin-roles")!;
    roles.dispatchEvent(
      new CustomEvent("ls-reverse", { detail: { entity_id: "sensor.gen_power", sign: -1 }, bubbles: true })
    );
    await flush(el);
    expect(addButton(el).disabled).toBe(true);
    const staged = listen("ls-source-staged");
    addButton(el).click();
    expect(staged.seen).toEqual([]);
    staged.stop();
  });

  it("an ask the panel has no control for says so instead of a silent dead end", async () => {
    const { props } = setup(router(() => answer({ asks: ["position_map"], position: null })));
    const el = await mount<El>("ls-admin-source-add", props);
    await choose(el, "generator");
    expect(root(el).textContent).toContain("could not work this out");
    expect(addButton(el).disabled).toBe(true);
  });

  it("uses logical CSS only", () => {
    const css = (LsAdminSourceAdd.styles as unknown as { cssText: string }[]).map((s) => s.cssText).join("\n");
    expect(physicalDeclarations(css)).toEqual([]);
  });
});
