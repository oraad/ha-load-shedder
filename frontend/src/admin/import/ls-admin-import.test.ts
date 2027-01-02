import { afterEach, describe, expect, it, vi } from "vitest";
import { createTranslator } from "../../i18n";
import { mount, stubHaIcon } from "../../components/helpers.test-util";
import type { HomeAssistant } from "../../types/hass";
import { deepText } from "../overview/deep-text.test-util";
import "./ls-admin-import";

stubHaIcon();
const en = createTranslator("en");
type El = HTMLElement & { shadowRoot: ShadowRoot; updateComplete: Promise<boolean>; entryId: string };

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

  it("Replace raises an event and changes nothing itself", async () => {
    const { hass, callWS } = fakeHass(preview());
    const el = await mountPage(hass);
    await choose(el, doc);
    const seen = vi.fn();
    el.addEventListener("ls-import-replace", (e) => seen((e as CustomEvent).detail));
    const replace = [...el.shadowRoot.querySelectorAll("ls-button")].find(
      (b) => (b as HTMLElement & { label: string }).label === "Replace this site's configuration"
    ) as HTMLElement;
    replace.click();
    expect(seen).toHaveBeenCalledTimes(1);
    expect(seen.mock.calls[0]?.[0]).toMatchObject({ preview: { revision: "r1" }, file: { name: "home.json" } });
    expect(callWS).toHaveBeenCalledTimes(1);
  });

  it("a blocked preview has no Replace and says nothing was changed", async () => {
    const { hass } = fakeHass(preview({ blockers: [{ code: "unknown_entities", entity_ids: ["sensor.x"] }] }));
    const el = await mountPage(hass);
    await choose(el, doc);
    const text = deepText(el);
    expect(text).toContain("This file can't be imported");
    expect(text).toContain("These entities don't exist in Home Assistant: sensor.x");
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
});
