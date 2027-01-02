import { describe, expect, it } from "vitest";
import { siteConfig } from "./config.test-util";
import { sourceSensors } from "./summaries";

describe("sourceSensors", () => {
  it("lists evidence, flow, battery and solar sensors with their roles", () => {
    const sources = siteConfig().sources;
    expect(sourceSensors(sources["grid"]!)).toEqual([
      { entity_id: "sensor.grid_status", role: "status" },
      { entity_id: "sensor.grid_w", role: "flow" },
    ]);
    expect(sourceSensors(sources["battery"]!)).toEqual([{ entity_id: "sensor.battery_soc", role: "soc" }]);
  });

  it("carries the flow sign and the battery power sign", () => {
    const found = sourceSensors({
      kind: "battery",
      evidence: [],
      flow: { entity_id: "sensor.f", role: "flow", sign: -1 },
      battery: { power_entity: "sensor.p", power_sign: -1, voltage_entity: "sensor.v" },
      solar_entities: ["sensor.pv1"],
    });
    expect(found).toEqual([
      { entity_id: "sensor.f", sign: -1, role: "flow" },
      { entity_id: "sensor.v", role: "voltage" },
      { entity_id: "sensor.p", sign: -1, role: "power" },
      { entity_id: "sensor.pv1", role: "solar" },
    ]);
  });
});

describe("sourceSensors, sensors of every kind", () => {
  it("lists the voltage and current sensors and each sensor once, under its first role", () => {
    const found = sourceSensors({
      evidence: [{ entity_id: "sensor.v", role: "line_live" }],
      voltage: { voltage_entity: "sensor.v", current_entity: "sensor.a" },
      battery: { capacity_entity: "sensor.cap" },
    });
    expect(found).toEqual([
      { entity_id: "sensor.v", role: "line_live" },
      { entity_id: "sensor.a", role: "current" },
      { entity_id: "sensor.cap", role: "capacity" },
    ]);
  });
});
