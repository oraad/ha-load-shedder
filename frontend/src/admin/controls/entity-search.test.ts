import { describe, expect, it } from "vitest";
import type { HassEntity, HomeAssistant } from "../../types/hass";
import { candidates, friendlyName, search } from "./entity-search";

function ent(id: string, attributes: Record<string, unknown> = {}, state = "0"): HassEntity {
  return { entity_id: id, state, attributes };
}
function hassOf(entities: HassEntity[], platforms: Record<string, string> = {}): HomeAssistant {
  return {
    states: Object.fromEntries(entities.map((e) => [e.entity_id, e])),
    entities: Object.fromEntries(Object.entries(platforms).map(([id, platform]) => [id, { entity_id: id, platform }])),
  } as unknown as HomeAssistant;
}
const ids = (list: HassEntity[]): string[] => list.map((e) => e.entity_id);

describe("candidates", () => {
  const hass = hassOf(
    [
      ent("sensor.grid", { device_class: "power", unit_of_measurement: "W" }),
      ent("sensor.battery", { device_class: "battery", unit_of_measurement: "%" }),
      ent("sensor.load_shedder_x", { device_class: "power", unit_of_measurement: "W" }),
      ent("switch.boiler"),
    ],
    { "sensor.load_shedder_x": "load_shedder", "sensor.grid": "template" }
  );

  it("drops this integration's own entities", () => {
    expect(ids(candidates(hass, {}))).not.toContain("sensor.load_shedder_x");
    expect(ids(candidates(hass, {}))).toHaveLength(3);
  });
  it("filters by domain", () => {
    expect(ids(candidates(hass, { domains: ["switch"] }))).toEqual(["switch.boiler"]);
  });
  it("filters by device class, one or a list", () => {
    expect(ids(candidates(hass, { device_class: "power" }))).toEqual(["sensor.grid"]);
    expect(ids(candidates(hass, { device_class: ["power", "battery"] })).sort()).toEqual([
      "sensor.battery",
      "sensor.grid",
    ]);
  });
  it("filters by unit", () => {
    expect(ids(candidates(hass, { units: ["%"] }))).toEqual(["sensor.battery"]);
  });
});

describe("search", () => {
  it("matches name and id, case-insensitively", () => {
    const list = [ent("sensor.a", { friendly_name: "Boiler Power" }), ent("sensor.boil_two"), ent("sensor.c")];
    expect(ids(search(list, "BOIL").matches)).toEqual(["sensor.boil_two", "sensor.a"]);
  });
  it("strips Arabic diacritics and tatweel", () => {
    const list = [ent("sensor.w", { friendly_name: "سَخّان الماء" }), ent("sensor.x", { friendly_name: "مكيف" })];
    expect(ids(search(list, "سخان").matches)).toEqual(["sensor.w"]);
    expect(ids(search(list, "سخـان").matches)).toEqual(["sensor.w"]);
  });
  it("sorts matches by friendly name before the cap", () => {
    const list = [
      ent("sensor.z", { friendly_name: "Zeta" }),
      ent("sensor.a", { friendly_name: "Alpha" }),
      ent("sensor.m", {}),
    ];
    expect(ids(search(list, "", 50, "en").matches)).toEqual(["sensor.a", "sensor.m", "sensor.z"]);
    const many = Array.from({ length: 60 }, (_, i) =>
      ent(`sensor.s${i}`, { friendly_name: `N${String(60 - i).padStart(2, "0")}` })
    );
    const top = search(many, "n", 50, "en").matches;
    expect(top[0]!.attributes.friendly_name).toBe("N01");
    expect(top[49]!.attributes.friendly_name).toBe("N50");
  });
  it("caps at 50 and says there is more", () => {
    const list = Array.from({ length: 120 }, (_, i) => ent(`sensor.s${i}`));
    const result = search(list, "s");
    expect(result.matches).toHaveLength(50);
    expect(result.more).toBe(true);
    expect(search(list.slice(0, 50), "").more).toBe(false);
  });
});

describe("friendlyName", () => {
  const hass = hassOf([ent("switch.water_heater"), ent("sensor.a", { friendly_name: "Grid" })]);
  it("uses the friendly name", () => expect(friendlyName(hass, "sensor.a")).toBe("Grid"));
  it("falls back to the object id with spaces", () =>
    expect(friendlyName(hass, "switch.water_heater")).toBe("water heater"));
  it("falls back to the id without a state", () => expect(friendlyName(hass, "switch.gone")).toBe("switch.gone"));
});
