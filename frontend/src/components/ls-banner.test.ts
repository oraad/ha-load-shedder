import { describe, expect, it } from "vitest";
import "./ls-banner";
import { mount } from "./helpers.test-util";

type El = HTMLElement & { shadowRoot: ShadowRoot };

describe("ls-banner", () => {
  it.each(["info", "warning"] as const)("is a status region with text and icon for %s", async (kind) => {
    const el = await mount<El>("ls-banner", { kind, text: "Connection lost" });
    const box = el.shadowRoot.querySelector('[role="status"]');
    expect(box).not.toBeNull();
    expect(box!.textContent).toContain("Connection lost");
    expect(box!.querySelector(".ls-icon")).not.toBeNull();
    expect(box!.classList.contains("ls-banner")).toBe(true);
  });
  it("uses different icons for info and warning", async () => {
    const a = await mount<El>("ls-banner", { kind: "info", text: "x" });
    const b = await mount<El>("ls-banner", { kind: "warning", text: "x" });
    expect(a.shadowRoot.querySelector(".ls-icon")!.textContent).not.toBe(
      b.shadowRoot.querySelector(".ls-icon")!.textContent
    );
  });
});
