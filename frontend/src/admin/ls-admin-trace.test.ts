import { describe, expect, it } from "vitest";
import { createTranslator } from "../i18n";
import { en, mount, stubHaIcon } from "../components/helpers.test-util";
import { physicalDeclarations } from "../lib/css-guard.test-util";
import { outcomeGroup } from "./ls-admin-trace";
import { record } from "./fixtures.test-util";
import "../components/ls-empty-state";
import "../components/ls-segmented";
import "../components/ls-status-pill";

stubHaIcon();
type El = HTMLElement & { shadowRoot: ShadowRoot; updateComplete: Promise<boolean> };
const trace = (records: unknown, extra = {}) =>
  mount<El>("ls-admin-trace", { records, t: en.t, lang: en.lang, now: new Date("2026-12-19T15:00:00Z"), ...extra });
const items = (el: El) => [...el.shadowRoot.querySelectorAll("li.ls-row")];
const selectEl = (el: El, name: string) => el.shadowRoot.querySelector(`select[name=${name}]`) as HTMLSelectElement;
const segmented = (el: El) =>
  el.shadowRoot.querySelector("ls-segmented") as El & { value: string; options: { value: string; label: string }[] };
const empty = (el: El) =>
  el.shadowRoot.querySelector("ls-empty-state") as
    (El & { variant: string; heading: string; text: string; actionLabel?: string }) | null;
const checkbox = (el: El) => el.shadowRoot.querySelector("input[type=checkbox]") as HTMLInputElement;
async function choose(el: El, name: string, value: string) {
  const s = selectEl(el, name);
  s.value = value;
  s.dispatchEvent(new Event("change", { bubbles: true }));
  await el.updateComplete;
}
async function pick(el: El, value: string) {
  segmented(el).dispatchEvent(
    new CustomEvent("ls-segmented-change", { detail: { value }, bubbles: true, composed: true })
  );
  await el.updateComplete;
}
const pill = (row: Element) => row.querySelector("ls-status-pill") as (El & { tone: string; label: string }) | null;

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
    record({ seq: 1, time: "2026-12-19T12:00:00Z", text: "Water heater: first", reason_text: "first" }),
    record({
      seq: 3,
      time: "2026-12-19T12:10:00Z",
      text: "Pool pump: third",
      reason_text: "third",
      target: "l2",
      target_name: "Pool pump",
      outcome: "would_shed",
    }),
    record({
      seq: 2,
      time: "2026-12-19T12:05:00Z",
      text: "Water heater: second",
      reason_text: "second",
      target: "l1",
      outcome: "snapshot_unavailable",
    }),
  ];

  it("shows the newest first, each row with time, icon, title, reason line and outcome pill", async () => {
    const el = await trace(records);
    const rows = items(el);
    expect(rows.map((r) => /first|second|third/i.exec(r.textContent!)![0].toLowerCase())).toEqual([
      "third",
      "second",
      "first",
    ]);
    expect(rows[0]!.querySelector(".ls-title")!.textContent!.trim()).toBe("Pool pump switched off");
    expect(rows[0]!.querySelector(".ls-reason")!.textContent!.trim()).toBe("Third");
    expect(rows[0]!.querySelector("time")).not.toBeNull();
    expect(rows[0]!.querySelector("time")!.textContent!.trim()).not.toBe("");
    expect(pill(rows[0]!)).toMatchObject({ tone: "neutral", label: "Would do" });
    expect(pill(rows[1]!)).toMatchObject({ tone: "error", label: "Refused" });
    expect(pill(rows[2]!)).toMatchObject({ tone: "ok", label: "Done" });
  });

  it("draws a failed outcome as an error pill", async () => {
    const el = await trace([record({ outcome: "error" })]);
    expect(pill(items(el)[0]!)).toMatchObject({ tone: "error", label: "Failed" });
  });

  it("uses one icon per kind of action", async () => {
    const actions = ["shed", "restore", "tier_off", "tier_on", "gen_start", "gen_stop", "floor_reset", "mystery"];
    const el = await trace(actions.map((action, i) => record({ seq: i + 1, action })));
    const icons = Object.fromEntries(
      items(el).map((row) => [
        row.getAttribute("data-action"),
        row.querySelector(".ls-action-icon ha-icon")!.getAttribute("icon"),
      ])
    );
    expect(icons).toEqual({
      shed: "mdi:power-plug",
      restore: "mdi:power-plug",
      tier_off: "mdi:format-list-numbered",
      tier_on: "mdi:format-list-numbered",
      gen_start: "mdi:engine",
      gen_stop: "mdi:engine",
      floor_reset: "mdi:battery-alert",
      mystery: "mdi:power-plug",
    });
  });

  it("names each action in words with the target", async () => {
    const el = await trace([
      record({ seq: 1, action: "restore", target_name: "Dryer" }),
      record({ seq: 2, action: "gen_start", target_name: "Generator" }),
      record({ seq: 3, action: "tier_off", target_name: "Laundry" }),
      record({ seq: 4, action: "mystery", target_name: "Dryer" }),
    ]);
    expect(items(el).map((r) => r.querySelector(".ls-title")!.textContent!.trim())).toEqual([
      "Dryer: mystery",
      "Laundry: load shedding turned off",
      "Generator started",
      "Dryer turned back on",
    ]);
  });

  it("groups rows under Today and Yesterday", async () => {
    const now = new Date(2026, 11, 20, 15, 0);
    const el = await trace(
      [
        record({ seq: 3, time: new Date(2026, 11, 20, 9, 30).toISOString(), reason_text: "a" }),
        record({ seq: 2, time: new Date(2026, 11, 19, 22, 0).toISOString(), reason_text: "b" }),
        record({ seq: 1, time: new Date(2026, 11, 17, 8, 0).toISOString(), reason_text: "c" }),
      ],
      { now }
    );
    const days = [...el.shadowRoot.querySelectorAll(".ls-day")].map((d) => d.textContent!.trim());
    expect(days).toHaveLength(3);
    expect(days.slice(0, 2)).toEqual(["Today", "Yesterday"]);
    expect(days[2]).toContain("17");
    const groups = [...el.shadowRoot.querySelectorAll("section.ls-group")];
    expect(groups.map((g) => g.querySelectorAll("li.ls-row").length)).toEqual([1, 1, 1]);
    expect(groups[0]!.textContent).toContain("A");
    expect(groups[1]!.textContent).toContain("B");
  });

  it.each(["ar", "fr"] as const)("heads an older day with its date in the user's language (%s)", async (lang) => {
    const translator = createTranslator(lang);
    const now = new Date(2026, 11, 20, 15, 0);
    const older = new Date(2026, 11, 17, 8, 0);
    const el = await trace([record({ time: older.toISOString() })], { t: translator.t, lang, now });
    const heading = el.shadowRoot.querySelector(".ls-day")!.textContent!.trim();
    expect(heading).toBe(
      new Intl.DateTimeFormat(lang, { weekday: "long", day: "numeric", month: "long", numberingSystem: "latn" }).format(
        older
      )
    );
  });

  it("filters by outcome with All, Done, Would do, Refused and Failed", async () => {
    const el = await trace(records);
    expect(segmented(el).options.map((o) => o.label)).toEqual(["All", "Done", "Would do", "Refused", "Failed"]);
    expect(segmented(el).options.map((o) => o.value)).toEqual(["all", "applied", "would", "refused", "failed"]);
    await pick(el, "would");
    expect(items(el)).toHaveLength(1);
    await pick(el, "refused");
    expect(items(el)[0]!.textContent).toContain("Second");
    await pick(el, "all");
    expect(items(el)).toHaveLength(3);
  });

  it("outcome filter uses Done, Would do, Refused, Failed", async () => {
    const el = await trace(records);
    expect(
      segmented(el)
        .options.map((o) => o.label)
        .slice(1)
    ).toEqual(["Done", "Would do", "Refused", "Failed"]);
  });

  it("filters by device or source and lists each target once", async () => {
    const el = await trace(records);
    expect(el.shadowRoot.querySelector("label[for=target], label")!.textContent).toContain("Device or source");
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
    expect(items(el)[0]!.textContent).toContain("Third");
  });

  it("keeps the selected target in sync when the internal entries toggle changes the list", async () => {
    const withForget = [
      record({ seq: 9, action: "forget", target: "a0", target_name: "Aardvark", text: "x" }),
      ...records,
    ];
    const el = await trace(withForget);
    await choose(el, "target", "l2");
    checkbox(el).click();
    await el.updateComplete;
    const s = selectEl(el, "target");
    expect(s.options[s.selectedIndex]!.textContent!.trim()).toBe("Pool pump");
    expect(items(el)).toHaveLength(1);
  });

  it("combines the filters", async () => {
    const el = await trace(records);
    await choose(el, "target", "l1");
    await pick(el, "applied");
    expect(items(el)).toHaveLength(1);
    expect(items(el)[0]!.textContent).toContain("First");
  });

  it("a removed target reads Removed device or source", async () => {
    const el = await trace([record({ target: "gone", target_name: "", text: "x", reason_text: "x" })]);
    expect(items(el)[0]!.querySelector(".ls-title")!.textContent).toContain("Removed device or source");
    expect(items(el)[0]!.textContent).not.toContain("gone");
    expect([...selectEl(el, "target").options].map((o) => o.value)).toContain("gone");
    expect([...selectEl(el, "target").options].map((o) => o.textContent!.trim())).toContain("Removed device or source");
  });

  it("internal entries hidden until asked", async () => {
    const el = await trace([
      record({ seq: 1, action: "forget", reason_text: "bookkeeping" }),
      record({ seq: 2, reason_text: "real" }),
    ]);
    expect(items(el)).toHaveLength(1);
    expect(el.shadowRoot.textContent).not.toContain("bookkeeping");
    const toggle = checkbox(el);
    expect(toggle.checked).toBe(false);
    expect(el.shadowRoot.textContent).toContain("Show internal entries");
    toggle.click();
    await el.updateComplete;
    expect(items(el)).toHaveLength(2);
    expect(checkbox(el).checked).toBe(true);
  });

  it("starts the reason line with a capital, leaving the rest as the server wrote it", async () => {
    const el = await trace([record({ reason_text: "battery 78 %, at the 20 % floor" })]);
    expect(items(el)[0]!.querySelector(".ls-reason")!.textContent!.trim()).toBe("Battery 78 %, at the 20 % floor");
  });

  it("capitalises the first character as a whole, even one outside the basic plane", async () => {
    const el = await trace([record({ reason_text: "\u{10428}x" })]);
    expect(items(el)[0]!.querySelector(".ls-reason")!.textContent!.trim()).toBe("\u{10400}x");
  });

  it("draws a rule between each day heading and its first row", async () => {
    const el = await trace([record({ seq: 1 })]);
    const ctor = el.constructor as unknown as { elementStyles: { cssText: string }[] };
    const css = ctor.elementStyles.map((s) => s.cssText).join("\n");
    expect(css).toContain("border-block-start: 1px solid var(--ls-divider)");
    expect(css).not.toContain("li.ls-row:first-child");
  });

  it("omits the reason line when a record has none", async () => {
    const el = await trace([record({ reason_text: "" })]);
    expect(items(el)[0]!.querySelector(".ls-reason")).toBeNull();
  });

  it("nothing yet vs no results empty states", async () => {
    const none = empty(await trace([]))!;
    expect(none.variant).toBe("nothing-yet");
    expect(none.heading).toBe("No activity yet");
    expect(none.text).toContain("Monitor only records what it would have done");
    expect(none.actionLabel).toBeUndefined();
    const onlyForget = await trace([record({ action: "forget" })]);
    expect(empty(onlyForget)!.variant).toBe("nothing-yet");

    const el = await trace(records);
    expect(empty(el)).toBeNull();
    await pick(el, "failed");
    const nothing = empty(el)!;
    expect(nothing.variant).toBe("no-results");
    expect(nothing.heading).toBe("Nothing matches these filters");
    expect(nothing.actionLabel).toBe("Show all");
    expect(items(el)).toHaveLength(0);
  });

  it("Show all resets the filters", async () => {
    const el = await trace(records);
    await choose(el, "target", "l2");
    await pick(el, "failed");
    expect(empty(el)!.variant).toBe("no-results");
    (empty(el)!.shadowRoot.querySelector("ls-button") as HTMLElement).click();
    await el.updateComplete;
    expect(items(el)).toHaveLength(3);
    expect(selectEl(el, "target").value).toBe("all");
    expect(segmented(el).value).toBe("all");
    expect(empty(el)).toBeNull();
  });

  it("survives bad input", async () => {
    expect((await mount<El>("ls-admin-trace", {})).shadowRoot).not.toBeNull();
    expect(empty(await trace("nope"))!.variant).toBe("nothing-yet");
  });

  it("is translated", async () => {
    const ar = createTranslator("ar");
    const el = await trace(records, { t: ar.t, lang: ar.lang });
    expect(pill(items(el)[0]!)!.label).toBe(ar.t("admin.trace.filter.would"));
    expect(segmented(el).options[1]!.label).toBe(ar.t("admin.trace.filter.applied"));
  });

  it("uses logical CSS properties only", () => {
    const ctor = customElements.get("ls-admin-trace") as unknown as { elementStyles: { cssText: string }[] };
    expect(ctor.elementStyles.flatMap((s) => physicalDeclarations(s.cssText))).toEqual([]);
  });
});
