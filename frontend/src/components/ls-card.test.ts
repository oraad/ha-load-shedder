import { describe, expect, it } from "vitest";
import { LsCard } from "./ls-card";
import { physicalDeclarations } from "../lib/css-guard.test-util";
import { mount } from "./helpers.test-util";

type El = HTMLElement & { shadowRoot: ShadowRoot };

describe("ls-card", () => {
  it("renders an h2 heading by default", async () => {
    const el = await mount<El>("ls-card", { heading: "Supply" });
    expect(el.shadowRoot.querySelector("h2")!.textContent).toBe("Supply");
  });
  it("renders an h3 with level 3", async () => {
    const el = await mount<El>("ls-card", { heading: "Supply", level: 3 });
    expect(el.shadowRoot.querySelector("h3")!.textContent).toBe("Supply");
    expect(el.shadowRoot.querySelector("h2")).toBeNull();
  });
  it("has no heading element without a heading", async () => {
    const el = await mount<El>("ls-card", { heading: "" });
    expect(el.shadowRoot.querySelector("h2, h3")).toBeNull();
  });
  it("offers a default and an actions slot", async () => {
    const el = await mount<El>("ls-card", { heading: "x" });
    expect(el.shadowRoot.querySelector("slot:not([name])")).not.toBeNull();
    expect(el.shadowRoot.querySelector('slot[name="actions"]')).not.toBeNull();
  });
  it("hides the actions wrapper with no actions and shows it once actions are slotted", async () => {
    const el = await mount<El & { updateComplete: Promise<boolean> }>("ls-card", { heading: "x" });
    expect(el.shadowRoot.querySelector(".actions")).toBeNull();
    const b = document.createElement("button");
    b.slot = "actions";
    el.append(b);
    el.shadowRoot.querySelector<HTMLSlotElement>('slot[name="actions"]')?.dispatchEvent(new Event("slotchange"));
    await el.updateComplete;
    expect(el.shadowRoot.querySelector(".actions")).not.toBeNull();
    b.remove();
    el.shadowRoot.querySelector<HTMLSlotElement>('slot[name="actions"]')?.dispatchEvent(new Event("slotchange"));
    await el.updateComplete;
    expect(el.shadowRoot.querySelector(".actions")).toBeNull();
  });
  it("shows the actions wrapper when actions exist before the first render", async () => {
    const el = document.createElement("ls-card") as El & { updateComplete: Promise<boolean> };
    const b = document.createElement("button");
    b.slot = "actions";
    el.append(b);
    document.body.append(el);
    await el.updateComplete;
    await el.updateComplete;
    expect(el.shadowRoot.querySelector(".actions")).not.toBeNull();
  });
  it("uses logical CSS only", () => {
    expect(physicalDeclarations(LsCard.styles.cssText)).toEqual([]);
  });
});
