import { afterEach, describe, expect, it } from "vitest";
import { mount } from "../../../components/helpers.test-util";
import { createTranslator } from "../../../i18n";
import type { HomeAssistant } from "../../../types/hass";
import type { Item, ItemType } from "../../ws";
import { adminLoad } from "../../fixtures.test-util";
import { ctx, siteConfig } from "../config.test-util";
import "../ls-admin-item-editor";
import { errorKeysOf, placeErrors } from "../errors";
import { buildChanges, setPath, startDraft } from "../working-copy";
import { fieldsOf, fieldRefs } from "./index";
import { isVisible } from "./types";
import type { EditorEnv } from "./types";

type El = HTMLElement & { updateComplete: Promise<boolean> };
const translator = createTranslator("en");
const config = siteConfig();

function envOf(type: ItemType | "options", id: string, item: Item, over = ctx()): EditorEnv {
  return {
    ctx: over,
    draft: startDraft({ ...config, context: over }),
    item,
    id,
    hass: { states: {} } as unknown as HomeAssistant,
    t: translator.t,
    lang: "en",
    ...(type === "load" ? { suggestion: undefined } : {}),
  };
}
async function editor(type: ItemType | "options", id: string, item: Item, over = ctx()): Promise<El> {
  return mount<El>("ls-admin-item-editor", {
    fields: fieldsOf(type, item),
    env: envOf(type, id, item, over),
    errors: {},
    resetKey: 0,
  });
}
const text = (el: El): string => {
  const parts: string[] = [];
  const walk = (root: ParentNode): void => {
    for (const child of root.querySelectorAll("*")) {
      if (child.shadowRoot) {
        parts.push(child.shadowRoot.textContent ?? "");
        for (const i of child.shadowRoot.querySelectorAll("input")) parts.push(`[${(i as HTMLInputElement).value}]`);
        walk(child.shadowRoot);
      }
    }
  };
  parts.push(el.shadowRoot!.textContent ?? "");
  walk(el.shadowRoot!);
  return parts.join(" ");
};
const keysShown = (el: El): string[] => {
  const labels = [
    ...el.shadowRoot!.querySelectorAll<HTMLElement & { label: string }>("ls-admin-field, ls-admin-entity-picker"),
  ];
  return labels.map((x) => x.label);
};

afterEach(() => void (document.body.innerHTML = ""));

describe("field lists", () => {
  it("the options list renders the fixture site", async () => {
    const el = await editor("options", "options", config.options);
    expect(text(el)).toContain("[100]");
  });

  it("each tier and load of the fixture renders and shows its values", async () => {
    for (const [id, tier] of Object.entries(config.tiers)) {
      const el = await editor("tier", id, tier);
      expect(text(el)).toContain(String(tier["name"]));
    }
    for (const [id, load] of Object.entries(config.loads)) {
      const el = await editor("load", id, load);
      expect(text(el)).toContain(String(load["name"]));
    }
  });

  it("the stored action kind shows for a load with a suggestion", async () => {
    const item = config.loads["l2"]!;
    const e = envOf("load", "l2", item);
    e.suggestion = {
      name: "AC office",
      kinds: ["turn_off", "set_hvac_mode"],
      values: { set_hvac_mode: { options: ["off", "cool"] } },
      default_action: null,
      defaults: {},
      power_entity: null,
      related_entities: [],
      next_order: null,
    };
    const el = await mount<El>("ls-admin-item-editor", {
      fields: fieldsOf("load", item),
      env: e,
      errors: {},
      resetKey: 0,
    });
    const action = el.shadowRoot!.querySelector("ls-admin-load-action") as El;
    await action.updateComplete;
    const select = action.shadowRoot!.querySelector("select")!;
    expect(select.value).toBe("set_hvac_mode");
  });

  it("battery fields follow the context", async () => {
    const off = ctx({ has_battery: false });
    const tier = await editor("tier", "t1", config.tiers["t1"]!, off);
    expect(tier.shadowRoot!.querySelector("ls-admin-tier-preset")).toBeNull();
    const refs = fieldRefs("tier", config.tiers["t1"]!, off).map((r) => r.key);
    expect(refs).not.toContain("shed_below");
    expect(refs).not.toContain("band_applies_on");
    expect(fieldRefs("options", {}, off).map((r) => r.key)).not.toContain("battery_floor_pct");
    expect(fieldRefs("options", {}, ctx()).map((r) => r.key)).toContain("battery_floor_pct");
    expect(fieldRefs("tier", {}, ctx()).map((r) => r.key)).toContain("band_applies_on");
  });

  it("a voltage band has its own unit and maximum and no preset", async () => {
    const volts = ctx({ band_unit: "V" });
    const shed = fieldsOf("tier", {}).fields.find((f) => f.key === "shed_below")!;
    const e = envOf("tier", "t1", {}, volts);
    expect(typeof shed.unit === "function" ? shed.unit(e) : shed.unit).toBe("V");
    expect(typeof shed.max === "function" ? shed.max(e) : shed.max).toBe(1000);
    const el = await editor("tier", "t1", config.tiers["t1"]!, volts);
    expect(el.shadowRoot!.querySelector("ls-admin-tier-preset")).toBeNull();
  });

  it("the preset shows for a percent band", async () => {
    const el = await editor("tier", "t1", config.tiers["t1"]!);
    expect(el.shadowRoot!.querySelector("ls-admin-tier-preset")).not.toBeNull();
  });

  it("the house load entity shows only when measured", async () => {
    const hidden = fieldRefs("options", { house_load: { mode: "derived" } }, ctx()).map((r) => r.key);
    expect(hidden).not.toContain("house_load.entity_id");
    const shown = fieldRefs("options", { house_load: { mode: "measured" } }, ctx()).map((r) => r.key);
    expect(shown).toContain("house_load.entity_id");
    const el = await editor("options", "options", { house_load: { mode: "measured" } });
    expect(keysShown(el).some((l) => l.includes("admin.field.options.house_load.entity_id"))).toBe(false);
    expect(text(el)).toContain("House power sensor");
  });

  it("no field edits monitor_only or group_id", () => {
    for (const type of ["options", "tier", "load"] as const) {
      const keys = fieldsOf(type, {}).fields.map((f) => f.key);
      expect(keys).not.toContain("monitor_only");
      expect(keys).not.toContain("group_id");
    }
  });

  it("the load name is never cleared", () => {
    expect(fieldsOf("load", {}).fields.find((f) => f.key === "name")?.clearable).toBe(false);
    for (const key of ["surge_factor", "min_on_s", "min_off_s"])
      expect(fieldsOf("load", {}).fields.find((f) => f.key === key)?.clearable).toBe(false);
  });

  it("topics follow the forms", () => {
    expect(fieldsOf("options", {}).topics).toEqual(["limits", "house_load", "choices", "notifications", "advanced"]);
    expect(fieldsOf("tier", {}).topics).toEqual(["tier", "band", "devices", "advanced"]);
    expect(fieldsOf("load", {}).topics).toEqual(["now", "target", "action", "power", "advanced"]);
  });

  it("a base error on a load shows at the top, not under the action", async () => {
    const item = config.loads["l2"]!;
    const e = envOf("load", "l2", item);
    const el = await mount<El>("ls-admin-item-editor", {
      fields: fieldsOf("load", item),
      env: e,
      errors: { base: "action_required" },
      resetKey: 0,
    });
    expect((el.shadowRoot!.querySelector("ls-alert") as unknown as { text: string }).text).toContain("Choose");
    expect(el.shadowRoot!.querySelector("ls-admin-load-action + .ls-error")).toBeNull();
  });

  it("the house load sensor is not rendered unless the mode is measured", async () => {
    for (const mode of ["derived", "none", undefined]) {
      const el = await editor("options", "options", mode === undefined ? {} : { house_load: { mode } });
      expect(text(el)).not.toContain("House load sensor");
      document.body.innerHTML = "";
    }
  });
});

const SOURCES: Record<string, Item> = {
  watchedGen: {
    kind: "generator",
    name: "Generator",
    flow: { entity_id: "sensor.generator_power", role: "flow", threshold: 50, sign: 1, max_age_s: 120 },
    cap: { max_current_a: 25, target_pct: 90, profile: "strict", inverter_enforced: false },
    generator: { household_may_start: false },
  },
  controlledGen: {
    kind: "generator",
    name: "Genset",
    flow: { entity_id: "sensor.gen_w", role: "flow", threshold: 50, sign: 1, max_age_s: 120 },
    generator: {
      output_entity: "switch.gen",
      output_mode: "hold",
      household_may_start: true,
      min_run_s: 1800,
      starting: { entity_id: "sensor.gen_state", role: "status", state_map: { Cranking: "starting" } },
    },
  },
  invertedGrid: {
    kind: "grid",
    name: "Grid",
    flow: { entity_id: "sensor.grid_power", role: "flow", threshold: 50, sign: -1, max_age_s: 120 },
    evidence: [{ entity_id: "binary_sensor.mains", role: "line_live", max_age_s: 120, on_states: ["on"] }],
  },
  statusGrid: {
    kind: "grid",
    name: "Mains",
    evidence: [
      { entity_id: "sensor.v", role: "line_live", threshold: 115, max_age_s: 120 },
      { entity_id: "sensor.st", role: "status", state_map: { "Grid OK": "connected" } },
    ],
    voltage: { voltage_entity: "sensor.v", nominal_v: 230, min_v: 195.5, pf_estimate: 0.85 },
  },
  battery: {
    kind: "battery",
    name: "Battery",
    battery: { soc_entity: "sensor.soc", power_entity: "sensor.bp", power_sign: -1, capacity_kwh: 10 },
  },
  solar: { kind: "solar", name: "Solar", solar_entities: ["sensor.pv1", "sensor.pv2"] },
};
const topicsOf = (el: El): string[] =>
  [...el.shadowRoot!.querySelectorAll("section[data-topic], ls-card[data-card]")].map(
    (s) => (s.getAttribute("data-topic") ?? s.getAttribute("data-card"))!
  );
/** Open every closed Advanced card and "More ..." line, so the fields behind them render. */
const openAll = async (el: El): Promise<void> => {
  for (let round = 0; round < 3; round++) {
    for (const button of el.shadowRoot!.querySelectorAll<HTMLElement>(
      '[data-toggle][aria-expanded="false"], [data-more][aria-expanded="false"]'
    ))
      button.click();
    await el.updateComplete;
  }
};
const fieldByLabel = (el: El, label: string): HTMLElement & { updateComplete: Promise<boolean> } =>
  [
    ...el.shadowRoot!.querySelectorAll<HTMLElement & { label: string; updateComplete: Promise<boolean> }>(
      "ls-admin-field"
    ),
  ].find((f) => f.label === label)!;

type Focusable = { focusField: (key: string) => Promise<boolean> };

describe("source and input group lists", () => {
  it.each([
    ["watchedGen", ["sensors", "limit", "generator", "advanced"]],
    ["controlledGen", ["sensors", "limit", "generator", "advanced"]],
    ["invertedGrid", ["sensors", "limit", "advanced"]],
    ["statusGrid", ["sensors", "limit", "advanced"]],
    ["battery", ["sensors", "inverter", "advanced"]],
    ["solar", ["sensors"]],
  ])("%s renders with its topics", async (name, topics) => {
    const item = SOURCES[name]!;
    const el = await editor("source", "s1", item);
    expect(topicsOf(el)).toEqual(topics);
    expect(text(el)).toContain(String(item["name"]));
  });

  it("the topics per kind follow the design", () => {
    expect(fieldsOf("source", SOURCES["invertedGrid"]!).topics).toEqual(["sensors", "limit", "advanced"]);
    expect(fieldsOf("source", SOURCES["watchedGen"]!).topics).toEqual(["sensors", "limit", "generator", "advanced"]);
    expect(fieldsOf("source", SOURCES["battery"]!).topics).toEqual(["sensors", "inverter", "advanced"]);
    expect(fieldsOf("source", SOURCES["solar"]!).topics).toEqual(["sensors"]);
  });

  it("the special pieces have their final topics, keys and error keys", () => {
    const grid = fieldsOf("source", SOURCES["invertedGrid"]!);
    const sensors = grid.special!.find((p) => p.key === "sensors")!;
    expect(sensors.topic).toBe("sensors");
    expect(sensors.errorKeys).toEqual(["sensors", "flow", "evidence", "voltage", "battery", "solar_entities"]);
    const shared = grid.special!.find((p) => p.key === "group")!;
    expect([shared.topic, shared.errorKeys]).toEqual(["sensors", ["group"]]);
    const group = fieldsOf("input_group", {});
    expect(group.special!.find((p) => p.key === "input_present")!.topic).toBe("mode");
    const input = group.special!.find((p) => p.key === "input_present")!;
    expect(input.refs).toEqual([
      "input_present.entity_id",
      "input_present.role",
      "input_present.threshold",
      "input_present.on_states",
      "input_present.max_age_s",
    ]);
    const position = group.special!.find((p) => p.key === "position")!;
    expect([position.topic, position.errorKeys]).toEqual(["mode", ["position"]]);
  });

  it("the battery's Inverter card is one piece that owns the limit keys", () => {
    const battery = fieldsOf("source", SOURCES["battery"]!);
    const piece = battery.special!.find((p) => p.key === "inverter")!;
    expect(piece.topic).toBe("inverter");
    expect(piece.refs).toEqual([
      "battery.inverter_limit_w",
      "battery.inverter_limit_entity",
      "battery.inverter_output_entity",
    ]);
    expect(piece.errorKeys).toEqual([...piece.refs!, "battery"]);
    expect(battery.fields.map((f) => f.key)).toEqual(["name", "battery.power_sign", "battery.capacity_kwh"]);
    expect(battery.topicSpecs?.["advanced"]?.help).toBe("admin.help.source.battery.advanced");
    const refs = fieldRefs("source", SOURCES["battery"]!, ctx()).map((r) => r.key);
    // A source's battery keys fold into one whole ref.
    expect(refs).toContain("battery");
  });

  it("focusField reaches the limit number, and the picker in sensor mode", async () => {
    const el = (await editor("source", "s1", SOURCES["battery"]!)) as El & Focusable;
    expect(await el.focusField("battery.inverter_limit_w")).toBe(true);
    const piece = el.shadowRoot!.querySelector<HTMLElement>("ls-admin-inverter")!;
    const field = piece.shadowRoot!.querySelector<HTMLElement>("ls-admin-field")!;
    expect(field.shadowRoot!.activeElement).toBe(field.shadowRoot!.querySelector("input"));
    const sensor = (await editor("source", "s1", {
      ...SOURCES["battery"]!,
      battery: { soc_entity: "sensor.soc", inverter_limit_entity: "sensor.rated" },
    })) as El & Focusable;
    expect(await sensor.focusField("battery.inverter_limit_w")).toBe(true);
    const picker = sensor
      .shadowRoot!.querySelector("ls-admin-inverter")!
      .shadowRoot!.querySelector<HTMLElement>("ls-admin-entity-picker[data-limit]")!;
    expect(picker.shadowRoot!.activeElement).not.toBeNull();
  });

  it("the flow direction is a number, not text", async () => {
    const el = await editor("source", "s1", SOURCES["invertedGrid"]!);
    await openAll(el);
    const field = fieldByLabel(el, "Power flow direction");
    await field.updateComplete;
    const select = field.shadowRoot!.querySelector("select")!;
    expect(select.value).toBe("-1");
    const seen: unknown[] = [];
    el.addEventListener("ls-item-change", (e) => seen.push((e as CustomEvent).detail));
    select.value = "1";
    select.dispatchEvent(new Event("change"));
    expect(seen).toEqual([{ id: "s1", key: "flow.sign", value: 1 }]);
  });

  it("flow, line and voltage fields follow the stored shape", () => {
    const keys = (item: Item): string[] => fieldRefs("source", item, ctx()).map((r) => r.key);
    expect(keys(SOURCES["watchedGen"]!)).toContain("flow");
    expect(keys(SOURCES["statusGrid"]!)).toContain("voltage");
    const live = (item: Item) =>
      fieldsOf("source", item)
        .fields.filter((f) => f.key.startsWith("evidence:line_live"))
        .filter((f) => f.visible?.(ctx(), item) !== false)
        .map((f) => f.key);
    expect(live(SOURCES["statusGrid"]!)).toEqual(["evidence:line_live.threshold", "evidence:line_live.max_age_s"]);
    expect(live(SOURCES["invertedGrid"]!)).toEqual(["evidence:line_live.on_states", "evidence:line_live.max_age_s"]);
  });

  it("fieldRefs fold the evidence fields into one whole ref", () => {
    for (const name of ["invertedGrid", "statusGrid", "controlledGen"]) {
      const refs = fieldRefs("source", SOURCES[name]!, ctx()).map((r) => r.key);
      expect(refs.filter((k) => k === "evidence")).toHaveLength(1);
      expect(refs.filter((k) => k.startsWith("evidence:"))).toEqual([]);
      expect(refs.filter((k) => /^(flow|voltage|battery)\./.test(k))).toEqual([]);
    }
    const refs = fieldRefs("source", SOURCES["controlledGen"]!, ctx()).map((r) => r.key);
    expect(refs).toContain("generator.output_entity");
    expect(refs).toContain("generator.starting");
    expect(fieldRefs("source", SOURCES["solar"]!, ctx()).map((r) => r.key)).toContain("solar_entities");
  });

  it("the tolerant fields show only for the tolerant profile", () => {
    const keys = (profile: string) => fieldRefs("source", { kind: "grid", cap: { profile } }, ctx()).map((r) => r.key);
    expect(keys("strict")).not.toContain("cap.tolerant_over_pct");
    expect(keys("tolerant")).toEqual(expect.arrayContaining(["cap.tolerant_over_pct", "cap.tolerant_duration_s"]));
  });

  it("the battery level conditions need a battery, in the band unit", () => {
    const gen = SOURCES["controlledGen"]!;
    expect(fieldRefs("source", gen, ctx()).map((r) => r.key)).toContain("generator.start_soc_below");
    const off = fieldRefs("source", gen, ctx({ has_battery: false })).map((r) => r.key);
    for (const key of ["start_soc_below", "stop_soc_above", "quiet_start_soc_below"])
      expect(off).not.toContain(`generator.${key}`);
    const start = fieldsOf("source", gen).fields.find((f) => f.key === "generator.start_soc_below")!;
    const unit = start.unit as (env: EditorEnv) => string;
    expect(unit(envOf("source", "s", gen, ctx({ band_unit: "V" })))).toBe("V");
  });

  it("the generator timings show in minutes and store seconds", async () => {
    const field = fieldsOf("source", SOURCES["controlledGen"]!).fields.find((f) => f.key === "generator.min_run_s")!;
    expect([field.unit, field.scale]).toEqual(["min", 60]);
    const el = await editor("source", "s1", SOURCES["controlledGen"]!);
    await openAll(el);
    const shown = fieldByLabel(el, "Minimum run");
    await shown.updateComplete;
    expect(shown.shadowRoot!.querySelector("input")!.value).toBe("30");
  });

  it("the state maps render with translated choices", async () => {
    const el = await editor("source", "s1", SOURCES["controlledGen"]!);
    await openAll(el);
    const map = el.shadowRoot!.querySelector("ls-admin-state-map") as El & { choices: { label: string }[] };
    expect(map.choices.map((c) => c.label)).toEqual(["Connected", "Running", "Starting", "Off"]);
    const status = await editor("source", "s2", SOURCES["statusGrid"]!);
    await openAll(status);
    const mapped = status.shadowRoot!.querySelector("ls-admin-state-map") as El & { value: Record<string, string> };
    expect(mapped.value).toEqual({ "Grid OK": "connected" });
    const none = await editor("source", "s3", SOURCES["invertedGrid"]!);
    await openAll(none);
    expect(none.shadowRoot!.querySelector("ls-admin-state-map")).toBeNull();
  });

  it("a state map edit goes out as the whole starting value", async () => {
    const el = await editor("source", "s1", SOURCES["controlledGen"]!);
    await openAll(el);
    const seen: { key: string; value: unknown }[] = [];
    el.addEventListener("ls-item-change", (e) => seen.push((e as CustomEvent).detail));
    const map = el.shadowRoot!.querySelector("ls-admin-state-map") as El;
    await map.updateComplete;
    const select = map.shadowRoot!.querySelector("select")!;
    select.value = "running";
    select.dispatchEvent(new Event("change"));
    expect(seen).toHaveLength(1);
    expect(seen[0]!.key).toBe("generator.starting");
    expect(seen[0]!.value).toEqual({
      entity_id: "sensor.gen_state",
      role: "status",
      state_map: { Cranking: "running" },
    });
  });

  it("the stop-when choices are the other grid and generator sources", () => {
    const field = fieldsOf("source", SOURCES["controlledGen"]!).fields.find(
      (f) => f.key === "generator.stop_when_source_available"
    )!;
    const choices = (field.choices as (env: EditorEnv) => { value: string }[])(
      envOf("source", "gen", SOURCES["controlledGen"]!)
    );
    expect(choices.map((c) => c.value)).toEqual(["grid"]);
  });

  describe("input group", () => {
    const group = config.input_groups["g1"]!;
    it("renders its topics", async () => {
      const el = await editor("input_group", "g1", group);
      expect(topicsOf(el)).toEqual(["members", "mode"]);
      expect(fieldsOf("input_group", group).topics).toEqual(["members", "mode"]);
    });

    it("preferred shows only for the automatic transfer switch", () => {
      const keys = (item: Item) => fieldRefs("input_group", item, ctx()).map((r) => r.key);
      expect(keys({ members: ["grid", "gen"], mode: "manual" })).not.toContain("preferred");
      expect(keys({ members: ["grid", "gen"] })).not.toContain("preferred");
      expect(keys({ members: ["grid", "gen"], mode: "ats" })).toContain("preferred");
    });

    it("the member choices leave out sources of another group", () => {
      const e = envOf("input_group", "g1", group);
      e.draft.working.input_groups["g2"] = { name: "Other", members: ["extra"] };
      e.draft.working.sources["extra"] = { kind: "grid", name: "Extra" };
      e.draft.working.sources["solo"] = { kind: "generator", name: "Solo" };
      const field = fieldsOf("input_group", group).fields.find((f) => f.key === "members")!;
      const values = (field.choices as (env: EditorEnv) => { value: string }[])(e).map((c) => c.value);
      expect(values).toEqual(expect.arrayContaining(["grid", "gen", "solo"]));
      expect(values).not.toContain("extra");
      expect(values).not.toContain("battery");
    });

    it("refs keep input_present dotted and position and members whole", () => {
      const refs = fieldRefs(
        "input_group",
        { ...group, input_present: { entity_id: "sensor.v", threshold: 115 } },
        ctx()
      ).map((r) => r.key);
      expect(refs).toEqual(
        expect.arrayContaining([
          "name",
          "members",
          "mode",
          "input_present.entity_id",
          "input_present.threshold",
          "input_present.max_age_s",
          "position",
        ])
      );
      expect(refs).not.toContain("input_present");
      expect(refs).toContain("input_present.on_states");
    });
  });
});

describe("input group page as cards", () => {
  const group = config.input_groups["g1"]!;
  const cardOf = (el: El, topic: string): HTMLElement => el.shadowRoot!.querySelector(`[data-card="${topic}"]`)!;
  const shown = (node: ParentNode): string[] =>
    [...node.querySelectorAll<HTMLElement>("[data-field]")].map((f) => f.dataset["field"]!);
  const membersOf = (el: El) =>
    cardOf(el, "members").querySelector<HTMLElement & { updateComplete: Promise<boolean> }>('[data-field="members"]')!;
  const withSpare = (): EditorEnv => {
    const e = envOf("input_group", "g1", group);
    e.draft.working.sources["gen2"] = { kind: "generator", name: "Second generator" };
    return e;
  };
  const mountWith = (e: EditorEnv, errors: Record<string, string> = {}): Promise<El> =>
    mount<El>("ls-admin-item-editor", { fields: fieldsOf("input_group", e.item), env: e, errors, resetKey: 0 });

  it("a group has the drawn cards", async () => {
    expect(fieldsOf("input_group", group).cards).toBe(true);
    const el = await editor("input_group", "g1", group);
    expect(topicsOf(el)).toEqual(["members", "mode"]);
    const t = text(el);
    expect(t).toContain("Name and sources");
    expect(t).toContain("Sources that reach the house through this one inverter input.");
    expect(t).toContain("How the input switches");
    expect(t).toContain("By hand");
    expect(t).toContain("Automatic switch");
    expect(t).toContain("Automatic: a transfer switch picks the source by itself.");
    expect(t).not.toContain("Switch position");
  });

  it("members show as chips", async () => {
    const el = await editor("input_group", "g1", group);
    const members = membersOf(el);
    expect(members.getAttribute("data-field")).toBe("members");
    const chips = [...members.shadowRoot!.querySelectorAll(".ls-chip")];
    expect(chips.map((c) => c.textContent!.replace(/\s+/g, " ").trim())).toEqual(["Grid ✕", "Gen ✕"]);
    const seen: unknown[] = [];
    el.addEventListener("ls-item-change", (e) => seen.push((e as CustomEvent).detail));
    members.shadowRoot!.querySelector<HTMLElement>(".ls-chip button")!.click();
    expect(seen).toEqual([{ id: "g1", key: "members", value: ["gen"] }]);
  });

  it("add source shows only while another source could join", async () => {
    const none = await editor("input_group", "g1", group);
    expect(membersOf(none).shadowRoot!.querySelector("[data-add]")).toBeNull();
    const el = await mountWith(withSpare());
    const members = membersOf(el);
    const add = members.shadowRoot!.querySelector<HTMLElement & { label: string }>("[data-add]")!;
    expect(add.label).toBe("+ Add source");
    add.click();
    await members.updateComplete;
    const select = members.shadowRoot!.querySelector<HTMLSelectElement>("select[data-add-choice]")!;
    expect([...select.options].map((o) => o.value)).toEqual(["", "gen2"]);
    const seen: unknown[] = [];
    el.addEventListener("ls-item-change", (e) => seen.push((e as CustomEvent).detail));
    select.value = "gen2";
    select.dispatchEvent(new Event("change"));
    expect(seen).toEqual([{ id: "g1", key: "members", value: ["grid", "gen", "gen2"] }]);
  });

  it("escape hides the source choice again", async () => {
    const el = await mountWith(withSpare());
    const members = membersOf(el);
    members.shadowRoot!.querySelector<HTMLElement>("[data-add]")!.click();
    await members.updateComplete;
    members
      .shadowRoot!.querySelector("select[data-add-choice]")!
      .dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    await members.updateComplete;
    expect(members.shadowRoot!.querySelector("select[data-add-choice]")).toBeNull();
    expect(members.shadowRoot!.querySelector("[data-add]")).not.toBeNull();
  });

  it("preferred source shows only for an automatic switch", async () => {
    const manual = await editor("input_group", "g1", { ...group, mode: "manual" });
    expect(shown(cardOf(manual, "mode"))).toEqual(["mode"]);
    const ats = await editor("input_group", "g1", { ...group, mode: "ats" });
    expect(shown(cardOf(ats, "mode"))).toEqual(["mode", "preferred"]);
    const mode = cardOf(ats, "mode").querySelector<HTMLElement & { display: string }>('[data-field="mode"]')!;
    expect(mode.display).toBe("segmented");
    expect(text(ats)).toContain("The source the switch chooses when both are there.");
  });

  it("input and position sensors are collapsed", async () => {
    const el = await editor("input_group", "g1", group);
    const card = cardOf(el, "mode");
    expect(card.querySelector("ls-admin-group-input")).toBeNull();
    expect(card.querySelector("ls-admin-group-position")).toBeNull();
    const more = card.querySelector<HTMLElement>('[data-more="input_sensors"]')!;
    expect(more.textContent).toContain("Input and position sensors");
    more.click();
    await el.updateComplete;
    expect(card.querySelector("ls-admin-group-input")).not.toBeNull();
    expect(card.querySelector("ls-admin-group-position")).not.toBeNull();
    expect(shown(card)).toEqual(expect.arrayContaining(["input_present.max_age_s"]));
  });

  it("an input sensor error opens them", async () => {
    const e = envOf("input_group", "g1", group);
    const el = await mountWith(e, { input_present: "required" });
    expect(cardOf(el, "mode").querySelector("ls-admin-group-input")).not.toBeNull();
    const pos = await mountWith(envOf("input_group", "g1", group), { position: "required" });
    expect(cardOf(pos, "mode").querySelector("ls-admin-group-position")).not.toBeNull();
  });
});

describe("source diffs, error routing and the starting sensor", () => {
  const nameOf = (entityId: string): string => entityId;
  const refsOf = (type: ItemType | "options", item: Item) => fieldRefs(type, item, ctx());
  const draftWith = (item: Item) => startDraft({ ...siteConfig(), sources: { s1: item }, input_groups: {} });

  it.each(Object.keys(SOURCES))("an unedited %s source sends nothing", (name) => {
    expect(buildChanges(draftWith(SOURCES[name]!), refsOf, nameOf)).toEqual({ items: [] });
  });

  it("editing the flow threshold sends the whole flow section once, and never a group", () => {
    const draft = draftWith(SOURCES["invertedGrid"]!);
    draft.working.sources["s1"] = setPath(draft.working.sources["s1"]!, "flow.threshold", 300);
    const changes = buildChanges(draft, refsOf, nameOf);
    expect(changes.items).toEqual([
      {
        op: "update",
        id: "s1",
        set: { flow: { ...(SOURCES["invertedGrid"]!["flow"] as Item), threshold: 300 } },
        unset: [],
      },
    ]);
    expect(JSON.stringify(changes)).not.toContain("group_id");
  });

  function place(item: Item, errors: Record<string, string>) {
    const list = fieldsOf("source", item);
    const env = envOf("source", "s1", item);
    const entries = [
      ...list.fields.map((f) => ({ label: f.key, errorKeys: errorKeysOf(f), visible: isVisible(f, ctx(), item) })),
      ...(list.special ?? []).map((p) => ({
        label: p.key,
        errorKeys: p.errorKeys,
        visible: p.visible === undefined || p.visible(env),
      })),
    ];
    const { byField, top } = placeErrors(errors, entries);
    return { where: [...byField.keys()].map((i) => entries[i]!.label), top };
  }

  it("a hint error lands on the hint state map, not the hint picker", () => {
    const item: Item = {
      ...SOURCES["invertedGrid"]!,
      evidence: [{ entity_id: "sensor.h", role: "hint", state_map: { x: "off" } }],
    };
    expect(place(item, { hint: "invalid_state_map" })).toEqual({ where: ["evidence:hint.state_map"], top: [] });
  });

  it("the nominal voltage error lands on nominal_v, and min_v above nominal on min_v", () => {
    const item = SOURCES["statusGrid"]!;
    expect(place(item, { "voltage.nominal_v": "out_of_range" }).where).toEqual(["voltage.nominal_v"]);
    expect(place(item, { voltage: "min_v_above_nominal" }).where).toEqual(["voltage.min_v"]);
  });

  it("the sensors error lands on the sensors piece", () => {
    expect(place(SOURCES["invertedGrid"]!, { sensors: "evidence_required" })).toEqual({
      where: ["sensors"],
      top: [],
    });
    expect(place(SOURCES["battery"]!, { sensors: "battery_level_required" }).where).toEqual(["sensors"]);
  });

  it("changing the starting sensor drops the old state map", async () => {
    const el = await editor("source", "s1", SOURCES["controlledGen"]!);
    await openAll(el);
    const picker = [
      ...el.shadowRoot!.querySelectorAll<HTMLElement & { value: unknown }>("ls-admin-entity-picker"),
    ].find((p) => p.value === "sensor.gen_state")!;
    const seen: unknown[] = [];
    el.addEventListener("ls-item-change", (e) => seen.push((e as CustomEvent).detail));
    picker.dispatchEvent(new CustomEvent("ls-field-change", { detail: { value: "sensor.other" }, bubbles: true }));
    expect(seen).toEqual([
      { id: "s1", key: "generator.starting", value: { entity_id: "sensor.other", role: "status" } },
    ]);
  });
});

describe("grid, generator and solar pages as cards", () => {
  const cardOf = (el: El, topic: string): HTMLElement => el.shadowRoot!.querySelector(`[data-card="${topic}"]`)!;
  const shown = (node: ParentNode): string[] =>
    [...node.querySelectorAll<HTMLElement>("[data-field]")].map((f) => f.dataset["field"]!);
  const open = async (el: El, topic: string, more: string): Promise<void> => {
    cardOf(el, topic).querySelector<HTMLElement>(`[data-more="${more}"]`)!.click();
    await el.updateComplete;
  };
  const limitOf = (item: Item, over = ctx()) => {
    const fields = fieldsOf("source", item);
    return {
      fields,
      env: envOf("source", "s1", item, over),
      by: (key: string) => fields.fields.find((f) => f.key === key)!,
    };
  };
  const helpOf = (item: Item, key: string, over = ctx()): string | undefined => {
    const { env, by } = limitOf(item, over);
    const help = by(key).help;
    return typeof help === "function" ? help(env) : help;
  };

  it("grid and generator have the drawn cards", async () => {
    for (const name of ["invertedGrid", "statusGrid"]) expect(fieldsOf("source", SOURCES[name]!).cards).toBe(true);
    const grid = await editor("source", "s1", SOURCES["invertedGrid"]!);
    expect(topicsOf(grid)).toEqual(["sensors", "limit", "advanced"]);
    const gen = await editor("source", "s1", SOURCES["controlledGen"]!);
    expect(topicsOf(gen)).toEqual(["sensors", "limit", "generator", "advanced"]);
    expect(text(gen)).toContain("Name and sensors");
    expect(text(gen)).toContain("Breaker limit");
    expect(cardOf(gen, "advanced").textContent).toContain(
      "Power flow, line live and voltage tuning, and what each state of a status sensor means."
    );
    expect(cardOf(gen, "sensors").querySelector("ls-admin-shared-input")).not.toBeNull();
    expect(fieldsOf("source", SOURCES["controlledGen"]!).special!.find((p) => p.key === "group")!.topic).toBe(
      "sensors"
    );
  });

  it("the state maps come first in Advanced", async () => {
    const el = await editor("source", "s1", SOURCES["statusGrid"]!);
    await openAll(el);
    const order = [...cardOf(el, "advanced").querySelectorAll<HTMLElement>("ls-admin-state-map, [data-field]")].map(
      (n) => n.dataset["field"] ?? n.localName
    );
    expect(order[0]).toBe("ls-admin-state-map");
    expect(order).toContain("voltage.nominal_v");
  });

  it("solar has only name and sensors", async () => {
    const el = await editor("source", "s1", SOURCES["solar"]!);
    expect(topicsOf(el)).toEqual(["sensors"]);
    expect(shown(cardOf(el, "sensors"))).toEqual(["name"]);
    expect(cardOf(el, "sensors").querySelector("ls-admin-source-sensors")).not.toBeNull();
    expect(text(el)).toContain("Load Shedder uses solar power to keep devices on when there is a surplus.");
  });

  it("breaker size and maximum power sit side by side", async () => {
    const el = await editor("source", "s1", SOURCES["watchedGen"]!);
    const pair = cardOf(el, "limit").querySelector(".ls-pair")!;
    expect(shown(pair)).toEqual(["cap.max_current_a", "cap.max_power_w"]);
    const labels = [...pair.querySelectorAll<HTMLElement & { label: string; placeholder: string }>("ls-admin-field")];
    expect(labels.map((f) => f.label)).toEqual(["Breaker size", "Maximum power"]);
    expect(labels[1]!.placeholder).toBe("No limit");
  });

  it("stay below explains the amps", () => {
    const item = { kind: "grid", cap: { max_current_a: 10, target_pct: 90 } };
    expect(helpOf(item, "cap.target_pct")).toBe(
      "Load Shedder starts switching devices off above 90 % of the breaker: 9 A here."
    );
    expect(helpOf({ kind: "grid", cap: { max_current_a: 16, target_pct: 85 } }, "cap.target_pct")).toContain(
      "13.6 A here"
    );
  });

  it("stay below has no help without a breaker size", () => {
    expect(helpOf({ kind: "grid", cap: { target_pct: 90 } }, "cap.target_pct")).toBeUndefined();
    expect(helpOf({ kind: "grid", cap: { max_current_a: null, target_pct: 90 } }, "cap.target_pct")).toBeUndefined();
  });

  it("inverter toggle follows an unsaved battery", () => {
    const item = SOURCES["invertedGrid"]!;
    const toggle = limitOf(item).by("cap.inverter_enforced");
    expect(isVisible(toggle, ctx({ has_battery: false }), item)).toBe(false);
    // config/validate returns the staged site's context, so an unsaved battery arrives as `has_battery`.
    expect(isVisible(toggle, ctx({ has_battery: true }), item)).toBe(true);
  });

  it("inverter toggle is hidden without a battery", async () => {
    const el = await editor("source", "s1", SOURCES["invertedGrid"]!, ctx({ has_battery: false }));
    expect(shown(cardOf(el, "limit"))).not.toContain("cap.inverter_enforced");
    expect(text(el)).not.toContain("Only shown when the site has a battery.");
    const on = await editor("source", "s2", SOURCES["invertedGrid"]!);
    expect(shown(cardOf(on, "limit"))).toContain("cap.inverter_enforced");
    expect(text(on)).not.toContain("Only shown when the site has a battery.");
  });

  it("the limit sensor shows only when the inverter limits the source", async () => {
    const item = { ...SOURCES["invertedGrid"]!, cap: { inverter_enforced: false } };
    const off = await editor("source", "s1", item);
    expect(shown(cardOf(off, "limit"))).not.toContain("cap.inverter_limit_entity");
    const on = await editor("source", "s2", { ...item, cap: { inverter_enforced: true } });
    const picker = cardOf(on, "limit").querySelector<HTMLElement & { label: string; help: string }>(
      '[data-field="cap.inverter_limit_entity"]'
    )!;
    expect(picker.label).toBe("Inverter's limit for this source (optional)");
    expect(picker.help).toBe("A sensor that states the current the inverter allows from this source.");
    const noBattery = await editor(
      "source",
      "s3",
      { ...item, cap: { inverter_enforced: true } },
      ctx({ has_battery: false })
    );
    expect(shown(cardOf(noBattery, "limit"))).not.toContain("cap.inverter_limit_entity");
  });

  it("profile sits behind More limit settings", async () => {
    const el = await editor("source", "s1", SOURCES["watchedGen"]!);
    expect(shown(cardOf(el, "limit"))).not.toContain("cap.profile");
    const more = cardOf(el, "limit").querySelector<HTMLElement>('[data-more="limits"]')!;
    expect(more.textContent).toContain("More limit settings");
    await open(el, "limit", "limits");
    expect(shown(cardOf(el, "limit"))).toContain("cap.profile");
    const profile = cardOf(el, "limit").querySelector<HTMLElement & { display: string; label: string }>(
      '[data-field="cap.profile"]'
    )!;
    expect([profile.label, profile.display]).toEqual(["When the limit is passed", "segmented"]);
    expect(text(el)).toContain("Act at once");
    expect(text(el)).toContain("Allow a short overload");
    expect(text(el)).toContain("Some breakers hold a small overload for a while.");
  });

  it("tolerant shows allowed overload and for up to", async () => {
    const item = { ...SOURCES["watchedGen"]!, cap: { max_current_a: 25, profile: "tolerant" } };
    const el = await editor("source", "s1", item);
    await open(el, "limit", "limits");
    const fields = [...cardOf(el, "limit").querySelectorAll<HTMLElement & { label: string }>("ls-admin-field")];
    const labels = fields.map((f) => f.label);
    expect(labels).toEqual(expect.arrayContaining(["Allowed overload", "For up to"]));
    const pair = [...cardOf(el, "limit").querySelectorAll(".ls-pair")].find((p) =>
      shown(p).includes("cap.tolerant_over_pct")
    )!;
    expect(shown(pair)).toEqual(["cap.tolerant_over_pct", "cap.tolerant_duration_s"]);
  });

  it("generator control is off for a watched-only generator", async () => {
    const el = await editor("source", "s1", SOURCES["watchedGen"]!);
    const card = cardOf(el, "generator");
    expect(card.querySelector<HTMLElement & { checked: boolean; label: string }>("ls-switch")!.checked).toBe(false);
    expect(card.querySelector("ls-switch")!.getAttribute("data-gate")).toBe("generator");
    expect(shown(card)).toEqual([]);
    expect(card.querySelector<HTMLElement & { description: string }>("ls-switch")!.description).toContain(
      "Off: you start it yourself. Turn on to choose the switch that starts it, and when."
    );
    expect((card.querySelector("ls-switch") as HTMLElement & { label: string }).label).toBe(
      "Load Shedder starts and stops the generator"
    );
    const on = await editor("source", "s2", SOURCES["controlledGen"]!);
    expect(shown(cardOf(on, "generator"))).toContain("generator.output_entity");
  });

  it("toggling control on and off writes nothing", async () => {
    const item = SOURCES["watchedGen"]!;
    const el = await editor("source", "s1", item);
    const draft = startDraft({ ...config, sources: { ...config.sources, s1: item }, context: ctx() });
    const seen: { key: string; value: unknown }[] = [];
    el.addEventListener("ls-item-change", (e) => seen.push((e as CustomEvent).detail));
    const toggle = (checked: boolean): void => {
      cardOf(el, "generator")
        .querySelector<HTMLElement>("ls-switch")!
        .dispatchEvent(new CustomEvent("ls-switch-change", { detail: { checked } }));
    };
    toggle(true);
    await el.updateComplete;
    expect(shown(cardOf(el, "generator"))).toContain("generator.output_entity");
    expect(seen).toEqual([]);
    toggle(false);
    await el.updateComplete;
    draft.working.sources["s1"] = seen.reduce((acc, { key, value }) => setPath(acc, key, value), item);
    expect(
      buildChanges(
        draft,
        (type, it) => fieldRefs(type, it, ctx()),
        (entityId) => entityId
      )
    ).toEqual({ items: [] });
  });

  it("quiet hours and run times are collapsed", async () => {
    const el = await editor("source", "s1", SOURCES["controlledGen"]!);
    const card = cardOf(el, "generator");
    const closed = shown(card);
    for (const key of [
      "generator.quiet_start",
      "generator.quiet_end",
      "generator.min_run_s",
      "generator.max_run_s",
      "generator.cooldown_s",
      "generator.rest_s",
      "generator.fail_start_s",
      "generator.fail_stop_s",
      "generator.start_permission_entity",
    ])
      expect(closed).not.toContain(key);
    expect(closed).toEqual(
      expect.arrayContaining([
        "generator.output_entity",
        "generator.output_mode",
        "generator.warmup_s",
        "generator.start_soc_below",
        "generator.stop_soc_above",
        "generator.start_load_above_w",
        "generator.stop_load_below_w",
        "generator.stop_when_source_available",
        "generator.household_may_start",
      ])
    );
    expect([...card.querySelectorAll("[data-more]")].map((b) => b.textContent!.trim())).toEqual([
      "▸Quiet hours",
      "▸Run times and failure checks",
    ]);
    await open(el, "generator", "quiet");
    expect(shown(cardOf(el, "generator"))).toEqual(
      expect.arrayContaining([
        "generator.quiet_start",
        "generator.quiet_end",
        "generator.quiet_start_soc_below",
        "generator.quiet_start_load_above_w",
      ])
    );
    await open(el, "generator", "runtimes");
    expect(shown(cardOf(el, "generator"))).toEqual(
      expect.arrayContaining(["generator.min_run_s", "generator.max_run_s", "generator.fail_stop_s"])
    );
  });

  it("the starting sensor sits under run times", async () => {
    const el = await editor("source", "s1", SOURCES["controlledGen"]!);
    expect(cardOf(el, "generator").querySelector("ls-admin-state-map")).toBeNull();
    await open(el, "generator", "runtimes");
    const card = cardOf(el, "generator");
    expect(card.querySelector("ls-admin-state-map")).not.toBeNull();
    expect(shown(card)).toContain("generator.start_permission_entity");
    const starting = fieldsOf("source", SOURCES["controlledGen"]!).special!.find(
      (p) => p.key === "generator.starting"
    )!;
    expect([starting.topic, starting.more]).toEqual(["generator", "admin.settings.more.runtimes"]);
  });

  describe("the load page as cards", () => {
    const cardsOf = (el: El): string[] =>
      [...el.shadowRoot!.querySelectorAll<HTMLElement>("[data-card]")].map((c) => c.dataset["card"]!);
    const loadEditor = async (item: Item, live?: ReturnType<typeof adminLoad>): Promise<El> => {
      const e = envOf("load", "l1", item);
      if (live !== undefined) {
        e.live = live;
        e.now = new Date("2027-01-02T12:00:00Z");
      }
      return mount<El>("ls-admin-item-editor", { fields: fieldsOf("load", item), env: e, errors: {}, resetKey: 0 });
    };
    const saved = { name: "AC", entity_id: "climate.ac", tier_id: "t1", power_entity: "sensor.p" };

    it("load page has the drawn cards in order", async () => {
      const el = await loadEditor(saved, adminLoad({ id: "l1" }));
      expect(fieldsOf("load", {}).cards).toBe(true);
      expect(fieldsOf("load", {}).topicSpecs?.["now"]).toEqual({ wide: true, bare: true });
      const withAction = await loadEditor(
        { ...saved, action: { kind: "set_temperature", value: 28 } },
        adminLoad({ id: "l1" })
      );
      expect(cardsOf(withAction)).toEqual(["now", "target", "action", "power", "advanced"]);
      expect(cardsOf(el)).toEqual(["now", "target", "power", "advanced"]);
      // one "Right now" heading: the piece's own card, not a second one around it
      expect(el.shadowRoot!.querySelector("ls-card[data-card='now']")).toBeNull();
    });

    it("the tier box shows the level badge and the tier name", async () => {
      const el = await loadEditor(saved);
      const field = el.shadowRoot!.querySelector("ls-admin-field[data-field='tier_id']") as HTMLElement & {
        shadowRoot: ShadowRoot;
        updateComplete: Promise<boolean>;
      };
      await field.updateComplete;
      const box = field.shadowRoot.querySelector("[data-box]")!;
      const level = config.tiers["t1"]!["level"];
      expect(box.querySelector("[data-level]")!.textContent).toBe(String(level));
      expect(box.textContent).toContain(String(config.tiers["t1"]!["name"]));
      // the choosing control stays a native select
      expect(field.shadowRoot.querySelector("select")).not.toBeNull();
    });

    it("the power sensor is a chip with its live value", async () => {
      const e = envOf("load", "l1", saved);
      e.hass = {
        states: {
          "sensor.p": {
            entity_id: "sensor.p",
            state: "1.1",
            attributes: { friendly_name: "Living room AC power", unit_of_measurement: "kW" },
          },
        },
      } as unknown as HomeAssistant;
      const el = await mount<El>("ls-admin-item-editor", {
        fields: fieldsOf("load", saved),
        env: e,
        errors: {},
        resetKey: 0,
      });
      const picker = el.shadowRoot!.querySelector(
        "ls-admin-entity-picker[data-field='power_entity']"
      ) as HTMLElement & {
        shadowRoot: ShadowRoot;
        updateComplete: Promise<boolean>;
      };
      await picker.updateComplete;
      const chip = picker.shadowRoot.querySelector(".ls-chip")!;
      expect(chip.textContent).toContain("Living room AC power");
      expect(chip.textContent).toContain("1.1 kW");
      expect(chip.querySelector("button")).not.toBeNull();
      expect(picker.shadowRoot.querySelector("button.ls-box")).toBeNull();
      expect(picker.shadowRoot.querySelector<HTMLElement>(".ls-combo")!.hidden).toBe(true);
    });

    it("there is no current-sensor note", () => {
      expect(translator.t("admin.help.load.current_hidden")).toBe("admin.help.load.current_hidden");
    });

    it("no empty action card without a kind to show", async () => {
      const el = await loadEditor(saved);
      expect(cardsOf(el)).not.toContain("action");
    });

    it("right now only for a saved load with a feed row", async () => {
      const without = await loadEditor(saved);
      expect(without.shadowRoot!.querySelector("ls-admin-load-now")).toBeNull();
      const withRow = await loadEditor(saved, adminLoad({ id: "l1", override_allowed: true }));
      const now = withRow.shadowRoot!.querySelector("ls-admin-load-now") as
        (HTMLElement & { draftAllowed: boolean; load: { id: string } }) | null;
      expect(now).not.toBeNull();
      expect(now!.load.id).toBe("l1");
      expect(now!.draftAllowed).toBe(true);
      const off = await loadEditor({ ...saved, override_allowed: false }, adminLoad({ id: "l1" }));
      expect(
        (off.shadowRoot!.querySelector("ls-admin-load-now") as unknown as { draftAllowed: boolean }).draftAllowed
      ).toBe(false);
    });

    it("current sensor hidden while a power sensor is set", async () => {
      const hidden = await loadEditor(saved);
      expect(keysShown(hidden)).not.toContain("Current sensor");
      const shown = await loadEditor({ ...saved, power_entity: "" });
      expect(keysShown(shown)).toContain("Current sensor");
    });

    it("hidden current sensor keeps its stored value", () => {
      const item = { ...saved, current_entity: "sensor.amps" };
      expect(fieldRefs("load", item, ctx()).map((r) => r.key)).not.toContain("current_entity");
      expect(fieldRefs("load", { ...item, power_entity: "" }, ctx()).map((r) => r.key)).toContain("current_entity");
    });

    it("advanced holds surge, times, related and the override switch", async () => {
      const list = fieldsOf("load", {});
      const advanced = list.fields.filter((f) => f.topic === "advanced").map((f) => f.key);
      expect(advanced).toEqual(["surge_factor", "min_on_s", "min_off_s", "related_entities", "override_allowed"]);
      const pairs = list.fields.filter((f) => f.pair === true).map((f) => f.key);
      expect(pairs).toEqual(expect.arrayContaining(["min_on_s", "min_off_s"]));
      expect(list.fields.find((f) => f.key === "override_allowed")?.control).toBe("toggle");
      expect(list.fields.find((f) => f.key === "related_entities")?.display).toBe("chips");
    });

    it("the labels follow the spec", async () => {
      const el = await loadEditor(saved);
      const shown = keysShown(el);
      expect(shown).toEqual(
        expect.arrayContaining([
          "Name",
          "Device to switch",
          "Tier",
          "Switch-off order in its tier",
          "Power sensor",
          "Rated power",
        ])
      );
      const labels = (key: string): string => translator.t(`admin.field.load.${key}`);
      expect(labels("surge_factor")).toBe("Start-up surge");
      expect(labels("min_on_s")).toBe("Stays on at least");
      expect(labels("min_off_s")).toBe("Stays off at least");
      expect(labels("override_allowed")).toBe("People may keep it on or off by hand");
      expect(labels("action")).toBe("What Load Shedder does");
      expect(translator.t("admin.settings.topic.load.now")).toBe("Right now");
      expect(translator.t("admin.settings.topic.load.target")).toBe("Device");
      expect(translator.t("admin.settings.topic.load.action")).toBe("When it is switched off");
    });

    it("the device picker shows the entity id as secondary text, with the spec's help", () => {
      const f = fieldsOf("load", {}).fields.find((x) => x.key === "entity_id")!;
      expect(f.secondary).toBe("entity_id");
      expect(translator.t(f.help as string)).toBe("One device can belong to one load only.");
      const order = fieldsOf("load", {}).fields.find((x) => x.key === "order")!;
      expect(translator.t(order.help as string)).toBe(
        "Lower numbers are switched off first. Leave empty to put it last."
      );
    });
  });
});

describe("site options as cards", () => {
  it("house power sensor only when measured", () => {
    const hidden = fieldRefs("options", { house_load: { mode: "derived" } }, ctx()).map((r) => r.key);
    expect(hidden).not.toContain("house_load.entity_id");
    expect(fieldRefs("options", { house_load: { mode: "measured" } }, ctx()).map((r) => r.key)).toContain(
      "house_load.entity_id"
    );
  });

  it("battery floor only with a battery", () => {
    expect(fieldRefs("options", {}, ctx({ has_battery: false })).map((r) => r.key)).not.toContain("battery_floor_pct");
    expect(fieldRefs("options", {}, ctx()).map((r) => r.key)).toContain("battery_floor_pct");
  });

  it("renders the five cards of the mockup, in order, with the mockup's labels", async () => {
    const el = await editor("options", "options", { house_load: { mode: "measured" }, notify_rate_limit_s: 300 });
    const cards = [...el.shadowRoot!.querySelectorAll("[data-card]")].map((c) => c.getAttribute("data-card"));
    expect(cards).toEqual(["limits", "house_load", "choices", "notifications", "advanced"]);
    expect(keysShown(el)).toEqual([
      "Safety margin",
      "Battery floor",
      "Mains voltage",
      "How Load Shedder knows it",
      "House power sensor",
      "Keep on for",
      "Pause for",
      "Send alerts to",
      "At most one of each kind every",
    ]);
  });

  it("the duration lists are duration chips", () => {
    for (const key of ["override_durations_min", "pause_durations_min"]) {
      const field = fieldsOf("options", {}).fields.find((f) => f.key === key)!;
      expect([field.display, field.addLabel, field.multiple]).toEqual(["chips", "admin.picker.add", true]);
    }
    expect(fieldsOf("options", {}).fields.find((f) => f.key === "notify_targets")!.addLabel).toBe("admin.picker.add");
  });
});
