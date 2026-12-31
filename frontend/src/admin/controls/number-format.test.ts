import { describe, expect, it } from "vitest";
import { formatNumber, parseNumber } from "./number-format";

describe("parseNumber", () => {
  it.each([
    ["2.5", "en", 2.5],
    ["2,5", "fr", 2.5],
    ["١٢٣٫٥", "ar", 123.5],
    ["۱۲", "ar", 12],
    ["1 000", "fr", 1000],
    ["1 000", "fr", 1000],
    ["1,000", "en", 1000],
    ["-5", "en", -5],
    ["", "en", null],
    ["  ", "en", null],
    ["12a", "en", "invalid"],
    ["-", "en", "invalid"],
    ["1.2.3", "en", "invalid"],
    ["2,5", "en", "invalid"],
    ["1,5", "en", "invalid"],
    ["1,000.5", "en", 1000.5],
    ["1.000", "fr", 1],
  ] as const)("%s (%s) -> %s", (text, lang, expected) => {
    expect(parseNumber(text, lang)).toBe(expected);
  });
});

describe("formatNumber", () => {
  it("uses Arabic digits for ar", () => expect(formatNumber(123.5, "ar")).toContain("١٢٣"));
  it("uses a decimal comma for fr", () => expect(formatNumber(0.25, "fr")).toBe("0,25"));
  it("round-trips through parseNumber, negatives included", () => {
    for (const lang of ["en", "ar", "fr"] as const)
      for (const x of [-5.5, 0, 1234.25]) expect(parseNumber(formatNumber(x, lang), lang)).toBe(x);
  });
});
