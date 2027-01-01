import { afterEach, describe, expect, it, vi } from "vitest";
import { render } from "lit";
import "../../components/ls-status-pill";
import { createTranslator } from "../../i18n";
import { siteConfig } from "./config.test-util";
import { renderListRow, type ListRow, type ListRowHost } from "./section-rows";
import { startDraft } from "./working-copy";

const t = createTranslator("en").t;
const base: ListRow = { id: "grid", type: "source", icon: "mdi:transmission-tower", name: "Grid", line: "1 sensor" };

function host(over: Partial<ListRowHost> = {}): ListRowHost {
  return { t, lang: "en", draft: startDraft(siteConfig()), errors: {}, onUndo: vi.fn(), ...over };
}

function drawn(h: ListRowHost, row = base, changed = new Set<string>()): HTMLElement {
  const box = document.createElement("div");
  document.body.append(box);
  render(renderListRow(h, row, changed), box);
  return box;
}

afterEach(() => void (document.body.innerHTML = ""));

describe("renderListRow", () => {
  it("a row shows icon, name and second line", () => {
    const box = drawn(host());
    const button = box.querySelector("button")!;
    expect(button.textContent).toContain("Grid");
    expect(button.querySelector(".ls-lrow-line")?.textContent?.trim()).toBe("1 sensor");
    expect(button.querySelector(".ls-lrow-icon")).not.toBeNull();
    expect(button.querySelector(".ls-lrow-chev")?.getAttribute("aria-hidden")).toBe("true");
    expect(box.querySelector(".ls-lrow-icon.ls-off")).toBeNull();
    const off = drawn(host(), { ...base, iconOff: true });
    expect(off.querySelector(".ls-lrow-icon.ls-off")).not.toBeNull();
  });

  it("a row with problems shows the pill", () => {
    const one = drawn(host({ errors: { grid: { flow: "missing" } } }));
    expect((one.querySelector("ls-status-pill") as any).label).toBe("Problem");
    const two = drawn(host({ errors: { grid: { flow: "missing", name: "blank" } } }));
    expect((two.querySelector("ls-status-pill") as any).label).toBe("2 problems");
    expect((two.querySelector("ls-status-pill") as any).tone).toBe("error");
  });

  it("the pills sit at the row end, after the text and before the chevron", () => {
    const box = drawn(host({ errors: { grid: { flow: "missing" } } }));
    const kids = [...box.querySelector(".ls-lrow-main")!.children].map((c) => c.className);
    expect(kids.indexOf("ls-lrow-text")).toBeLessThan(kids.indexOf("ls-lrow-pills"));
    expect(kids.indexOf("ls-lrow-pills")).toBeLessThan(kids.indexOf("ls-lrow-chev"));
  });

  it("a changed row shows Changed", () => {
    const box = drawn(host(), base, new Set(["grid"]));
    expect((box.querySelector("ls-status-pill") as any).label).toBe("Changed");
  });

  it("a removed row is muted with Undo and does not open", () => {
    const h = host();
    h.draft = { ...h.draft, removed: new Set(["grid"]), removalSets: { grid: { removed: ["grid"] } as never } };
    const box = drawn(h, base, new Set(["grid"]));
    const opened = vi.fn();
    box.addEventListener("ls-open-item", opened);
    expect(box.querySelector(".ls-lrow.ls-removed")).not.toBeNull();
    expect((box.querySelector("ls-status-pill") as any).label).toBe("Will be removed");
    expect(box.querySelectorAll("ls-status-pill").length).toBe(1);
    expect(box.querySelector("button.ls-lrow-main")).toBeNull();
    box.querySelector<HTMLElement>(".ls-lrow-text")!.click();
    expect(opened).not.toHaveBeenCalled();
    box.querySelector<HTMLElement>('[data-action="undo"]')!.click();
    expect(h.onUndo).toHaveBeenCalledWith("grid");
  });

  it("clicking a row fires ls-open-item", () => {
    const box = drawn(host());
    const opened = vi.fn();
    box.addEventListener("ls-open-item", opened);
    box.querySelector("button")!.click();
    expect(opened).toHaveBeenCalledOnce();
    expect((opened.mock.calls[0]![0] as CustomEvent).detail).toEqual({ id: "grid" });
  });
});
