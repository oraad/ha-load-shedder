import { html } from "lit";
import { afterEach, describe, expect, it } from "vitest";
import { listen, mount } from "../../components/helpers.test-util";
import { createTranslator } from "../../i18n";
import { physicalDeclarations } from "../../lib/css-guard.test-util";
import type { HomeAssistant } from "../../types/hass";
import type { SiteContext } from "../ws";
import { startDraft } from "./working-copy";
import { ctx, siteConfig } from "./config.test-util";
import { fieldsOf } from "./fields";
import type { EditorEnv, ItemFields, SpecialPiece } from "./fields/types";
import { LsAdminItemEditor } from "./ls-admin-item-editor";
import type { ItemChangeDetail } from "./ls-admin-item-editor";

type Editor = LsAdminItemEditor & { updateComplete: Promise<boolean> };

const translator = createTranslator("en");
const fields: ItemFields = {
  type: "tier",
  topics: ["basics", "tuning"],
  fields: [
    { key: "name", control: "text", topic: "basics", label: "admin.test.name" },
    { key: "limit", control: "number", topic: "tuning", advanced: true, default: 5, label: "admin.test.limit" },
    {
      key: "mode",
      control: "choice",
      topic: "basics",
      label: "admin.test.mode",
      choices: [{ value: "a", label: "admin.test.mode_a" }],
    },
  ],
};

function env(item: Record<string, unknown> = {}): EditorEnv {
  return {
    ctx: ctx(),
    draft: startDraft(siteConfig()),
    item,
    id: "t1",
    hass: { states: {} } as unknown as HomeAssistant,
    t: translator.t,
    lang: "en",
  };
}
const props = (over: Record<string, unknown> = {}): Record<string, unknown> => ({
  fields,
  env: env({ name: "Mains" }),
  errors: {},
  resetKey: 0,
  ...over,
});
const root = (el: Editor): ShadowRoot => el.shadowRoot!;
const fieldEls = (el: Editor): HTMLElement[] => [...root(el).querySelectorAll<HTMLElement>("ls-admin-field")];

afterEach(() => void (document.body.innerHTML = ""));

describe("ls-admin-item-editor", () => {
  it("renders topics in order and keeps Advanced closed", async () => {
    const el = await mount<Editor>("ls-admin-item-editor", props());
    const sections = [...root(el).querySelectorAll("section")];
    expect(sections.map((s) => s.getAttribute("data-topic"))).toEqual(["basics", "tuning"]);
    expect(root(el).querySelector("details")!.open).toBe(false);
    expect(root(el).querySelector("details")!.textContent).toContain("Advanced");
  });

  it("opens Advanced when one of its fields has an error", async () => {
    const el = await mount<Editor>("ls-admin-item-editor", props({ errors: { limit: "out_of_range" } }));
    expect(root(el).querySelector("details")!.open).toBe(true);
    const limit = fieldEls(el).find((f) => (f as unknown as { control: string }).control === "number")!;
    expect((limit as unknown as { error: string }).error).toBe("Outside the allowed range.");
  });

  it("shows the default in secondary text without a note", async () => {
    const el = await mount<Editor>("ls-admin-item-editor", props());
    const limit = fieldEls(el).find((f) => (f as unknown as { label: string }).label === "admin.test.limit")!;
    await (limit as unknown as { updateComplete: Promise<boolean> }).updateComplete;
    const input = limit.shadowRoot!.querySelector("input")!;
    expect(input.value).toBe("5");
    expect(limit.shadowRoot!.textContent).not.toContain("(default)");
  });

  it("hides a field that is not visible", async () => {
    const hidden: ItemFields = {
      ...fields,
      fields: [{ key: "name", control: "text", topic: "basics", label: "x", visible: () => false }],
    };
    const el = await mount<Editor>("ls-admin-item-editor", props({ fields: hidden }));
    expect(fieldEls(el)).toHaveLength(0);
    expect(root(el).querySelector("section")).toBeNull();
  });

  it("fires ls-item-change for a field change", async () => {
    const el = await mount<Editor>("ls-admin-item-editor", props());
    const change = listen("ls-item-change");
    const name = fieldEls(el)[0]!;
    const input = name.shadowRoot!.querySelector("input")!;
    input.value = "X";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    expect(change.seen.map((e) => e.detail)).toEqual([{ id: "t1", key: "name", value: "X" }]);
    change.stop();
  });

  it("forwards pending with the item id and key", async () => {
    const el = await mount<Editor>("ls-admin-item-editor", props());
    const pending = listen("ls-item-pending");
    const limit = fieldEls(el).find((f) => (f as unknown as { control: string }).control === "number")!;
    const input = limit.shadowRoot!.querySelector("input")!;
    input.value = "12a";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    expect(pending.seen.map((e) => e.detail)).toEqual([{ id: "t1", key: "limit", pending: true }]);
    pending.stop();
  });

  it("refills a blanked field that is not clearable", async () => {
    const locked: ItemFields = {
      ...fields,
      fields: [{ key: "limit", control: "number", topic: "tuning", default: 5, clearable: false, label: "x" }],
    };
    const el = await mount<Editor>("ls-admin-item-editor", props({ fields: locked, env: env({ limit: 9 }) }));
    const change = listen("ls-item-change");
    const input = fieldEls(el)[0]!.shadowRoot!.querySelector("input")!;
    input.value = "";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    expect(change.seen.map((e) => e.detail)).toEqual([{ id: "t1", key: "limit", value: 5 }]);
    change.stop();
  });

  it("resolves a default that depends on the context and the item", async () => {
    const dyn: ItemFields = {
      ...fields,
      fields: [
        {
          key: "nominal_v",
          control: "number",
          topic: "basics",
          label: "x",
          default: (c: SiteContext) => c.nominal_v_default,
        },
      ],
    };
    const el = await mount<Editor>("ls-admin-item-editor", props({ fields: dyn }));
    expect(fieldEls(el)[0]!.shadowRoot!.querySelector("input")!.value).toBe("230");
  });

  it("renders top errors first in one alert", async () => {
    const el = await mount<Editor>("ls-admin-item-editor", props({ errors: { base: "name_required", zzz: "nope" } }));
    const list = root(el).querySelector("ls-alert")!;
    expect((list as unknown as { text: string }).text).toBe("Enter a name. Problem: nope");
    expect(
      list.compareDocumentPosition(root(el).querySelector("section")!) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
  });

  it("renders a special piece that updates the item, and hides it when told to", async () => {
    let hide = false;
    const special: ItemFields = {
      ...fields,
      special: [
        {
          topic: "basics",
          key: "preset",
          errorKeys: ["preset"],
          visible: () => !hide,
          render: (_env, update) =>
            html`<button id="piece" @click=${() => update("preset", "balanced")}>piece</button>`,
        },
      ],
    };
    const el = await mount<Editor>(
      "ls-admin-item-editor",
      props({ fields: special, errors: { preset: "value_required" } })
    );
    const change = listen("ls-item-change");
    (root(el).querySelector("#piece") as HTMLButtonElement).click();
    expect(change.seen.map((e) => e.detail)).toEqual([{ id: "t1", key: "preset", value: "balanced" }]);
    expect(root(el).textContent).toContain("Choose a value.");
    change.stop();
    hide = true;
    el.env = env({ name: "Mains" });
    await el.updateComplete;
    expect(root(el).querySelector("#piece")).toBeNull();
  });

  it("names topic headings by item type and topic", async () => {
    const el = await mount<Editor>("ls-admin-item-editor", props());
    const titles = [...root(el).querySelectorAll(".ls-topic-title")].map((n) => n.textContent);
    expect(titles).toEqual(["admin.settings.topic.tier.basics", "admin.settings.topic.tier.tuning"]);
  });

  it("renders a sensor control as a picker whose change becomes an item change", async () => {
    const sensor: ItemFields = {
      ...fields,
      fields: [{ key: "entity_id", control: "sensor", topic: "basics", label: "admin.test.sensor" }],
    };
    const el = await mount<Editor>("ls-admin-item-editor", props({ fields: sensor }));
    const picker = root(el).querySelector("ls-admin-entity-picker")!;
    expect(picker).not.toBeNull();
    expect(root(el).querySelector("ls-admin-field")).toBeNull();
    const change = listen("ls-item-change");
    picker.dispatchEvent(
      new CustomEvent("ls-field-change", { detail: { value: "sensor.a" }, bubbles: true, composed: true })
    );
    expect(change.seen.map((e) => e.detail)).toEqual([{ id: "t1", key: "entity_id", value: "sensor.a" }]);
    change.stop();
  });

  it("forwards resetKey to a field", async () => {
    const el = await mount<Editor>("ls-admin-item-editor", props({ resetKey: 3 }));
    expect((fieldEls(el)[0] as unknown as { resetKey: unknown }).resetKey).toBe(3);
    el.resetKey = 4;
    await el.updateComplete;
    expect((fieldEls(el)[0] as unknown as { resetKey: unknown }).resetKey).toBe(4);
  });

  it("shows the error of a hidden field at the top", async () => {
    const hidden: ItemFields = {
      ...fields,
      fields: [
        { key: "name", control: "text", topic: "basics", label: "x", visible: () => false },
        { key: "mode", control: "text", topic: "basics", label: "y" },
      ],
    };
    const el = await mount<Editor>(
      "ls-admin-item-editor",
      props({ fields: hidden, errors: { name: "name_required" } })
    );
    const alerts = [...root(el).querySelectorAll<HTMLElement>("ls-alert")];
    expect(alerts.map((a) => a.getAttribute("text") ?? (a as unknown as { text: string }).text)).toEqual([
      "Enter a name.",
    ]);
  });

  it("translates the label of a static choice", async () => {
    const el = await mount<Editor>("ls-admin-item-editor", props());
    const mode = fieldEls(el).find((f) => (f as unknown as { control: string }).control === "choice")!;
    expect((mode as unknown as { choices: { value: string; label: string }[] }).choices).toEqual([
      { value: "a", label: "admin.test.mode_a" },
    ]);
    const t = (key: string): string => (key === "admin.test.mode_a" ? "Mode A" : key);
    el.env = { ...env({ name: "Mains" }), t };
    await el.updateComplete;
    const again = fieldEls(el).find((f) => (f as unknown as { control: string }).control === "choice")!;
    expect((again as unknown as { choices: { label: string }[] }).choices[0]!.label).toBe("Mode A");
  });

  it("renders nothing while env or fields are unset", async () => {
    const el = await mount<Editor>("ls-admin-item-editor", {});
    expect(root(el).querySelector("section")).toBeNull();
    expect(root(el).textContent!.trim()).toBe("");
  });

  it("uses logical CSS only", () => {
    const css = (LsAdminItemEditor.styles as unknown as { cssText: string }[]).map((s) => s.cssText).join("\n");
    expect(physicalDeclarations(css)).toEqual([]);
  });
});

describe("ls-admin-item-editor cards", () => {
  const cardFields: ItemFields = {
    type: "source",
    cards: true,
    topics: ["name", "limits", "gen", "advanced"],
    topicSpecs: {
      advanced: { help: "admin.test.adv_help" },
      gen: { gate: { key: "out", label: "admin.test.gate", helpOff: "admin.test.gate_off" } },
    },
    fields: [
      { key: "name", control: "text", topic: "name", label: "admin.test.name" },
      { key: "a", control: "number", topic: "limits", label: "admin.test.a", sub: "admin.test.sub1", pair: true },
      { key: "b", control: "number", topic: "limits", label: "admin.test.b", sub: "admin.test.sub1", pair: true },
      { key: "c", control: "number", topic: "limits", label: "admin.test.c", sub: "admin.test.sub2" },
      {
        key: "d",
        control: "number",
        topic: "limits",
        label: "admin.test.d",
        sub: "admin.test.sub2",
        more: "admin.test.more.limits",
      },
      { key: "out", control: "text", topic: "gen", label: "admin.test.out" },
      { key: "run", control: "number", topic: "gen", label: "admin.test.run" },
      { key: "adv", control: "number", topic: "advanced", advanced: true, label: "admin.test.adv" },
    ],
  };
  const cprops = (over: Record<string, unknown> = {}): Record<string, unknown> => ({
    fields: cardFields,
    env: env({ name: "Mains" }),
    errors: {},
    resetKey: 0,
    ...over,
  });
  const card = (el: Editor, topic: string): HTMLElement | null => root(el).querySelector(`[data-card="${topic}"]`);
  const keysIn = (node: ParentNode | null): string[] =>
    [...(node?.querySelectorAll<HTMLElement>("[data-field]") ?? [])].map((f) => f.dataset["field"]!);

  it("cards layout puts each topic in a card", async () => {
    const el = await mount<Editor>("ls-admin-item-editor", cprops());
    const cards = [...root(el).querySelectorAll("ls-card")];
    expect(cards.map((c) => c.getAttribute("data-card"))).toEqual(["name", "limits", "gen", "advanced"]);
    expect(root(el).querySelector("section")).toBeNull();
    expect(keysIn(card(el, "name"))).toEqual(["name"]);
  });

  it("advanced is a closed card with its help", async () => {
    const el = await mount<Editor>("ls-admin-item-editor", cprops());
    const adv = card(el, "advanced")!;
    expect(keysIn(adv)).toEqual([]);
    expect(adv.textContent).toContain("admin.test.adv_help");
    adv.querySelector<HTMLElement>("[data-toggle]")!.click();
    await el.updateComplete;
    expect(keysIn(card(el, "advanced"))).toEqual(["adv"]);
  });

  it("fields with one sub share one heading", async () => {
    const el = await mount<Editor>("ls-admin-item-editor", cprops());
    const heads = [...card(el, "limits")!.querySelectorAll(".ls-sub")].map((h) => h.textContent!.trim());
    expect(heads).toEqual(["admin.test.sub1", "admin.test.sub2"]);
    expect(card(el, "limits")!.querySelectorAll(".ls-pair")).toHaveLength(1);
  });

  it("more hides its fields until opened", async () => {
    const el = await mount<Editor>("ls-admin-item-editor", cprops());
    expect(keysIn(card(el, "limits"))).toEqual(["a", "b", "c"]);
    const more = card(el, "limits")!.querySelector<HTMLElement>('[data-more="limits"]')!;
    expect(more.textContent).toContain("admin.test.more.limits");
    more.click();
    await el.updateComplete;
    expect(keysIn(card(el, "limits"))).toEqual(["a", "b", "c", "d"]);
  });

  it("a run of group-paired fields shares one row", async () => {
    const group: ItemFields = {
      type: "source",
      cards: true,
      topics: ["limits"],
      fields: ["a", "b", "c"].map((key) => ({
        key,
        control: "number" as const,
        topic: "limits",
        label: `admin.test.${key}`,
        pair: "group" as const,
      })),
    };
    const el = await mount<Editor>("ls-admin-item-editor", cprops({ fields: group }));
    const rows = card(el, "limits")!.querySelectorAll(".ls-pair");
    expect(rows).toHaveLength(1);
    expect(keysIn(rows[0] ?? null)).toEqual(["a", "b", "c"]);
  });

  it("a piece can sit before a field", async () => {
    const piece = (key: string, before?: string) => ({
      topic: "limits",
      key,
      errorKeys: [key],
      ...(before === undefined ? {} : { before }),
      render: () => html`<i data-piece=${key}></i>`,
    });
    const placed: ItemFields = {
      type: "source",
      cards: true,
      topics: ["limits"],
      fields: ["a", "b"].map((key) => ({
        key,
        control: "number" as const,
        topic: "limits",
        label: `admin.test.${key}`,
      })),
      special: [piece("after"), piece("first", "a")],
    };
    const el = await mount<Editor>("ls-admin-item-editor", cprops({ fields: placed }));
    const order = [...card(el, "limits")!.querySelectorAll<HTMLElement>("[data-field], [data-piece]")].map(
      (n) => n.dataset["field"] ?? n.dataset["piece"]
    );
    expect(order).toEqual(["first", "a", "b", "after"]);
  });

  it("an error behind More opens it", async () => {
    const el = await mount<Editor>("ls-admin-item-editor", cprops({ errors: { d: "out_of_range" } }));
    expect(keysIn(card(el, "limits"))).toContain("d");
  });

  it("an error in Advanced opens the card", async () => {
    const el = await mount<Editor>("ls-admin-item-editor", cprops({ errors: { adv: "out_of_range" } }));
    expect(keysIn(card(el, "advanced"))).toEqual(["adv"]);
  });

  it("a gate shows only its switch while off", async () => {
    const el = await mount<Editor>("ls-admin-item-editor", cprops());
    const gen = card(el, "gen")!;
    expect(keysIn(gen)).toEqual([]);
    expect(gen.querySelector("ls-switch")).not.toBeNull();
    expect((gen.querySelector("ls-switch") as unknown as { description: string }).description).toBe(
      "admin.test.gate_off"
    );
  });

  it("a gate is on when its key is set", async () => {
    const el = await mount<Editor>("ls-admin-item-editor", cprops({ env: env({ out: "switch.x" }) }));
    expect(keysIn(card(el, "gen"))).toEqual(["out", "run"]);
  });

  it("turning a gate on shows its fields and writes nothing", async () => {
    const el = await mount<Editor>("ls-admin-item-editor", cprops());
    const change = listen("ls-item-change");
    card(el, "gen")!
      .querySelector<HTMLElement>("ls-switch")!
      .dispatchEvent(new CustomEvent("ls-switch-change", { detail: { checked: true } }));
    await el.updateComplete;
    expect(keysIn(card(el, "gen"))).toEqual(["out", "run"]);
    expect(change.seen).toHaveLength(0);
    change.stop();
  });

  it("turning a gate off writes the gate key as null", async () => {
    const el = await mount<Editor>("ls-admin-item-editor", cprops({ env: env({ out: "switch.x" }) }));
    const change = listen("ls-item-change");
    card(el, "gen")!
      .querySelector<HTMLElement>("ls-switch")!
      .dispatchEvent(new CustomEvent("ls-switch-change", { detail: { checked: false } }));
    expect(change.seen.map((e) => e.detail as ItemChangeDetail)).toEqual([{ id: "t1", key: "out", value: null }]);
    change.stop();
  });

  it("unplaced errors show one alert on top", async () => {
    const el = await mount<Editor>(
      "ls-admin-item-editor",
      cprops({ errors: { base: "name_required", zzz: "out_of_range" } })
    );
    expect(root(el).querySelectorAll("ls-alert")).toHaveLength(1);
    expect(root(el).querySelector("ls-alert")!.getAttribute("tone")).toBe("error");
  });

  it("focusField opens a closed More and focuses the field", async () => {
    const el = await mount<Editor>("ls-admin-item-editor", cprops());
    expect(await el.focusField("d")).toBe(true);
    const field = root(el).querySelector<HTMLElement>('[data-field="d"]')!;
    expect(field.shadowRoot!.activeElement).toBe(field.shadowRoot!.querySelector("input"));
    expect(await el.focusField("nope")).toBe(false);
  });

  it("focusField on a segmented field focuses its selected segment", async () => {
    const segFields: ItemFields = {
      type: "source",
      cards: true,
      topics: ["gen"],
      fields: [
        {
          key: "mode",
          control: "choice",
          display: "segmented",
          topic: "gen",
          label: "admin.test.mode",
          choices: [
            { value: "a", label: "admin.test.mode_a" },
            { value: "b", label: "admin.test.mode_a" },
          ],
        },
      ],
    };
    const el = await mount<Editor>("ls-admin-item-editor", cprops({ fields: segFields, env: env({ mode: "b" }) }));
    expect(await el.focusField("mode")).toBe(true);
    const seg = root(el).querySelector('[data-field="mode"]')!.shadowRoot!.querySelector("ls-segmented")!;
    expect(seg.shadowRoot!.activeElement).toBe(seg.shadowRoot!.querySelectorAll("button")[1]);
  });

  it("without cards the editor is unchanged", async () => {
    const el = await mount<Editor>("ls-admin-item-editor", props());
    expect(root(el).querySelector("ls-card")).toBeNull();
    expect(root(el).querySelectorAll("section")).toHaveLength(2);
  });

  it("a piece gets the errors on its own keys and the rest show once under it", async () => {
    const item = { kind: "battery", name: "Battery", battery: { soc_entity: "sensor.soc" } };
    const e = { ...env(item), id: "battery", entryId: "e1" };
    e.hass = { states: {}, callWS: async () => ({ max_output: null, output_power: null }) } as unknown as HomeAssistant;
    const el = await mount<Editor>("ls-admin-item-editor", {
      fields: fieldsOf("source", item),
      env: e,
      errors: {
        "battery.inverter_limit_w": "out_of_range",
        "battery.inverter_output_entity": "not_power_sensor",
        battery: "battery_level_required",
      },
      resetKey: 0,
    });
    const piece = root(el).querySelector("ls-admin-inverter") as HTMLElement & { updateComplete: Promise<boolean> };
    await piece.updateComplete;
    const number = piece.shadowRoot!.querySelector("ls-admin-field") as HTMLElement & { error: string };
    const output = piece.shadowRoot!.querySelector("ls-admin-entity-picker[data-output]") as HTMLElement & {
      error: string;
    };
    expect(number.error).not.toBe("");
    expect(output.error).toBe("Choose a sensor that reports power in W, kW or MW.");
    // the key the piece does not own is placed once; the owned ones are not repeated on top or under the piece
    expect(root(el).querySelectorAll("ls-alert.ls-top")).toHaveLength(0);
    const under = [...root(el).querySelectorAll(".ls-error")].map((x) => x.textContent);
    expect(under.filter((x) => x!.includes("state-of-charge"))).toHaveLength(1);
    expect(under.filter((x) => x!.includes("reports power"))).toHaveLength(0);
  });

  describe("range errors name their limits", () => {
    const cap = (): ItemFields => ({
      type: "source",
      topics: ["limit"],
      fields: [
        {
          key: "cap.max_current_a",
          control: "number",
          topic: "limit",
          unit: "A",
          label: "admin.test.limit",
          errorKeys: ["cap.max_current_a", "max_current_a", "cap"],
        },
        { key: "cap.max_power_w", control: "number", topic: "limit", unit: "kW", scale: 1000, label: "admin.test.run" },
      ],
    });
    const errorOf = (el: Editor, key: string): string =>
      (root(el).querySelector(`[data-field="${key}"]`) as unknown as { error: string }).error;

    it("a number field shows the limits in its unit", async () => {
      const el = await mount<Editor>(
        "ls-admin-item-editor",
        props({
          fields: cap(),
          errors: { "cap.max_current_a": "out_of_range" },
          errorLimits: { "cap.max_current_a": { min: 0.1, max: 10000, unit: "A" } },
        })
      );
      expect(errorOf(el, "cap.max_current_a")).toBe("Enter a value from 0.1 to 10000\u00a0A.");
    });

    it("finds the limit under the error's own key, not the field's", async () => {
      const el = await mount<Editor>(
        "ls-admin-item-editor",
        props({
          fields: cap(),
          errors: { max_current_a: "out_of_range" },
          errorLimits: { max_current_a: { min: 1 } },
        })
      );
      expect(errorOf(el, "cap.max_current_a")).toBe("Enter a value of at least 1\u00a0A.");
    });

    it("a scaled box reads the numbers in the box's unit", async () => {
      const el = await mount<Editor>(
        "ls-admin-item-editor",
        props({
          fields: cap(),
          errors: { "cap.max_power_w": "out_of_range" },
          errorLimits: { "cap.max_power_w": { min: 1, max: 10000000, unit: "W" } },
        })
      );
      expect(errorOf(el, "cap.max_power_w")).toBe("Enter a value from 0.001 to 10000\u00a0kW.");
    });

    it("a field unit that is a function of the env is resolved as the field does", async () => {
      const fn = cap();
      fn.fields[0] = { ...fn.fields[0]!, unit: () => "°F" };
      const el = await mount<Editor>(
        "ls-admin-item-editor",
        props({
          fields: fn,
          errors: { "cap.max_current_a": "out_of_range" },
          errorLimits: { "cap.max_current_a": { min: 1, max: 5, unit: "A" } },
        })
      );
      expect(errorOf(el, "cap.max_current_a")).toBe("Enter a value from 1 to 5\u00a0°F.");
    });

    it("a box without a unit shows the server's", async () => {
      const bare = cap();
      bare.fields[0] = { ...bare.fields[0]!, unit: undefined };
      const el = await mount<Editor>(
        "ls-admin-item-editor",
        props({
          fields: bare,
          errors: { "cap.max_current_a": "out_of_range" },
          errorLimits: { "cap.max_current_a": { min: 1, max: 5, unit: "A" } },
        })
      );
      expect(errorOf(el, "cap.max_current_a")).toBe("Enter a value from 1 to 5\u00a0A.");
    });

    it("an error without a limit keeps the short text", async () => {
      const el = await mount<Editor>(
        "ls-admin-item-editor",
        props({ fields: cap(), errors: { "cap.max_current_a": "out_of_range" } })
      );
      expect(errorOf(el, "cap.max_current_a")).toBe("Outside the allowed range.");
    });

    it("a piece says how its limits are shown; without that, the server's unit", async () => {
      const piece = (limitDisplay?: SpecialPiece["limitDisplay"]): ItemFields => ({
        type: "load",
        topics: ["basics"],
        fields: [],
        special: [
          {
            topic: "basics",
            key: "action",
            errorKeys: ["action"],
            render: () => html`<i></i>`,
            ...(limitDisplay === undefined ? {} : { limitDisplay }),
          },
        ],
      });
      const limits = { action: { min: 16, max: 30, unit: "°C" } };
      const plain = await mount<Editor>(
        "ls-admin-item-editor",
        props({ fields: piece(), errors: { action: "out_of_range" }, errorLimits: limits })
      );
      expect(root(plain).querySelector(".ls-error")!.textContent).toBe("Enter a value from 16 to 30\u00a0°C.");
      const shown = await mount<Editor>(
        "ls-admin-item-editor",
        props({ fields: piece(() => ({ unit: "°F" })), errors: { action: "out_of_range" }, errorLimits: limits })
      );
      expect(root(shown).querySelector(".ls-error")!.textContent).toBe("Enter a value from 16 to 30\u00a0°F.");
    });

    it("the real load action piece uses Home Assistant's temperature unit", async () => {
      const item = { name: "AC", action: { kind: "set_temperature", value: 99 } };
      const e = {
        ...env(item),
        id: "l1",
        hass: { states: {}, config: { unit_system: { temperature: "°F" } } } as unknown as HomeAssistant,
      };
      const el = await mount<Editor>("ls-admin-item-editor", {
        fields: fieldsOf("load", item),
        env: e,
        errors: { action: "out_of_range" },
        errorLimits: { action: { min: 16, max: 30, unit: "°C" } },
        resetKey: 0,
      });
      expect(root(el).textContent).toContain("Enter a value from 16 to 30\u00a0°F.");
    });

    it("the inverter's kW box shows kW numbers, also under its own keys", async () => {
      const item = { kind: "battery", name: "Battery", battery: { soc_entity: "sensor.soc", inverter_limit_w: 1 } };
      const e = { ...env(item), id: "battery", entryId: "e1" };
      e.hass = {
        states: {},
        callWS: async () => ({ max_output: null, output_power: null }),
      } as unknown as HomeAssistant;
      const el = await mount<Editor>("ls-admin-item-editor", {
        fields: fieldsOf("source", item),
        env: e,
        errors: { "battery.inverter_limit_w": "out_of_range" },
        errorLimits: { "battery.inverter_limit_w": { min: 100, max: 10000000, unit: "W" } },
        resetKey: 0,
      });
      const piece = root(el).querySelector("ls-admin-inverter") as HTMLElement & { updateComplete: Promise<boolean> };
      await piece.updateComplete;
      const number = piece.shadowRoot!.querySelector("ls-admin-field") as HTMLElement & { error: string };
      expect(number.error).toBe("Enter a value from 0.1 to 10000\u00a0kW.");
    });
  });
});
