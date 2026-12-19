import { describe, expect, it } from "vitest";
import "./ls-pause-control";
import { en, mount, select } from "./helpers.test-util";

type El = HTMLElement & { shadowRoot: ShadowRoot };
const pause = (over = {}) =>
  select({ entityId: "select.pause", options: ["automatic", "pause_30", "pause_120"], ...over });
const mk = (p: unknown) => mount<El>("ls-pause-control", { pause: p, t: en.t });
const buttons = (el: El) => [...el.shadowRoot.querySelectorAll("button")];

describe("ls-pause-control", () => {
  it("offers the pause options and resume", async () => {
    const el = await mk(pause());
    expect(buttons(el).map((b) => b.textContent!.trim())).toEqual(["Resume", "Pause 30 min", "Pause 2 h"]);
  });
  it("marks the current option", async () => {
    const el = await mk(pause({ current: "pause_30" }));
    expect(buttons(el).map((b) => b.getAttribute("aria-pressed"))).toEqual(["false", "true", "false"]);
    expect(el.shadowRoot.textContent).toContain("Shedding is paused");
  });
  it("does not show the paused text when automatic", async () => {
    expect((await mk(pause())).shadowRoot.textContent).not.toContain("Shedding is paused");
  });
  it("fires ls-select-option", async () => {
    const el = await mk(pause());
    const seen: CustomEvent[] = [];
    document.body.addEventListener("ls-select-option", (e) => seen.push(e as CustomEvent), { once: true });
    buttons(el)[2]!.click();
    expect(seen[0]!.detail).toEqual({ entityId: "select.pause", option: "pause_120" });
    expect(seen[0]!.composed && seen[0]!.bubbles).toBe(true);
  });
  it("renders nothing and does not throw without a pause select", async () => {
    const el = await mk(undefined);
    expect(buttons(el)).toHaveLength(0);
  });
  it("shows unavailable text without buttons when unavailable or empty", async () => {
    for (const p of [pause({ available: false, current: "" }), pause({ options: [] })]) {
      const el = await mk(p);
      expect(buttons(el)).toHaveLength(0);
      expect(el.shadowRoot.textContent).toContain("Unavailable");
    }
  });
  it("gives buttons accessible names", async () => {
    for (const b of buttons(await mk(pause()))) expect(b.textContent!.trim()).not.toBe("");
  });
});
