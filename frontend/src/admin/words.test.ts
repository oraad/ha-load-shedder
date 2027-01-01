import { describe, expect, it } from "vitest";
import { en } from "../components/helpers.test-util";
import { createTranslator } from "../i18n";
import { adminLoad, overview, source } from "./fixtures.test-util";
import { ctx, siteConfig } from "./settings/config.test-util";
import { startDraft } from "./settings/working-copy";
import { groupLine, kindIcon, loadLive, sensorCount, sourceLive, tierLine } from "./words";

const t = en.t;

describe("admin words", () => {
  it("source words match the Overview card", () => {
    const o = overview({
      sources: [
        source({ id: "gen", name: "Generator", kind: "generator", flow_w: 545 }),
        source({ id: "bat", name: "Battery", kind: "battery", flow_w: null }),
        source({ id: "sun", name: "Solar", kind: "solar", flow_w: 1200 }),
        source({ id: "grid", name: "Grid", kind: "grid", available: false, flow_w: null }),
        source({ id: "odd", kind: "solar", available: null }),
        source({ id: "boot", kind: "grid", starting: true }),
      ],
      battery: { soc: 78, runtime_h: 5 },
      generators: [{ id: "gen", name: "Generator", state: "running", entity_id: "sensor.gen_state" }],
    });
    expect(sourceLive(o, "gen", t, "en")).toEqual({ text: "Running · 545 W", tone: "ok" });
    expect(sourceLive(o, "bat", t, "en")).toEqual({ text: "78 % · about 5 h left", tone: "ok" });
    expect(sourceLive(o, "sun", t, "en")?.text).toBe("1.2 kW");
    expect(sourceLive(o, "grid", t, "en")).toEqual({ text: "Not live", tone: "neutral" });
    expect(sourceLive(o, "odd", t, "en")).toEqual({ text: "Can't tell: no sensor shows it", tone: "neutral" });
    expect(sourceLive(o, "boot", t, "en")?.text).toBe("Starting");
    expect(sourceLive(o, "missing", t, "en")).toBeUndefined();
    expect(kindIcon("grid")).toBe("mdi:transmission-tower");
    expect(kindIcon("odd")).toBe("mdi:flash");
  });

  it("load words match the Overview card", () => {
    const now = 0;
    const o = overview({
      loads: [
        adminLoad({
          id: "a",
          state: "shed",
          reason_text: "the supply limit was exceeded",
          eta: new Date(25 * 60_000).toISOString(),
        }),
        adminLoad({ id: "b", state: "override", override_mode: "keep_on", override_until: "2026-12-19T14:00:00Z" }),
        adminLoad({ id: "c", state: "override", override_mode: "keep_off" }),
        adminLoad({ id: "d", state: "locked_out", reason_text: "it is locked out after repeated overloads" }),
        adminLoad({ id: "e", state: "on" }),
      ],
    });
    expect(loadLive(o, "a", now, t, "en")).toEqual({
      text: "Switched off · the supply limit was exceeded · back in about 25 min",
      tone: "warning",
    });
    expect(loadLive(o, "b", now, t, "en")?.text).toMatch(/^Kept on until \d/);
    expect(loadLive(o, "c", now, t, "en")?.text).toBe("Kept off");
    expect(loadLive(o, "d", now, t, "en")).toEqual({
      text: "Locked out · it is locked out after repeated overloads",
      tone: "error",
    });
    expect(loadLive(o, "e", now, t, "en")).toEqual({ text: "On", tone: "ok" });
    expect(loadLive(o, "missing", now, t, "en")).toBeUndefined();
  });

  it("a tier line has band, sources and device count", () => {
    const draft = startDraft(siteConfig());
    const tier = draft.working.tiers["t1"] ?? {};
    expect(tierLine(tier, draft, ctx(), t, "en")).toBe(
      "Off below 35 % battery, back on above 50 % · runs on Grid, Gen · 2 devices"
    );
  });

  it("a tier row without a battery shows no band", () => {
    const draft = startDraft(siteConfig());
    const tier = draft.working.tiers["t1"] ?? {};
    expect(tierLine(tier, draft, ctx({ has_battery: false }), t, "en")).toBe("runs on Grid, Gen · 2 devices");
    const open = draft.working.tiers["t2"] ?? {};
    expect(tierLine(open, draft, ctx(), t, "en")).toBe("runs on Grid · 0 devices");
  });

  it("a tier line names its sources from the working copy, in the language's own list form", () => {
    const draft = startDraft(siteConfig());
    draft.working.tiers["t1"] = { ...draft.working.tiers["t1"]!, allowed_sources: ["grid", "gen", "battery"] };
    draft.working.sources["grid"] = { ...draft.working.sources["grid"]!, name: "Mains" };
    const line = (lang: "en" | "ar" | "fr") => tierLine(draft.working.tiers["t1"]!, draft, ctx(), t, lang);
    expect(line("en")).toContain("runs on Mains, Gen, Battery");
    expect(line("ar")).toContain("Mains، وGen، وBattery");
    expect(line("fr")).toContain("Mains, Gen et Battery");
    // A source that has no name anywhere shows what a row of it shows, never its id.
    draft.working.sources["gen"] = { ...draft.working.sources["gen"]!, name: "" };
    const open = ctx({ tier_sources: [{ id: "grid", name: "Grid" }] });
    const text = tierLine(draft.working.tiers["t1"]!, draft, open, t, "en");
    expect(text).toContain("Mains, New power source, Battery");
  });

  it("removed loads are not counted", () => {
    const draft = startDraft(siteConfig());
    draft.removed.add("l2");
    expect(tierLine(draft.working.tiers["t1"] ?? {}, draft, ctx({ has_battery: false }), t, "en")).toContain(
      "· 1 device"
    );
  });

  it("a group line names its members", () => {
    const draft = startDraft(siteConfig());
    expect(groupLine(draft.working.input_groups["g1"] ?? {}, draft, t)).toBe("Grid · Gen");
  });

  it("an empty group says No sources yet", () => {
    const draft = startDraft(siteConfig());
    expect(groupLine({ name: "Empty", members: [] }, draft, t)).toBe("No sources yet");
    expect(groupLine({ name: "Empty" }, draft, t)).toBe("No sources yet");
  });

  it("sensor and device counts use plural forms in every language", () => {
    const item = { flow: { entity_id: "sensor.a" }, soc: 1, battery: { soc_entity: "sensor.b" } };
    expect(sensorCount(item, t)).toBe("2 sensors");
    expect(sensorCount({ flow: { entity_id: "sensor.a" } }, t)).toBe("1 sensor");
    const ar = createTranslator("ar").t;
    expect(ar("admin.row.devices", { count: 2 })).toBe("جهازان");
    expect(ar("admin.row.devices", { count: 0 })).toBe("لا أجهزة");
    expect(createTranslator("fr").t("admin.row.devices", { count: 1 })).toBe("1 appareil");
  });
});
