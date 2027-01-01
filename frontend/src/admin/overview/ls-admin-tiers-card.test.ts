import { describe, expect, it } from "vitest";
import { physicalDeclarations } from "../../lib/css-guard.test-util";
import { deepText } from "./deep-text.test-util";
import { en, listen, mount, stubHaIcon } from "../../components/helpers.test-util";
import { adminLoad, check, overview } from "../fixtures.test-util";
import type { AdminOverview } from "../ws";
import "./ls-admin-tiers-card";

stubHaIcon();
type El = HTMLElement & { shadowRoot: ShadowRoot; updateComplete: Promise<boolean> };
const NOW = new Date("2026-12-19T12:00:00Z");
const card = (over: Partial<AdminOverview> = {}) =>
  mount<El>("ls-admin-tiers-card", { overview: overview(over), t: en.t, lang: "en", now: NOW });
const loadRow = (el: El, id: string) => el.shadowRoot.querySelector(`[data-load="${id}"]`) as HTMLElement;
const tierRow = (el: El, id: string) => el.shadowRoot.querySelector(`[data-tier="${id}"]`) as HTMLElement;
const pill = (row: HTMLElement) => row.querySelector("ls-status-pill") as HTMLElement & { label: string; tone: string };

describe("ls-admin-tiers-card", () => {
  it("tier pill reads Only on overload when its switch is off", async () => {
    const el = await card({
      tiers: [
        {
          id: "t1",
          name: "Comfort",
          level: 1,
          allowed: true,
          enabled: true,
          state: "switched_off",
          reason: "",
          reason_text: "",
        },
        { id: "t2", name: "Kitchen", level: 2, allowed: true, enabled: true, state: "on", reason: "", reason_text: "" },
        {
          id: "t3",
          name: "Laundry",
          level: 3,
          allowed: true,
          enabled: false,
          state: "overload_only",
          reason: "",
          reason_text: "",
        },
      ],
      loads: [],
    });
    expect(pill(tierRow(el, "t1")).label).toBe("Switched off");
    expect(pill(tierRow(el, "t1")).tone).toBe("warning");
    expect(pill(tierRow(el, "t2")).label).toBe("On");
    expect(pill(tierRow(el, "t3")).label).toBe("Only on overload");
    expect(deepText(tierRow(el, "t3"))).toContain("Laundry");
  });

  it("a shed load shows its reason and eta", async () => {
    const el = await card({
      loads: [
        adminLoad({
          id: "l1",
          state: "shed",
          reason_text: "the supply limit was exceeded",
          eta: "2026-12-19T12:25:00Z",
        }),
      ],
    });
    expect(deepText(loadRow(el, "l1"))).toContain(
      "Switched off · the supply limit was exceeded · back in about 25 min"
    );
  });

  it("a kept-on load says until when; a kept-off load says so", async () => {
    const until = await card({
      loads: [
        adminLoad({ id: "l1", state: "override", override_mode: "keep_on", override_until: "2026-12-19T14:00:00Z" }),
      ],
    });
    expect(deepText(loadRow(until, "l1"))).toMatch(/Kept on until \d/);
    const off = await card({ loads: [adminLoad({ id: "l1", state: "override", override_mode: "keep_off" })] });
    expect(deepText(loadRow(off, "l1"))).toContain("Kept off");
  });

  it("Why toggles the why list with aria-expanded", async () => {
    const el = await card({ loads: [adminLoad({ id: "l1", why: [check({ key: "tier", text: "Comfort may run" })] })] });
    const toggle = loadRow(el, "l1").querySelector("button.why") as HTMLButtonElement;
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(loadRow(el, "l1").querySelector("ls-admin-load-why")).toBeNull();
    toggle.click();
    await el.updateComplete;
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(loadRow(el, "l1").querySelector("ls-admin-load-why")).not.toBeNull();
    toggle.click();
    await el.updateComplete;
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
  });

  it("Clear lockout fires its action with a distinct name", async () => {
    const el = await card({
      loads: [
        adminLoad({
          id: "l1",
          name: "Dryer",
          state: "locked_out",
          reason_text: "it is locked out after repeated overloads",
        }),
      ],
    });
    const button = loadRow(el, "l1").querySelector("ls-button") as HTMLElement & {
      label: string;
      accessibleLabel: string;
    };
    expect(button.label).toBe("Clear lockout");
    expect(button.accessibleLabel).toBe("Clear lockout: Dryer");
    const seen = listen("ls-admin-action");
    button.click();
    seen.stop();
    expect(seen.seen.map((e) => [e.detail.action, e.detail.entityId])).toEqual([
      ["clear_lockout", "sensor.heater_status"],
    ]);
    expect(deepText(loadRow(el, "l1"))).toContain("Locked out · it is locked out after repeated overloads");
  });

  it("no tiers shows Create a tier", async () => {
    const el = await card({ tiers: [], loads: [] });
    expect(deepText(el)).toContain("Create a tier");
    const seen = listen("ls-navigate");
    (el.shadowRoot.querySelector("ls-empty-state") as HTMLElement).dispatchEvent(
      new CustomEvent("ls-empty-action", { bubbles: true, composed: true })
    );
    seen.stop();
    expect(seen.seen.map((e) => e.detail.section)).toEqual(["tiers"]);
  });

  it("a load without its tier is still listed", async () => {
    const el = await card({ tiers: [], loads: [adminLoad({ id: "lx", tier_id: "gone" })] });
    expect(deepText(el)).toContain("Tier missing");
    expect(loadRow(el, "lx")).not.toBeNull();
  });

  it("keeps a load's why open when the overview updates", async () => {
    const el = await card({ loads: [adminLoad({ id: "l1" })] });
    (loadRow(el, "l1").querySelector("button.why") as HTMLButtonElement).click();
    await el.updateComplete;
    (el as unknown as { overview: AdminOverview }).overview = overview({
      loads: [adminLoad({ id: "l1", state: "shed" })],
    });
    await el.updateComplete;
    expect(loadRow(el, "l1").querySelector("ls-admin-load-why")).not.toBeNull();
  });

  it("copes with a load that has no why checks", async () => {
    const odd = { ...adminLoad({ id: "odd", tier_id: "gone" }), why: undefined } as unknown as ReturnType<
      typeof adminLoad
    >;
    const el = await card({ loads: [odd] });
    (loadRow(el, "odd").querySelector("button.why") as HTMLButtonElement).click();
    await el.updateComplete;
    expect(loadRow(el, "odd").querySelector("ls-admin-load-why")).not.toBeNull();
  });

  it("offers no Clear lockout without an entity", async () => {
    const el = await card({ loads: [adminLoad({ id: "l1", state: "locked_out", entity_id: null })] });
    expect(loadRow(el, "l1").querySelector("ls-button")).toBeNull();
  });

  it("uses logical CSS properties only", () => {
    const ctor = customElements.get("ls-admin-tiers-card") as unknown as { elementStyles: { cssText: string }[] };
    expect(ctor.elementStyles.flatMap((s) => physicalDeclarations(s.cssText))).toEqual([]);
  });
});
