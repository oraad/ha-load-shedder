import { describe, expect, it } from "vitest";
import { createTranslator } from "../../i18n";
import { physicalDeclarations } from "../../lib/css-guard.test-util";
import { mount } from "../../components/helpers.test-util";
import "./ls-admin-nav";

type El = HTMLElement & { shadowRoot: ShadowRoot; updateComplete: Promise<boolean> };
const t = createTranslator("en").t;
const rows = (el: El) => [...el.shadowRoot.querySelectorAll<HTMLElement>("[data-section]")];

describe("ls-admin-nav", () => {
  it("marks the current section with aria-current", async () => {
    const el = await mount<El>("ls-admin-nav", { current: "loads", badges: {}, variant: "side", t });
    expect(rows(el).map((r) => r.dataset["section"])).toEqual([
      "overview",
      "sources",
      "tiers",
      "loads",
      "activity",
      "options",
    ]);
    const current = rows(el).filter((r) => r.getAttribute("aria-current") === "page");
    expect(current.map((r) => r.dataset["section"])).toEqual(["loads"]);
    expect(current[0]!.textContent).toContain("Loads");
    expect(rows(el)[5]!.textContent).toContain("Site options");
  });

  it("marks nothing in the list variant without a current section", async () => {
    const el = await mount<El>("ls-admin-nav", { current: undefined, badges: {}, variant: "list", t });
    expect(rows(el).some((r) => r.hasAttribute("aria-current"))).toBe(false);
    expect(el.shadowRoot.querySelectorAll(".chevron")).toHaveLength(6);
  });

  it("fires ls-navigate", async () => {
    const el = await mount<El>("ls-admin-nav", { current: "overview", badges: {}, variant: "side", t });
    const seen: unknown[] = [];
    el.addEventListener("ls-navigate", (e) => seen.push((e as CustomEvent).detail));
    rows(el)[2]!.click();
    expect(seen).toEqual([{ section: "tiers" }]);
  });

  it("renders a badge with its tone and label", async () => {
    const el = await mount<El>("ls-admin-nav", {
      current: "overview",
      badges: { sources: { tone: "error", label: "1" }, tiers: { tone: "warning", label: "Set up" } },
      variant: "side",
      t,
    });
    const pills = [...el.shadowRoot.querySelectorAll("ls-status-pill")] as unknown as Array<{
      tone: string;
      label: string;
    }>;
    expect(pills.map((p) => [p.tone, p.label])).toEqual([
      ["error", "1"],
      ["warning", "Set up"],
    ]);
  });

  it("reads a badge in words, not as a bare number", async () => {
    const el = await mount<El>("ls-admin-nav", {
      current: "overview",
      badges: {
        sources: { tone: "error", label: "1", accessible: "1 problem" },
        tiers: { tone: "warning", label: "Set up" },
      },
      variant: "side",
      t,
    });
    const button = (section: string) => el.shadowRoot.querySelector(`[data-section="${section}"]`) as HTMLElement;
    expect(button("sources").querySelector(".sr-only")!.textContent).toBe("1 problem");
    expect(button("tiers").querySelector(".sr-only")!.textContent).toBe("Set up");
    expect(button("sources").querySelector("ls-status-pill")!.getAttribute("aria-hidden")).toBe("true");
  });

  it("uses logical CSS only", async () => {
    const el = await mount<El>("ls-admin-nav", { current: "overview", badges: {}, variant: "side", t });
    const css = (el.constructor as unknown as { elementStyles: Array<{ cssText: string }> }).elementStyles
      .map((s) => s.cssText)
      .join("\n");
    expect(physicalDeclarations(css)).toEqual([]);
  });
});
