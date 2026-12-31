import { afterEach, describe, expect, it } from "vitest";
import { listen, mount } from "../../components/helpers.test-util";
import { physicalDeclarations } from "../../lib/css-guard.test-util";
import { answer, deferred, draftOf, envOf, flush, groupSetup, pickEntity, type Msg } from "./group-test-util";
import { LsAdminGroupPosition } from "./ls-admin-group-position";

type El = HTMLElement & { updateComplete: Promise<boolean> };
const picker = (el: El) => el.shadowRoot!.querySelector("ls-admin-entity-picker")!;
const map = (el: El) =>
  el.shadowRoot!.querySelector("ls-admin-state-map") as (HTMLElement & { shadowRoot: ShadowRoot }) | null;
const selects = (el: El) => [...map(el)!.shadowRoot.querySelectorAll<HTMLSelectElement>("select")];

afterEach(() => void (document.body.innerHTML = ""));

function twoGrids() {
  const draft = draftOf({
    sources: {
      a: { kind: "grid", name: "Street", evidence: [] },
      b: { kind: "grid", name: "Neighbour", evidence: [] },
    },
    input_groups: { g: { name: "Two grids", members: ["a", "b"] } },
  });
  return { draft, item: draft.working.input_groups["g"]! };
}

async function setup(handler: (msg: Msg) => unknown, item?: Record<string, unknown>) {
  const { hass, callWS } = groupSetup(handler);
  const { draft, item: base } = twoGrids();
  const group = item ?? base;
  const el = await mount<El>("ls-admin-group-position", { env: envOf(hass, draft, "g", group) });
  return { el, callWS, draft, hass, group };
}

describe("ls-admin-group-position", () => {
  it("shows the live value of the position sensor, and none without one", async () => {
    const live = (el: El) => el.shadowRoot!.querySelector("ls-admin-live-value") as unknown as { entities: unknown[] };
    const none = await setup(() => answer());
    expect(live(none.el).entities).toEqual([]);
    const set = await setup(() => answer(), { name: "G", members: ["a", "b"], position: { entity_id: "select.pos" } });
    expect(live(set.el).entities).toEqual([{ entity_id: "select.pos" }]);
  });

  it("offers sensors, selects and binary sensors", async () => {
    const { el } = await setup(() => answer());
    expect((picker(el) as unknown as { filter: { domains: string[] } }).filter.domains).toEqual([
      "sensor",
      "select",
      "binary_sensor",
    ]);
  });

  it("two members of the same kind start with every state unmapped, and the position stages without a map", async () => {
    const { el, callWS } = await setup(() =>
      answer({ position: { entity_id: "select.pos", states: ["street", "neighbour"], map: {} } })
    );
    const heard = listen("ls-piece-update");
    await pickEntity(el, picker(el), "select.pos");
    expect((callWS.mock.calls[0]![0] as Msg)["position_entity"]).toBe("select.pos");
    expect(heard.seen.map((e) => e.detail)).toEqual([
      { key: "position", value: { entity_id: "select.pos", role: "position" } },
    ]);
    heard.stop();
  });

  it("shows each state unmapped and stages a partial map", async () => {
    const { el, hass, draft, group } = await setup(() =>
      answer({ position: { entity_id: "select.pos", states: ["street", "neighbour"], map: {} } })
    );
    const heard = listen("ls-piece-update");
    await pickEntity(el, picker(el), "select.pos");
    const staged = { ...group, position: { entity_id: "select.pos", role: "position" } };
    (el as unknown as { env: unknown }).env = envOf(hass, draft, "g", staged);
    await flush(el);
    const boxes = selects(el);
    expect(boxes.map((s) => s.dataset["state"])).toEqual(["street", "neighbour"]);
    expect(boxes.map((s) => s.value)).toEqual(["", ""]);
    expect([...boxes[0]!.options].slice(1).map((o) => o.textContent!.trim())).toEqual([
      "\u2068Street\u2069",
      "\u2068Neighbour\u2069",
    ]);
    heard.seen.length = 0;
    boxes[0]!.value = "a";
    boxes[0]!.dispatchEvent(new Event("change"));
    expect(heard.seen.map((e) => e.detail)).toEqual([
      { key: "position", value: { entity_id: "select.pos", role: "position", state_map: { street: "a" } } },
    ]);
    heard.stop();
  });

  it("asks once for the states of a stored position sensor and stages nothing", async () => {
    const draft = twoGrids().draft;
    const group = { ...draft.working.input_groups["g"]!, position: { entity_id: "select.pos", role: "position" } };
    const { hass, callWS } = groupSetup(() =>
      answer({ position: { entity_id: "select.pos", states: ["street", "neighbour"], map: {} } })
    );
    const heard = listen("ls-piece-update");
    const el = await mount<El>("ls-admin-group-position", { env: envOf(hass, draft, "g", group) });
    await flush(el);
    expect(callWS).toHaveBeenCalledTimes(1);
    expect(selects(el).map((s) => s.dataset["state"])).toEqual(["street", "neighbour"]);
    expect(heard.seen).toEqual([]);
    (el as unknown as { env: unknown }).env = envOf(hass, draft, "g", { ...group });
    await flush(el);
    expect(callWS).toHaveBeenCalledTimes(1);
    heard.stop();
  });

  it("pre-fills the map the server worked out", async () => {
    const { el } = await setup(() =>
      answer({ position: { entity_id: "select.pos", states: ["grid", "gen"], map: { grid: "a", gen: "b" } } })
    );
    const heard = listen("ls-piece-update");
    await pickEntity(el, picker(el), "select.pos");
    expect(heard.seen.map((e) => e.detail.value)).toEqual([
      { entity_id: "select.pos", role: "position", state_map: { grid: "a", gen: "b" } },
    ]);
    heard.stop();
  });

  it("a blank picker unsets the position", async () => {
    const { el, callWS } = await setup(() => answer());
    const heard = listen("ls-piece-update");
    await pickEntity(el, picker(el), null);
    expect(callWS).not.toHaveBeenCalled();
    expect(heard.seen.map((e) => e.detail)).toEqual([{ key: "position", value: null }]);
    heard.stop();
  });

  it("a late answer to an earlier pick is never staged, and a failed one shows the error", async () => {
    const first = deferred<unknown>();
    const queue: (Promise<unknown> | "fail")[] = [first.promise, "fail"];
    const { el } = await setup(() => {
      const next = queue.shift()!;
      if (next === "fail") throw new Error("down");
      return next;
    });
    const heard = listen("ls-piece-update");
    await pickEntity(el, picker(el), "select.a");
    await pickEntity(el, picker(el), "select.b");
    first.resolve(answer({ position: { entity_id: "select.a", states: ["x"], map: {} } }));
    await flush(el);
    expect(heard.seen).toEqual([]);
    expect(el.shadowRoot!.querySelector("[role=alert]")!.textContent).toBe(
      "Load Shedder could not work this out. Try again."
    );
    heard.stop();
  });

  it("uses logical CSS only", () => {
    const css = (LsAdminGroupPosition.styles as unknown as { cssText: string }[]).map((s) => s.cssText).join("\n");
    expect(physicalDeclarations(css)).toEqual([]);
  });
});
