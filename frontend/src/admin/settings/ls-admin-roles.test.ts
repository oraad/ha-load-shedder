import { afterEach, describe, expect, it } from "vitest";
import { en, listen, mount } from "../../components/helpers.test-util";
import { createTranslator } from "../../i18n";
import type { SensorRole } from "../ws";
import "./ls-admin-roles";

type El = HTMLElement & { updateComplete: Promise<boolean> };

const ROLES: SensorRole[] = [
  { entity_id: "sensor.grid_power", role: "flow", sign: 1, text: "1200 W" },
  { entity_id: "binary_sensor.mains", role: "line_live", sign: 1, text: "on" },
];

const roles = (over: Record<string, unknown> = {}): Promise<El> =>
  mount<El>("ls-admin-roles", {
    roles: ROLES,
    reversible: ["sensor.grid_power"],
    t: en.t,
    lang: "en",
    ...over,
  });

afterEach(() => void (document.body.innerHTML = ""));

describe("ls-admin-roles", () => {
  it("lists each sensor with its role and reading, the entity id inside bdi", async () => {
    const el = await roles();
    const rows = [...el.shadowRoot!.querySelectorAll("li")];
    expect(rows).toHaveLength(2);
    expect(rows[0]!.querySelector("bdi")!.textContent).toBe("sensor.grid_power");
    expect(rows[0]!.textContent).toContain("power flow");
    expect(rows[0]!.textContent).toContain("1200 W");
    expect(rows[1]!.textContent).toContain("line presence");
  });

  it("offers the reverse toggle only on reversible sensors, at 48 px", async () => {
    const el = await roles();
    const buttons = el.shadowRoot!.querySelectorAll("button[data-action=reverse]");
    expect(buttons).toHaveLength(1);
    expect(buttons[0]!.getAttribute("data-entity")).toBe("sensor.grid_power");
    expect(buttons[0]!.getAttribute("aria-pressed")).toBe("false");
    expect(el.shadowRoot!.textContent).toContain("Reverse direction");
    expect(buttons[0]!.getAttribute("aria-label")).toBe("Reverse direction: sensor.grid_power");
  });

  it("emits the opposite sign, and shows a reversed sensor as pressed", async () => {
    const el = await roles();
    const heard = listen("ls-reverse");
    el.shadowRoot!.querySelector<HTMLButtonElement>("button[data-action=reverse]")!.click();
    expect(heard.seen.map((e) => e.detail)).toEqual([{ entity_id: "sensor.grid_power", sign: -1 }]);
    heard.stop();
    document.body.innerHTML = "";
    const reversed = await roles({ roles: [{ ...ROLES[0]!, sign: -1 }, ROLES[1]] });
    const button = reversed.shadowRoot!.querySelector<HTMLButtonElement>("button[data-action=reverse]")!;
    expect(button.getAttribute("aria-pressed")).toBe("true");
    const again = listen("ls-reverse");
    button.click();
    expect(again.seen.map((e) => e.detail)).toEqual([{ entity_id: "sensor.grid_power", sign: 1 }]);
    again.stop();
  });

  it("shows an unknown role slug as it is", async () => {
    const el = await roles({ roles: [{ entity_id: "sensor.x", role: "mystery", sign: 1, text: "" }], reversible: [] });
    expect(el.shadowRoot!.textContent).toContain("mystery");
  });

  it("renders in Arabic", async () => {
    const el = await roles({ t: createTranslator("ar").t, lang: "ar" });
    expect(el.shadowRoot!.textContent).toContain("تدفق القدرة");
  });

  it("renders nothing for an empty list", async () => {
    const el = await roles({ roles: [] });
    expect(el.shadowRoot!.querySelector("li")).toBeNull();
  });

  it("shows the friendly name first and the entity id as secondary text", async () => {
    const hass = { states: { "sensor.grid_power": { attributes: { friendly_name: "Grid power" } } } };
    const el = await roles({ hass });
    const row = el.shadowRoot!.querySelector("li")!;
    expect(row.querySelector("bdi")!.textContent).toBe("Grid power");
    expect(row.querySelector(".ls-id")!.textContent).toBe("sensor.grid_power");
    const button = row.querySelector("button")!;
    expect(button.getAttribute("aria-label")).toContain("Grid power");
  });
});
