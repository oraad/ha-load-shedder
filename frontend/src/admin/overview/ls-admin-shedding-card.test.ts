import { describe, expect, it } from "vitest";
import { deepText } from "./deep-text.test-util";
import { en, listen, mount, stubHaIcon } from "../../components/helpers.test-util";
import { adminLoad, overview } from "../fixtures.test-util";
import type { AdminOverview } from "../ws";
import "./ls-admin-shedding-card";

stubHaIcon();
type El = HTMLElement & { shadowRoot: ShadowRoot; updateComplete: Promise<boolean> };

const NOW = new Date("2026-12-19T12:00:00Z");
const card = (over: Partial<AdminOverview> = {}) =>
  mount<El>("ls-admin-shedding-card", {
    overview: overview({ loads: [adminLoad()], ...over }),
    t: en.t,
    lang: "en",
    now: NOW,
  });
const text = (el: El) => deepText(el);
const pill = (el: El) => el.shadowRoot.querySelector("ls-status-pill") as HTMLElement & { tone: string; label: string };
const button = (el: El, label: string) =>
  [...el.shadowRoot.querySelectorAll("ls-button")].find(
    (b) => (b as HTMLElement & { label: string }).label === label
  ) as (HTMLElement & { label: string }) | undefined;
const shed = [
  adminLoad({ id: "a", state: "shed" }),
  adminLoad({ id: "b", state: "locked_out" }),
  adminLoad({ id: "c", state: "shed" }),
];

describe("ls-admin-shedding-card", () => {
  it("says nothing is switched off, or how many devices are", async () => {
    const none = await card();
    expect(pill(none).label).toBe("Nothing switched off");
    expect(pill(none).tone).toBe("ok");
    const some = await card({ loads: shed });
    expect(pill(some).label).toBe("Devices switched off: 2");
    expect(pill(some).tone).toBe("warning");
  });

  it("monitor-only switch asks for confirmation", async () => {
    const el = await card({ monitor_only: false });
    const sw = el.shadowRoot.querySelector("ls-switch") as HTMLElement & { checked: boolean };
    expect(text(el)).toContain("Monitor only");
    expect(sw.checked).toBe(false);
    const seen = listen("ls-monitor-only");
    sw.dispatchEvent(new CustomEvent("ls-switch-change", { detail: { checked: true }, bubbles: true, composed: true }));
    seen.stop();
    expect(seen.seen.map((e) => e.detail)).toEqual([{ enabled: true }]);
  });

  it("the switch reflects monitor only", async () => {
    const el = await card({ monitor_only: true });
    expect((el.shadowRoot.querySelector("ls-switch") as HTMLElement & { checked: boolean }).checked).toBe(true);
  });

  it("Release all is a danger text button that asks, only while something is shed", async () => {
    const el = await card({ loads: shed });
    const release = button(el, "Release all")!;
    expect((release as unknown as { variant: string }).variant).toBe("text");
    expect(release.classList.contains("danger")).toBe(true);
    const seen = listen("ls-release-all");
    release.click();
    seen.stop();
    expect(seen.seen).toHaveLength(1);
  });

  it("Release all is absent when nothing is shed; the pill says why", async () => {
    const el = await card();
    expect(button(el, "Release all")).toBeUndefined();
    expect(pill(el).label).toBe("Nothing switched off");
  });

  it("Cancel release while a release runs", async () => {
    const el = await card({ release_active: true, loads: shed });
    expect(button(el, "Release all")).toBeUndefined();
    const seen = listen("ls-cancel-release");
    button(el, "Cancel release")!.click();
    seen.stop();
    expect(seen.seen).toHaveLength(1);
  });

  it("paused until a time, and paused until turned back on", async () => {
    const timed = await card({ paused_until: "2026-12-19T14:30:00+00:00" });
    expect(pill(timed).label).toMatch(/^Paused until \d/);
    expect(pill(timed).tone).toBe("neutral");
    const open = await card({ paused_open_ended: true });
    expect(pill(open).label).toBe("Paused until turned back on");
    expect(pill(open).tone).toBe("neutral");
  });
});
