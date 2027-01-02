import { afterEach, describe, expect, it } from "vitest";
import { listen, mount } from "../../components/helpers.test-util";
import { createTranslator } from "../../i18n";
import { physicalDeclarations } from "../../lib/css-guard.test-util";
import type { HomeAssistant } from "../../types/hass";
import type { Item, LoadSuggestion } from "../ws";
import { ctx, siteConfig } from "./config.test-util";
import type { EditorEnv } from "./fields/types";
import { LsAdminLoadAction } from "./ls-admin-load-action";
import { startDraft } from "./working-copy";

type El = LsAdminLoadAction & { updateComplete: Promise<boolean> };
const t = createTranslator("en").t;

function env(item: Item): EditorEnv {
  return {
    ctx: ctx(),
    draft: startDraft(siteConfig()),
    item,
    id: "l2",
    hass: { states: {} } as unknown as HomeAssistant,
    t,
    lang: "en",
  };
}
function suggestion(kinds: string[], values: Record<string, unknown> = {}): LoadSuggestion {
  return {
    name: "x",
    kinds,
    values,
    default_action: null,
    defaults: {},
    power_entity: null,
    related_entities: [],
    next_order: null,
  };
}
const CLIMATE = suggestion(["turn_off", "set_hvac_mode", "set_temperature"], {
  set_hvac_mode: { options: ["off", "cool", "heat"] },
  set_temperature: { min: 16, max: 30, step: 0.5 },
});
const kindSelect = (el: El): HTMLSelectElement => el.shadowRoot!.querySelector("select.ls-kind")!;
afterEach(() => void (document.body.innerHTML = ""));

async function typeInto(el: El, text: string): Promise<void> {
  const field = el.shadowRoot!.querySelector("ls-admin-field") as HTMLElement & { updateComplete: Promise<boolean> };
  await field.updateComplete;
  const input = field.shadowRoot!.querySelector("input")!;
  input.value = text;
  input.dispatchEvent(new Event("input", { bubbles: true }));
  await field.updateComplete;
}

describe("ls-admin-load-action", () => {
  it("shows the temperature in Home Assistant's unit", async () => {
    const fahrenheit = {
      ...env({ action: { kind: "set_temperature", value: 70 } }),
      hass: { states: {}, config: { unit_system: { temperature: "°F" } } } as unknown as HomeAssistant,
    };
    const el = await mount<El>("ls-admin-load-action", { env: fahrenheit, suggestion: CLIMATE });
    const field = el.shadowRoot!.querySelector("ls-admin-field") as HTMLElement & { updateComplete: Promise<boolean> };
    await field.updateComplete;
    expect(field.shadowRoot!.textContent).toContain("°F");
    expect(field.shadowRoot!.textContent).not.toContain("°C");
    const plain = await mount<El>("ls-admin-load-action", {
      env: env({ action: { kind: "set_temperature", value: 22 } }),
      suggestion: CLIMATE,
    });
    const fallback = plain.shadowRoot!.querySelector("ls-admin-field") as HTMLElement & { updateComplete: Promise<boolean> };
    await fallback.updateComplete;
    expect(fallback.shadowRoot!.textContent).toContain("°C");
  });


  it("renders nothing for a turn-off-only target", async () => {
    const el = await mount<El>("ls-admin-load-action", {
      env: env({ action: { kind: "turn_off" } }),
      suggestion: suggestion(["turn_off"]),
    });
    expect(el.shadowRoot!.querySelector("select")).toBeNull();
    expect(el.shadowRoot!.querySelector("input")).toBeNull();
  });

  it("offers a kind select for a climate target and shows the stored kind", async () => {
    const el = await mount<El>("ls-admin-load-action", {
      env: env({ action: { kind: "set_hvac_mode", value: "off" } }),
      suggestion: CLIMATE,
    });
    expect([...kindSelect(el).options].map((o) => o.value)).toEqual(["turn_off", "set_hvac_mode", "set_temperature"]);
    expect(kindSelect(el).value).toBe("set_hvac_mode");
  });

  it("a kind change fires the kind without a value, then typing adds the number", async () => {
    const el = await mount<El>("ls-admin-load-action", {
      env: env({ action: { kind: "turn_off" } }),
      suggestion: CLIMATE,
    });
    const updates = listen("ls-piece-update");
    kindSelect(el).value = "set_temperature";
    kindSelect(el).dispatchEvent(new Event("change", { bubbles: true }));
    expect(updates.seen.map((e) => e.detail)).toEqual([{ key: "action", value: { kind: "set_temperature" } }]);
    // The page's draft takes the new action; the piece re-renders from it.
    el.env = env({ action: { kind: "set_temperature" } });
    await el.updateComplete;
    await typeInto(el, "22");
    expect(updates.seen.at(-1)!.detail).toEqual({ key: "action", value: { kind: "set_temperature", value: 22 } });
    updates.stop();
  });

  it("a kind change drops the value", async () => {
    const el = await mount<El>("ls-admin-load-action", {
      env: env({ action: { kind: "set_hvac_mode", value: "off" } }),
      suggestion: CLIMATE,
    });
    const updates = listen("ls-piece-update");
    kindSelect(el).value = "set_temperature";
    kindSelect(el).dispatchEvent(new Event("change", { bubbles: true }));
    expect(updates.seen[0]!.detail).toEqual({ key: "action", value: { kind: "set_temperature" } });
    updates.stop();
  });

  it("choosing turn_off sends the bare kind", async () => {
    const el = await mount<El>("ls-admin-load-action", {
      env: env({ action: { kind: "set_hvac_mode", value: "off" } }),
      suggestion: CLIMATE,
    });
    const updates = listen("ls-piece-update");
    kindSelect(el).value = "turn_off";
    kindSelect(el).dispatchEvent(new Event("change", { bubbles: true }));
    expect(updates.seen[0]!.detail).toEqual({ key: "action", value: { kind: "turn_off" } });
    updates.stop();
  });

  it("set_hvac_mode lists the entity's options and takes typed text", async () => {
    const el = await mount<El>("ls-admin-load-action", {
      env: env({ action: { kind: "set_hvac_mode" } }),
      suggestion: CLIMATE,
    });
    const options = [...el.shadowRoot!.querySelectorAll("datalist option")].map((o) => o.getAttribute("value"));
    expect(options).toEqual(["off", "cool", "heat"]);
    const updates = listen("ls-piece-update");
    const input = el.shadowRoot!.querySelector<HTMLInputElement>("input.ls-value")!;
    input.value = "heat_cool";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    expect(updates.seen.map((e) => e.detail)).toEqual([
      { key: "action", value: { kind: "set_hvac_mode", value: "heat_cool" } },
    ]);
    updates.stop();
  });

  it("a number has no range in the page", async () => {
    const el = await mount<El>("ls-admin-load-action", {
      env: env({ action: { kind: "set_temperature" } }),
      suggestion: CLIMATE,
    });
    const updates = listen("ls-piece-update");
    await typeInto(el, "99");
    expect(updates.seen.at(-1)!.detail).toEqual({ key: "action", value: { kind: "set_temperature", value: 99 } });
    updates.stop();
  });

  it("forwards a number that does not parse as a pending item, and clears it again", async () => {
    const el = await mount<El>("ls-admin-load-action", {
      env: env({ action: { kind: "set_temperature" } }),
      suggestion: CLIMATE,
    });
    const pending = listen("ls-item-pending");
    await typeInto(el, "abc");
    expect(pending.seen.at(-1)!.detail).toEqual({ id: "l2", key: "action", pending: true });
    await typeInto(el, "21");
    expect(pending.seen.at(-1)!.detail).toEqual({ id: "l2", key: "action", pending: false });
    pending.stop();
  });

  it("drops typed text when the reset key changes", async () => {
    const el = await mount<El>("ls-admin-load-action", {
      env: { ...env({ action: { kind: "set_temperature" } }), resetKey: 0 },
      suggestion: CLIMATE,
    });
    await typeInto(el, "abc");
    const field = el.shadowRoot!.querySelector("ls-admin-field") as HTMLElement & { updateComplete: Promise<boolean> };
    expect(field.shadowRoot!.querySelector("input")!.value).toBe("abc");
    el.env = { ...env({ action: { kind: "set_temperature" } }), resetKey: 1 };
    await el.updateComplete;
    await field.updateComplete;
    expect(field.shadowRoot!.querySelector("input")!.value).toBe("");
  });

  it("with one kind that needs a value, shows no kind select", async () => {
    const el = await mount<El>("ls-admin-load-action", {
      env: env({ action: { kind: "set_option", value: "a" } }),
      suggestion: suggestion(["set_option"], { set_option: { options: ["a", "b"] } }),
    });
    expect(kindSelect(el)).toBeNull();
    expect(el.shadowRoot!.querySelector<HTMLInputElement>("input.ls-value")!.value).toBe("a");
  });

  it("without a suggestion, a stored string shows as text and editing fires text", async () => {
    const el = await mount<El>("ls-admin-load-action", {
      env: env({ action: { kind: "set_hvac_mode", value: "off" } }),
      suggestion: undefined,
    });
    const input = el.shadowRoot!.querySelector<HTMLInputElement>("input.ls-value")!;
    expect(input.value).toBe("off");
    expect(el.shadowRoot!.querySelector("datalist")).toBeNull();
    expect(el.shadowRoot!.querySelector("ls-admin-field")).toBeNull();
    const updates = listen("ls-piece-update");
    input.value = "cool";
    input.dispatchEvent(new Event("input", { bubbles: true }));
    expect(updates.seen.map((e) => e.detail)).toEqual([
      { key: "action", value: { kind: "set_hvac_mode", value: "cool" } },
    ]);
    updates.stop();
  });

  it("without a suggestion, a stored number shows in the number control", async () => {
    const el = await mount<El>("ls-admin-load-action", {
      env: env({ action: { kind: "set_temperature", value: 22 } }),
      suggestion: undefined,
    });
    const field = el.shadowRoot!.querySelector("ls-admin-field") as HTMLElement & { updateComplete: Promise<boolean> };
    await field.updateComplete;
    expect(field.shadowRoot!.querySelector("input")!.value).toBe("22");
    expect(el.shadowRoot!.querySelector("input.ls-value")).toBeNull();
  });

  it("uses logical CSS only", () => {
    expect(
      physicalDeclarations(
        (LsAdminLoadAction.styles as unknown as { cssText: string }[]).map((s) => s.cssText).join("\n")
      )
    ).toEqual([]);
  });
});
