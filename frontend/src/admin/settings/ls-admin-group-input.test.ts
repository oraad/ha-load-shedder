import { afterEach, describe, expect, it } from "vitest";
import { listen, mount } from "../../components/helpers.test-util";
import { physicalDeclarations } from "../../lib/css-guard.test-util";
import { fieldRefs } from "./fields/index";
import { answer, deferred, draftOf, envOf, flush, groupSetup, pickEntity, type Msg } from "./group-test-util";
import { LsAdminGroupInput } from "./ls-admin-group-input";
import { buildChanges, type Draft } from "./working-copy";

type El = HTMLElement & { updateComplete: Promise<boolean> };
const picker = (el: El) => el.shadowRoot!.querySelector("ls-admin-entity-picker")!;
const calls = (callWS: { mock: { calls: unknown[][] } }): Msg[] =>
  callWS.mock.calls.map((c) => c[0] as Msg).filter((m) => m.type.endsWith("infer_group"));

afterEach(() => void (document.body.innerHTML = ""));

async function setup(handler: (msg: Msg) => unknown) {
  const { hass, callWS } = groupSetup(handler);
  const draft = draftOf();
  const env = envOf(hass, draft, "g1", draft.working.input_groups["g1"]!);
  const el = await mount<El>("ls-admin-group-input", { env });
  return { el, callWS, draft, hass };
}

describe("ls-admin-group-input", () => {
  it("shows the live value of the picked input sensor", async () => {
    const { el } = await setup(() => answer());
    const live = el.shadowRoot!.querySelector("ls-admin-live-value") as unknown as { entities: unknown[] };
    expect(live.entities).toEqual([{ entity_id: "binary_sensor.input" }]);
  });

  it("a pick asks the server and stages the answer's input_present whole", async () => {
    const present = { entity_id: "sensor.volts", role: "line_live", threshold: 115, max_age_s: 60 };
    const { el, callWS } = await setup(() => answer({ input_present: present }));
    const heard = listen("ls-piece-update");
    await pickEntity(el, picker(el), "sensor.volts");
    expect(calls(callWS)).toHaveLength(1);
    expect(calls(callWS)[0]).toMatchObject({
      members: [
        { id: "grid", kind: "grid" },
        { id: "gen", kind: "generator" },
      ],
      input_entity: "sensor.volts",
    });
    expect(heard.seen.map((e) => e.detail)).toEqual([{ key: "input_present", value: present }]);
    heard.stop();
  });

  it("takes the members' kinds from the working copy, staged sources included", async () => {
    const { hass, callWS } = groupSetup(() => answer({ input_present: { entity_id: "x", role: "line_live" } }));
    const draft = draftOf();
    draft.working.sources["new"] = { kind: "generator", name: "New" };
    const item = { name: "G", members: ["new", "grid", "solar"] };
    const el = await mount<El>("ls-admin-group-input", { env: envOf(hass, draft, "gx", item) });
    await pickEntity(el, picker(el), "sensor.x");
    expect(calls(callWS)[0]!["members"]).toEqual([
      { id: "new", kind: "generator" },
      { id: "grid", kind: "grid" },
    ]);
  });

  it("a late answer to an earlier pick is never staged", async () => {
    const first = deferred<unknown>();
    const second = deferred<unknown>();
    const queue = [first, second];
    const { el } = await setup(() => queue.shift()!.promise);
    const heard = listen("ls-piece-update");
    await pickEntity(el, picker(el), "sensor.a");
    await pickEntity(el, picker(el), "sensor.b");
    second.resolve(answer({ input_present: { entity_id: "sensor.b", role: "line_live" } }));
    await flush(el);
    first.resolve(answer({ input_present: { entity_id: "sensor.a", role: "line_live" } }));
    await flush(el);
    expect(heard.seen.map((e) => (e.detail.value as { entity_id: string }).entity_id)).toEqual(["sensor.b"]);
    heard.stop();
  });

  it("a failed answer stages nothing and shows the error", async () => {
    const { el } = await setup(() => {
      throw new Error("down");
    });
    const heard = listen("ls-piece-update");
    await pickEntity(el, picker(el), "sensor.a");
    expect(heard.seen).toEqual([]);
    expect(el.shadowRoot!.querySelector("[role=alert]")!.textContent).toBe(
      "Load Shedder could not work this out. Try again."
    );
    heard.stop();
  });

  it("a blank pick drops the input", async () => {
    const { el, callWS } = await setup(() => answer());
    const heard = listen("ls-piece-update");
    await pickEntity(el, picker(el), null);
    expect(calls(callWS)).toEqual([]);
    expect(heard.seen.map((e) => e.detail)).toEqual([{ key: "input_present", value: null }]);
    heard.stop();
  });

  it("switching a numeric input to a binary one unsets the threshold and sets on_states in the diff", () => {
    const base = draftOf();
    base.stored.input_groups["g1"] = {
      ...base.stored.input_groups["g1"]!,
      input_present: { entity_id: "sensor.volts", role: "line_live", threshold: 115, max_age_s: 60 },
    };
    const draft: Draft = structuredClone(base);
    draft.working.input_groups["g1"] = {
      ...draft.working.input_groups["g1"]!,
      input_present: { entity_id: "binary_sensor.mains", role: "line_live", on_states: ["on", "home"], max_age_s: 60 },
    };
    const changes = buildChanges(
      draft,
      (type, item) => fieldRefs(type, item, draft.stored.context),
      (entity) => entity
    );
    const update = changes.items.find((c) => c.op === "update" && c.id === "g1") as {
      set: Record<string, unknown>;
      unset: string[];
    };
    expect(update.unset).toContain("input_present.threshold");
    expect(update.set).toMatchObject({
      "input_present.entity_id": "binary_sensor.mains",
      "input_present.on_states": ["on", "home"],
    });
    expect(update.set).not.toHaveProperty("input_present.max_age_s");
    expect(JSON.stringify(changes)).not.toContain("group_id");
  });

  it("uses logical CSS only", () => {
    const css = (LsAdminGroupInput.styles as unknown as { cssText: string }[]).map((s) => s.cssText).join("\n");
    expect(physicalDeclarations(css)).toEqual([]);
  });
});
