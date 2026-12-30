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
  ] as const)("%s (%s) -> %s", (text, lang, expected) => {
    expect(parseNumber(text, lang)).toBe(expected);
  });
});

describe("formatNumber", () => {
  it("uses Arabic digits for ar", () => expect(formatNumber(123.5, "ar")).toContain("١٢٣"));
  it("uses a decimal comma for fr", () => expect(formatNumber(0.25, "fr")).toBe("0,25"));
  it("round-trips through parseNumber", () => {
    for (const lang of ["en", "ar", "fr"] as const) expect(parseNumber(formatNumber(1234.5, lang), lang)).toBe(1234.5);
  });
});
