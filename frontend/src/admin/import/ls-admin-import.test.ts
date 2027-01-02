import { afterEach, describe, expect, it, vi } from "vitest";
import { createTranslator } from "../../i18n";
import { mount, stubHaIcon } from "../../components/helpers.test-util";
import type { HomeAssistant } from "../../types/hass";
import { deepText } from "../overview/deep-text.test-util";
import "./ls-admin-import";

stubHaIcon();
const en = createTranslator("en");
type El = HTMLElement & { shadowRoot: ShadowRoot; updateComplete: Promise<boolean>; entryId: string; dirty: boolean };

const preview = (over: Record<string, unknown> = {}) => ({
  revision: "r1",
  blockers: [],
  errors: {},
  error_limits: {},
  diff: {
    added: [{ id: "t3", type: "tier", title: "Night" }],
    changed: [{ id: "s2", type: "source", title: "Generator", keys: ["cap"] }],
    removed: [{ id: "l4", type: "load", title: "Water heater" }],
    options: ["margin_w"],
  },
  ...over,
});
const fakeHass = (answer: unknown) => {
  const callWS = vi.fn(async () => answer);
  return { hass: { callWS } as unknown as HomeAssistant, callWS };
};
const mountPage = (hass: HomeAssistant, extra: Record<string, unknown> = {}) =>
  mount<El>("ls-admin-import", { hass, entryId: "e1", siteName: "Home", dirty: false, t: en.t, lang: "en", ...extra });
const fileInput = (el: El) => el.shadowRoot.querySelector<HTMLInputElement>("input[type=file]")!;
const choose = async (el: El, content: string, name = "home.json") => {
  const file = new File([content], name, { type: "application/json" });
  Object.defineProperty(fileInput(el), "files", { value: [file], configurable: true });
  fileInput(el).dispatchEvent(new Event("change", { bubbles: true }));
  for (let i = 0; i < 8; i++) await el.updateComplete;
  await new Promise((r) => setTimeout(r, 0));
  await el.updateComplete;
};
const doc = JSON.stringify({ format: "load_shedder_export", version: 1, entry: { options: {} }, subentries: [] });
const buttons = (el: El) =>
  [...el.shadowRoot.querySelectorAll("ls-button")].map((b) => (b as HTMLElement & { label: string }).label);

afterEach(() => {
  document.body.replaceChildren();
});

describe("ls-admin-import", () => {
  it("before a file: the Choose a file card with the site, the hint and the export line", async () => {
    const { hass, callWS } = fakeHass(preview());
    const el = await mountPage(hass);
    const text = deepText(el);
    expect(text).toContain("Choose a file");
    expect(text).toContain("Replaces the sources, input groups, tiers, loads and site options of Home with");
    expect(text).toContain('A .json file from "Export settings"');
    expect(text).toContain("To keep a copy of the current settings, export them first.");
    expect(buttons(el)).toEqual(["Choose file", "Export settings"]);
    expect(callWS).not.toHaveBeenCalled();
  });

  it("Export settings fires the menu's export event", async () => {
    const el = await mountPage(fakeHass(preview()).hass);
    const seen = vi.fn();
    el.addEventListener("ls-menu", (e) => seen((e as CustomEvent).detail));
    (el.shadowRoot.querySelectorAll("ls-button")[1] as HTMLElement).click();
    expect(seen).toHaveBeenCalledWith({ action: "export" });
  });

  it.each([
    ["a non-JSON file", "not json {"],
    ["a JSON array", "[1,2]"],
    ["an empty file", ""],
    ["JSON null", "null"],
  ])("%s: says it is not a Load Shedder file and sends nothing", async (_name, content) => {
    const { hass, callWS } = fakeHass(preview());
    const el = await mountPage(hass);
    await choose(el, content);
    expect(deepText(el)).toContain("This isn't a settings file from Load Shedder.");
    expect(buttons(el)).not.toContain("Replace this site's configuration");
    expect(callWS).not.toHaveBeenCalled();
  });

  it("sends a dry run and shows What changes with Replace for a clean preview", async () => {
    const { hass, callWS } = fakeHass(preview());
    const el = await mountPage(hass);
    await choose(el, doc, "home-settings.json");
    expect(callWS).toHaveBeenCalledTimes(1);
    const sent = (callWS.mock.calls[0] as unknown as [Record<string, unknown>])[0];
    expect(sent).toMatchObject({ type: "load_shedder/admin/config/import", entry_id: "e1", dry_run: true });
    const text = deepText(el);
    expect(text).toContain("What changes");
    expect(text).toContain("home-settings.json");
    for (const word of ["Added", "Changed", "Removed", "Site options", "Night", "Generator", "Water heater"])
      expect(text).toContain(word);
    expect(text).toContain("Removing an item deletes its device and the history of its entities in Home Assistant.");
    expect(text).toContain("Items unchanged by the file are not listed. Monitor only is never taken from a file");
    expect(buttons(el)).toContain("Replace this site's configuration");
    expect(buttons(el)).toContain("Cancel");
  });

  it("a blocked preview has no Replace and says nothing was changed", async () => {
    const { hass } = fakeHass(preview({ blockers: [{ code: "unknown_entities", entity_ids: ["sensor.x"] }] }));
    const el = await mountPage(hass);
    await choose(el, doc);
    const text = deepText(el);
    expect(text).toContain("This file can't be imported");
    expect(text).toContain("These entities don't exist in Home Assistant:");
    expect(text).toContain("sensor.x");
    expect(text).toContain("Nothing was changed.");
    expect(buttons(el)).not.toContain("Replace this site's configuration");
  });

  it("item problems are counted, explained and block Replace", async () => {
    const { hass } = fakeHass(preview({ errors: { s2: { "cap.max_current_a": "out_of_range" } } }));
    const el = await mountPage(hass);
    await choose(el, doc);
    const text = deepText(el);
    expect(text).toContain("The file has 1 problem");
    expect(text).toContain("Fix them in the site the file came from and export it again.");
    expect(text).toContain("Nothing was changed.");
    expect(buttons(el)).not.toContain("Replace this site's configuration");
  });

  it("a file from a newer version shows only that alert", async () => {
    const { hass } = fakeHass(preview({ blockers: [{ code: "unsupported_version" }] }));
    const el = await mountPage(hass);
    await choose(el, doc);
    const text = deepText(el);
    expect(text).toContain("This file comes from a newer version of Load Shedder. Update Load Shedder first.");
    expect(text).not.toContain("This file can't be imported");
    expect(text).not.toContain("Nothing was changed.");
  });

  it("a file that is not a settings file does not say nothing was changed (frame 5c)", async () => {
    const { hass } = fakeHass(
      preview({ blockers: [{ code: "invalid_format", ids: [] }, { code: "unsupported_version" }] })
    );
    const el = await mountPage(hass);
    await choose(el, doc);
    const text = deepText(el);
    expect(text).toContain("This isn't a settings file from Load Shedder.");
    expect(text).not.toContain("Nothing was changed.");
  });

  it("Choose another file goes back to Choose a file", async () => {
    const el = await mountPage(fakeHass(preview()).hass);
    await choose(el, doc);
    const another = [...el.shadowRoot.querySelectorAll("ls-button")].find(
      (b) => (b as HTMLElement & { label: string }).label === "Choose another file"
    ) as HTMLElement;
    another.click();
    await el.updateComplete;
    expect(deepText(el)).toContain("Choose a file");
    expect(deepText(el)).not.toContain("What changes");
  });

  it("switching the site drops the preview", async () => {
    const el = await mountPage(fakeHass(preview()).hass);
    await choose(el, doc);
    expect(deepText(el)).toContain("What changes");
    el.entryId = "e2";
    await el.updateComplete;
    expect(deepText(el)).not.toContain("What changes");
    expect(deepText(el)).toContain("Choose a file");
  });

  it("a request that fails says so and keeps the page usable", async () => {
    const hass = { callWS: vi.fn(async () => Promise.reject({ code: "home_assistant_error", message: "boom" })) };
    const el = await mountPage(hass as unknown as HomeAssistant);
    await choose(el, doc);
    expect(deepText(el)).toContain("The file could not be checked: boom");
    expect(buttons(el)).toContain("Choose another file");
  });

  it("with unsaved changes Choose file is disabled and says why", async () => {
    const el = await mountPage(fakeHass(preview()).hass, { dirty: true });
    const choosing = el.shadowRoot.querySelector("ls-button") as HTMLElement & { disabled: boolean };
    expect(choosing.disabled).toBe(true);
    expect(deepText(el)).toContain("Save or discard your changes first");
  });

  it("Cancel asks to leave the page", async () => {
    const el = await mountPage(fakeHass(preview()).hass);
    await choose(el, doc);
    const back = vi.fn();
    el.addEventListener("ls-back", back);
    const cancel = [...el.shadowRoot.querySelectorAll("ls-button")].find(
      (b) => (b as HTMLElement & { label: string }).label === "Cancel"
    ) as HTMLElement;
    cancel.click();
    expect(back).toHaveBeenCalled();
  });

  describe("replacing", () => {
    const btn = (el: El, label: string) =>
      [...el.shadowRoot.querySelectorAll("ls-button")].find(
        (b) => (b as HTMLElement & { label: string }).label === label
      ) as (HTMLElement & { label: string; busy: boolean }) | undefined;
    const settle = async (el: El) => {
      for (let i = 0; i < 6; i++) {
        await Promise.resolve();
        await el.updateComplete;
      }
      await new Promise((r) => setTimeout(r, 0));
      await el.updateComplete;
    };
    const replaceWith = (real: (msg: Record<string, unknown>) => unknown) => {
      const callWS = vi.fn(async (msg: Record<string, unknown>) => (msg["dry_run"] === true ? preview() : real(msg)));
      return { hass: { callWS } as unknown as HomeAssistant, callWS };
    };
    const open = async (el: El) => {
      await choose(el, doc);
      btn(el, "Replace this site's configuration")!.click();
      await settle(el);
    };
    const real = (callWS: ReturnType<typeof vi.fn>) =>
      callWS.mock.calls.map((c) => c[0] as Record<string, unknown>).filter((m) => m["dry_run"] === false);

    it("Replace shows the inline confirmation with the counts and the removed names, focus on Cancel", async () => {
      const { hass, callWS } = replaceWith(() => ({ saved: true, revision: "r2" }));
      const el = await mountPage(hass);
      await open(el);
      const text = deepText(el);
      expect(text).toContain("Replace the configuration of");
      expect(text).toContain("Home");
      expect(text).toContain("1 item is added");
      expect(text).toContain("1 changed");
      expect(text).toContain("1 removed");
      expect(text).toContain("Water heater");
      expect(text).toContain("device and history are deleted.");
      expect(text).toContain("This can't be undone.");
      expect(text).not.toContain("What changes");
      expect(buttons(el)).toEqual(["Cancel", "Replace"]);
      const cancel = btn(el, "Cancel")!;
      expect(el.shadowRoot.activeElement).toBe(cancel);
      expect(real(callWS)).toHaveLength(0);
    });

    it("the confirmation leaves out the removal sentence when nothing is removed", async () => {
      const none = preview({
        diff: { added: [{ id: "t3", type: "tier", title: "Night" }], changed: [], removed: [], options: [] },
      });
      const callWS = vi.fn(async () => none);
      const el = await mountPage({ callWS } as unknown as HomeAssistant);
      await choose(el, doc);
      btn(el, "Replace this site's configuration")!.click();
      await settle(el);
      expect(deepText(el)).not.toContain("device and history are deleted");
      expect(deepText(el)).toContain("This can't be undone.");
    });

    it("Cancel in the confirmation closes it, back to the preview with focus on Replace", async () => {
      const el = await mountPage(replaceWith(() => ({ saved: true, revision: "r2" })).hass);
      await open(el);
      const back = vi.fn();
      el.addEventListener("ls-back", back);
      btn(el, "Cancel")!.click();
      await settle(el);
      expect(back).not.toHaveBeenCalled();
      expect(deepText(el)).toContain("What changes");
      expect(deepText(el)).not.toContain("This can't be undone.");
      const replace = btn(el, "Replace this site's configuration")!;
      expect(el.shadowRoot.activeElement).toBe(replace);
    });

    it("with unsaved or restorable edits the confirmation and the run send nothing", async () => {
      const { hass, callWS } = replaceWith(() => ({ saved: true, revision: "r2" }));
      const el = await mountPage(hass);
      await open(el);
      el.dirty = true;
      await el.updateComplete;
      btn(el, "Replace")!.click();
      await settle(el);
      expect(real(callWS)).toHaveLength(0);
      expect(deepText(el)).toContain("This can't be undone.");
    });

    it("with unsaved or restorable edits Replace on the preview does not open the confirmation", async () => {
      const el = await mountPage(replaceWith(() => ({ saved: true, revision: "r2" })).hass);
      await choose(el, doc);
      el.dirty = true;
      await el.updateComplete;
      btn(el, "Replace this site's configuration")!.click();
      await settle(el);
      expect(deepText(el)).not.toContain("This can't be undone.");
    });

    it("a lost answer says the result is unknown and offers Preview again", async () => {
      const { hass } = replaceWith(() => {
        throw new Error("connection lost");
      });
      const el = await mountPage(hass);
      await open(el);
      const seen = vi.fn();
      el.addEventListener("ls-imported", seen);
      btn(el, "Replace")!.click();
      await settle(el);
      expect(seen).not.toHaveBeenCalled();
      const text = deepText(el);
      expect(text).toContain(
        "Lost the connection before Home Assistant answered. The configuration may have been replaced."
      );
      expect(text).not.toContain("could not be replaced");
      const alert = el.shadowRoot.querySelector("ls-alert") as HTMLElement & { shadowRoot: ShadowRoot };
      expect((alert.shadowRoot.querySelector("ls-button") as HTMLElement & { label: string }).label).toBe(
        "Preview again"
      );
    });

    it("Replace sends one real run with the dry run's revision, is busy, and a second press sends nothing", async () => {
      let done!: (v: unknown) => void;
      const { hass, callWS } = replaceWith(() => new Promise((r) => (done = r)));
      const el = await mountPage(hass);
      await open(el);
      const go = btn(el, "Replace")!;
      go.click();
      go.click();
      await settle(el);
      expect(real(callWS)).toHaveLength(1);
      expect(real(callWS)[0]).toMatchObject({ entry_id: "e1", dry_run: false, base_revision: "r1" });
      expect(btn(el, "Replace")!.busy).toBe(true);
      btn(el, "Replace")!.click();
      expect(real(callWS)).toHaveLength(1);
      done({ saved: true, revision: "r2" });
      await settle(el);
    });

    it("success fires ls-imported once", async () => {
      const el = await mountPage(replaceWith(() => ({ saved: true, revision: "r2" })).hass);
      await open(el);
      const seen = vi.fn();
      el.addEventListener("ls-imported", seen);
      btn(el, "Replace")!.click();
      await settle(el);
      expect(seen).toHaveBeenCalledTimes(1);
    });

    it("a conflict warns, sends nothing more, and Preview again re-runs the dry run of the same file", async () => {
      let fail = true;
      const callWS = vi.fn(async (msg: Record<string, unknown>) => {
        if (msg["dry_run"] === true) return preview({ revision: fail ? "r1" : "r9" });
        throw { code: "conflict", message: "changed" };
      });
      const el = await mountPage({ callWS } as unknown as HomeAssistant);
      await open(el);
      btn(el, "Replace")!.click();
      await settle(el);
      const text = deepText(el);
      expect(text).toContain("changed since this preview. Nothing was replaced.");
      const alert = el.shadowRoot.querySelector("ls-alert") as HTMLElement & { shadowRoot: ShadowRoot };
      const again = alert.shadowRoot.querySelector("ls-button") as HTMLElement & { label: string };
      expect(again.label).toBe("Preview again");
      expect(buttons(el)).not.toContain("Replace");
      fail = false;
      const before = callWS.mock.calls.length;
      again.click();
      await settle(el);
      const after = callWS.mock.calls.slice(before).map((c) => c[0] as Record<string, unknown>);
      expect(after).toHaveLength(1);
      expect(after[0]).toMatchObject({ dry_run: true, document: JSON.parse(doc) });
      expect(deepText(el)).toContain("What changes");
      // The new preview's revision is the one a later real run sends.
      btn(el, "Replace this site's configuration")!.click();
      await settle(el);
      btn(el, "Replace")!.click();
      await settle(el);
      expect(
        callWS.mock.calls
          .map((c) => c[0] as Record<string, unknown>)
          .filter((m) => m["dry_run"] === false)
          .pop()
      ).toMatchObject({
        base_revision: "r9",
      });
    });

    it("a refused real run updates the preview: blocked, no success", async () => {
      const { hass } = replaceWith(() => ({
        saved: false,
        blockers: [{ code: "unknown_entities", entity_ids: ["sensor.gone"] }],
        errors: {},
      }));
      const el = await mountPage(hass);
      await open(el);
      const seen = vi.fn();
      el.addEventListener("ls-imported", seen);
      btn(el, "Replace")!.click();
      await settle(el);
      expect(seen).not.toHaveBeenCalled();
      expect(deepText(el)).toContain("sensor.gone");
      expect(deepText(el)).toContain("Nothing was changed.");
      expect(buttons(el)).not.toContain("Replace");
      expect(buttons(el)).not.toContain("Replace this site's configuration");
    });

    it("a connection error shows an alert, keeps the confirmation and fires nothing", async () => {
      const { hass } = replaceWith(() => {
        throw { code: "home_assistant_error", message: "boom" };
      });
      const el = await mountPage(hass);
      await open(el);
      const seen = vi.fn();
      el.addEventListener("ls-imported", seen);
      btn(el, "Replace")!.click();
      await settle(el);
      expect(seen).not.toHaveBeenCalled();
      expect(deepText(el)).toContain("The configuration could not be replaced: boom");
      expect(btn(el, "Replace")!.busy).toBe(false);
    });
  });

  describe("review fixes", () => {
    it("moves focus to the card heading after each phase change and announces it politely", async () => {
      const el = await mountPage(fakeHass(preview()).hass);
      await choose(el, doc);
      const card = el.shadowRoot.querySelector("ls-card") as HTMLElement & { shadowRoot: ShadowRoot };
      const heading = card.shadowRoot.querySelector("h3") as HTMLElement;
      expect(heading.getAttribute("tabindex")).toBe("-1");
      expect(el.shadowRoot.activeElement).toBe(card);
      expect(card.shadowRoot.activeElement).toBe(heading);
      const live = el.shadowRoot.querySelector("[aria-live=polite]") as HTMLElement;
      expect(live.textContent).toContain("What changes");
    });

    it("names and entity ids are isolated so Arabic punctuation holds", async () => {
      const el = await mountPage(
        fakeHass(
          preview({
            blockers: [
              { code: "unknown_entities", entity_ids: ["sensor.a", "switch.b"] },
              { code: "id_clash", site: "Cabin", ids: ["gen"] },
            ],
          })
        ).hass
      );
      await choose(
        el,
        JSON.stringify({ subentries: [{ subentry_id: "gen", subentry_type: "source", data: { name: "Generator" } }] })
      );
      const bdis = [...el.shadowRoot.querySelectorAll("bdi")].map((b) => b.textContent);
      expect(bdis).toEqual(expect.arrayContaining(["sensor.a", "switch.b", "Cabin", "Generator"]));
    });

    it("draws the other site's name in bold and the entity ids in the secondary style (frame 5a)", async () => {
      const el = await mountPage(
        fakeHass(
          preview({
            blockers: [
              { code: "unknown_entities", entity_ids: ["sensor.a"] },
              { code: "id_clash", site: "Cabin", ids: ["gen"] },
            ],
          })
        ).hass
      );
      await choose(
        el,
        JSON.stringify({ subentries: [{ subentry_id: "gen", subentry_type: "source", data: { name: "Generator" } }] })
      );
      const bold = [...el.shadowRoot.querySelectorAll("b bdi, bdi b")].map((b) => b.textContent);
      expect(bold).toContain("Cabin");
      const small = [...el.shadowRoot.querySelectorAll("bdi.small")].map((b) => b.textContent);
      expect(small).toContain("sensor.a");
    });

    it("without a hass the page fails instead of checking forever", async () => {
      const el = await mountPage(undefined as unknown as HomeAssistant);
      await choose(el, doc);
      expect(deepText(el)).toContain("The file could not be checked");
      expect(buttons(el)).toContain("Choose another file");
    });
  });

  it("Preview again keeps the card on screen, Preview again busy, instead of the Choose a file card", async () => {
    let release!: (v: unknown) => void;
    let first = true;
    const callWS = vi.fn(async (msg: Record<string, unknown>) => {
      if (msg["dry_run"] === false) throw { code: "conflict", message: "x" };
      if (first) {
        first = false;
        return preview();
      }
      return new Promise((r) => (release = r));
    });
    const el = await mountPage({ callWS } as unknown as HomeAssistant);
    await choose(el, doc);
    const click = (label: string) =>
      (
        [...el.shadowRoot.querySelectorAll("ls-button")].find(
          (b) => (b as HTMLElement & { label: string }).label === label
        ) as HTMLElement
      ).click();
    click("Replace this site's configuration");
    for (let i = 0; i < 6; i++) await el.updateComplete;
    click("Replace");
    await new Promise((r) => setTimeout(r, 0));
    await el.updateComplete;
    const alert = el.shadowRoot.querySelector("ls-alert") as HTMLElement & {
      shadowRoot: ShadowRoot;
      updateComplete: Promise<unknown>;
    };
    const again = alert.shadowRoot.querySelector("ls-button") as HTMLElement & { busy: boolean };
    again.click();
    await el.updateComplete;
    await alert.updateComplete;
    expect(deepText(el)).not.toContain("Choose a file");
    expect(deepText(el)).toContain("What changes");
    expect(
      (
        el.shadowRoot.querySelector("ls-alert")!.shadowRoot!.querySelector("ls-button") as HTMLElement & {
          busy: boolean;
        }
      ).busy
    ).toBe(true);
    release(preview());
    await new Promise((r) => setTimeout(r, 0));
    await el.updateComplete;
  });
});
