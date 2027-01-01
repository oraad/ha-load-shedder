import { describe, expect, it } from "vitest";
import "./ls-tiers-card";
import { physicalDeclarations } from "../lib/css-guard.test-util";
import type { FeedSite } from "../panel/ws";
import { en, listen, load, mount, site, stubHaIcon, tier } from "./helpers.test-util";
import { LsTiersCard } from "./ls-tiers-card";

stubHaIcon();
type El = HTMLElement & { shadowRoot: ShadowRoot };
const NOW = new Date("2026-12-19T12:00:00Z");
const mk = (props: Record<string, unknown>) => mount<El>("ls-tiers-card", { t: en.t, lang: "en", now: NOW, isAdmin: false, ...props });
const q = (el: El, sel: string) => el.shadowRoot.querySelector(sel) as (HTMLElement & Record<string, any>) | null;

describe("ls-tiers-card", () => {
  it("has the heading and one row per tier", async () => {
    const el = await mk({ site: site({ tiers: [tier(), tier({ deviceId: "t2", subentryId: "tier-2", level: 2, name: "Extras" })] }) });
    expect(q(el, "ls-card")!.getAttribute("heading")).toBe("Tiers");
    expect(el.shadowRoot.querySelectorAll("ls-tier-row")).toHaveLength(2);
  });
  it("explains the tier switch once, under the heading, when there are tier rows", async () => {
    const el = await mk({ site: site({ tiers: [tier(), tier({ deviceId: "t2", subentryId: "tier-2", level: 2, name: "Extras" })] }) });
    const caption = el.shadowRoot.querySelectorAll(".help");
    expect(caption).toHaveLength(1);
    expect(caption[0]!.textContent).toContain("Turn a tier's switch off to keep it on when the battery is low.");
    expect((await mk({ site: site() })).shadowRoot.querySelector(".help")).toBeNull();
  });
  it("gives each row its feed tier and the loads of the tier", async () => {
    const s = site({
      tiers: [tier()],
      loads: [load({ subentryId: "l1", name: "A entity", tierLevel: 1, tierName: "Comfort" }), load({ subentryId: "l2", name: "B", tierLevel: 2, tierName: "Other" })],
    });
    const feed = {
      loads: [{ id: "l1", name: "A", tier: "Comfort", tier_level: 1, state: "on", override_allowed: false }],
      tiers: [{ id: "tier-1", name: "Comfort", level: 1, state: "on", enabled: true, reason_text: "", eta: null, load_ids: ["l1"], band_text: "" }],
    } as unknown as FeedSite;
    const row = q(await mk({ site: s, feed }), "ls-tier-row")!;
    expect(row.feedTier.id).toBe("tier-1");
    expect(row.loads.map((l: { name: string }) => l.name)).toEqual(["A entity"]);
    expect(row.refusing).toEqual(["A entity"]);
  });
  it("gives a tier without a switch the feed tier of its level", async () => {
    const s = site({
      tiers: [tier({ deviceId: "tier-level-2", subentryId: undefined, level: 2, name: "Extras", switchEntityId: "", available: false, state: "unknown" })],
      loads: [load({ subentryId: "l2", name: "B", tierLevel: 2, tierName: "Extras" })],
    });
    const feed = {
      loads: [],
      tiers: [{ id: "tier-9", name: "Extras", level: 2, state: "switched_off", enabled: false, reason_text: "", eta: null, load_ids: ["l2"], band_text: "" }],
    } as unknown as FeedSite;
    const row = q(await mk({ site: s, feed }), "ls-tier-row")!;
    expect(row.feedTier.id).toBe("tier-9");
    expect(row.loads.map((l: { name: string }) => l.name)).toEqual(["B"]);
  });
  it("has no refusing list without a feed", async () => {
    expect(q(await mk({ site: site({ tiers: [tier()] }) }), "ls-tier-row")!.refusing).toEqual([]);
  });
  it("shows an empty state, with the admin action only for admins", async () => {
    const guest = await mk({ site: site() });
    const empty = q(guest, "ls-empty-state")!;
    expect(empty.getAttribute("variant")).toBe("nothing-yet");
    expect(empty.getAttribute("heading")).toBe("Load Shedder isn't set up yet");
    expect(empty.getAttribute("actionLabel") ?? empty.actionLabel ?? "").toBe("");
    const admin = await mk({ site: site(), isAdmin: true });
    expect(q(admin, "ls-empty-state")!.actionLabel).toBe("Open the admin panel");
    const { seen, stop } = listen("ls-open-admin");
    q(admin, "ls-empty-state")!.dispatchEvent(new CustomEvent("ls-empty-action"));
    stop();
    expect(seen).toHaveLength(1);
  });
  it("uses logical CSS only", () => {
    expect(physicalDeclarations(String(LsTiersCard.styles instanceof Array ? LsTiersCard.styles.join("") : LsTiersCard.styles))).toEqual([]);
  });
});
