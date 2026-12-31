import { afterEach, describe, expect, it } from "vitest";
import { listen, mount } from "../../components/helpers.test-util";
import { createTranslator } from "../../i18n";
import { physicalDeclarations } from "../../lib/css-guard.test-util";
import { LsAdminSourceRemovePrompt } from "./ls-admin-source-remove-prompt";

type Prompt = LsAdminSourceRemovePrompt & { updateComplete: Promise<boolean> };

const props = (over: Record<string, unknown> = {}): Record<string, unknown> => ({
  open: true,
  sourceName: "Gen",
  tierNames: ["Comfort"],
  groupNames: ["Inverter"],
  dissolving: [{ id: "g1", name: "Inverter" }],
  t: createTranslator("en").t,
  ...over,
});
const root = (el: Prompt): ShadowRoot => el.shadowRoot!;
const button = (el: Prompt, text: string): HTMLButtonElement =>
  [...root(el).querySelectorAll("button")].find((b) => b.textContent?.includes(text))!;
const box = (el: Prompt, id: string): HTMLInputElement =>
  root(el).querySelector<HTMLInputElement>(`input[data-group="${id}"]`)!;

afterEach(() => void (document.body.innerHTML = ""));

describe("ls-admin-source-remove-prompt", () => {
  it("is an alert dialog that takes focus and lists the tiers and groups", async () => {
    const el = await mount<Prompt>("ls-admin-source-remove-prompt", props());
    const dialog = root(el).querySelector("[role=alertdialog]") as HTMLElement;
    expect(root(el).activeElement).toBe(dialog);
    expect(dialog.getAttribute("aria-labelledby")).toBe("ls-source-remove-title");
    expect(dialog.getAttribute("aria-describedby")).toBe("ls-source-remove-body");
    expect(dialog.textContent).toContain("Gen");
    expect(dialog.textContent).toContain("Comfort");
    expect(dialog.textContent).toContain("Inverter");
  });

  it("renders nothing while closed", async () => {
    const el = await mount<Prompt>("ls-admin-source-remove-prompt", props({ open: false }));
    expect(root(el).querySelector("[role=alertdialog]")).toBeNull();
  });

  it("checks the dissolving groups by default and confirms them", async () => {
    const el = await mount<Prompt>("ls-admin-source-remove-prompt", props());
    expect(box(el, "g1").checked).toBe(true);
    const plan = listen("ls-remove-plan");
    button(el, "take it out").click();
    expect(plan.seen.map((e) => (e as CustomEvent).detail)).toEqual([{ plan: { removeGroups: ["g1"] } }]);
    plan.stop();
  });

  it("an unchecked group stays out of the plan", async () => {
    const el = await mount<Prompt>("ls-admin-source-remove-prompt", props());
    const input = box(el, "g1");
    input.checked = false;
    input.dispatchEvent(new Event("change", { bubbles: true }));
    await el.updateComplete;
    const plan = listen("ls-remove-plan");
    button(el, "take it out").click();
    expect(plan.seen.map((e) => (e as CustomEvent).detail)).toEqual([{ plan: { removeGroups: [] } }]);
    plan.stop();
  });

  it("Escape and Cancel fire ls-cancel and no plan", async () => {
    const el = await mount<Prompt>("ls-admin-source-remove-prompt", props());
    const cancel = listen("ls-cancel");
    const plan = listen("ls-remove-plan");
    root(el)
      .querySelector("[role=alertdialog]")!
      .dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
    button(el, "Cancel").click();
    expect(cancel.seen).toHaveLength(2);
    expect(plan.seen).toHaveLength(0);
    cancel.stop();
    plan.stop();
  });

  it("uses logical CSS only", () => {
    const css = (LsAdminSourceRemovePrompt.styles as unknown as { cssText: string }[]).map((s) => s.cssText).join("\n");
    expect(physicalDeclarations(css)).toEqual([]);
  });
});
