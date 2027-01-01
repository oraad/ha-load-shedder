import { describe, expect, it } from "vitest";
import { LsEmptyState } from "./ls-empty-state";
import { physicalDeclarations } from "../lib/css-guard.test-util";
import { iconNames, listen, mount, stubHaIcon } from "./helpers.test-util";

type El = HTMLElement & { shadowRoot: ShadowRoot };

describe("ls-empty-state", () => {
  it("renders icon, h3 heading and text, with no button by default", async () => {
    stubHaIcon();
    const el = await mount<El>("ls-empty-state", {
      variant: "nothing-yet",
      icon: "mdi:power-plug",
      heading: "No loads yet",
      text: "Add one to start.",
    });
    expect(el.shadowRoot.querySelector("h3")!.textContent).toContain("No loads yet");
    expect(el.shadowRoot.textContent).toContain("Add one to start.");
    expect(iconNames(el)).toEqual(["mdi:power-plug"]);
    expect(el.shadowRoot.querySelector("ls-button")).toBeNull();
  });
  it("shows an action only with actionLabel and fires ls-empty-action", async () => {
    const el = await mount<El>("ls-empty-state", {
      variant: "no-results",
      heading: "Nothing found",
      text: "Try again.",
      actionLabel: "Clear filter",
    });
    const b = el.shadowRoot.querySelector("ls-button") as HTMLElement & { label: string };
    expect(b.label).toBe("Clear filter");
    const l = listen("ls-empty-action");
    b.click();
    l.stop();
    expect(l.seen.length).toBe(1);
  });
  it("marks the variant", async () => {
    const el = await mount<El>("ls-empty-state", { variant: "no-results", heading: "h", text: "t" });
    expect(el.shadowRoot.querySelector(".no-results")).not.toBeNull();
  });
  it("uses logical CSS only", () => {
    expect(physicalDeclarations(LsEmptyState.styles.cssText)).toEqual([]);
  });
});

describe("ls-empty-state action rank", () => {
  it("the next step is outlined unless the page asks for filled", async () => {
    const plain = await mount<El>("ls-empty-state", { heading: "h", text: "t", actionLabel: "Go" });
    expect((plain.shadowRoot!.querySelector("ls-button") as unknown as { variant: string }).variant).toBe("outlined");
    const filled = await mount<El>("ls-empty-state", {
      heading: "h",
      text: "t",
      actionLabel: "Go",
      actionVariant: "filled",
    });
    expect((filled.shadowRoot!.querySelector("ls-button") as unknown as { variant: string }).variant).toBe("filled");
  });
});
