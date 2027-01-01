import { describe, expect, it } from "vitest";
import { deepText } from "./deep-text.test-util";
import { en, mount, stubHaIcon } from "../../components/helpers.test-util";
import { adminLoad, overview, source } from "../fixtures.test-util";
import type { AdminOverview } from "../ws";
import "./ls-admin-status-card";

stubHaIcon();
type El = HTMLElement & { shadowRoot: ShadowRoot; updateComplete: Promise<boolean> };

const gen = source({ id: "gen", name: "Generator", flow_w: 545, voltage_v: 236 });
const card = (over: Partial<AdminOverview> = {}) =>
  mount<El>("ls-admin-status-card", {
    overview: overview({
      supply: { state: "gen", source: "Generator", candidates: [], evidence: "" },
      sources: [gen],
      active_headroom: null,
      loads: [adminLoad()],
      ...over,
    }),
    t: en.t,
    lang: "en",
    now: new Date("2026-12-19T12:00:00Z"),
  });
const text = (el: El) => deepText(el);

describe("ls-admin-status-card", () => {
  it("shows the shedding pill and the source with its power", async () => {
    const el = await card();
    expect(text(el)).toContain("Nothing switched off");
    expect(text(el)).toContain("Generator · 545 W");
  });

  it("says it cannot tell when the supply is undetermined", async () => {
    const el = await card({
      supply: { state: "undetermined", source: "Undetermined", candidates: [], evidence: "" },
      sources: [],
    });
    expect(text(el)).toContain("Can't tell which source supplies the house");
    expect(text(el)).not.toContain("Undetermined");
  });

  it("adds monitor only only when it is on", async () => {
    expect(text(await card({ monitor_only: true }))).toContain("Generator · 545 W · monitor only");
    expect(text(await card({ monitor_only: false }))).not.toContain("monitor only");
  });

  it("counts shed devices in the pill", async () => {
    const el = await card({ loads: [adminLoad({ state: "shed" })] });
    expect(text(el)).toContain("Devices switched off: 1");
  });
});
