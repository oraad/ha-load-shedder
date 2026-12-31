import { afterEach, describe, expect, it } from "vitest";
import { listen, mount } from "../../components/helpers.test-util";
import { createTranslator } from "../../i18n";
import { physicalDeclarations } from "../../lib/css-guard.test-util";
import { LsAdminRemovePrompt } from "./ls-admin-remove-prompt";

type Prompt = LsAdminRemovePrompt & { updateComplete: Promise<boolean> };

const props = (over: Record<string, unknown> = {}): Record<string, unknown> => ({
  open: true,
  tierName: "Comfort",
  loadNames: ["Boiler", "AC office"],
  targets: [
    { id: "t2", label: "Kitchen" },
    { id: "t3", label: "Garden" },
  ],
  t: createTranslator("en").t,
  ...over,
});
const root = (el: Prompt): ShadowRoot => el.shadowRoot!;
const button = (el: Prompt, text: string): HTMLButtonElement =>
  [...root(el).querySelectorAll("button")].find((b) => b.textContent?.includes(text))!;

afterEach(() => void (document.body.innerHTML = ""));

describe("ls-admin-remove-prompt", () => {
  it("takes focus and names the loads", async () => {
    const el = await mount<Prompt>("ls-admin-remove-prompt", props());
    const dialog = root(el).querySelector("[role=alertdialog]") as HTMLElement;
    expect(root(el).activeElement).toBe(dialog);
    expect(dialog.textContent).toContain("Comfort");
    expect(dialog.textContent).toContain("Boiler");
  });

  it("renders nothing while closed", async () => {
    const el = await mount<Prompt>("ls-admin-remove-prompt", props({ open: false }));
    expect(root(el).querySelector("[role=alertdialog]")).toBeNull();
  });

  it("Escape cancels", async () => {
    const el = await mount<Prompt>("ls-admin-remove-prompt", props());
    const cancel = listen("ls-cancel");
    root(el)
      .querySelector("[role=alertdialog]")!
      .dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    expect(cancel.seen).toHaveLength(1);
    cancel.stop();
  });

  it("Cancel fires ls-cancel and no plan", async () => {
    const el = await mount<Prompt>("ls-admin-remove-prompt", props());
    const cancel = listen("ls-cancel");
    const plan = listen("ls-remove-plan");
    button(el, "Cancel").click();
    expect(cancel.seen).toHaveLength(1);
    expect(plan.seen).toHaveLength(0);
    cancel.stop();
    plan.stop();
  });

  it("moves the loads to the chosen tier", async () => {
    const el = await mount<Prompt>("ls-admin-remove-prompt", props());
    const plan = listen("ls-remove-plan");
    const select = root(el).querySelector("select")!;
    select.value = "t3";
    select.dispatchEvent(new Event("change"));
    button(el, "Move its loads to").click();
    expect(plan.seen.map((e) => e.detail)).toEqual([{ plan: { moveTo: "t3" } }]);
    plan.stop();
  });

  it("moves to the first target when none is picked", async () => {
    const el = await mount<Prompt>("ls-admin-remove-prompt", props());
    const plan = listen("ls-remove-plan");
    button(el, "Move its loads to").click();
    expect(plan.seen[0]!.detail).toEqual({ plan: { moveTo: "t2" } });
    plan.stop();
  });

  it("removes the loads too", async () => {
    const el = await mount<Prompt>("ls-admin-remove-prompt", props());
    const plan = listen("ls-remove-plan");
    button(el, "Remove them too").click();
    expect(plan.seen.map((e) => e.detail)).toEqual([{ plan: "remove-loads" }]);
    plan.stop();
  });

  it("offers only removal when there is no other tier", async () => {
    const el = await mount<Prompt>("ls-admin-remove-prompt", props({ targets: [] }));
    expect(root(el).querySelector("select")).toBeNull();
    expect(button(el, "Move its loads to")).toBeUndefined();
    expect(button(el, "Remove them too")).toBeDefined();
  });

  it("uses logical CSS only", () => {
    const css = (LsAdminRemovePrompt.styles as unknown as { cssText: string }[]).map((s) => s.cssText).join("\n");
    expect(physicalDeclarations(css)).toEqual([]);
  });
});
