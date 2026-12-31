import { afterEach, describe, expect, it } from "vitest";
import { mount } from "../../../components/helpers.test-util";
import { createTranslator } from "../../../i18n";
import type { HomeAssistant } from "../../../types/hass";
import type { Item } from "../../ws";
import { ctx, siteConfig } from "../config.test-util";
import "../ls-admin-item-editor";
import { startDraft } from "../working-copy";
import { fieldsOf, fieldRefs } from "./index";
import type { EditorEnv } from "./types";

type El = HTMLElement & { updateComplete: Promise<boolean> };
const translator = createTranslator("en");
const config = siteConfig();

function envOf(type: "options" | "tier" | "load", id: string, item: Item, over = ctx()): EditorEnv {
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
async function editor(type: "options" | "tier" | "load", id: string, item: Item, over = ctx()): Promise<El> {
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
    expect(text(el)).toContain("House load sensor");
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
    expect(fieldsOf("options", {}).topics).toEqual(["general", "house_load", "advanced"]);
    expect(fieldsOf("tier", {}).topics).toEqual(["tier", "advanced"]);
    expect(fieldsOf("load", {}).topics).toEqual(["target", "action", "power", "advanced"]);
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
    expect(el.shadowRoot!.querySelector("ul.ls-top-errors")?.textContent).toContain("Choose");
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
