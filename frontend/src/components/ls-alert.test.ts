import { describe, expect, it } from "vitest";
import { LsAlert } from "./ls-alert";
import { physicalDeclarations } from "../lib/css-guard.test-util";
import { listen, mount } from "./helpers.test-util";

type El = HTMLElement & { shadowRoot: ShadowRoot };

describe("ls-alert", () => {
  it.each([
    ["error", "alert"],
    ["warning", "alert"],
    ["info", "status"],
    ["success", "status"],
  ] as const)("%s uses role %s", async (tone, role) => {
    const el = await mount<El>("ls-alert", { tone, text: "Hello" });
    const box = el.shadowRoot.querySelector(`[role="${role}"]`)!;
    expect(box.textContent).toContain("Hello");
    expect(box.querySelector(".ls-icon")).not.toBeNull();
  });
  it("renders nothing without text", async () => {
    const el = await mount<El>("ls-alert", { tone: "info", text: "" });
    expect(el.shadowRoot.querySelector("[role]")).toBeNull();
  });
  it("has no button without an action label", async () => {
    const el = await mount<El>("ls-alert", { tone: "info", text: "x" });
    expect(el.shadowRoot.querySelector("ls-button")).toBeNull();
  });
  it("fires ls-alert-action from its button", async () => {
    const heard = listen("ls-alert-action");
    const el = await mount<El>("ls-alert", { tone: "warning", text: "x", actionLabel: "Reload" });
    const b = el.shadowRoot.querySelector("ls-button") as HTMLElement & { label: string; shadowRoot: ShadowRoot };
    expect(b.label).toBe("Reload");
    await (b as unknown as { updateComplete: Promise<boolean> }).updateComplete;
    b.shadowRoot.querySelector("button")!.click();
    heard.stop();
    expect(heard.seen).toHaveLength(1);
    expect(heard.seen[0]!.bubbles).toBe(true);
    expect(heard.seen[0]!.composed).toBe(true);
  });
  it("uses logical CSS only", () => {
    expect(physicalDeclarations(LsAlert.styles.cssText)).toEqual([]);
  });
});

describe("ls-alert heading", () => {
  it("shows a bold lead-in before the text", async () => {
    const el = await mount<El>("ls-alert", { tone: "error", heading: "Grid:", text: "Bad" });
    expect(el.shadowRoot!.querySelector("b")?.textContent).toBe("Grid:");
    expect(el.shadowRoot!.querySelector(".alert")?.textContent).toContain("Bad");
  });
});
