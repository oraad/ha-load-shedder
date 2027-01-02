import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { HomeAssistant } from "../../types/hass";
import type { Changes, ErrorLimits, SiteConfig, SiteErrors } from "../ws";
import { siteConfig } from "./config.test-util";
import { removeItem, addTier, serialise } from "./operations";
import { SettingsController, storageKey } from "./settings-controller";
import { startDraft, type Draft } from "./working-copy";

type Msg = { type: string; entry_id?: string; changes?: Changes; base_revision?: string };
type Handler = (msg: Msg) => unknown;

const KEY = storageKey("e1");

class MemoryStorage implements Storage {
  private data = new Map<string, string>();
  get length(): number {
    return this.data.size;
  }
  clear(): void {
    this.data.clear();
  }
  getItem(key: string): string | null {
    return this.data.get(key) ?? null;
  }
  key(index: number): string | null {
    return [...this.data.keys()][index] ?? null;
  }
  removeItem(key: string): void {
    this.data.delete(key);
  }
  setItem(key: string, value: string): void {
    this.data.set(key, value);
  }
}

const reject = (code: string) => Promise.reject({ code, message: code });

function setup(handler: Handler, config: SiteConfig = siteConfig()) {
  const calls: Msg[] = [];
  const hass = {
    states: {},
    callWS: vi.fn(async (msg: Msg) => {
      calls.push(msg);
      return handler(msg);
    }),
  } as unknown as HomeAssistant;
  const storage = new MemoryStorage();
  const host = { requestUpdate: vi.fn() };
  const controller = new SettingsController(host, {
    hass: () => hass,
    storage,
    setTimeout: (fn, ms) => setTimeout(fn, ms),
    clearTimeout: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
  });
  const count = (type: string) => calls.filter((call) => call.type.endsWith(type)).length;
  return { controller, storage, calls, count, host, config, hass };
}

/** A handler: `get` answers `config`, `validate` answers `errors`, `save` answers `saved`. */
function scripted(over: { config?: SiteConfig; validate?: Handler; save?: Handler; get?: Handler } = {}): Handler {
  const config = over.config ?? siteConfig();
  return (msg) => {
    if (msg.type.endsWith("config/get")) return over.get ? over.get(msg) : config;
    if (msg.type.endsWith("config/validate")) {
      return over.validate ? over.validate(msg) : { errors: {}, context: config.context };
    }
    if (msg.type.endsWith("config/save")) return over.save ? over.save(msg) : { saved: true, revision: "rev2" };
    if (msg.type === "config_entries/get_single") return { config_entry: { state: "setup_error" } };
    throw new Error(`unexpected ${msg.type}`);
  };
}

const rename = (draft: Draft, id: string, name: string): Draft => ({
  ...draft,
  working: { ...draft.working, loads: { ...draft.working.loads, [id]: { ...draft.working.loads[id], name } } },
});

const flush = () => vi.advanceTimersByTimeAsync(0);

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe("open", () => {
  it("validates empty changes once and keeps the earlier errors", async () => {
    const earlier: SiteErrors = { t2: { level: "level_in_use" } };
    const { controller, calls, count } = setup(
      scripted({
        validate: () => ({ errors: earlier, context: siteConfig().context }),
      })
    );
    await controller.open("e1");
    expect(count("config/validate")).toBe(1);
    expect(calls.find((c) => c.type.endsWith("validate"))?.changes).toEqual({ items: [] });
    expect(controller.earlierErrors).toBe(true);
    expect(controller.errors).toEqual(earlier);
    // A valid edit elsewhere: the next answer still carries the earlier error (the server checks the whole site).
    controller.update(rename(controller.draft as Draft, "l1", "Water heater"));
    expect(controller.canSave).toBe(false);
    await vi.advanceTimersByTimeAsync(500);
    expect(controller.errors).toEqual(earlier);
    expect(controller.canSave).toBe(false);
  });

  it("storedErrors holds the empty-validate errors", async () => {
    const earlier: SiteErrors = { t2: { level: "level_in_use" } };
    const { controller } = setup(scripted({ validate: () => ({ errors: earlier, context: siteConfig().context }) }));
    expect(controller.storedErrors).toEqual({});
    await controller.open("e1");
    expect(controller.storedErrors).toEqual(earlier);
    controller.update(rename(controller.draft as Draft, "l1", "Water heater"));
    await vi.advanceTimersByTimeAsync(500);
    expect(controller.storedErrors).toEqual(earlier);
  });

  it("storedChecked is true only once the empty validate has answered", async () => {
    const { controller } = setup(scripted());
    expect(controller.storedChecked).toBe(false);
    const opening = controller.open("e1");
    await vi.advanceTimersByTimeAsync(0);
    await opening;
    expect(controller.storedChecked).toBe(true);
    const failing = setup(
      scripted({
        validate: () => {
          throw { code: "unknown_error", message: "boom" };
        },
      })
    );
    await failing.controller.open("e1");
    expect(failing.controller.draft).toBeDefined();
    expect(failing.controller.storedChecked).toBe(false);
  });

  it("reports a clean site", async () => {
    const { controller } = setup(scripted());
    await controller.open("e1");
    expect(controller.earlierErrors).toBe(false);
    expect(controller.config?.revision).toBe("rev1");
    expect(controller.dirty).toBe(false);
    expect(controller.ctx).toEqual(siteConfig().context);
  });

  it("drops the previous site when another one is opened", async () => {
    const { controller } = setup(
      scripted({ get: (msg) => (msg.entry_id === "e2" ? reject("not_found") : siteConfig()) })
    );
    await controller.open("e1");
    controller.update(rename(controller.draft as Draft, "l1", "Changed"));
    expect(controller.dirty).toBe(true);
    await controller.open("e2");
    expect(controller.config).toBeUndefined();
    expect(controller.draft).toBeUndefined();
    expect(controller.errors).toEqual({});
    expect(controller.dirty).toBe(false);
    controller.close();
  });

  it("retries every second while the site is not loaded", async () => {
    let tries = 0;
    const { controller, count } = setup(scripted({ get: () => (++tries < 3 ? reject("not_found") : siteConfig()) }));
    await controller.open("e1");
    expect(controller.notice).toBe("not_loaded");
    await vi.advanceTimersByTimeAsync(2000);
    expect(count("config/get")).toBe(3);
    expect(controller.config).toBeDefined();
    expect(controller.notice).toBe("none");
  });
});

describe("validate", () => {
  it("debounces: three edits in 400 ms send one validate, 500 ms after the last", async () => {
    const { controller, count } = setup(scripted());
    await controller.open("e1");
    const base = count("config/validate");
    let draft = controller.draft as Draft;
    for (const name of ["A", "B", "C"]) {
      draft = rename(draft, "l1", name);
      controller.update(draft);
      if (name !== "C") await vi.advanceTimersByTimeAsync(200);
    }
    expect(count("config/validate")).toBe(base);
    await vi.advanceTimersByTimeAsync(499);
    expect(count("config/validate")).toBe(base);
    await vi.advanceTimersByTimeAsync(1);
    expect(count("config/validate")).toBe(base + 1);
  });

  it("drops a late answer of an older validate", async () => {
    const resolvers: ((value: unknown) => void)[] = [];
    const pendingAnswers = (msg: Msg) =>
      (msg.changes?.items.length ?? 0) === 0 && msg.changes?.options === undefined
        ? { errors: {}, context: siteConfig().context }
        : new Promise((resolve) => resolvers.push(resolve));
    const { controller } = setup(scripted({ validate: pendingAnswers }));
    await controller.open("e1");
    controller.update(rename(controller.draft as Draft, "l1", "A"));
    await vi.advanceTimersByTimeAsync(500);
    controller.update(rename(controller.draft as Draft, "l1", "B"));
    await vi.advanceTimersByTimeAsync(500);
    expect(resolvers).toHaveLength(2);
    const ctx = siteConfig().context;
    resolvers[1]?.({ errors: { l1: { name: "name_required" } }, context: ctx });
    await flush();
    resolvers[0]?.({ errors: { l1: { name: "name_taken" } }, context: ctx });
    await flush();
    expect(controller.errors).toEqual({ l1: { name: "name_required" } });
  });

  it("drops an answer that arrives after discardAll", async () => {
    let release: (value: unknown) => void = () => undefined;
    const answers = (msg: Msg) =>
      (msg.changes?.items.length ?? 0) === 0 && msg.changes?.options === undefined
        ? { errors: {}, context: siteConfig().context }
        : new Promise((resolve) => (release = resolve));
    const { controller } = setup(scripted({ validate: answers }));
    await controller.open("e1");
    controller.update(rename(controller.draft as Draft, "l1", "A"));
    await vi.advanceTimersByTimeAsync(500);
    expect(controller.validating).toBe(true);
    controller.discardAll();
    release({ errors: { l1: { name: "name_taken" } }, context: siteConfig().context });
    await flush();
    expect(controller.errors).toEqual({});
    expect(controller.validating).toBe(false);
    expect(controller.dirty).toBe(false);
  });

  it("sends nothing while there are no changes and falls back to the earlier answer", async () => {
    const earlier: SiteErrors = { t2: { level: "level_in_use" } };
    const { controller, count } = setup(
      scripted({
        validate: (msg) =>
          msg.changes?.items.length
            ? { errors: {}, context: siteConfig().context }
            : { errors: earlier, context: siteConfig().context },
      })
    );
    await controller.open("e1");
    const original = controller.draft as Draft;
    controller.update(rename(original, "l1", "A"));
    await vi.advanceTimersByTimeAsync(500);
    expect(controller.errors).toEqual({});
    const before = count("config/validate");
    controller.update(original);
    await vi.advanceTimersByTimeAsync(1000);
    expect(count("config/validate")).toBe(before);
    expect(controller.errors).toEqual(earlier);
  });

  it("refuses Save while the latest answer has errors, allows it while the next is in flight", async () => {
    let bad = true;
    const { controller } = setup(
      scripted({
        validate: (msg) =>
          msg.changes?.items.length
            ? { errors: bad ? { l1: { name: "name_taken" } } : {}, context: siteConfig().context }
            : { errors: {}, context: siteConfig().context },
      })
    );
    await controller.open("e1");
    controller.update(rename(controller.draft as Draft, "l1", "A"));
    await vi.advanceTimersByTimeAsync(500);
    expect(controller.canSave).toBe(false);
    bad = false;
    controller.update(rename(controller.draft as Draft, "l1", "B"));
    await vi.advanceTimersByTimeAsync(500);
    expect(controller.canSave).toBe(true);
    controller.update(rename(controller.draft as Draft, "l1", "C"));
    expect(controller.canSave).toBe(true);
  });

  it("refuses Save while a field is pending", async () => {
    const { controller } = setup(scripted());
    await controller.open("e1");
    controller.update(rename(controller.draft as Draft, "l1", "A"));
    await vi.advanceTimersByTimeAsync(500);
    expect(controller.canSave).toBe(true);
    controller.setPending("l1:rated_w", true);
    expect(controller.canSave).toBe(false);
    controller.setPending("l1:rated_w", false);
    expect(controller.canSave).toBe(true);
  });

  it("keeps the working copy when validate says the site is not loaded; the next answer clears the notice", async () => {
    let mode: "gone" | "ok" = "gone";
    const { controller } = setup(
      scripted({
        validate: (msg) =>
          msg.changes?.items.length
            ? mode === "gone"
              ? reject("not_found")
              : { errors: {}, context: siteConfig().context }
            : { errors: {}, context: siteConfig().context },
      })
    );
    await controller.open("e1");
    controller.update(rename(controller.draft as Draft, "l1", "A"));
    await vi.advanceTimersByTimeAsync(500);
    expect(controller.notice).toBe("not_loaded");
    expect(controller.dirty).toBe(true);
    mode = "ok";
    controller.update(rename(controller.draft as Draft, "l1", "B"));
    await vi.advanceTimersByTimeAsync(500);
    expect(controller.notice).toBe("none");
  });
});

describe("save", () => {
  it("asks for a confirmation before removing a stored item, not an added one", async () => {
    const { controller, count } = setup(scripted());
    await controller.open("e1");
    controller.update(removeItem(controller.draft as Draft, "l1"));
    controller.requestSave();
    expect(controller.confirmRemovals).toEqual(["Boiler"]);
    expect(count("config/save")).toBe(0);

    controller.discardAll();
    controller.confirmRemovals = [];
    controller.update(removeItem(controller.draft as Draft, "grid", { removeGroups: ["g1"] }));
    controller.requestSave();
    expect(controller.confirmRemovals).toEqual(["Grid", "Inverter"]);

    controller.discardAll();
    controller.confirmRemovals = [];
    const [added, id] = addTier(controller.draft as Draft, siteConfig().context);
    controller.update(removeItem(added, id));
    expect(controller.dirty).toBe(false);
    const [again, id2] = addTier(controller.draft as Draft, siteConfig().context);
    controller.update(
      rename(
        {
          ...again,
          working: { ...again.working, tiers: { ...again.working.tiers, [id2]: { name: "New", level: 9 } } },
        },
        "l1",
        "X"
      )
    );
    controller.requestSave();
    expect(controller.confirmRemovals).toEqual([]);
    await flush();
    expect(count("config/save")).toBe(1);
  });

  it("saves with the base revision", async () => {
    const { controller, calls } = setup(scripted());
    await controller.open("e1");
    controller.update(rename(controller.draft as Draft, "l1", "A"));
    await controller.save();
    const save = calls.find((c) => c.type.endsWith("config/save"));
    expect(save?.base_revision).toBe("rev1");
    expect(save?.changes?.items).toEqual([{ op: "update", id: "l1", set: { name: "A" }, unset: [] }]);
  });

  it("refetches after a save and tolerates not_found", async () => {
    const fresh = siteConfig({ revision: "rev2" });
    let gets = 0;
    const { controller, storage } = setup(
      scripted({
        get: () => {
          gets++;
          if (gets === 1) return siteConfig();
          return gets <= 4 ? reject("not_found") : fresh;
        },
      })
    );
    await controller.open("e1");
    controller.update(rename(controller.draft as Draft, "l1", "A"));
    expect(storage.getItem(KEY)).not.toBeNull();
    await controller.save();
    expect(storage.getItem(KEY)).toBeNull();
    expect(controller.draft).toBeUndefined();
    await vi.advanceTimersByTimeAsync(3000);
    expect(controller.config?.revision).toBe("rev2");
    expect(controller.notice).toBe("none");
    expect(controller.draft).toBeDefined();
    expect(controller.dirty).toBe(false);
  });

  it("shows the site-not-back notice after 10 s, with the entry state, and clears it once loaded", async () => {
    let back = false;
    let gets = 0;
    const { controller, count } = setup(
      scripted({ get: () => (++gets === 1 || back ? siteConfig({ revision: "rev2" }) : reject("not_found")) })
    );
    await controller.open("e1");
    controller.update(rename(controller.draft as Draft, "l1", "A"));
    await controller.save();
    await vi.advanceTimersByTimeAsync(11_000);
    expect(controller.notice).toBe("not_back");
    expect(controller.entryState).toBe("setup_error");
    const before = count("config/get");
    await vi.advanceTimersByTimeAsync(5000);
    expect(count("config/get")).toBe(before + 1);
    back = true;
    await vi.advanceTimersByTimeAsync(5000);
    expect(controller.notice).toBe("none");
    expect(controller.config?.revision).toBe("rev2");
  });

  it("puts the errors of a refused save in place and writes nothing", async () => {
    const errors: SiteErrors = { l1: { name: "name_taken" } };
    const { controller, storage } = setup(scripted({ save: () => ({ saved: false, errors }) }));
    await controller.open("e1");
    controller.update(rename(controller.draft as Draft, "l1", "A"));
    await controller.save();
    expect(controller.errors).toEqual(errors);
    expect(controller.draft).toBeDefined();
    expect(storage.getItem(KEY)).not.toBeNull();
    expect(controller.canSave).toBe(false);
  });

  it("handles a conflict: names, no Save until reload, then a fresh config", async () => {
    let revision = "rev1";
    const { controller, count } = setup(
      scripted({
        get: () => siteConfig({ revision }),
        save: () => reject("conflict"),
      })
    );
    await controller.open("e1");
    controller.update(rename(controller.draft as Draft, "l1", "Water heater"));
    await vi.advanceTimersByTimeAsync(500);
    await controller.save();
    expect(controller.notice).toBe("conflict");
    expect(controller.conflictNames).toEqual(["Water heater"]);
    expect(controller.canSave).toBe(false);
    controller.keepEditing();
    expect(controller.notice).toBe("none");
    expect(controller.canSave).toBe(false);
    revision = "rev9";
    const gets = count("config/get");
    await controller.reload();
    expect(count("config/get")).toBe(gets + 1);
    expect(controller.config?.revision).toBe("rev9");
    expect(controller.dirty).toBe(false);
    expect(controller.notice).toBe("none");
  });

  it("keeps the draft after a failed save", async () => {
    const { controller } = setup(scripted({ save: () => reject("home_assistant_error") }));
    await controller.open("e1");
    controller.update(rename(controller.draft as Draft, "l1", "A"));
    await controller.save();
    expect(controller.notice).toBe("save_failed");
    expect(controller.dirty).toBe(true);
    expect(controller.saving).toBe(false);
  });

  it("keeps the working copy when save says the site is not loaded", async () => {
    const { controller } = setup(scripted({ save: () => reject("not_found") }));
    await controller.open("e1");
    controller.update(rename(controller.draft as Draft, "l1", "A"));
    await controller.save();
    expect(controller.notice).toBe("not_loaded");
    expect(controller.dirty).toBe(true);
  });
});

describe("restore", () => {
  const stored = (revision: string) => {
    const base = siteConfig({ revision });
    return JSON.stringify(JSON.parse(serialiseFor(base)));
  };
  function serialiseFor(config: SiteConfig): string {
    const draft = rename(startDraft(config), "l1", "Kept");
    return JSON.stringify({
      v: 2,
      base_revision: config.revision,
      working: draft.working,
      added: {},
      removed: [],
      removalSets: {},
      addedWith: {},
    });
  }

  it("offers the draft on the same revision and accepts it", async () => {
    const { controller, storage } = setup(scripted());
    storage.setItem(KEY, stored("rev1"));
    await controller.open("e1");
    expect(controller.notice).toBe("restore");
    expect(controller.dirty).toBe(false);
    const generation = controller.generation;
    controller.acceptRestore();
    expect(controller.draft?.working.loads["l1"]?.["name"]).toBe("Kept");
    expect(controller.notice).toBe("none");
    expect(controller.generation).toBeGreaterThan(generation);
    expect(controller.dirty).toBe(true);
  });

  it("declining forgets the draft", async () => {
    const { controller, storage } = setup(scripted());
    storage.setItem(KEY, stored("rev1"));
    await controller.open("e1");
    controller.declineRestore();
    expect(storage.getItem(KEY)).toBeNull();
    expect(controller.notice).toBe("none");
    expect(controller.draft?.working.loads["l1"]?.["name"]).toBe("Boiler");
  });

  it("shows a stale notice for another revision and removes the key", async () => {
    const { controller, storage } = setup(scripted());
    storage.setItem(KEY, stored("r0"));
    await controller.open("e1");
    expect(controller.notice).toBe("restore_stale");
    expect(storage.getItem(KEY)).toBeNull();
  });

  it("drops a corrupt value silently", async () => {
    const { controller, storage } = setup(scripted());
    storage.setItem(KEY, "{not json");
    await controller.open("e1");
    expect(controller.notice).toBe("none");
    expect(storage.getItem(KEY)).toBeNull();
  });
});

describe("outside changes", () => {
  it("refetches silently while clean", async () => {
    let revision = "rev1";
    const { controller, count } = setup(scripted({ get: () => siteConfig({ revision }) }));
    await controller.open("e1");
    const generation = controller.generation;
    controller.onOverviewRevision("rev1");
    await flush();
    expect(count("config/get")).toBe(1);
    revision = "rev2";
    controller.onOverviewRevision("rev2");
    await flush();
    expect(count("config/get")).toBe(2);
    expect(controller.config?.revision).toBe("rev2");
    expect(controller.generation).toBeGreaterThan(generation);
    expect(controller.notice).toBe("none");
  });

  it("shows a conflict early while dirty, without fetching", async () => {
    const { controller, count } = setup(scripted());
    await controller.open("e1");
    controller.update(rename(controller.draft as Draft, "l1", "A"));
    controller.onOverviewRevision("rev2");
    expect(controller.notice).toBe("conflict");
    expect(controller.conflictNames).toEqual(["A"]);
    expect(controller.canSave).toBe(false);
    expect(count("config/get")).toBe(1);
  });

  it("is ignored during a save and the refetch after it", async () => {
    let release: (value: unknown) => void = () => undefined;
    const { controller, count } = setup(scripted({ save: () => new Promise((resolve) => (release = resolve)) }));
    await controller.open("e1");
    controller.update(rename(controller.draft as Draft, "l1", "A"));
    const saving = controller.save();
    controller.onOverviewRevision("rev2");
    expect(controller.notice).toBe("none");
    release({ saved: true, revision: "rev2" });
    await saving;
    controller.onOverviewRevision("rev3");
    await flush();
    expect(controller.notice).toBe("none");
    expect(count("config/get")).toBeGreaterThanOrEqual(1);
  });
});

describe("generation and pending", () => {
  it("counts draft replacements that are not the admin's own edit and clears pending", async () => {
    const { controller } = setup(scripted());
    await controller.open("e1");
    const start = controller.generation;
    controller.update(rename(controller.draft as Draft, "l1", "A"));
    expect(controller.generation).toBe(start);
    controller.setPending("l1:rated_w", true);
    controller.discardAll();
    expect(controller.generation).toBe(start + 1);
    expect(controller.pending.size).toBe(0);
  });
});

describe("edits during a save", () => {
  it("ignores an edit while a save is pending and applies the result to the saved draft only", async () => {
    let release: (value: unknown) => void = () => undefined;
    const errors: SiteErrors = { l1: { name: "name_taken" } };
    const { controller, storage } = setup(scripted({ save: () => new Promise((resolve) => (release = resolve)) }));
    await controller.open("e1");
    const saved = rename(controller.draft as Draft, "l1", "A");
    controller.update(saved);
    const stored = storage.getItem(KEY);
    const saving = controller.save();
    expect(controller.busy).toBe(true);
    controller.update(rename(saved, "l1", "B"));
    expect(controller.draft).toBe(saved);
    expect(storage.getItem(KEY)).toBe(stored);
    release({ saved: false, errors });
    await saving;
    expect(controller.busy).toBe(false);
    expect(controller.draft).toBe(saved);
    expect(controller.errors).toEqual(errors);
  });

  it("is busy through the refetch and takes no edit until the site is back", async () => {
    let back = false;
    let gets = 0;
    const { controller } = setup(
      scripted({ get: () => (++gets === 1 || back ? siteConfig({ revision: "rev2" }) : reject("not_found")) })
    );
    await controller.open("e1");
    controller.update(rename(controller.draft as Draft, "l1", "A"));
    await controller.save();
    expect(controller.busy).toBe(true);
    controller.update(rename(startDraft(siteConfig()), "l1", "B"));
    expect(controller.draft).toBeUndefined();
    back = true;
    await vi.advanceTimersByTimeAsync(1000);
    expect(controller.busy).toBe(false);
    expect(controller.dirty).toBe(false);
  });

  it("refuses a second save while the first runs", async () => {
    let release: (value: unknown) => void = () => undefined;
    const { controller, count } = setup(scripted({ save: () => new Promise((resolve) => (release = resolve)) }));
    await controller.open("e1");
    controller.update(rename(controller.draft as Draft, "l1", "A"));
    const first = controller.save();
    await controller.save();
    controller.requestSave();
    expect(count("config/save")).toBe(1);
    release({ saved: false, errors: {} });
    await first;
  });
});

describe("a session that ends mid-flight", () => {
  it("open during a pending save frees the controller", async () => {
    let first = true;
    const { controller, count } = setup(
      scripted({
        save: () => {
          if (first) {
            first = false;
            return new Promise(() => undefined);
          }
          return { saved: false, errors: {} };
        },
      })
    );
    await controller.open("e1");
    controller.update(rename(controller.draft as Draft, "l1", "A"));
    void controller.save();
    expect(controller.canSave).toBe(false);
    await controller.open("e1");
    controller.update(rename(controller.draft as Draft, "l1", "A"));
    await vi.advanceTimersByTimeAsync(500);
    expect(controller.canSave).toBe(true);
    await controller.save();
    expect(count("config/save")).toBe(2);
  });

  it("close frees a save and a refetch", async () => {
    const { controller } = setup(scripted({ save: () => new Promise(() => undefined) }));
    await controller.open("e1");
    controller.update(rename(controller.draft as Draft, "l1", "A"));
    void controller.save();
    expect(controller.busy).toBe(true);
    controller.close();
    expect(controller.busy).toBe(false);
  });

  it("drops the answer of a validate that was in flight when reload ran", async () => {
    let release: (value: unknown) => void = () => undefined;
    const { controller } = setup(
      scripted({
        validate: (msg) =>
          msg.changes?.items.length
            ? new Promise((resolve) => (release = resolve))
            : { errors: {}, context: siteConfig().context },
      })
    );
    await controller.open("e1");
    controller.update(rename(controller.draft as Draft, "l1", "A"));
    await vi.advanceTimersByTimeAsync(500);
    await controller.reload();
    release({ errors: { l1: { name: "name_taken" } }, context: siteConfig().context });
    await flush();
    expect(controller.errors).toEqual({});
    expect(controller.validating).toBe(false);
  });
});

describe("load failures", () => {
  it("shows load_failed on the retry timer and keeps asking every 5 s", async () => {
    let gets = 0;
    const { controller, count } = setup(
      scripted({
        get: () => {
          gets++;
          if (gets === 1) return reject("not_found");
          if (gets <= 3) return reject("home_assistant_error");
          return siteConfig();
        },
      })
    );
    await controller.open("e1");
    expect(controller.notice).toBe("not_loaded");
    await vi.advanceTimersByTimeAsync(1000);
    expect(controller.notice).toBe("load_failed");
    await vi.advanceTimersByTimeAsync(4999);
    expect(count("config/get")).toBe(2);
    await vi.advanceTimersByTimeAsync(1);
    expect(count("config/get")).toBe(3);
    await vi.advanceTimersByTimeAsync(5000);
    expect(controller.config).toBeDefined();
    expect(controller.notice).toBe("none");
  });

  it("the first direct open rethrows an error other than not_found", async () => {
    const { controller } = setup(scripted({ get: () => reject("home_assistant_error") }));
    await expect(controller.open("e1")).rejects.toMatchObject({ code: "home_assistant_error" });
  });

  it("reload never throws: it shows load_failed and recovers", async () => {
    let fail = false;
    const { controller } = setup(scripted({ get: () => (fail ? reject("home_assistant_error") : siteConfig()) }));
    await controller.open("e1");
    fail = true;
    await expect(controller.reload()).resolves.toBeUndefined();
    expect(controller.notice).toBe("load_failed");
    expect(controller.draft).toBeUndefined();
    fail = false;
    await vi.advanceTimersByTimeAsync(5000);
    expect(controller.notice).toBe("none");
    expect(controller.draft).toBeDefined();
  });

  it("discardAll during a conflict reloads without an unhandled rejection", async () => {
    let fail = false;
    const { controller } = setup(scripted({ get: () => (fail ? reject("home_assistant_error") : siteConfig()) }));
    await controller.open("e1");
    controller.update(rename(controller.draft as Draft, "l1", "A"));
    controller.onOverviewRevision("rev2");
    fail = true;
    controller.discardAll();
    await flush();
    expect(controller.notice).toBe("load_failed");
  });
});

describe("notices and guards", () => {
  it("releases a latched conflict when every edit is undone", async () => {
    const { controller, count } = setup(scripted());
    await controller.open("e1");
    const original = controller.draft as Draft;
    controller.update(rename(original, "l1", "A"));
    controller.onOverviewRevision("rev2");
    expect(controller.canSave).toBe(false);
    const gets = count("config/get");
    controller.update(original);
    await flush();
    expect(count("config/get")).toBe(gets + 1);
    expect(controller.notice).toBe("none");
  });

  it("keeps a restore offer through a silent refetch of the same revision", async () => {
    const { controller, storage } = setup(scripted());
    const draft = rename(startDraft(siteConfig()), "l1", "Kept");
    storage.setItem(KEY, serialise(draft));
    await controller.open("e1");
    expect(controller.notice).toBe("restore");
    controller.onOverviewRevision("rev9");
    await flush();
    expect(controller.notice).toBe("restore");
    controller.acceptRestore();
    expect(controller.draft?.working.loads["l1"]?.["name"]).toBe("Kept");
  });

  it("keeps save_failed through a silent refetch of the same revision", async () => {
    const { controller } = setup(scripted({ save: () => reject("home_assistant_error") }));
    await controller.open("e1");
    controller.update(rename(controller.draft as Draft, "l1", "A"));
    await controller.save();
    controller.discardAll();
    expect(controller.notice).toBe("none");
    controller.update(rename(controller.draft as Draft, "l1", "A"));
    await controller.save();
    expect(controller.notice).toBe("save_failed");
    controller.update(controller.draft as Draft);
    controller.discardAll();
    controller.onOverviewRevision("rev9");
    await flush();
    expect(controller.notice).toBe("none");
  });

  it("a stale debounced validate with no changes sends nothing", async () => {
    const { controller, count } = setup(scripted());
    await controller.open("e1");
    const original = controller.draft as Draft;
    controller.update(rename(original, "l1", "A"));
    controller.draft = original;
    const before = count("config/validate");
    await vi.advanceTimersByTimeAsync(500);
    expect(count("config/validate")).toBe(before);
    expect(controller.validating).toBe(false);
  });

  it("save and requestSave do nothing unless Save is allowed", async () => {
    const { controller, count } = setup(
      scripted({
        validate: (msg) => ({
          errors: msg.changes?.items.length ? { l1: { name: "name_taken" } } : {},
          context: siteConfig().context,
        }),
      })
    );
    await controller.open("e1");
    controller.requestSave();
    await controller.save();
    controller.update(rename(controller.draft as Draft, "l1", "A"));
    await vi.advanceTimersByTimeAsync(500);
    controller.requestSave();
    await controller.save();
    expect(count("config/save")).toBe(0);
  });
});

describe("error limits", () => {
  const LIMITS: ErrorLimits = { l1: { rated_w: { min: 1, max: 100, unit: "W" } } };
  const ERRORS: SiteErrors = { l1: { rated_w: "out_of_range" } };
  const OTHER: ErrorLimits = { l1: { rated_w: { min: 5 } } };
  const ctxOf = () => siteConfig().context;
  const withLimits = (errors: SiteErrors, error_limits?: ErrorLimits) => ({ errors, error_limits, context: ctxOf() });

  it("load: the first validate answers the stored site's limits", async () => {
    const { controller } = setup(scripted({ validate: () => withLimits(ERRORS, LIMITS) }));
    await controller.open("e1");
    expect(controller.errors).toEqual(ERRORS);
    expect(controller.errorLimits).toEqual(LIMITS);
  });

  it("an answer without error_limits means none", async () => {
    const { controller } = setup(scripted({ validate: () => withLimits(ERRORS) }));
    await controller.open("e1");
    expect(controller.errorLimits).toEqual({});
  });

  it("validate: the next answer replaces the limits, and a clean one clears them", async () => {
    let n = 0;
    const { controller } = setup(
      scripted({
        validate: (msg) => {
          if ((msg.changes?.items.length ?? 0) === 0 && msg.changes?.options === undefined) return withLimits({});
          return n++ === 0 ? withLimits(ERRORS, LIMITS) : withLimits({});
        },
      })
    );
    await controller.open("e1");
    controller.update(rename(controller.draft as Draft, "l1", "A"));
    await vi.advanceTimersByTimeAsync(500);
    expect(controller.errorLimits).toEqual(LIMITS);
    controller.update(rename(controller.draft as Draft, "l1", "B"));
    await vi.advanceTimersByTimeAsync(500);
    expect(controller.errors).toEqual({});
    expect(controller.errorLimits).toEqual({});
  });

  async function openWithStoredLimits() {
    const made = setup(
      scripted({
        validate: (msg) =>
          (msg.changes?.items.length ?? 0) === 0 && msg.changes?.options === undefined
            ? withLimits(ERRORS, LIMITS)
            : withLimits({ l1: { rated_w: "out_of_range" } }, OTHER),
      })
    );
    await made.controller.open("e1");
    return made;
  }

  it("validate with no changes: base limits come back", async () => {
    const { controller } = await openWithStoredLimits();
    controller.update(rename(controller.draft as Draft, "l1", "A"));
    await vi.advanceTimersByTimeAsync(500);
    expect(controller.errorLimits).toEqual(OTHER);
    controller.discardAll();
    expect(controller.errorLimits).toEqual(LIMITS);
  });

  it("undo to clean restores the stored limits", async () => {
    const { controller } = await openWithStoredLimits();
    const clean = controller.draft as Draft;
    controller.update(rename(clean, "l1", "A"));
    await vi.advanceTimersByTimeAsync(500);
    expect(controller.errorLimits).toEqual(OTHER);
    controller.update(clean);
    expect(controller.errors).toEqual(ERRORS);
    expect(controller.errorLimits).toEqual(LIMITS);
  });

  it("a stale debounced validate with no changes restores the stored limits", async () => {
    const { controller } = await openWithStoredLimits();
    const clean = controller.draft as Draft;
    controller.update(rename(clean, "l1", "A"));
    await vi.advanceTimersByTimeAsync(500);
    expect(controller.errorLimits).toEqual(OTHER);
    controller.update(clean);
    await vi.advanceTimersByTimeAsync(500);
    expect(controller.errorLimits).toEqual(LIMITS);
  });

  it("save refused: the answer's limits are kept beside its errors", async () => {
    const { controller } = setup(scripted({ save: () => ({ saved: false, errors: ERRORS, error_limits: LIMITS }) }));
    await controller.open("e1");
    controller.update(rename(controller.draft as Draft, "l1", "A"));
    await controller.save();
    expect(controller.errors).toEqual(ERRORS);
    expect(controller.errorLimits).toEqual(LIMITS);
  });

  it("save refused without error_limits leaves none", async () => {
    const { controller } = setup(scripted({ save: () => ({ saved: false, errors: ERRORS }) }));
    await controller.open("e1");
    controller.update(rename(controller.draft as Draft, "l1", "A"));
    await vi.advanceTimersByTimeAsync(500);
    await controller.save();
    expect(controller.errors).toEqual(ERRORS);
    expect(controller.errorLimits).toEqual({});
  });

  it("reset: another site drops the previous site's limits at once", async () => {
    let entry = "e1";
    const { controller } = setup(
      scripted({
        validate: (msg) => {
          entry = msg.entry_id ?? entry;
          return entry === "e1" ? withLimits(ERRORS, LIMITS) : withLimits({});
        },
      })
    );
    await controller.open("e1");
    expect(controller.errorLimits).toEqual(LIMITS);
    await controller.open("e2");
    expect(controller.errors).toEqual({});
    expect(controller.errorLimits).toEqual({});
  });
});
