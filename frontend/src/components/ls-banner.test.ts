import { describe, expect, it } from "vitest";
import "./ls-banner";
import { listen, mount } from "./helpers.test-util";

type El = HTMLElement & { shadowRoot: ShadowRoot };
const alert = (el: El) =>
  el.shadowRoot.querySelector("ls-alert") as (HTMLElement & { tone: string; text: string }) | null;

describe("ls-banner", () => {
  it("is a block element", async () => {
    const el = await mount<El>("ls-banner", { kind: "info", text: "x" });
    const ctor = customElements.get("ls-banner") as unknown as { elementStyles: { cssText: string }[] };
    expect(ctor.elementStyles.map((s) => s.cssText).join("")).toContain("display: block");
    expect(el.isConnected).toBe(true);
  });
  it("maps warning to a warning alert", async () => {
    const el = await mount<El>("ls-banner", { kind: "warning", text: "Connection lost" });
    expect(alert(el)!.tone).toBe("warning");
    expect(alert(el)!.text).toBe("Connection lost");
  });
  it("maps info to an info alert", async () => {
    const el = await mount<El>("ls-banner", { kind: "info", text: "x" });
    expect(alert(el)!.tone).toBe("info");
  });
  it("renders nothing without text", async () => {
    const el = await mount<El>("ls-banner", { kind: "info", text: "" });
    expect(alert(el)).toBeNull();
  });
  it("re-fires ls-banner-action when the alert's button is used", async () => {
    const heard = listen("ls-banner-action");
    const el = await mount<El>("ls-banner", { kind: "warning", text: "Updated", actionLabel: "Reload" });
    const inner = alert(el)!;
    await (inner as unknown as { updateComplete: Promise<boolean> }).updateComplete;
    const b = inner.shadowRoot!.querySelector("ls-button") as HTMLElement & { shadowRoot: ShadowRoot };
    await (b as unknown as { updateComplete: Promise<boolean> }).updateComplete;
    b.shadowRoot.querySelector("button")!.click();
    heard.stop();
    expect(heard.seen).toHaveLength(1);
    expect(heard.seen[0]!.bubbles).toBe(true);
    expect(heard.seen[0]!.composed).toBe(true);
  });
});
