import { afterEach, describe, expect, it } from "vitest";
import { listen, mount } from "../../components/helpers.test-util";
import { physicalDeclarations } from "../../lib/css-guard.test-util";
import { answer, deferred, draftOf, envOf, flush, groupSetup, pickEntity, type Msg } from "./group-test-util";
import { LsAdminSharedInput } from "./ls-admin-shared-input";
import type { Draft } from "./working-copy";

type El = HTMLElement & { updateComplete: Promise<boolean> };
const select = (el: El) => el.shadowRoot!.querySelector<HTMLSelectElement>("select[data-field=shared]")!;
const labels = (el: El) => [...select(el).options].map((o) => o.textContent!.trim());
const picker = (el: El) => el.shadowRoot!.querySelector("ls-admin-entity-picker")!;
const choose = async (el: El, value: string) => {
  select(el).value = value;
  select(el).dispatchEvent(new Event("change"));
  await flush(el);
};

afterEach(() => void (document.body.innerHTML = ""));

const present = { entity_id: "binary_sensor.input", role: "line_live" };

async function setup(
  id: string,
  draft: Draft,
  handler: (msg: Msg) => unknown = () => answer({ input_present: present })
) {
  const { hass, callWS } = groupSetup(handler);
  const el = await mount<El>("ls-admin-shared-input", { env: envOf(hass, draft, id, draft.working.sources[id]!) });
  const heard = listen("ls-draft-edit");
  return { el, callWS, heard, hass };
}

const withGen2 = () => {
  const draft = draftOf();
  draft.working.sources["gen2"] = { kind: "generator", name: "Gen 2", evidence: [] };
  return draft;
};
const noGroups = () => {
  const draft = draftOf({ input_groups: {} });
  draft.working.sources["grid"] = { ...draft.working.sources["grid"]!, name: "Mains" };
  draft.working.sources["gen"] = { ...draft.working.sources["gen"]!, name: "Backup" };
  return draft;
};

describe("ls-admin-shared-input", () => {
  it("joining a group stages its members with the source", async () => {
    const { el, heard } = await setup("gen2", withGen2());
    expect(labels(el)).toEqual(["Does not share an input", "Join \u2068Inverter\u2069"]);
    await choose(el, "join:g1");
    const draft = heard.seen[0]!.detail.draft as Draft;
    expect(draft.working.input_groups["g1"]!["members"]).toEqual(["grid", "gen", "gen2"]);
    heard.stop();
  });

  it("leaving a two-member group asks, and removing the group stages its removal", async () => {
    const { el, heard } = await setup("gen", draftOf());
    expect(select(el).value).toBe("join:g1");
    await choose(el, "none");
    expect(heard.seen).toEqual([]);
    const alert = el.shadowRoot!.querySelector("[role=alert]")!;
    expect(alert.textContent).toContain("Leaving leaves this input group with one source");
    el.shadowRoot!.querySelector<HTMLButtonElement>("button[data-action=remove-group]")!.click();
    const draft = heard.seen[0]!.detail.draft as Draft;
    expect(draft.removed.has("g1")).toBe(true);
    heard.stop();
  });

  it("keeping the group stages nothing", async () => {
    const { el, heard } = await setup("gen", draftOf());
    await choose(el, "none");
    el.shadowRoot!.querySelector<HTMLButtonElement>("button[data-action=keep-group]")!.click();
    await flush(el);
    expect(heard.seen).toEqual([]);
    expect(el.shadowRoot!.querySelector("[role=alert]")).toBeNull();
    expect(select(el).value).toBe("join:g1");
    heard.stop();
  });

  it("leaving a bigger group just takes the source out of its members", async () => {
    const draft = withGen2();
    draft.working.input_groups["g1"] = { ...draft.working.input_groups["g1"]!, members: ["grid", "gen", "gen2"] };
    const { el, heard } = await setup("gen2", draft);
    await choose(el, "none");
    expect((heard.seen[0]!.detail.draft as Draft).working.input_groups["g1"]!["members"]).toEqual(["grid", "gen"]);
    heard.stop();
  });

  it("forming asks for the input sensor, then stages a new group named after the kinds", async () => {
    const { el, heard, callWS } = await setup("gen", noGroups());
    expect(labels(el)).toEqual(["Does not share an input", "Share with \u2068Mains\u2069"]);
    await choose(el, "form:grid");
    expect(heard.seen).toEqual([]);
    await pickEntity(el, picker(el), "binary_sensor.input");
    expect((callWS.mock.calls[0]![0] as Msg)["members"]).toEqual([
      { id: "grid", kind: "grid" },
      { id: "gen", kind: "generator" },
    ]);
    const draft = heard.seen[0]!.detail.draft as Draft;
    const [id, group] = Object.entries(draft.working.input_groups)[0]!;
    expect(draft.added[id]).toBe("input_group");
    expect(group).toEqual({
      name: "Mains / Backup",
      members: ["grid", "gen"],
      mode: "manual",
      input_present: present,
    });
    heard.stop();
  });

  it("a late or failed answer forms nothing", async () => {
    const late = deferred<unknown>();
    const queue: (Promise<unknown> | "fail")[] = [late.promise, "fail"];
    const { el, heard } = await setup("gen", noGroups(), () => {
      const next = queue.shift()!;
      if (next === "fail") throw new Error("down");
      return next;
    });
    await choose(el, "form:grid");
    await pickEntity(el, picker(el), "binary_sensor.a");
    await pickEntity(el, picker(el), "binary_sensor.b");
    late.resolve(answer({ input_present: present }));
    await flush(el);
    expect(heard.seen).toEqual([]);
    expect(el.shadowRoot!.querySelector("[role=alert]")!.textContent).toBe(
      "Load Shedder could not work this out. Try again."
    );
    heard.stop();
  });

  it("drops an answer whose other source was grouped or removed meanwhile", async () => {
    for (const change of ["group", "remove"] as const) {
      document.body.innerHTML = "";
      const late = deferred<unknown>();
      const { el, heard } = await setup("gen", noGroups(), () => late.promise);
      await choose(el, "form:grid");
      await pickEntity(el, picker(el), "binary_sensor.a");
      const draft = (el as unknown as { env: { draft: Draft } }).env.draft;
      if (change === "group") {
        draft.working.input_groups["other"] = { name: "Other", members: ["grid", "solar"] };
      } else {
        draft.removed.add("grid");
      }
      late.resolve(answer({ input_present: present }));
      await flush(el);
      expect(heard.seen).toEqual([]);
      expect(picker(el)).toBeNull();
      heard.stop();
    }
  });

  it("choosing something else cancels a pending answer", async () => {
    const late = deferred<unknown>();
    const { el, heard } = await setup("gen", noGroups(), () => late.promise);
    await choose(el, "form:grid");
    await pickEntity(el, picker(el), "binary_sensor.a");
    await choose(el, "none");
    late.resolve(answer({ input_present: present }));
    await flush(el);
    expect(heard.seen).toEqual([]);
    expect(picker(el)).toBeNull();
    heard.stop();
  });

  it("uses logical CSS only", () => {
    const css = (LsAdminSharedInput.styles as unknown as { cssText: string }[]).map((s) => s.cssText).join("\n");
    expect(physicalDeclarations(css)).toEqual([]);
  });
});
