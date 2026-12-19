import { describe, expect, it } from "vitest";
import "./ls-generator-controls";
import { en, generator, iconNames, listen, mount, stubHaIcon } from "./helpers.test-util";

stubHaIcon();

type El = HTMLElement & { shadowRoot: ShadowRoot };
const mk = (g: unknown) => mount<El>("ls-generator-controls", { generator: g, t: en.t });
const buttons = (el: El) => [...el.shadowRoot.querySelectorAll("button")];

describe("ls-generator-controls", () => {
  it.each(["idle", "start_requested", "starting", "running", "cooldown", "failed", "unavailable"])(
    "shows text and icon for state %s",
    async (state) => {
      const el = await mk(generator({ state, mayStart: false }));
      expect(el.shadowRoot.textContent).toContain(en.t(`generator.state.${state}`));
      expect(iconNames(el)[0]).toMatch(/^mdi:/);
    }
  );
  it("uses the help icon for an unknown state", async () => {
    expect(iconNames(await mk(generator({ state: "weird", mayStart: false })))[0]).toBe("mdi:help-circle");
  });
  it("names each button after the generator", async () => {
    const el = await mk(generator({ name: "Garage set" }));
    expect(buttons(el).map((b) => b.getAttribute("aria-label"))).toEqual([
      "Start generator: Garage set",
      "Stop generator: Garage set",
    ]);
  });
  it("shows an unknown state as its raw text", async () => {
    expect((await mk(generator({ state: "weird", mayStart: false }))).shadowRoot.textContent).toContain("weird");
  });
  it("shows name", async () => {
    expect((await mk(generator())).shadowRoot.textContent).toContain("Generator");
  });
  it("shows Start and Stop when mayStart", async () => {
    const el = await mk(generator());
    expect(buttons(el).map((b) => b.textContent!.trim())).toEqual(["Start generator", "Stop generator"]);
  });
  it("shows no buttons when mayStart is false", async () => {
    expect(buttons(await mk(generator({ mayStart: false })))).toHaveLength(0);
  });
  it("fires ls-generator-request with deviceId and kind", async () => {
    const el = await mk(generator());
    const { seen, stop } = listen("ls-generator-request");
    buttons(el)[0]!.click();
    buttons(el)[1]!.click();
    stop();
    expect(seen.map((e) => e.detail)).toEqual([
      { deviceId: "g1", kind: "start" },
      { deviceId: "g1", kind: "stop" },
    ]);
    expect(seen[0]!.bubbles && seen[0]!.composed).toBe(true);
  });
  it("never throws without a generator", async () => {
    expect(buttons(await mk(undefined))).toHaveLength(0);
  });
});
