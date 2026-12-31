import { describe, expect, it } from "vitest";
import { createTranslator } from "../../i18n";
import { ctx, siteConfig } from "./config.test-util";
import { groupSensors, rowSummary, sourceSensors } from "./summaries";

const { t } = createTranslator("en");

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

describe("groupSensors", () => {
  it("lists the input-present and position sensors of a stored group", () => {
    expect(groupSensors(siteConfig().input_groups["g1"]!)).toEqual([
      { entity_id: "binary_sensor.input", role: "input_present" },
      { entity_id: "sensor.input_position", role: "position" },
    ]);
  });

  it("skips a group without a position", () => {
    expect(
      groupSensors({ input_present: { entity_id: "binary_sensor.x", role: "line_live" }, position: null })
    ).toEqual([{ entity_id: "binary_sensor.x", role: "input_present" }]);
  });
});

describe("rowSummary", () => {
  const config = siteConfig();
  it("describes a tier, a load, a source and a group", () => {
    expect(rowSummary("tier", config.tiers["t1"]!, ctx(), t, "en")).toContain("1");
    expect(rowSummary("load", config.loads["l1"]!, ctx(), t, "en")).toContain("switch.boiler");
    expect(rowSummary("source", config.sources["grid"]!, ctx(), t, "en")).toContain("grid");
    expect(rowSummary("input_group", config.input_groups["g1"]!, ctx(), t, "en")).toContain("2");
  });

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
