import { afterEach, describe, expect, it } from "vitest";
import { createTranslator } from "../../i18n";
import { listen, mount } from "../../components/helpers.test-util";
import { physicalDeclarations } from "../../lib/css-guard.test-util";
import { LsAdminField } from "./ls-admin-field";

type Field = LsAdminField & { updateComplete: Promise<boolean> };

function props(over: Record<string, unknown> = {}, lang: "en" | "ar" | "fr" = "en"): Record<string, unknown> {
  return { control: "number", label: "Limit", t: createTranslator(lang).t, lang, ...over };
}
const input = (el: Field): HTMLInputElement => el.shadowRoot!.querySelector("input")!;
async function type(el: Field, text: string): Promise<void> {
  const i = input(el);
  i.value = text;
  i.dispatchEvent(new Event("input", { bubbles: true }));
  await el.updateComplete;
}

afterEach(() => void (document.body.innerHTML = ""));

describe("ls-admin-field", () => {
  it("number fires a parsed value", async () => {
    const el = await mount<Field>("ls-admin-field", props({}, "ar"));
    const change = listen("ls-field-change");
    await type(el, "٤٠");
    expect(change.seen.map((e) => e.detail.value)).toEqual([40]);
    change.stop();
  });

  it("not a number is held locally", async () => {
    const el = await mount<Field>("ls-admin-field", props());
    const change = listen("ls-field-change");
    const pending = listen("ls-field-pending");
    await type(el, "12a");
    expect(change.seen).toHaveLength(0);
    expect(pending.seen.map((e) => e.detail)).toEqual([{ pending: true }]);
    expect(el.shadowRoot!.textContent).toContain("Enter a number.");
    expect(input(el).value).toBe("12a");
    await type(el, "12");
    expect(change.seen.map((e) => e.detail.value)).toEqual([12]);
    expect(pending.seen.map((e) => e.detail)).toEqual([{ pending: true }, { pending: false }]);
    change.stop();
    pending.stop();
  });

  it("out of range is staged, not held", async () => {
    const el = await mount<Field>("ls-admin-field", props());
    const change = listen("ls-field-change");
    const pending = listen("ls-field-pending");
    await type(el, "-5");
    expect(change.seen.map((e) => e.detail.value)).toEqual([-5]);
    expect(pending.seen).toHaveLength(0);
    expect(input(el).hasAttribute("min")).toBe(false);
    expect(input(el).hasAttribute("max")).toBe(false);
    change.stop();
    pending.stop();
  });

  it("blank fires null", async () => {
    const el = await mount<Field>("ls-admin-field", props({ value: 5 }));
    const change = listen("ls-field-change");
    await type(el, "");
    expect(change.seen.map((e) => e.detail.value)).toEqual([null]);
    change.stop();
  });

  it("a default shows as the value in secondary text, without a note", async () => {
    const el = await mount<Field>("ls-admin-field", props({ value: null, shownDefault: 7, isDefault: true }));
    expect(input(el).value).toBe("7");
    expect(el.shadowRoot!.textContent).not.toContain("(default)");
    expect(input(el).classList.contains("ls-default")).toBe(true);
  });

  it("a number shows its unit inside the box", async () => {
    const el = await mount<Field>("ls-admin-field", props({ value: 5, unit: "kW" }));
    const box = el.shadowRoot!.querySelector(".ls-numbox")!;
    expect(box.contains(input(el))).toBe(true);
    expect(box.querySelector(".ls-unit")!.textContent).toBe("kW");
  });

  it("an empty number shows its placeholder", async () => {
    const el = await mount<Field>("ls-admin-field", props({ value: null }));
    expect(input(el).placeholder).toBe("—");
    await Promise.resolve();
    el.placeholder = "No limit";
    await el.updateComplete;
    expect(input(el).placeholder).toBe("No limit");
  });

  it("help is linked to the control", async () => {
    const el = await mount<Field>("ls-admin-field", props({ value: 5, help: "Explains it." }));
    const help = el.shadowRoot!.querySelector(".ls-help")!;
    expect(help.textContent).toBe("Explains it.");
    expect(input(el).getAttribute("aria-describedby")).toContain(help.id);
  });

  it("a segmented choice fires the chosen value", async () => {
    const el = await mount<Field>(
      "ls-admin-field",
      props({
        control: "choice",
        display: "segmented",
        value: "a",
        choices: [
          { value: "a", label: "A" },
          { value: "b", label: "B" },
        ],
      })
    );
    const seg = el.shadowRoot!.querySelector("ls-segmented")!;
    expect(el.shadowRoot!.querySelector("select")).toBeNull();
    const change = listen("ls-field-change");
    seg.dispatchEvent(new CustomEvent("ls-segmented-change", { detail: { value: "b" }, bubbles: true }));
    expect(change.seen.map((e) => e.detail.value)).toEqual(["b"]);
    change.stop();
  });

  it("scale 60 shows minutes", async () => {
    const el = await mount<Field>("ls-admin-field", props({ value: 1800, scale: 60 }));
    expect(input(el).value).toBe("30");
    const change = listen("ls-field-change");
    await type(el, "45");
    expect(change.seen.map((e) => e.detail.value)).toEqual([2700]);
    change.stop();
  });

  it("multiple number chips remove with a labelled button", async () => {
    const el = await mount<Field>("ls-admin-field", props({ multiple: true, value: [60, 120] }));
    const change = listen("ls-field-change");
    const remove = el.shadowRoot!.querySelector<HTMLButtonElement>("button[aria-label='Remove 60']")!;
    remove.click();
    expect(change.seen.map((e) => e.detail.value)).toEqual([[120]]);
    change.stop();
  });

  it("multiple chips add a value on Enter", async () => {
    const el = await mount<Field>("ls-admin-field", props({ multiple: true, value: [60] }));
    const change = listen("ls-field-change");
    await type(el, "90");
    input(el).dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    expect(change.seen.map((e) => e.detail.value)).toEqual([[60, 90]]);
    change.stop();
  });

  describe("duration chips", () => {
    const durations = (over: Record<string, unknown> = {}) =>
      props({ multiple: true, display: "chips", addLabel: "+ Add", unit: "min", value: [60, 120, 30], ...over });
    const chipTexts = (el: Field): string[] =>
      [...el.shadowRoot!.querySelectorAll(".ls-chip bdi")].map((c) => c.textContent ?? "");
    const add = (el: Field): HTMLElement => el.shadowRoot!.querySelector<HTMLElement>("[data-add]")!;
    const reveal = async (el: Field): Promise<void> => {
      add(el).click();
      await el.updateComplete;
    };

    it("duration chips read as durations and store minutes", async () => {
      const el = await mount<Field>("ls-admin-field", durations());
      expect(chipTexts(el)).toEqual(["1 h", "2 h", "30 min"]);
      expect(add(el).getAttribute("label") ?? (add(el) as unknown as { label: string }).label).toBe("+ Add");
      expect(el.shadowRoot!.querySelector("input")).toBeNull();
      const change = listen("ls-field-change");
      el.shadowRoot!.querySelector<HTMLButtonElement>("button[aria-label='Remove 1 h']")!.click();
      expect(change.seen.map((e) => e.detail.value)).toEqual([[120, 30]]);
      change.stop();
    });

    it("adding a duration stores minutes", async () => {
      const el = await mount<Field>("ls-admin-field", durations());
      await reveal(el);
      const change = listen("ls-field-change");
      await type(el, "90");
      input(el).dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
      expect(change.seen.map((e) => e.detail.value)).toEqual([[30, 60, 90, 120]]);
      change.stop();
    });

    it("a fraction of a minute is refused with the duration message", async () => {
      const el = await mount<Field>("ls-admin-field", durations());
      await reveal(el);
      const change = listen("ls-field-change");
      await type(el, "1.5");
      input(el).dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
      await el.updateComplete;
      expect(change.seen).toHaveLength(0);
      expect(el.shadowRoot!.querySelector(".ls-error")!.textContent).toContain("Enter whole minutes greater than 0.");
      expect(input(el).getAttribute("aria-invalid")).toBe("true");
      change.stop();
    });

    it("a duration already there is not added twice", async () => {
      const el = await mount<Field>("ls-admin-field", durations());
      await reveal(el);
      const change = listen("ls-field-change");
      await type(el, "60");
      input(el).dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
      expect(change.seen).toHaveLength(0);
      change.stop();
    });

    it("Escape cancels the number box", async () => {
      const el = await mount<Field>("ls-admin-field", durations());
      await reveal(el);
      await type(el, "15");
      input(el).dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      await el.updateComplete;
      expect(el.shadowRoot!.querySelector("input")).toBeNull();
      expect(add(el)).not.toBeNull();
    });
  });

  it("toggle is the shared switch", async () => {
    const el = await mount<Field>("ls-admin-field", props({ control: "toggle", value: false }));
    const sw = () => el.shadowRoot!.querySelector<HTMLElement & { checked: boolean; label: string }>("ls-switch")!;
    expect([sw().checked, sw().label]).toEqual([false, "Limit"]);
    expect(el.shadowRoot!.querySelector("input")).toBeNull();
    const change = listen("ls-field-change");
    sw().dispatchEvent(
      new CustomEvent("ls-switch-change", { detail: { checked: true }, bubbles: true, composed: true })
    );
    expect(change.seen.map((e) => e.detail.value)).toEqual([true]);
    el.value = true;
    await el.updateComplete;
    expect(sw().checked).toBe(true);
    change.stop();
  });

  it("a disabled toggle is a disabled switch and shows help and error", async () => {
    const el = await mount<Field>(
      "ls-admin-field",
      props({ control: "toggle", value: true, disabled: true, help: "Some help", error: "Broken" })
    );
    expect(el.shadowRoot!.querySelector<HTMLElement & { disabled: boolean }>("ls-switch")!.disabled).toBe(true);
    const sw = el.shadowRoot!.querySelector<HTMLElement>("ls-switch")!;
    const inner = sw.shadowRoot!;
    const described = inner.querySelector("button")!.getAttribute("aria-describedby")!.split(" ");
    expect(described.map((id) => inner.getElementById(id)!.textContent!.trim())).toEqual(["Some help", "⚠Broken"]);
    expect(inner.querySelector("button")!.getAttribute("aria-invalid")).toBe("true");
    expect(el.shadowRoot!.querySelector(".ls-error")).toBeNull();
  });

  it("choice fires the selected value", async () => {
    const choices = [
      { value: "a", label: "A" },
      { value: "b", label: "B" },
    ];
    const el = await mount<Field>("ls-admin-field", props({ control: "choice", choices, value: "a" }));
    const change = listen("ls-field-change");
    const select = el.shadowRoot!.querySelector("select")!;
    select.value = "b";
    select.dispatchEvent(new Event("change", { bubbles: true }));
    expect(change.seen.map((e) => e.detail.value)).toEqual(["b"]);
    change.stop();
  });

  it("multiple choice is a group of checkboxes", async () => {
    const choices = [
      { value: "a", label: "A" },
      { value: "b", label: "B" },
    ];
    const el = await mount<Field>(
      "ls-admin-field",
      props({ control: "choice", multiple: true, choices, value: ["a"] })
    );
    const change = listen("ls-field-change");
    el.shadowRoot!.querySelectorAll<HTMLInputElement>("input[type=checkbox]")[1]!.click();
    expect(change.seen.map((e) => e.detail.value)).toEqual([["a", "b"]]);
    change.stop();
  });

  it("error is linked", async () => {
    const el = await mount<Field>("ls-admin-field", props({ control: "text", error: "Enter a name." }));
    const i = input(el);
    expect(i.getAttribute("aria-invalid")).toBe("true");
    const target = el.shadowRoot!.getElementById(i.getAttribute("aria-describedby")!);
    expect(target?.textContent).toContain("Enter a name.");
  });

  it("fires blur", async () => {
    const el = await mount<Field>("ls-admin-field", props());
    const blur = listen("ls-field-blur");
    input(el).dispatchEvent(new FocusEvent("blur"));
    expect(blur.seen).toHaveLength(1);
    blur.stop();
  });

  it("a new value from the parent clears held text and the pending state", async () => {
    const el = await mount<Field>("ls-admin-field", props());
    const pending = listen("ls-field-pending");
    await type(el, "12a");
    el.value = 5;
    await el.updateComplete;
    expect(input(el).value).toBe("5");
    expect(el.shadowRoot!.textContent).not.toContain("Enter a number.");
    expect(pending.seen.map((e) => e.detail)).toEqual([{ pending: true }, { pending: false }]);
    pending.stop();
  });

  it("a new value from the parent clears the add input", async () => {
    const el = await mount<Field>("ls-admin-field", props({ multiple: true, value: [60] }));
    const pending = listen("ls-field-pending");
    await type(el, "9x");
    input(el).dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    await el.updateComplete;
    expect(pending.seen.map((e) => e.detail)).toEqual([{ pending: true }]);
    el.value = [70];
    await el.updateComplete;
    expect(input(el).value).toBe("");
    expect(el.shadowRoot!.textContent).not.toContain("Enter a number.");
    expect(pending.seen.map((e) => e.detail)).toEqual([{ pending: true }, { pending: false }]);
    pending.stop();
  });

  it("removing a pending field fires pending false on the element itself", async () => {
    const el = await mount<Field>("ls-admin-field", props());
    const seen: unknown[] = [];
    el.addEventListener("ls-field-pending", (e) => seen.push((e as CustomEvent).detail));
    await type(el, "12a");
    el.remove();
    expect(seen).toEqual([{ pending: true }, { pending: false }]);
  });

  it("resetKey drops held text while value stays the same", async () => {
    const el = await mount<Field>("ls-admin-field", props({ value: 5, resetKey: 0 }));
    const pending = listen("ls-field-pending");
    await type(el, "12a");
    el.resetKey = 1;
    await el.updateComplete;
    expect(input(el).value).toBe("5");
    expect(el.shadowRoot!.textContent).not.toContain("Enter a number.");
    expect(pending.seen.map((e) => e.detail)).toEqual([{ pending: true }, { pending: false }]);
    pending.stop();
  });

  it("resetKey drops a held add input", async () => {
    const el = await mount<Field>("ls-admin-field", props({ multiple: true, value: [60], resetKey: 0 }));
    const pending = listen("ls-field-pending");
    await type(el, "9x");
    input(el).dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
    await el.updateComplete;
    el.resetKey = 1;
    await el.updateComplete;
    expect(input(el).value).toBe("");
    expect(el.shadowRoot!.textContent).not.toContain("Enter a number.");
    expect(pending.seen.map((e) => e.detail)).toEqual([{ pending: true }, { pending: false }]);
    pending.stop();
  });

  it("a pending field that is detached and re-attached reports pending again", async () => {
    const el = await mount<Field>("ls-admin-field", props());
    const seen: unknown[] = [];
    el.addEventListener("ls-field-pending", (e) => seen.push((e as CustomEvent).detail));
    await type(el, "12a");
    el.remove();
    document.body.append(el);
    expect(seen).toEqual([{ pending: true }, { pending: false }, { pending: true }]);
  });

  it("keeps the held text when the parent echoes back what it last got", async () => {
    const el = await mount<Field>("ls-admin-field", props());
    await type(el, "12");
    el.value = 12;
    await el.updateComplete;
    expect(input(el).value).toBe("12");
  });

  it("rounds a scaled value", async () => {
    const el = await mount<Field>("ls-admin-field", props({ scale: 0.1 }));
    const change = listen("ls-field-change");
    await type(el, "3");
    expect(change.seen.map((e) => e.detail.value)).toEqual([0.3]);
    change.stop();
  });

  it("the toggle has no On or Off word of its own", async () => {
    const el = await mount<Field>("ls-admin-field", props({ control: "toggle", value: false }));
    expect(el.shadowRoot!.textContent).not.toMatch(/\b(On|Off)\b/);
  });

  it("the group label of a multiple choice has no dangling for", async () => {
    const el = await mount<Field>("ls-admin-field", props({ control: "choice", multiple: true, choices: [] }));
    expect(el.shadowRoot!.querySelector(".ls-field-label")?.hasAttribute("for")).toBe(false);
  });

  it("uses logical CSS only", () => {
    const css = LsAdminField.styles
      .flat()
      .map((s) => (s as { cssText: string }).cssText)
      .join("\n");
    expect(physicalDeclarations(css)).toEqual([]);
  });

  it("a multiple number shows its default as chips until it holds a value", async () => {
    const el = await mount<Field>("ls-admin-field", props({ multiple: true, value: null, shownDefault: [60, 120] }));
    const chips = [...el.shadowRoot!.querySelectorAll(".ls-chip bdi")].map((c) => c.textContent);
    expect(chips).toEqual(["60", "120"]);
    const change = listen("ls-field-change");
    el.shadowRoot!.querySelector<HTMLButtonElement>(".ls-chip button")!.click();
    expect(change.seen.map((e) => e.detail.value)).toEqual([[120]]);
    change.stop();
  });

  it("a stored empty list shows no chips, not the default", async () => {
    const el = await mount<Field>("ls-admin-field", props({ multiple: true, value: [], shownDefault: [60, 120] }));
    expect(el.shadowRoot!.querySelectorAll(".ls-chip")).toHaveLength(0);
  });

  it("time shows a stored HH:MM:SS as HH:MM and emits HH:MM:SS", async () => {
    const el = await mount<Field>("ls-admin-field", props({ control: "time", value: "22:00:00" }));
    expect(input(el).value).toBe("22:00");
    const change = listen("ls-field-change");
    await type(el, "07:30");
    expect(change.seen.map((e) => e.detail.value)).toEqual(["07:30:00"]);
    await type(el, "");
    expect(change.seen.map((e) => e.detail.value)).toEqual(["07:30:00", null]);
    change.stop();
  });

  it("time that does not parse is held, pending and not staged", async () => {
    const el = await mount<Field>("ls-admin-field", props({ control: "time", value: "22:00:00" }));
    const change = listen("ls-field-change");
    const pending = listen("ls-field-pending");
    await type(el, "25:00");
    expect(change.seen).toHaveLength(0);
    expect(pending.seen.map((e) => e.detail)).toEqual([{ pending: true }]);
    expect(el.shadowRoot!.textContent).toContain("Enter a time such as 22:00.");
    expect(input(el).value).toBe("25:00");
    await type(el, "٠٦:٣٠");
    expect(change.seen.map((e) => e.detail.value)).toEqual(["06:30:00"]);
    expect(pending.seen.map((e) => e.detail)).toEqual([{ pending: true }, { pending: false }]);
    change.stop();
    pending.stop();
  });

  it("time drops held text when resetKey changes", async () => {
    const el = await mount<Field>("ls-admin-field", props({ control: "time", value: "22:00:00", resetKey: 1 }));
    const pending = listen("ls-field-pending");
    await type(el, "99");
    el.resetKey = 2;
    await el.updateComplete;
    expect(input(el).value).toBe("22:00");
    expect(pending.seen.map((e) => e.detail)).toEqual([{ pending: true }, { pending: false }]);
    pending.stop();
  });
});

describe("toggles display", () => {
  it("a multiple choice is one pressed or unpressed chip per choice", async () => {
    const el = await mount<HTMLElement & { updateComplete: Promise<boolean> }>("ls-admin-field", {
      control: "choice",
      multiple: true,
      display: "toggles",
      label: "Runs on",
      value: ["b"],
      choices: [
        { value: "a", label: "A" },
        { value: "b", label: "B" },
      ],
    });
    const buttons = [...el.shadowRoot!.querySelectorAll("button[aria-pressed]")] as HTMLButtonElement[];
    expect(buttons.map((b) => [b.textContent!.trim(), b.getAttribute("aria-pressed")])).toEqual([
      ["A", "false"],
      ["✓ B", "true"],
    ]);
    expect(el.shadowRoot!.querySelector("[role=group]")!.getAttribute("aria-labelledby")).not.toBeNull();
  });
});
