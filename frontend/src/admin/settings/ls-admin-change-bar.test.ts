import { afterEach, describe, expect, it } from "vitest";
import { listen, mount } from "../../components/helpers.test-util";
import { createTranslator } from "../../i18n";
import { physicalDeclarations } from "../../lib/css-guard.test-util";
import { LsAdminChangeBar } from "./ls-admin-change-bar";

type Bar = LsAdminChangeBar & { updateComplete: Promise<boolean>; shadowRoot: ShadowRoot };

const t = createTranslator("en").t;
const base = {
  count: 2,
  problems: 0,
  canSave: true,
  saving: false,
  busy: false,
  notice: "none",
  conflict: false,
  conflictNames: [],
  t,
  narrow: false,
};
const mk = (over: Record<string, unknown> = {}) => mount<Bar>("ls-admin-change-bar", { ...base, ...over });
const btn = (el: Bar, label: RegExp) =>
  [...el.shadowRoot.querySelectorAll("button")].find((b) => label.test((b.textContent ?? "").trim()));

afterEach(() => {
  document.body.innerHTML = "";
});

describe("ls-admin-change-bar", () => {
  it("is a labelled region with the count in a polite live region", async () => {
    const el = await mk({ problems: 1 });
    const region = el.shadowRoot.querySelector("[role=region]")!;
    expect(region.getAttribute("aria-label")).toBe("Unsaved changes");
    const status = el.shadowRoot.querySelector("[role=status]")!;
    expect(status.getAttribute("aria-live")).toBe("polite");
    expect(status.textContent).toContain("2 changes");
    expect(status.textContent).toContain("1 problem");
    const problem = status.querySelector(".ls-bar-problem")!;
    expect(problem.textContent).toBe("1 problem");
    expect(status.textContent).not.toContain("2 changes · 1 problem ·");
  });

  it("has no problem part without problems", async () => {
    const el = await mk();
    expect(el.shadowRoot.querySelector(".ls-bar-problem")).toBeNull();
    expect(el.shadowRoot.querySelector("[role=status]")!.textContent!.trim()).toBe("2 changes");
  });

  it("styles Save as the filled button and the problem part in the error colour", async () => {
    const el = await mk({ problems: 1 });
    expect(btn(el, /^Save/)!.classList.contains("ls-bar-save")).toBe(true);
    expect(btn(el, /^Discard/)!.classList.contains("ls-bar-save")).toBe(false);
    const css = (LsAdminChangeBar.styles as unknown as Array<{ cssText: string }>).map((s) => s.cssText).join("\n");
    expect(css).toContain("var(--ls-error)");
  });

  it("says '1 change' for one", async () => {
    const el = await mk({ count: 1 });
    expect(el.shadowRoot.textContent).toContain("1 change");
    expect(el.shadowRoot.textContent).not.toContain("1 changes");
  });

  it("disables Save when it cannot save, and shows Saving… while saving", async () => {
    const el = await mk({ canSave: false });
    expect((btn(el, /^Save/) as HTMLButtonElement).disabled).toBe(true);
    const saving = await mk({ saving: true, canSave: false });
    expect(btn(saving, /Saving/)).toBeDefined();
  });

  it("disables Discard and Save while busy", async () => {
    const el = await mk({ busy: true, canSave: false });
    expect((btn(el, /^Discard/) as HTMLButtonElement).disabled).toBe(true);
  });

  it("fires its events", async () => {
    const seen = ["ls-save", "ls-discard", "ls-show-problems"].map(listen);
    const el = await mk({ problems: 2 });
    btn(el, /^Save/)!.click();
    btn(el, /^Discard/)!.click();
    btn(el, /^Show/)!.click();
    expect(seen.map((s) => s.seen.length)).toEqual([1, 1, 1]);
    seen.forEach((s) => s.stop());
  });

  it("hides Show when there are no problems", async () => {
    expect(btn(await mk(), /^Show/)).toBeUndefined();
  });

  it("shows the conflict with names, Reload and Keep", async () => {
    const reload = listen("ls-reload");
    const keep = listen("ls-keep-editing");
    const el = await mk({ conflict: true, notice: "conflict", conflictNames: ["Boiler", "Comfort"], canSave: false });
    expect(el.shadowRoot.textContent).toContain("changed somewhere else");
    expect(el.shadowRoot.textContent).toContain("Boiler");
    expect(el.shadowRoot.textContent).toContain("Comfort");
    btn(el, /Reload/)!.click();
    btn(el, /Keep my edits/)!.click();
    expect(reload.seen).toHaveLength(1);
    expect(keep.seen).toHaveLength(1);
    reload.stop();
    keep.stop();
  });

  it("keeps Reload but drops Keep once the conflict was acknowledged", async () => {
    const el = await mk({ conflict: true, notice: "none", conflictNames: ["Boiler"], canSave: false });
    expect(btn(el, /Reload/)).toBeDefined();
    expect(btn(el, /Keep my edits/)).toBeUndefined();
  });

  it("wraps when narrow and uses logical CSS only", async () => {
    const el = await mk({ narrow: true });
    expect(el.shadowRoot.querySelector(".ls-bar.ls-narrow")).not.toBeNull();
    const css = (LsAdminChangeBar.styles as unknown as Array<{ cssText: string }>).map((s) => s.cssText).join("\n");
    expect(physicalDeclarations(css)).toEqual([]);
    expect(css).toContain("inset-block-end: 0");
  });
});
