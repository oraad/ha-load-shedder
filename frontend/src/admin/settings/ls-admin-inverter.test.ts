import { afterEach, describe, expect, it, vi } from "vitest";
import { en, listen, mount } from "../../components/helpers.test-util";
import type { HomeAssistant } from "../../types/hass";
import type { InverterSuggestions } from "../ws";
import { ctx } from "./config.test-util";
import type { EditorEnv } from "./fields/types";
import { deferred, draftOf, flush, pickEntity } from "./group-test-util";
import "./ls-admin-inverter";

type El = HTMLElement & {
  updateComplete: Promise<boolean>;
  env: EditorEnv;
  focusTarget: (key: string) => Promise<HTMLElement | null>;
};
type Msg = { type: string } & Record<string, unknown>;

const SUGGESTION: InverterSuggestions = {
  max_output: { entity_id: "sensor.rated", name: "Inverter rated power", value_w: 12040 },
  output_power: { entity_id: "sensor.out", name: "Inverter output power", value_w: 1600 },
};
const NONE: InverterSuggestions = { max_output: null, output_power: null };

function envOf(
  battery: Record<string, unknown>,
  callWS: (msg: Msg) => unknown,
  resetKey: unknown = 0
): { env: EditorEnv; item: Record<string, unknown> } {
  const draft = draftOf();
  const item = { kind: "battery", name: "Battery", evidence: [], battery };
  const hass = {
    states: {},
    entities: {},
    devices: {},
    callWS: async (m: Msg) => callWS(m),
  } as unknown as HomeAssistant;
  return { item, env: { ctx: ctx(), draft, item, id: "battery", hass, t: en.t, lang: "en", entryId: "e1", resetKey } };
}

const SENSORS = { soc_entity: "sensor.battery_soc", power_entity: "sensor.battery_power" };
const ask = (over: Record<string, unknown> = {}) => ({ ...SENSORS, ...over });
const alertText = (el: El) => el.shadowRoot!.querySelector("ls-alert")?.getAttribute("text") ?? null;
const alertEl = (el: El) => el.shadowRoot!.querySelector("ls-alert") as (HTMLElement & { text: string }) | null;
const numberField = (el: El) =>
  el.shadowRoot!.querySelector<HTMLElement & { value: unknown; scale: number; unit: string }>("ls-admin-field")!;
const pickers = (el: El) => [
  ...el.shadowRoot!.querySelectorAll<HTMLElement & { value: unknown; filter: unknown }>("ls-admin-entity-picker"),
];
const found = (el: El) => [...el.shadowRoot!.querySelectorAll<HTMLElement>("[data-suggestion]")];
const useIt = (el: El, which: string) =>
  el.shadowRoot!.querySelector<HTMLElement>(`[data-suggestion=${which}] ls-button`)!.click();
const segment = (el: El, label: string) =>
  [...el.shadowRoot!.querySelector("ls-segmented")!.shadowRoot!.querySelectorAll("button")].find((b) =>
    b.textContent!.includes(label)
  )!;

async function setup(battery: Record<string, unknown>, suggestion: InverterSuggestions = SUGGESTION) {
  const callWS = vi.fn((msg: Msg) => suggestion as unknown);
  const { env } = envOf(battery, callWS);
  const el = await mount<El>("ls-admin-inverter", { env });
  const heard = listen("ls-piece-update");
  await flush(el);
  return { el, callWS, heard, env };
}
const updates = (heard: { seen: CustomEvent[] }) => heard.seen.map((e) => [e.detail.key, e.detail.value]);

afterEach(() => {
  vi.useRealTimers();
  document.body.innerHTML = "";
});

describe("ls-admin-inverter", () => {
  it("warns while no limit is set", async () => {
    const { el } = await setup(ask());
    expect(alertEl(el)!.text).toBe("No inverter limit: Load Shedder can't protect your inverter from overload.");
    expect(alertEl(el)!.getAttribute("tone")).toBe("warning");
    expect(alertText(el)).toBeNull();
  });

  it("the warning goes once a number is set", async () => {
    const { el } = await setup(ask({ inverter_limit_w: 12000 }));
    expect(alertEl(el)).toBeNull();
  });

  it("the warning goes once a sensor is set", async () => {
    const { el } = await setup(ask({ inverter_limit_entity: "sensor.rated" }));
    expect(alertEl(el)).toBeNull();
  });

  it("a number in kW is stored in watts", async () => {
    const { el, heard } = await setup(ask({ inverter_limit_w: 12000 }));
    const field = numberField(el);
    expect(field.scale).toBe(1000);
    expect(field.unit).toBe("kW");
    expect(field.value).toBe(12000);
    field.dispatchEvent(new CustomEvent("ls-field-change", { detail: { value: 8500 }, bubbles: true }));
    expect(updates(heard)).toEqual([["battery.inverter_limit_w", 8500]]);
    field.dispatchEvent(new CustomEvent("ls-field-change", { detail: { value: null }, bubbles: true }));
    expect(updates(heard)[1]).toEqual(["battery.inverter_limit_w", null]);
    heard.stop();
  });

  it("use a sensor clears the number", async () => {
    const { el, heard } = await setup(ask({ inverter_limit_w: 12000 }));
    segment(el, "Use a sensor").click();
    await flush(el);
    expect(updates(heard)).toEqual([["battery.inverter_limit_w", null]]);
    expect(numberField(el)).toBeNull();
    expect(pickers(el)[0]!.filter).toEqual({ domains: ["sensor"], device_class: ["power"] });
    heard.stop();
  });

  it("enter a number clears the sensor", async () => {
    const { el, heard } = await setup(ask({ inverter_limit_entity: "sensor.rated" }));
    expect(el.shadowRoot!.querySelector("ls-admin-field")).toBeNull();
    segment(el, "Enter a number").click();
    await flush(el);
    expect(updates(heard)).toEqual([["battery.inverter_limit_entity", null]]);
    expect(numberField(el)).not.toBeNull();
    heard.stop();
  });

  it("switching mode with nothing stored writes nothing", async () => {
    const { el, heard } = await setup(ask());
    segment(el, "Use a sensor").click();
    await flush(el);
    expect(heard.seen).toEqual([]);
    expect(pickers(el).length).toBe(2);
    heard.stop();
  });

  it("use it fills the number from the sensor", async () => {
    const { el, heard } = await setup(ask());
    expect(found(el).map((n) => n.getAttribute("data-suggestion"))).toEqual(["max_output", "output_power"]);
    expect(found(el)[0]!.textContent).toContain("Found in Home Assistant:");
    expect(found(el)[0]!.textContent).toContain("Inverter rated power");
    expect(found(el)[0]!.textContent).toContain("12 kW");
    useIt(el, "max_output");
    expect(updates(heard)).toEqual([["battery.inverter_limit_w", 12000]]);
    heard.stop();
  });

  it("use it in sensor mode picks the sensor", async () => {
    const { el, heard } = await setup(ask());
    segment(el, "Use a sensor").click();
    await flush(el);
    useIt(el, "max_output");
    expect(updates(heard)).toEqual([["battery.inverter_limit_entity", "sensor.rated"]]);
    heard.stop();
  });

  it("use it picks the output sensor", async () => {
    const { el, heard } = await setup(ask());
    expect(found(el)[1]!.textContent).toContain("1.6 kW");
    useIt(el, "output_power");
    expect(updates(heard)).toEqual([["battery.inverter_output_entity", "sensor.out"]]);
    heard.stop();
  });

  it("the suggestion line hides once the field is set", async () => {
    const { el } = await setup(ask({ inverter_limit_w: 12000, inverter_output_entity: "sensor.out" }));
    expect(found(el)).toEqual([]);
  });

  it("no candidate, no line", async () => {
    const { el } = await setup(ask(), NONE);
    expect(found(el)).toEqual([]);
  });

  it("a failed call shows no line and nothing else", async () => {
    const callWS = vi.fn(async () => {
      throw new Error("down");
    });
    const { env } = envOf(ask(), callWS);
    const el = await mount<El>("ls-admin-inverter", { env });
    await flush(el);
    expect(found(el)).toEqual([]);
    expect(alertEl(el)).not.toBeNull();
    expect(pickers(el).length).toBe(1);
  });

  it("discard brings the suggestion back", async () => {
    const { el, env } = await setup(ask());
    // the admin used it, then Discard put the draft back
    const stored = { ...env.item, battery: ask({ inverter_limit_w: 12000 }) };
    el.env = { ...env, item: stored, resetKey: 0 };
    await flush(el);
    expect(found(el).length).toBe(1);
    expect(alertEl(el)).toBeNull();
    el.env = { ...env, item: env.item, resetKey: 1 };
    await flush(el);
    expect(found(el).length).toBe(2);
    expect(alertEl(el)).not.toBeNull();
  });

  it("discard leaves sensor mode chosen only here", async () => {
    const { el, env } = await setup(ask());
    segment(el, "Use a sensor").click();
    await flush(el);
    el.env = { ...env, resetKey: 1 };
    await flush(el);
    expect(el.shadowRoot!.querySelector("ls-admin-field")).not.toBeNull();
  });

  it("asks once when the page opens, with the battery's sensors", async () => {
    const { callWS } = await setup(ask({ voltage_entity: "sensor.v", capacity_entity: "" }));
    expect(callWS).toHaveBeenCalledTimes(1);
    expect(callWS.mock.calls[0]![0]).toMatchObject({
      type: "load_shedder/admin/config/suggest_inverter",
      entry_id: "e1",
      entity_ids: ["sensor.battery_soc", "sensor.v", "sensor.battery_power"],
    });
  });

  it("sensors changing asks again", async () => {
    const { el, callWS, env } = await setup(ask());
    vi.useFakeTimers();
    callWS.mockClear();
    el.env = { ...env, item: { ...env.item, battery: ask({ voltage_entity: "sensor.v" }) } };
    await vi.advanceTimersByTimeAsync(50);
    expect(callWS).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(600);
    expect(callWS).toHaveBeenCalledTimes(1);
    expect((callWS.mock.calls[0]![0] as Msg)["entity_ids"]).toContain("sensor.v");
    // the same sensors again do not ask
    el.env = { ...env, item: { ...env.item, battery: ask({ voltage_entity: "sensor.v" }) } };
    await vi.advanceTimersByTimeAsync(1000);
    expect(callWS).toHaveBeenCalledTimes(1);
  });

  it("a late answer for old sensors is dropped", async () => {
    vi.useFakeTimers();
    const first = deferred<InverterSuggestions>();
    const second = deferred<InverterSuggestions>();
    const queue = [first, second];
    const callWS = vi.fn(() => queue.shift()!.promise);
    const { env } = envOf(ask(), callWS);
    const el = await mount<El>("ls-admin-inverter", { env });
    el.env = { ...env, item: { ...env.item, battery: ask({ voltage_entity: "sensor.v" }) } };
    await vi.advanceTimersByTimeAsync(700);
    expect(callWS).toHaveBeenCalledTimes(2);
    second.resolve({ max_output: { entity_id: "sensor.new", name: "New", value_w: 5000 }, output_power: null });
    await vi.advanceTimersByTimeAsync(0);
    await el.updateComplete;
    first.resolve(SUGGESTION);
    await vi.advanceTimersByTimeAsync(0);
    await el.updateComplete;
    expect(found(el).length).toBe(1);
    expect(found(el)[0]!.textContent).toContain("New");
  });

  it("focus lands on the number, or the picker in sensor mode", async () => {
    const { el } = await setup(ask());
    const target = await el.focusTarget("battery.inverter_limit_w");
    expect(target!.tagName).toBe("LS-ADMIN-FIELD");
    segment(el, "Use a sensor").click();
    await flush(el);
    const picker = await el.focusTarget("battery.inverter_limit_w");
    expect(picker!.tagName).toBe("LS-ADMIN-ENTITY-PICKER");
    expect(await el.focusTarget("nothing")).toBeNull();
  });

  it("the output sensor picker writes its key", async () => {
    const { el, heard } = await setup(ask(), NONE);
    const picker = pickers(el)[0]!;
    await pickEntity(el, picker, "sensor.out");
    expect(updates(heard)).toEqual([["battery.inverter_output_entity", "sensor.out"]]);
    await pickEntity(el, picker, null);
    expect(updates(heard)[1]).toEqual(["battery.inverter_output_entity", null]);
    heard.stop();
  });
});

describe("ls-admin-inverter errors", () => {
  it("an error goes under its own control", async () => {
    const callWS = vi.fn(() => NONE as unknown);
    const { env } = envOf(ask({ inverter_limit_entity: "sensor.rated" }), callWS);
    env.errors = {
      "battery.inverter_limit_entity": "not_power_sensor",
      "battery.inverter_output_entity": "not_power_sensor",
    };
    const el = await mount<El>("ls-admin-inverter", { env });
    await flush(el);
    const [limit, output] = pickers(el) as unknown as { error: string }[];
    expect(limit!.error).toBe("Choose a sensor that reports power in W, kW or MW.");
    expect(output!.error).toBe("Choose a sensor that reports power in W, kW or MW.");
  });

  it("an error on the number goes under the number", async () => {
    const callWS = vi.fn(() => NONE as unknown);
    const { env } = envOf(ask({ inverter_limit_w: 0 }), callWS);
    env.errors = { "battery.inverter_limit_w": "out_of_range" };
    const el = await mount<El>("ls-admin-inverter", { env });
    await flush(el);
    expect((numberField(el) as unknown as { error: string }).error).not.toBe("");
    expect(pickers(el).every((p) => (p as unknown as { error: string }).error === "")).toBe(true);
  });

  it("a range error names its limits in kW, the box's unit", async () => {
    const callWS = vi.fn(() => NONE as unknown);
    const { env } = envOf(ask({ inverter_limit_w: 0 }), callWS);
    env.errors = { "battery.inverter_limit_w": "out_of_range" };
    env.errorLimits = { "battery.inverter_limit_w": { min: 1, max: 10000000, unit: "W" } };
    const el = await mount<El>("ls-admin-inverter", { env });
    await flush(el);
    expect((numberField(el) as unknown as { error: string }).error).toBe("Enter a value from 0.001 to 10000\u00a0kW.");
  });

  it("the same limit shows in kW under the segmented control in sensor mode", async () => {
    const callWS = vi.fn(() => NONE as unknown);
    const { env } = envOf(ask({ inverter_limit_w: 0, inverter_limit_entity: "sensor.rated" }), callWS);
    env.errors = { "battery.inverter_limit_w": "out_of_range" };
    env.errorLimits = { "battery.inverter_limit_w": { min: 1, unit: "W" } };
    const el = await mount<El>("ls-admin-inverter", { env });
    await flush(el);
    expect(el.shadowRoot!.querySelector(".ls-other-error")!.textContent).toContain(
      "Enter a value of at least 0.001\u00a0kW."
    );
  });

  it("an error on the number shows under the segmented control while in sensor mode", async () => {
    const callWS = vi.fn(() => NONE as unknown);
    const { env } = envOf(ask({ inverter_limit_w: 0, inverter_limit_entity: "sensor.rated" }), callWS);
    env.errors = { "battery.inverter_limit_w": "out_of_range" };
    const el = await mount<El>("ls-admin-inverter", { env });
    await flush(el);
    expect(numberField(el)).toBeNull();
    const shown = el.shadowRoot!.querySelector(".ls-other-error");
    expect(shown).not.toBeNull();
    expect(shown!.textContent).toContain("⚠");
    expect(shown!.textContent!.length).toBeGreaterThan(3);
  });

  it("the standing no-limit warning is quiet, never announced on open", async () => {
    const { el } = await setup(ask());
    expect(alertEl(el)!.hasAttribute("role")).toBe(false);
    expect(alertEl(el)!.hasAttribute("quiet")).toBe(true);
  });
});
