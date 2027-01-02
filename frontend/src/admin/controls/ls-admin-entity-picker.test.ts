import { afterEach, describe, expect, it, vi } from "vitest";
import { createTranslator } from "../../i18n";
import { listen, mount } from "../../components/helpers.test-util";
import { physicalDeclarations } from "../../lib/css-guard.test-util";
import type { HassEntity, HomeAssistant } from "../../types/hass";
import { LsAdminEntityPicker } from "./ls-admin-entity-picker";

type Picker = LsAdminEntityPicker & { updateComplete: Promise<boolean> };

function ent(id: string, name: string, state = "5", unit = "W"): HassEntity {
  return { entity_id: id, state, attributes: { friendly_name: name, unit_of_measurement: unit } };
}
const hass = {
  states: Object.fromEntries(
    [
      ent("switch.boiler", "Boiler"),
      ent("sensor.boiler_power", "Boiler power"),
      ent("sensor.boiler_temp", "Boiler temperature", "60", "°C"),
      ent("sensor.a", "Alpha"),
      ent("sensor.b", "Beta"),
    ].map((e) => [e.entity_id, e])
  ),
  entities: {},
} as unknown as HomeAssistant;

function props(over: Record<string, unknown> = {}, lang: "en" | "ar" | "fr" = "en"): Record<string, unknown> {
  return { hass, filter: {}, label: "Sensor", t: createTranslator(lang).t, lang, value: null, usedBy: {}, ...over };
}
const input = (el: Picker): HTMLInputElement => el.shadowRoot!.querySelector("input")!;
const options = (el: Picker): HTMLElement[] => [...el.shadowRoot!.querySelectorAll<HTMLElement>("[role=option]")];
const addButton = (el: Picker): HTMLElement | null => el.shadowRoot!.querySelector<HTMLElement>("ls-button[data-add]");
async function type(el: Picker, text: string): Promise<void> {
  if (el.multiple && addButton(el) !== null) {
    addButton(el)!.click();
    await el.updateComplete;
  }
  input(el).focus();
  input(el).value = text;
  input(el).dispatchEvent(new Event("input", { bubbles: true }));
  await el.updateComplete;
}
async function key(el: Picker, k: string): Promise<KeyboardEvent> {
  const e = new KeyboardEvent("keydown", { key: k, bubbles: true, composed: true, cancelable: true });
  input(el).dispatchEvent(e);
  await el.updateComplete;
  return e;
}

afterEach(() => void (document.body.innerHTML = ""));

describe("ls-admin-entity-picker", () => {
  it("keyboard picks", async () => {
    const el = await mount<Picker>("ls-admin-entity-picker", props());
    const change = listen("ls-field-change");
    const pending = listen("ls-field-pending");
    await type(el, "boil");
    expect(input(el).getAttribute("role")).toBe("combobox");
    expect(input(el).getAttribute("aria-expanded")).toBe("true");
    expect(options(el)).toHaveLength(3);
    await key(el, "ArrowDown");
    await key(el, "ArrowDown");
    const active = options(el)[1]!;
    expect(input(el).getAttribute("aria-activedescendant")).toBe(active.id);
    expect(active.getAttribute("aria-selected")).toBe("true");
    expect(input(el).getAttribute("aria-controls")).toBe(el.shadowRoot!.querySelector("[role=listbox]")!.id);
    await key(el, "Enter");
    expect(change.seen.map((e) => e.detail.value)).toEqual(["sensor.boiler_power"]);
    expect(pending.seen).toHaveLength(0);
    change.stop();
    pending.stop();
  });

  it("escape closes and stops propagation, discarding the search", async () => {
    const el = await mount<Picker>("ls-admin-entity-picker", props());
    const outer: string[] = [];
    document.body.addEventListener("keydown", (e) => outer.push(e.key));
    await type(el, "boil");
    await key(el, "Escape");
    expect(input(el).getAttribute("aria-expanded")).toBe("false");
    expect(input(el).value).toBe("");
    expect(outer).toEqual([]);
  });

  it("scrolls the active option into view", async () => {
    const original = Element.prototype.scrollIntoView;
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    try {
      const el = await mount<Picker>("ls-admin-entity-picker", props());
      await type(el, "boil");
      await key(el, "ArrowDown");
      await key(el, "ArrowDown");
      expect(scroll).toHaveBeenLastCalledWith({ block: "nearest" });
      expect(scroll.mock.contexts.at(-1)).toBe(options(el)[1]);
    } finally {
      Element.prototype.scrollIntoView = original;
    }
  });

  it("mousedown on the list does not blur the input", async () => {
    const el = await mount<Picker>("ls-admin-entity-picker", props());
    await type(el, "boil");
    const down = new MouseEvent("mousedown", { bubbles: true, cancelable: true });
    el.shadowRoot!.querySelector("[role=listbox]")!.dispatchEvent(down);
    expect(down.defaultPrevented).toBe(true);
  });

  it("lists matches by friendly name", async () => {
    const el = await mount<Picker>("ls-admin-entity-picker", props());
    await type(el, "boiler");
    expect(options(el).map((o) => o.querySelector("bdi")!.textContent)).toEqual([
      "switch.boiler",
      "sensor.boiler_power",
      "sensor.boiler_temp",
    ]);
  });

  it("multiple: marks chosen options and toggles them off", async () => {
    const el = await mount<Picker>("ls-admin-entity-picker", props({ multiple: true, value: ["sensor.a"] }));
    const change = listen("ls-field-change");
    await type(el, "alpha");
    expect(el.shadowRoot!.querySelector("[role=listbox]")!.getAttribute("aria-multiselectable")).toBe("true");
    const chosen = options(el)[0]!;
    expect(chosen.getAttribute("aria-selected")).toBe("true");
    expect(chosen.textContent).toContain("✓");
    await key(el, "ArrowDown");
    await key(el, "Enter");
    expect(change.seen.map((e) => e.detail.value)).toEqual([[]]);
    change.stop();
  });

  it("home and end", async () => {
    const el = await mount<Picker>("ls-admin-entity-picker", props());
    await type(el, "boil");
    await key(el, "End");
    expect(input(el).getAttribute("aria-activedescendant")).toBe(options(el)[2]!.id);
    await key(el, "Home");
    expect(input(el).getAttribute("aria-activedescendant")).toBe(options(el)[0]!.id);
    await key(el, "ArrowUp");
    expect(input(el).getAttribute("aria-activedescendant")).toBe(options(el)[0]!.id);
  });

  it("blur discards typed text without a value event", async () => {
    const el = await mount<Picker>("ls-admin-entity-picker", props());
    const change = listen("ls-field-change");
    await type(el, "boil");
    input(el).dispatchEvent(new Event("blur"));
    await el.updateComplete;
    expect(input(el).value).toBe("");
    expect(input(el).getAttribute("aria-expanded")).toBe("false");
    expect(change.seen).toHaveLength(0);
    change.stop();
  });

  it("multiple chips", async () => {
    const el = await mount<Picker>("ls-admin-entity-picker", props({ multiple: true, value: [] }));
    const change = listen("ls-field-change");
    await type(el, "alpha");
    await key(el, "ArrowDown");
    await key(el, "Enter");
    el.value = ["sensor.a"];
    await type(el, "beta");
    await key(el, "ArrowDown");
    await key(el, "Enter");
    el.value = ["sensor.a", "sensor.b"];
    await el.updateComplete;
    expect(change.seen.map((e) => e.detail.value)).toEqual([["sensor.a"], ["sensor.a", "sensor.b"]]);
    const remove = el.shadowRoot!.querySelector<HTMLButtonElement>("button[aria-label='Remove Alpha']")!;
    remove.click();
    expect(change.seen.at(-1)!.detail.value).toEqual(["sensor.b"]);
    change.stop();
  });

  it("missing entity stays as a chip", async () => {
    const change = listen("ls-field-change");
    const el = await mount<Picker>("ls-admin-entity-picker", props({ value: "switch.gone" }));
    expect(el.shadowRoot!.textContent).toContain("Missing");
    expect(el.shadowRoot!.querySelector("bdi")!.textContent).toBe("switch.gone");
    expect(change.seen).toHaveLength(0);
    change.stop();
  });

  it("used elsewhere is marked, not hidden", async () => {
    const el = await mount<Picker>("ls-admin-entity-picker", props({ usedBy: { "switch.boiler": "Boiler" } }));
    await type(el, "boiler");
    const used = options(el).find((o) => o.textContent!.includes("switch.boiler"))!;
    expect(used.textContent).toContain("Used by Boiler");
    expect(options(el).length).toBe(3);
  });

  it("says when nothing matches and when there is more", async () => {
    const el = await mount<Picker>("ls-admin-entity-picker", props());
    await type(el, "zzz");
    expect(options(el)).toHaveLength(0);
    expect(el.shadowRoot!.textContent).toContain("No matching entity");
  });

  it("RTL: ids sit in bdi and values are left-to-right", async () => {
    const el = await mount<Picker>("ls-admin-entity-picker", props({}, "ar"));
    await type(el, "boil");
    const o = options(el)[0]!;
    expect(o.querySelector("bdi")!.textContent).toBe("switch.boiler");
    expect(o.querySelector("[dir=ltr]")!.textContent).toContain("5");
  });

  it("logical CSS only", () => {
    const css = LsAdminEntityPicker.styles
      .flat()
      .map((s) => (s as { cssText: string }).cssText)
      .join("\n");
    expect(physicalDeclarations(css)).toEqual([]);
  });

  it("a single value shows the friendly name in a box", async () => {
    const el = await mount<Picker>("ls-admin-entity-picker", props({ value: "sensor.a", secondary: "entity_id" }));
    const box = el.shadowRoot!.querySelector<HTMLElement>("[data-box]")!;
    expect(box.textContent).toContain("Alpha");
    expect(box.textContent).toContain("▾");
    expect(el.shadowRoot!.querySelector<HTMLElement>(".ls-combo")!.hidden).toBe(true);
    expect(el.shadowRoot!.textContent).toContain("sensor.a");
  });

  it("activating the box opens the search", async () => {
    const el = await mount<Picker>("ls-admin-entity-picker", props({ value: "sensor.a" }));
    el.shadowRoot!.querySelector<HTMLElement>("[data-box]")!.click();
    await el.updateComplete;
    expect(el.shadowRoot!.querySelector<HTMLElement>(".ls-combo")!.hidden).toBe(false);
    expect(input(el).getAttribute("aria-expanded")).toBe("true");
    expect(options(el).length).toBeGreaterThan(0);
  });

  it("the box is named by the field label", async () => {
    const el = await mount<Picker>("ls-admin-entity-picker", props({ value: "sensor.a", help: "Some help." }));
    const box = el.shadowRoot!.querySelector<HTMLElement>("[data-box]")!;
    const names = box
      .getAttribute("aria-labelledby")!
      .split(" ")
      .map((id) => el.shadowRoot!.getElementById(id)!.textContent!.trim());
    expect(names).toEqual(["Sensor", "Alpha"]);
    expect(box.getAttribute("aria-expanded")).toBe("false");
    expect(el.shadowRoot!.getElementById(box.getAttribute("aria-describedby")!)!.textContent).toBe("Some help.");
    expect(el.shadowRoot!.querySelector("label")!.getAttribute("for")).toBe(box.id);
  });

  it("a pick returns focus to the box", async () => {
    const el = await mount<Picker>("ls-admin-entity-picker", props({ value: "sensor.a" }));
    el.shadowRoot!.querySelector<HTMLElement>("[data-box]")!.click();
    await el.updateComplete;
    await type(el, "Beta");
    await key(el, "ArrowDown");
    await key(el, "Enter");
    el.value = "sensor.b";
    await el.updateComplete;
    expect(el.shadowRoot!.activeElement).toBe(el.shadowRoot!.querySelector("[data-box]"));
  });

  it("Escape returns focus to the box", async () => {
    const el = await mount<Picker>("ls-admin-entity-picker", props({ value: "sensor.a" }));
    el.shadowRoot!.querySelector<HTMLElement>("[data-box]")!.click();
    await el.updateComplete;
    await key(el, "Escape");
    await el.updateComplete;
    expect(el.shadowRoot!.activeElement).toBe(el.shadowRoot!.querySelector("[data-box]"));
  });

  it("blur does not steal focus back to the box", async () => {
    const el = await mount<Picker>("ls-admin-entity-picker", props({ value: "sensor.a" }));
    el.shadowRoot!.querySelector<HTMLElement>("[data-box]")!.click();
    await el.updateComplete;
    input(el).dispatchEvent(new Event("blur"));
    await el.updateComplete;
    expect(el.shadowRoot!.activeElement).not.toBe(el.shadowRoot!.querySelector("[data-box]"));
  });

  describe("multiple chips and the add button", () => {
    const many = (over: Record<string, unknown> = {}) =>
      mount<Picker>(
        "ls-admin-entity-picker",
        props({ multiple: true, value: ["sensor.a", "sensor.b"], addLabel: "+ Add sensor", ...over })
      );
    const chipTexts = (el: Picker): string[] =>
      [...el.shadowRoot!.querySelectorAll(".ls-chip")].map((c) => c.firstElementChild!.textContent!.trim());

    it("a chip shows the friendly name and value", async () => {
      const el = await many({ valueText: { "sensor.a": "236 V", "sensor.b": "1.4 kW" } });
      expect(chipTexts(el)).toEqual(["Alpha · 236 V", "Beta · 1.4 kW"]);
      // The value part is its own left-to-right run, so Arabic text around it cannot reorder it.
      const bdi = el.shadowRoot!.querySelector(".ls-chip .ls-chip-value")!;
      expect([bdi.getAttribute("dir"), bdi.textContent]).toEqual(["ltr", "236 V"]);
      // The name is isolated too, and the value never breaks between its number and its unit.
      expect(el.shadowRoot!.querySelector(".ls-chip bdi")!.textContent).toBe("Alpha");
      const css = (LsAdminEntityPicker.styles as unknown as { cssText: string }[]).map((x) => x.cssText).join("\n");
      expect(css).toMatch(/\.ls-chip-value\s*{[^}]*white-space:\s*nowrap/);
    });

    it("a long chip keeps its remove button on the same line", async () => {
      const el = await many({ valueText: { "sensor.a": "236 V" } });
      const css = (LsAdminEntityPicker.styles as unknown as { cssText: string }[]).map((x) => x.cssText).join("\n");
      expect(css).toMatch(/\.ls-chip\s*{[^}]*min-inline-size:\s*0/);
      expect(css).not.toMatch(/\.ls-chip\s*{[^}]*flex-wrap:\s*wrap/);
      expect(css).toMatch(/\.ls-chip-text\s*{[^}]*overflow-wrap:\s*anywhere/);
      expect(css).toMatch(/\.ls-chip button\s*{[^}]*flex:\s*none/);
      const chip = el.shadowRoot!.querySelector(".ls-chip")!;
      expect([...chip.children].map((c) => c.localName)).toEqual(["span", "button"]);
    });

    it("a chip shows its role when given", async () => {
      const el = await many({ valueText: { "sensor.a": "236 V" }, roleText: { "sensor.a": "voltage" } });
      expect(chipTexts(el)[0]).toBe("Alpha · 236 V · voltage");
    });

    it("Add sensor shows an outlined button and no search yet", async () => {
      const el = await many();
      const add = addButton(el)!;
      expect(add.getAttribute("variant")).toBe("outlined");
      expect((add as HTMLElement & { label: string }).label).toBe("+ Add sensor");
      expect(el.shadowRoot!.querySelector("input")).toBeNull();
    });

    it("Add sensor reveals the search and focuses it", async () => {
      const el = await many();
      addButton(el)!.click();
      await el.updateComplete;
      expect(input(el)).not.toBeNull();
      expect(el.shadowRoot!.activeElement).toBe(input(el));
      expect(addButton(el)).toBeNull();
    });

    it("Escape hides an empty search again and gives the button focus back", async () => {
      const el = await many();
      addButton(el)!.click();
      await el.updateComplete;
      await key(el, "Escape");
      await el.updateComplete;
      expect(el.shadowRoot!.querySelector("input")).toBeNull();
      expect(addButton(el)).not.toBeNull();
    });

    it("leaving the search empty hides it", async () => {
      const el = await many();
      addButton(el)!.click();
      await el.updateComplete;
      input(el).dispatchEvent(new Event("blur"));
      await el.updateComplete;
      expect(el.shadowRoot!.querySelector("input")).toBeNull();
    });

    it("a pick adds the sensor and hides the search", async () => {
      const el = await many({ value: ["sensor.a"] });
      const change = listen("ls-field-change");
      await type(el, "beta");
      await key(el, "ArrowDown");
      await key(el, "Enter");
      expect(change.seen.at(-1)!.detail.value).toEqual(["sensor.a", "sensor.b"]);
      expect(el.shadowRoot!.querySelector("input")).toBeNull();
      change.stop();
    });
  });

  it("an empty single field is the box with a placeholder", async () => {
    const el = await mount<Picker>("ls-admin-entity-picker", props());
    const box = el.shadowRoot!.querySelector<HTMLElement>("[data-box]")!;
    expect(box.textContent).toContain("Choose a sensor");
    expect(box.textContent).toContain("▾");
    expect(box.querySelector("[data-placeholder]")!.classList.contains("ls-secondary")).toBe(true);
    expect(el.shadowRoot!.querySelector(".ls-combo")!.hasAttribute("hidden")).toBe(true);
  });

  it("activating the empty box opens the search, focused", async () => {
    const el = await mount<Picker>("ls-admin-entity-picker", props());
    el.shadowRoot!.querySelector<HTMLElement>("[data-box]")!.click();
    await el.updateComplete;
    expect(el.shadowRoot!.querySelector("[data-box]")).toBeNull();
    expect(el.shadowRoot!.querySelector(".ls-combo")!.hasAttribute("hidden")).toBe(false);
    expect(el.shadowRoot!.activeElement).toBe(input(el));
  });

  it("Escape on the empty search returns focus to the box", async () => {
    const el = await mount<Picker>("ls-admin-entity-picker", props());
    el.shadowRoot!.querySelector<HTMLElement>("[data-box]")!.click();
    await el.updateComplete;
    await key(el, "Escape");
    await el.updateComplete;
    expect(el.shadowRoot!.activeElement).toBe(el.shadowRoot!.querySelector("[data-box]"));
  });

  it("a pick from the empty box fires the change and returns to the box", async () => {
    const el = await mount<Picker>("ls-admin-entity-picker", props());
    const change = listen("ls-field-change");
    el.shadowRoot!.querySelector<HTMLElement>("[data-box]")!.click();
    await el.updateComplete;
    await type(el, "alpha");
    await key(el, "ArrowDown");
    await key(el, "Enter");
    expect(change.seen.map((e) => e.detail.value)).toEqual(["sensor.a"]);
    expect(el.shadowRoot!.querySelector("[data-box]")).not.toBeNull();
    change.stop();
  });

  it("a multiple picker has no empty box", async () => {
    const el = await mount<Picker>("ls-admin-entity-picker", props({ multiple: true, value: [] }));
    expect(el.shadowRoot!.querySelector("[data-box]")).toBeNull();
  });

  it("chip mode: clear, search at once, pick shows the new chip", async () => {
    const el = await mount<Picker>("ls-admin-entity-picker", props({ display: "chip", value: "sensor.a" }));
    expect(el.shadowRoot!.querySelector(".ls-chip")!.textContent).toContain("Alpha");
    const change = listen("ls-field-change");
    el.shadowRoot!.querySelector<HTMLElement>(".ls-chip button")!.click();
    el.value = null;
    await el.updateComplete;
    expect(change.seen.at(-1)!.detail.value).toBeNull();
    expect(el.shadowRoot!.querySelector<HTMLElement>(".ls-combo")!.hidden).toBe(false);
    expect(input(el)).not.toBeNull();
    expect(el.shadowRoot!.activeElement).toBe(input(el));
    await type(el, "beta");
    options(el)[0]!.click();
    expect(change.seen.at(-1)!.detail.value).toBe("sensor.b");
    el.value = "sensor.b";
    await el.updateComplete;
    expect(el.shadowRoot!.querySelector(".ls-chip")!.textContent).toContain("Beta");
  });

  it("chip mode: the chip group carries the label while the search input is hidden", async () => {
    const el = await mount<Picker>("ls-admin-entity-picker", props({ display: "chip", value: "sensor.a" }));
    const label = el.shadowRoot!.querySelector("label")!;
    expect(label.hasAttribute("for")).toBe(false);
    const group = el.shadowRoot!.querySelector<HTMLElement>(".ls-chips")!;
    expect(group.getAttribute("role")).toBe("group");
    expect(group.getAttribute("aria-labelledby")).toBe(label.id);
  });
});
