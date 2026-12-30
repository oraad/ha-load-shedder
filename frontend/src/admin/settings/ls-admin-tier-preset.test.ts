import { afterEach, describe, expect, it } from "vitest";
import { listen, mount } from "../../components/helpers.test-util";
import { createTranslator } from "../../i18n";
import { physicalDeclarations } from "../../lib/css-guard.test-util";
import type { HomeAssistant } from "../../types/hass";
import type { Item } from "../ws";
import { ctx, siteConfig } from "./config.test-util";
import type { EditorEnv } from "./fields/types";
import { LsAdminTierPreset } from "./ls-admin-tier-preset";
import { startDraft } from "./working-copy";

type El = LsAdminTierPreset & { updateComplete: Promise<boolean> };
const t = createTranslator("en").t;

function env(item: Item, over = ctx()): EditorEnv {
  return {
    ctx: over,
    draft: startDraft(siteConfig()),
    item,
    id: "t1",
    hass: { states: {} } as unknown as HomeAssistant,
    t,
    lang: "en",
  };
}
const select = (el: El): HTMLSelectElement => el.shadowRoot!.querySelector("select")!;
afterEach(() => void (document.body.innerHTML = ""));

describe("ls-admin-tier-preset", () => {
  it("shows the preset the stored pair matches", async () => {
    const el = await mount<El>("ls-admin-tier-preset", {
      env: env({ shed_below: 35, restore_above: 50, allowed_sources: ["grid", "battery"] }),
    });
    expect(select(el).value).toBe("balanced");
    expect(select(el).selectedOptions[0]!.textContent).toContain("Balanced");
  });

  it("shows custom for a pair that matches none", async () => {
    const el = await mount<El>("ls-admin-tier-preset", {
      env: env({ shed_below: 30, restore_above: 50, allowed_sources: ["grid", "battery"] }),
    });
    expect(select(el).value).toBe("custom");
  });

  it("shows none without a band, and offers no custom", async () => {
    const el = await mount<El>("ls-admin-tier-preset", { env: env({ allowed_sources: ["grid"] }) });
    expect(select(el).value).toBe("none");
    expect([...select(el).options].map((o) => o.value)).toEqual(["none", "conservative", "balanced", "aggressive"]);
  });

  it("picking a preset updates both thresholds", async () => {
    const el = await mount<El>("ls-admin-tier-preset", { env: env({ allowed_sources: ["grid", "battery"] }) });
    const updates = listen("ls-piece-update");
    select(el).value = "aggressive";
    select(el).dispatchEvent(new Event("change", { bubbles: true }));
    expect(updates.seen.map((e) => e.detail)).toEqual([
      { key: "shed_below", value: 45 },
      { key: "restore_above", value: 60 },
    ]);
    updates.stop();
  });

  it("picking none blanks both thresholds", async () => {
    const el = await mount<El>("ls-admin-tier-preset", {
      env: env({ shed_below: 35, restore_above: 50, allowed_sources: ["grid", "battery"] }),
    });
    const updates = listen("ls-piece-update");
    select(el).value = "none";
    select(el).dispatchEvent(new Event("change", { bubbles: true }));
    expect(updates.seen.map((e) => e.detail)).toEqual([
      { key: "shed_below", value: null },
      { key: "restore_above", value: null },
    ]);
    updates.stop();
  });

  it("hints and offers the battery when a preset is set without it", async () => {
    const el = await mount<El>("ls-admin-tier-preset", {
      env: env({ shed_below: 35, restore_above: 50, allowed_sources: ["grid"] }),
    });
    expect(el.shadowRoot!.textContent).toContain(t("admin.settings.allow_battery_hint"));
    const updates = listen("ls-piece-update");
    el.shadowRoot!.querySelector("button")!.click();
    expect(updates.seen.map((e) => e.detail)).toEqual([{ key: "allowed_sources", value: ["grid", "battery"] }]);
    updates.stop();
  });

  it("no hint without a preset, with the battery, or without a battery source", async () => {
    for (const e of [
      env({ allowed_sources: ["grid"] }),
      env({ shed_below: 35, restore_above: 50, allowed_sources: ["grid", "battery"] }),
      env({ shed_below: 35, restore_above: 50, allowed_sources: ["grid"] }, ctx({ has_battery: false })),
    ]) {
      const el = await mount<El>("ls-admin-tier-preset", { env: e });
      expect(el.shadowRoot!.querySelector("button")).toBeNull();
      document.body.innerHTML = "";
    }
  });

  it("uses logical CSS only", () => {
    expect(
      physicalDeclarations(
        (LsAdminTierPreset.styles as unknown as { cssText: string }[]).map((s) => s.cssText).join("\n")
      )
    ).toEqual([]);
  });
});
