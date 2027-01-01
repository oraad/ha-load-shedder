import { describe, expect, it } from "vitest";
import { physicalDeclarations } from "../../lib/css-guard.test-util";
import { deepText } from "./deep-text.test-util";
import { en, listen, mount, stubHaIcon } from "../../components/helpers.test-util";
import { overview, source } from "../fixtures.test-util";
import type { AdminOverview, SiteErrors } from "../ws";
import "./ls-admin-sources-card";

stubHaIcon();
type El = HTMLElement & { shadowRoot: ShadowRoot; updateComplete: Promise<boolean> };

const sources = [
  source({ id: "gen", name: "Generator", kind: "generator", flow_w: 545 }),
  source({ id: "bat", name: "Battery", kind: "battery", flow_w: null }),
  source({ id: "sun", name: "Solar", kind: "solar", flow_w: 1200 }),
  source({ id: "grid", name: "Grid", kind: "grid", available: false, flow_w: null }),
];
const card = (over: Partial<AdminOverview> = {}, errors: SiteErrors = {}) =>
  mount<El>("ls-admin-sources-card", {
    overview: overview({
      sources,
      battery: { soc: 78, runtime_h: 5 },
      generators: [{ id: "gen", name: "Generator", state: "running", entity_id: "sensor.gen_state" }],
      ...over,
    }),
    errors,
    t: en.t,
    lang: "en",
  });
const rowOf = (el: El, id: string) => el.shadowRoot.querySelector(`[data-source="${id}"]`) as HTMLElement;

describe("ls-admin-sources-card", () => {
  it("shows each source's state in words", async () => {
    const el = await card();
    expect(deepText(rowOf(el, "gen"))).toContain("Running · 545 W");
    expect(deepText(rowOf(el, "bat"))).toContain("78 % · about 5 h left");
    expect(deepText(rowOf(el, "sun"))).toContain("1.2 kW");
    expect(deepText(rowOf(el, "grid"))).toContain("Not live");
    const unknown = await card({ sources: [source({ id: "sun", name: "Solar", kind: "solar", available: null })] });
    expect(deepText(rowOf(unknown, "sun"))).toContain("Can't tell: no sensor shows it");
  });

  it("a source with errors has a Problem pill", async () => {
    const el = await card({}, { sun: { sensor: "required" } });
    expect(deepText(rowOf(el, "sun"))).toContain("Problem");
    expect(deepText(rowOf(el, "grid"))).not.toContain("Problem");
  });

  it("generator row offers Stop while running and fires ls-admin-action", async () => {
    const el = await card();
    const stop = rowOf(el, "gen").querySelector("ls-button") as HTMLElement & {
      label: string;
      accessibleLabel: string;
    };
    expect(stop.label).toBe("Stop");
    expect(stop.accessibleLabel).toBe("Stop Generator");
    const seen = listen("ls-admin-action");
    stop.click();
    seen.stop();
    expect(seen.seen.map((e) => [e.detail.action, e.detail.entityId])).toEqual([
      ["generator_stop", "sensor.gen_state"],
    ]);
    expect(rowOf(el, "sun").querySelector("ls-button")).toBeNull();
  });

  it("an idle generator offers Start; a failed one offers Clear failed start", async () => {
    const idle = await card({ generators: [{ id: "gen", name: "Generator", state: "idle", entity_id: "sensor.g" }] });
    expect((rowOf(idle, "gen").querySelector("ls-button") as HTMLElement & { label: string }).label).toBe("Start");
    const failed = await card({
      generators: [{ id: "gen", name: "Generator", state: "failed", entity_id: "sensor.g" }],
    });
    const button = rowOf(failed, "gen").querySelector("ls-button") as HTMLElement & { label: string };
    expect(button.label).toBe("Clear failed start");
    const seen = listen("ls-admin-action");
    button.click();
    seen.stop();
    expect(seen.seen[0]!.detail.action).toBe("clear_failed_start");
  });

  it("a row opens its item in Sources", async () => {
    const el = await card();
    const seen = listen("ls-fix");
    (rowOf(el, "sun").querySelector("button.open") as HTMLButtonElement).click();
    seen.stop();
    expect(seen.seen.map((e) => e.detail.id)).toEqual(["sun"]);
  });

  it("no sources shows an empty state", async () => {
    const el = await card({ sources: [] });
    expect(deepText(el)).toContain("No sources");
  });

  it("uses logical CSS properties only", () => {
    const ctor = customElements.get("ls-admin-sources-card") as unknown as { elementStyles: { cssText: string }[] };
    expect(ctor.elementStyles.flatMap((s) => physicalDeclarations(s.cssText))).toEqual([]);
  });

  it("a generator's state word wins over an unknown presence; starting wins over not live", async () => {
    const gen = await card({
      sources: [source({ id: "gen", name: "Generator", kind: "generator", available: null, flow_w: null })],
      generators: [{ id: "gen", name: "Generator", state: "idle", entity_id: "sensor.g" }],
    });
    expect(deepText(rowOf(gen, "gen"))).toContain("Idle");
    expect(deepText(rowOf(gen, "gen"))).not.toContain("Can't tell");
    const starting = await card({
      sources: [source({ id: "sun", name: "Solar", kind: "solar", available: false, starting: true })],
    });
    expect(deepText(rowOf(starting, "sun"))).toContain("Starting");
  });

  it("names the row's open button as the focus fallback", async () => {
    const el = await card();
    const seen = listen("ls-admin-action");
    (rowOf(el, "gen").querySelector("ls-button") as HTMLElement).click();
    seen.stop();
    expect(seen.seen[0]!.detail.fallback()).toBe(rowOf(el, "gen").querySelector("button.open"));
  });
});
