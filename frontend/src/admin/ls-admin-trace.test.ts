import { describe, expect, it } from "vitest";
import { createTranslator } from "../i18n";
import { en, mount, stubHaIcon } from "../components/helpers.test-util";
import { physicalDeclarations } from "../lib/css-guard.test-util";
import { outcomeGroup } from "./ls-admin-trace";
import { record } from "./fixtures.test-util";

stubHaIcon();
type El = HTMLElement & { shadowRoot: ShadowRoot; updateComplete: Promise<boolean> };
const trace = (records: unknown, extra = {}) =>
  mount<El>("ls-admin-trace", { records, t: en.t, lang: en.lang, ...extra });
const items = (el: El) => [...el.shadowRoot.querySelectorAll("li")];
const selectEl = (el: El, name: string) => el.shadowRoot.querySelector(`select[name=${name}]`) as HTMLSelectElement;
async function choose(el: El, name: string, value: string) {
  const s = selectEl(el, name);
  s.value = value;
  s.dispatchEvent(new Event("change", { bubbles: true }));
  await el.updateComplete;
}

describe("outcomeGroup", () => {
  it.each([
    ["applied", "applied"],
    ["already_off", "applied"],
    ["was_off", "applied"],
    ["no_snapshot", "applied"],
    ["would_shed", "would"],
    ["would_restore", "would"],
    ["would_start", "would"],
    ["would_stop", "would"],
    ["snapshot_unavailable", "refused"],
    ["error", "failed"],
    ["something_new", "failed"],
  ])("maps %s to %s", (outcome, group) => {
    expect(outcomeGroup(outcome)).toBe(group);
  });
});

describe("ls-admin-trace", () => {
  const records = [
    record({ seq: 1, time: "2026-12-19T12:00:00Z", text: "first" }),
    record({
      seq: 3,
      time: "2026-12-19T12:10:00Z",
      text: "third",
      target: "l2",
      target_name: "Pool pump",
      outcome: "would_shed",
    }),
    record({ seq: 2, time: "2026-12-19T12:05:00Z", text: "second", target: "l1", outcome: "snapshot_unavailable" }),
  ];

  it("shows the newest first with time, target, action, outcome and text", async () => {
    const el = await trace(records);
    const rows = items(el);
    expect(rows.map((r) => /first|second|third/.exec(r.textContent!)![0])).toEqual(["third", "second", "first"]);
    expect(rows[0]!.textContent).toContain("Pool pump");
    expect(rows[0]!.textContent).toContain("Shed");
    expect(rows[0]!.textContent).toContain("Would apply");
    expect(rows[0]!.querySelector("time")).not.toBeNull();
    expect(rows[2]!.textContent).toContain("Applied");
  });

  describe("date of a record", () => {
    const now = new Date(2026, 11, 20, 15, 0);
    const today = record({ seq: 2, time: new Date(2026, 11, 20, 9, 30).toISOString(), text: "today" });
    const yesterday = record({ seq: 1, time: new Date(2026, 11, 19, 22, 0).toISOString(), text: "yesterday" });
    const timeOf = (el: El, text: string) =>
      items(el)
        .find((row) => row.textContent!.includes(text))!
        .querySelector("time")!;

    it.each(["en", "ar", "fr"] as const)("shows the date only for a record not from today (%s)", async (lang) => {
      const t = createTranslator(lang);
      const el = await mount<El>("ls-admin-trace", { records: [today, yesterday], t: t.t, lang, now });
      const todayText = timeOf(el, "today").textContent!;
      const yesterdayText = timeOf(el, "yesterday").textContent!;
      expect(todayText).not.toContain("19");
      expect(todayText).not.toContain("20");
      expect(yesterdayText).toContain("19");
      expect(yesterdayText.length).toBeGreaterThan(todayText.length);
      expect(timeOf(el, "yesterday").getAttribute("datetime")).toBe(yesterday.time);
    });
  });

  it("shows an outcome icon next to the text", async () => {
    for (const row of items(await trace(records))) expect(row.querySelector(".ls-icon")).not.toBeNull();
  });

  it("filters by outcome group", async () => {
    const el = await trace(records);
    await choose(el, "outcome", "would");
    expect(items(el)).toHaveLength(1);
    await choose(el, "outcome", "refused");
    expect(items(el)[0]!.textContent).toContain("second");
    await choose(el, "outcome", "failed");
    expect(items(el)).toHaveLength(0);
    expect(el.shadowRoot.textContent).toContain("No decisions");
    await choose(el, "outcome", "all");
    expect(items(el)).toHaveLength(3);
  });

  it("filters by target and lists each target once", async () => {
    const el = await trace(records);
    const options = [...selectEl(el, "target").options].map((o) => o.textContent!.trim());
    expect(options).toEqual(["All", "Pool pump", "Water heater"]);
    await choose(el, "target", "l2");
    expect(items(el)).toHaveLength(1);
  });

  it("keeps the selected target in sync when an earlier-sorting target arrives", async () => {
    const el = await trace(records);
    await choose(el, "target", "l2");
    (el as unknown as { records: unknown }).records = [
      ...records,
      record({ seq: 4, target: "l0", target_name: "Air conditioner", text: "fourth" }),
    ];
    await el.updateComplete;
    const s = selectEl(el, "target");
    expect(s.options[s.selectedIndex]!.textContent!.trim()).toBe("Pool pump");
    expect(s.value).toBe("l2");
    expect(items(el)).toHaveLength(1);
    expect(items(el)[0]!.textContent).toContain("third");
  });

  it("keeps the selected target in sync when the internal entries toggle changes the list", async () => {
    const withForget = [
      record({ seq: 9, action: "forget", target: "a0", target_name: "Aardvark", text: "x" }),
      ...records,
    ];
    const el = await trace(withForget);
    await choose(el, "target", "l2");
    (el.shadowRoot.querySelector("button[aria-pressed]") as HTMLButtonElement).click();
    await el.updateComplete;
    const s = selectEl(el, "target");
    expect(s.options[s.selectedIndex]!.textContent!.trim()).toBe("Pool pump");
    expect(items(el)).toHaveLength(1);
  });

  it("combines the filters", async () => {
    const el = await trace(records);
    await choose(el, "target", "l1");
    await choose(el, "outcome", "applied");
    expect(items(el)).toHaveLength(1);
    expect(items(el)[0]!.textContent).toContain("first");
  });

  it("names a removed target by its id", async () => {
    const el = await trace([record({ target: "gone", target_name: "", text: "x" })]);
    expect(items(el)[0]!.textContent).toContain("Removed target");
    expect([...selectEl(el, "target").options].map((o) => o.value)).toContain("gone");
  });

  it("hides forget records unless asked", async () => {
    const el = await trace([
      record({ seq: 1, action: "forget", text: "bookkeeping" }),
      record({ seq: 2, text: "real" }),
    ]);
    expect(items(el)).toHaveLength(1);
    expect(el.shadowRoot.textContent).not.toContain("bookkeeping");
    const toggle = el.shadowRoot.querySelector("button[aria-pressed]") as HTMLButtonElement;
    expect(toggle.getAttribute("aria-pressed")).toBe("false");
    toggle.click();
    await el.updateComplete;
    expect(items(el)).toHaveLength(2);
    expect(toggle.getAttribute("aria-pressed")).toBe("true");
  });

  it("shows an empty state, also when only forget records exist", async () => {
    expect((await trace([])).shadowRoot.textContent).toContain("No decisions recorded yet");
    expect((await trace([record({ action: "forget" })])).shadowRoot.textContent).toContain("No decisions recorded yet");
  });

  it("shows an unknown action as received and survives bad input", async () => {
    const el = await trace([record({ action: "mystery" })]);
    expect(items(el)[0]!.textContent).toContain("mystery");
    expect((await mount<El>("ls-admin-trace", {})).shadowRoot).not.toBeNull();
    expect((await trace("nope")).shadowRoot.textContent).toContain("No decisions");
  });

  it("is translated", async () => {
    const ar = createTranslator("ar");
    const el = await trace(records, { t: ar.t, lang: ar.lang });
    expect(items(el)[0]!.textContent).toContain(ar.t("admin.trace.filter.would"));
  });

  it("uses logical CSS properties only", () => {
    const ctor = customElements.get("ls-admin-trace") as unknown as { elementStyles: { cssText: string }[] };
    expect(ctor.elementStyles.flatMap((s) => physicalDeclarations(s.cssText))).toEqual([]);
  });
});
