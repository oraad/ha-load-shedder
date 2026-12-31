import { describe, expect, it } from "vitest";
import ar from "../../i18n/ar.json";
import en from "../../i18n/en.json";
import fr from "../../i18n/fr.json";
import { createTranslator } from "../../i18n";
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
    expect(placed.byField.get(0)).toBe("name_required");
    expect(placed.byField.get(1)).toBe("house_load_entity_required");
    expect(placed.top).toEqual(["x", "y"]);
  });

  it("sends an error of a hidden field to the top", () => {
    const placed = placeErrors(errors, [
      { errorKeys: ["name"], visible: false },
      { errorKeys: ["house_load"], visible: true },
    ]);
    expect(placed.byField.has(0)).toBe(false);
    expect(placed.top).toEqual(["name_required", "x", "y"]);
  });

  it("keeps a second error for a field on top", () => {
    const placed = placeErrors({ a: "one", b: "two" }, [{ errorKeys: ["a", "b"], visible: true }]);
    expect(placed.byField.get(0)).toBe("one");
    expect(placed.top).toEqual(["two"]);
  });
});
