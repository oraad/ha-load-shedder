import { describe, expect, it } from "vitest";
import { formatNumber, formatTime, parseNumber, parseTime } from "./number-format";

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

describe("parseTime", () => {
  it.each([
    ["٢٢:٠٥", "ar", "22:05:00"],
    ["7:5", "en", "07:05:00"],
    ["22:00:30", "en", "22:00:30"],
    ["24:00", "en", "invalid"],
    ["25:00", "en", "invalid"],
    ["10:60", "en", "invalid"],
    ["1000", "en", "invalid"],
    ["ab", "en", "invalid"],
    ["", "en", null],
    ["  ", "fr", null],
  ] as const)("%s (%s) -> %s", (text, lang, expected) => {
    expect(parseTime(text, lang)).toBe(expected);
  });
});

describe("formatTime", () => {
  it("drops the seconds and keeps 24 h", () => expect(formatTime("22:00:00", "en")).toBe("22:00"));
  it("uses Arabic digits for ar", () => expect(formatTime("22:05:00", "ar")).toBe("٢٢:٠٥"));
  it("returns blank for a non-time", () => expect(formatTime(null, "en")).toBe(""));
  it("round-trips", () => expect(parseTime(formatTime("07:30:00", "ar"), "ar")).toBe("07:30:00"));
});
