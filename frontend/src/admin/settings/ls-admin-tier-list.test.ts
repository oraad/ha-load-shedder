import { afterEach, describe, expect, it } from "vitest";
import { listen, mount } from "../../components/helpers.test-util";
import { createTranslator } from "../../i18n";
import { physicalDeclarations } from "../../lib/css-guard.test-util";
import { siteConfig } from "./config.test-util";
import { LsAdminTierList } from "./ls-admin-tier-list";
import { startDraft, type Draft } from "./working-copy";

type List = LsAdminTierList & { updateComplete: Promise<boolean>; draft: Draft };

function threeTiers(): Draft {
  const base = siteConfig();
  return startDraft({
    ...base,
    tiers: { ...base.tiers, t3: { name: "Garden", level: 5, allowed_sources: ["grid"] } },
  });
}
const mountList = (draft: Draft = threeTiers()) =>
  mount<List>("ls-admin-tier-list", { draft, t: createTranslator("en").t });
const root = (el: List): ShadowRoot => el.shadowRoot!;
const btn = (el: List, label: string): HTMLButtonElement =>
  root(el).querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!;
const levels = (draft: Draft): Record<string, unknown> =>
  Object.fromEntries(Object.entries(draft.working.tiers).map(([id, tier]) => [id, tier["level"]]));

afterEach(() => void (document.body.innerHTML = ""));

describe("ls-admin-tier-list", () => {
  it("lists the tiers by level", async () => {
    const el = await mountList();
    expect([...root(el).querySelectorAll("li[data-id]")].map((li) => li.getAttribute("data-id"))).toEqual([
      "t1",
      "t2",
      "t3",
    ]);
  });

  it("move down keeps focus and announces", async () => {
    const el = await mountList();
    const changes = listen("ls-draft-change");
    btn(el, "Move Comfort down").focus();
    btn(el, "Move Comfort down").click();
    expect(changes.seen).toHaveLength(1);
    const draft = changes.seen[0]!.detail.draft as Draft;
    expect(levels(draft)).toEqual({ t1: 3, t2: 1, t3: 5 });
    el.draft = draft;
    await el.updateComplete;
    expect(root(el).activeElement).toBe(btn(el, "Move Comfort down"));
    const live = root(el).querySelector("[aria-live=polite]")!;
    expect(live.textContent).toContain("Comfort");
    expect(live.textContent).toContain("2");
    changes.stop();
  });

  it("move up on the first row does nothing", async () => {
    const el = await mountList();
    const changes = listen("ls-draft-change");
    btn(el, "Move Comfort up").click();
    expect(changes.seen).toHaveLength(0);
    changes.stop();
  });

  function stubRows(el: List): void {
    [...root(el).querySelectorAll("li[data-id]")].forEach((li, i) => {
      li.getBoundingClientRect = () => ({ top: i * 100, height: 100, bottom: i * 100 + 100 }) as DOMRect;
    });
  }
  const pointer = (type: string, clientY: number): Event =>
    Object.assign(new Event(type, { bubbles: true }), { clientY, pointerId: 1 });

  it("pointer drag reorders once", async () => {
    const el = await mountList();
    stubRows(el);
    const changes = listen("ls-draft-change");
    const handle = root(el).querySelector<HTMLElement>("[data-handle='t1']")!;
    handle.dispatchEvent(pointer("pointerdown", 40));
    handle.dispatchEvent(pointer("pointermove", 160));
    handle.dispatchEvent(pointer("pointermove", 260));
    expect(changes.seen).toHaveLength(0);
    handle.dispatchEvent(pointer("pointerup", 260));
    expect(changes.seen).toHaveLength(1);
    expect(levels(changes.seen[0]!.detail.draft as Draft)).toEqual({ t1: 5, t2: 1, t3: 3 });
    changes.stop();
  });

  it("a finished drag fires exactly one change, and a stray pointerup adds none", async () => {
    const el = await mountList();
    stubRows(el);
    const changes = listen("ls-draft-change");
    const handle = root(el).querySelector<HTMLElement>("[data-handle='t1']")!;
    handle.dispatchEvent(pointer("pointerdown", 40));
    handle.dispatchEvent(pointer("pointermove", 260));
    handle.dispatchEvent(pointer("pointerup", 260));
    handle.dispatchEvent(pointer("pointerup", 260));
    expect(changes.seen).toHaveLength(1);
    changes.stop();
  });

  it("a drag that ends where it began fires nothing", async () => {
    const el = await mountList();
    stubRows(el);
    const changes = listen("ls-draft-change");
    const handle = root(el).querySelector<HTMLElement>("[data-handle='t1']")!;
    handle.dispatchEvent(pointer("pointerdown", 40));
    handle.dispatchEvent(pointer("pointermove", 45));
    handle.dispatchEvent(pointer("pointerup", 45));
    expect(changes.seen).toHaveLength(0);
    changes.stop();
  });

  it("pointercancel restores the order and fires nothing", async () => {
    const el = await mountList();
    stubRows(el);
    const changes = listen("ls-draft-change");
    const handle = root(el).querySelector<HTMLElement>("[data-handle='t1']")!;
    handle.dispatchEvent(pointer("pointerdown", 40));
    handle.dispatchEvent(pointer("pointermove", 260));
    await el.updateComplete;
    expect([...root(el).querySelectorAll("li[data-id]")].map((li) => li.getAttribute("data-id"))).toEqual([
      "t2",
      "t3",
      "t1",
    ]);
    handle.dispatchEvent(pointer("pointercancel", 260));
    await el.updateComplete;
    expect(changes.seen).toHaveLength(0);
    expect([...root(el).querySelectorAll("li[data-id]")].map((li) => li.getAttribute("data-id"))).toEqual([
      "t1",
      "t2",
      "t3",
    ]);
    changes.stop();
  });

  it("Move up and Move down are always visible: no clipping, 48 px, labelled", async () => {
    const el = await mountList();
    const css = (LsAdminTierList.styles as unknown as { cssText: string }[]).map((x) => x.cssText).join("\n");
    const controls = css
      .split("}")
      .filter((rule) => rule.includes(".ls-controls") || rule.includes(".ls-handle"))
      .join("}");
    expect(controls).not.toMatch(/clip-path|clip:|visibility:\s*hidden|display:\s*none|position:\s*absolute/);
    expect(css).not.toMatch(/focus-within/);
    const buttons = [...root(el).querySelectorAll<HTMLButtonElement>(".ls-controls button")];
    expect(buttons).toHaveLength(6);
    for (const b of buttons) {
      expect(b.hidden).toBe(false);
      expect(b.getAttribute("aria-label")).toMatch(/^Move .+ (up|down)$/);
      expect(b.getAttribute("style")).toBeNull();
    }
    expect(css).toMatch(/\.ls-controls button,\s*\.ls-handle\s*{[^}]*min-block-size:\s*48px/);
  });

  it("narrow: the move buttons stack at the row's end, and the tab order stays handle, up, down, row", async () => {
    const wide = await mountList();
    expect(wide.hasAttribute("narrow")).toBe(false);
    const el = await mount<List>("ls-admin-tier-list", {
      draft: threeTiers(),
      t: createTranslator("en").t,
      narrow: true,
    });
    expect(el.hasAttribute("narrow")).toBe(true);
    const css = (LsAdminTierList.styles as unknown as { cssText: string }[]).map((x) => x.cssText).join("\n");
    expect(css).toMatch(/:host\(\[narrow\]\) \.ls-body\s*{[^}]*grid-column:\s*2/);
    expect(css).toMatch(/:host\(\[narrow\]\) \.ls-controls\s*{[^}]*display:\s*contents/);
    expect(css).toMatch(/\.ls-controls button\[data-dir="up"\]\s*{[^}]*grid-column:\s*2;[^}]*grid-row:\s*1/);
    expect(css).toMatch(/\.ls-controls button\[data-dir="down"\]\s*{[^}]*grid-column:\s*2;[^}]*grid-row:\s*2/);
    const li = root(el).querySelector("li[data-id='t1']")!;
    expect([...li.children].map((c) => c.className)).toEqual(["ls-controls", "ls-body"]);
    const inControls = [...li.querySelectorAll(".ls-controls > *")].map(
      (c) => c.getAttribute("data-handle") ?? c.getAttribute("data-dir")
    );
    expect(inControls).toEqual(["t1", "up", "down"]);
  });

  it("logical CSS only", () => {
    const css = (LsAdminTierList.styles as unknown as { cssText: string }[]).map((s) => s.cssText).join("\n");
    expect(physicalDeclarations(css)).toEqual([]);
  });
});
