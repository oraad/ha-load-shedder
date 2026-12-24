import { describe, expect, it } from "vitest";
import { listen, mount, stubHaIcon } from "../components/helpers.test-util";
import { physicalDeclarations } from "../lib/css-guard.test-util";
import "./ls-admin-confirm";

stubHaIcon();
type El = HTMLElement & { shadowRoot: ShadowRoot; updateComplete: Promise<boolean> };
const confirm = (extra = {}) =>
  mount<El>("ls-admin-confirm", {
    open: true,
    title: "Release all",
    body: "Are you sure?",
    confirmLabel: "Confirm",
    cancelLabel: "Cancel",
    ...extra,
  });
const region = (el: El) => el.shadowRoot.querySelector("[role=alertdialog]") as HTMLElement | null;
const button = (el: El, text: string) =>
  [...el.shadowRoot.querySelectorAll("button")].find((b) => b.textContent!.trim() === text)!;

describe("ls-admin-confirm", () => {
  it("renders nothing while closed", async () => {
    expect(region(await confirm({ open: false }))).toBeNull();
  });

  it("shows an alertdialog with title and body, labelled and described", async () => {
    const el = await confirm();
    const r = region(el)!;
    expect(r.textContent).toContain("Release all");
    expect(r.textContent).toContain("Are you sure?");
    const labelled = el.shadowRoot.getElementById(r.getAttribute("aria-labelledby")!);
    const described = el.shadowRoot.getElementById(r.getAttribute("aria-describedby")!);
    expect(labelled!.textContent).toContain("Release all");
    expect(described!.textContent).toContain("Are you sure?");
  });

  it("moves focus to the region when it opens", async () => {
    const el = await confirm({ open: false });
    (el as unknown as { open: boolean }).open = true;
    await el.updateComplete;
    expect(el.shadowRoot.activeElement).toBe(region(el));
    expect(region(el)!.getAttribute("tabindex")).toBe("-1");
  });

  it("fires ls-confirm from the confirm button", async () => {
    const el = await confirm();
    const { seen, stop } = listen("ls-confirm");
    button(el, "Confirm").click();
    stop();
    expect(seen).toHaveLength(1);
    expect(seen[0]!.bubbles && seen[0]!.composed).toBe(true);
  });

  it("fires ls-cancel from the cancel button and on Escape", async () => {
    const el = await confirm();
    const { seen, stop } = listen("ls-cancel");
    button(el, "Cancel").click();
    region(el)!.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    stop();
    expect(seen).toHaveLength(2);
  });

  it("ignores other keys", async () => {
    const el = await confirm();
    const { seen, stop } = listen("ls-cancel");
    region(el)!.dispatchEvent(new KeyboardEvent("keydown", { key: "a", bubbles: true }));
    stop();
    expect(seen).toHaveLength(0);
  });

  it("uses logical CSS properties only", () => {
    const ctor = customElements.get("ls-admin-confirm") as unknown as { elementStyles: { cssText: string }[] };
    expect(ctor.elementStyles.flatMap((s) => physicalDeclarations(s.cssText))).toEqual([]);
  });
});
