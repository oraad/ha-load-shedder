import { describe, expect, it } from "vitest";
import ar from "./ar.json";
import en from "./en.json";
import fr from "./fr.json";
import { buildTranslator, createTranslator } from "./index";

const placeholders = (text: string): string[] => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1] ?? "").sort();

describe("bundles", () => {
  const bundles: Record<string, Record<string, string>> = { ar, fr };
  it.each(Object.keys(bundles))("%s has exactly the English keys", (lang) => {
    expect(Object.keys(bundles[lang] ?? {}).sort()).toEqual(Object.keys(en).sort());
  });
  it.each(["en", "ar", "fr"])("%s has no empty value", (lang) => {
    const bundle: Record<string, string> = { en, ar, fr }[lang] ?? {};
    for (const [key, value] of Object.entries(bundle)) {
      expect(value.trim(), `${lang}:${key}`).not.toBe("");
    }
  });
  it.each(Object.keys(bundles))("%s keeps the placeholders of every key", (lang) => {
    for (const [key, value] of Object.entries(en)) {
      expect(placeholders(bundles[lang]?.[key] ?? ""), `${lang}:${key}`).toEqual(placeholders(value));
    }
  });
  it("has every key the later tasks need", () => {
    for (const key of [
      "supply.title",
      "supply.runtime",
      "supply.monitor_only",
      "state.on",
      "state.shed",
      "state.restoring",
      "state.override",
      "state.locked_out",
      "state.unmanaged",
      "state.undetermined",
      "state.unavailable",
      "override.automatic",
      "override.keep_on",
      "override.keep_off",
      "shedding.title",
      "shedding.off_for",
      "tiers.title",
      "card.show_tiers",
      "admin.trace.action.tier_off",
      "admin.trace.action.tier_on",
      "admin.trace.action.floor_reset",
      "tiers.state.overload_only",
      "generator.start",
      "generator.stop",
      "load.back",
      "load.override_unavailable",
      "load.cancel",
      "load.state_kept_on",
      "load.cancel_named",
      "load.kept_on_until",
      "banner.connection_lost",
      "banner.reload_needed",
      "banner.reload",
      "common.not_set_up",
      "load.state_kept_off",
      "panel.title_site",
    ]) {
      expect(en, key).toHaveProperty([key]);
    }
  });
  it("has the admin panel strings in every language", () => {
    for (const key of [
      "admin.site",
      "admin.check.supply",
      "admin.check.tier",
      "admin.check.guard",
      "admin.check.restore",
      "admin.check.lockout",
      "admin.check.override",
      "admin.check.release",
      "admin.check.monitor_only",
      "admin.result.ok",
      "admin.result.blocks",
      "admin.result.info",
      "admin.action.release_all",
      "admin.action.cancel_release",
      "admin.action.monitor_only_on",
      "admin.action.monitor_only_off",
      "admin.action.clear_lockout",
      "admin.action.clear_failed_start",
      "admin.menu.export",
      "admin.nav.overview",
      "admin.nav.activity",
      "admin.menu.more",
      "admin.action.confirm",
      "admin.action.cancel",
      "admin.banner.removed",
      "admin.banner.render_error",
      "admin.banner.site_not_loaded",
      "admin.trace.filter.all",
      "admin.trace.filter.applied",
      "admin.trace.filter.would",
      "admin.trace.filter.refused",
      "admin.trace.filter.failed",
    ]) {
      for (const bundle of [en, ar, fr]) expect(bundle, key).toHaveProperty([key]);
    }
    expect(ar["admin.action.release_all"]).toContain("رفع الفصل");
    expect(fr["admin.action.release_all"]).toContain("Rétablir");
  });
  it.each(["battery", "off", "undetermined", "ambiguous", "unknown"])("has dropped the dead supply.%s key", (word) => {
    for (const bundle of [en, ar, fr]) expect(bundle).not.toHaveProperty([`supply.${word}`]);
  });
  it("names all eight load states and all generator states", () => {
    for (const s of ["on", "shed", "restoring", "override", "locked_out", "unmanaged", "undetermined", "unavailable"]) {
      expect(en).toHaveProperty([`state.${s}`]);
    }
    for (const s of ["idle", "start_requested", "starting", "running", "cooldown", "failed", "unavailable"]) {
      expect(en).toHaveProperty([`generator.state.${s}`]);
    }
  });
  it("uses the glossary terms", () => {
    expect(en["supply.monitor_only"]).toContain("Monitor only");
    expect(ar["state.restoring"]).toContain("إعادة الوصل");
    expect(ar["state.restoring"]).not.toContain("إعادة التشغيل");
    expect(ar["supply.monitor_only"]).toContain("المراقبة فقط");
    expect(fr["supply.monitor_only"]).toContain("Observation seule");
  });
});

describe("createTranslator", () => {
  it("translates and fills placeholders", () => {
    const { t } = createTranslator("en");
    expect(t("supply.runtime", { hours: "5 h" })).toBe("about 5 h left");
    expect(t("override.keep_off")).toBe("Keep off");
  });
  it("uses the language and its region base", () => {
    expect(createTranslator("fr").t("state.shed")).toBe(fr["state.shed"]);
    expect(createTranslator("fr-CA").t("state.shed")).toBe(fr["state.shed"]);
    expect(createTranslator("AR").t("state.shed")).toBe(ar["state.shed"]);
  });
  it("falls back to English for an unknown language", () => {
    const { t, dir } = createTranslator("de");
    expect(t("state.shed")).toBe(en["state.shed"]);
    expect(dir).toBe("ltr");
  });
  it("falls back to English per key, then to the key itself", () => {
    const { t } = buildTranslator("fr", { en: { a: "English a", b: "English b" }, fr: { a: "Français a" } });
    expect(t("a")).toBe("Français a");
    expect(t("b")).toBe("English b");
    expect(t("c")).toBe("c");
  });
  it("returns the resolved language", () => {
    expect(createTranslator("fr-CA").lang).toBe("fr");
    expect(createTranslator("AR").lang).toBe("ar");
    expect(createTranslator("en-GB").lang).toBe("en");
    expect(createTranslator("de").lang).toBe("en");
    expect(createTranslator("").lang).toBe("en");
  });
  it("words the French runtime naturally", () => {
    expect(createTranslator("fr").t("supply.runtime", { hours: "5 h" })).toBe("il reste environ 5 h");
  });
  it("is rtl for Arabic only", () => {
    expect(createTranslator("ar").dir).toBe("rtl");
    expect(createTranslator("ar-LB").dir).toBe("rtl");
    expect(createTranslator("fr").dir).toBe("ltr");
    expect(createTranslator("en").dir).toBe("ltr");
    expect(createTranslator("").dir).toBe("ltr");
  });
  it("leaves unknown placeholders and ignores extra params", () => {
    const { t } = createTranslator("en");
    expect(t("supply.runtime", { other: 1 })).toBe("about {hours} left");
  });
});
