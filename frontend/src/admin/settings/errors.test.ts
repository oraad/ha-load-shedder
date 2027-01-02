import { describe, expect, it } from "vitest";
import ar from "../../i18n/ar.json";
import en from "../../i18n/en.json";
import fr from "../../i18n/fr.json";
import { createTranslator } from "../../i18n";
import { formatNumber } from "../controls/number-format";
import defaults from "./defaults.json";
import { errorKeysOf, errorText, placeErrors } from "./errors";

describe("error texts", () => {
  const bundles: Record<string, Record<string, string>> = { en, ar, fr };
  it.each(["en", "ar", "fr"])("every server code has a text in %s", (lang) => {
    for (const code of defaults.error_codes) {
      const text = bundles[lang]?.[`admin.error.${code}`];
      expect(text, `${lang}:${code}`).toBeTruthy();
      expect(text, `${lang}:${code}`).not.toContain("{");
    }
  });

  it("falls back to the unknown text with the code", () => {
    const { t } = createTranslator("en");
    expect(errorText(t, "name_required")).toBe("Enter a name.");
    expect(errorText(t, "brand_new_code")).toBe("Problem: brand_new_code");
  });
});

describe("errorKeysOf", () => {
  it("defaults to the key and its first part", () => {
    expect(errorKeysOf({ key: "house_load.mode" })).toEqual(["house_load.mode", "house_load"]);
    expect(errorKeysOf({ key: "name" })).toEqual(["name", "name"]);
    expect(errorKeysOf({ key: "a", errorKeys: ["b"] })).toEqual(["b"]);
  });
});

describe("placeErrors", () => {
  const errors = { name: "name_required", base: "x", house_load: "house_load_entity_required", foo: "y" };

  it("puts errors under their fields, the rest on top", () => {
    const placed = placeErrors(errors, [
      { errorKeys: ["name"], visible: true },
      { errorKeys: ["house_load"], visible: true },
    ]);
    expect(placed.byField.get(0)).toEqual({ key: "name", code: "name_required" });
    expect(placed.byField.get(1)).toEqual({ key: "house_load", code: "house_load_entity_required" });
    expect(placed.top).toEqual([
      { key: "base", code: "x" },
      { key: "foo", code: "y" },
    ]);
  });

  it("sends an error of a hidden field to the top", () => {
    const placed = placeErrors(errors, [
      { errorKeys: ["name"], visible: false },
      { errorKeys: ["house_load"], visible: true },
    ]);
    expect(placed.byField.has(0)).toBe(false);
    expect(placed.top.map((e) => e.code)).toEqual(["name_required", "x", "y"]);
  });

  it("keeps a second error for a field on top", () => {
    const placed = placeErrors({ a: "one", b: "two" }, [{ errorKeys: ["a", "b"], visible: true }]);
    expect(placed.byField.get(0)).toEqual({ key: "a", code: "one" });
    expect(placed.top).toEqual([{ key: "b", code: "two" }]);
  });
});

describe("errorText with limits", () => {
  const en_ = createTranslator("en").t;
  const ar_ = createTranslator("ar").t;

  it("names both limits and the server unit", () => {
    expect(errorText(en_, "out_of_range", { min: 0.1, max: 10000, unit: "A" }, { lang: "en" })).toBe(
      "Enter a value from 0.1 to 10000\u00a0A."
    );
  });

  it("shows the limits in the box's scale and unit", () => {
    expect(
      errorText(en_, "out_of_range", { min: 1, max: 10000000, unit: "W" }, { scale: 1000, unit: "kW", lang: "en" })
    ).toBe("Enter a value from 0.001 to 10000\u00a0kW.");
  });

  it("names only a minimum, and leaves the unit out when there is none", () => {
    expect(errorText(en_, "out_of_range", { min: 1 }, { lang: "en" })).toBe("Enter a value of at least 1.");
    expect(errorText(en_, "out_of_range", { min: 1, max: 20 }, { lang: "en" })).toBe("Enter a value from 1 to 20.");
  });

  it("falls back without a limit, and ignores a limit for another code", () => {
    expect(errorText(en_, "out_of_range")).toBe("Outside the allowed range.");
    expect(errorText(en_, "out_of_range", undefined, { lang: "en" })).toBe("Outside the allowed range.");
    expect(errorText(en_, "name_required", { min: 1 }, { lang: "en" })).toBe("Enter a name.");
  });

  it("formats the numbers in the user's language", () => {
    const text = errorText(ar_, "out_of_range", { min: 0, max: 100, unit: "%" }, { lang: "ar" });
    expect(text).toContain(formatNumber(0, "ar"));
    expect(text).toContain(formatNumber(100, "ar"));
    expect(text).toContain("%");
    expect(text).not.toContain("{");
  });
});
