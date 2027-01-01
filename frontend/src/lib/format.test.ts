import { describe, expect, it } from "vitest";
import { createTranslator } from "../i18n";
import { dateOf, formatEta, timeUntil, overrideLabel, timeOfDay } from "./format";

const en = createTranslator("en").lang;
const now = new Date("2026-12-19T12:00:00Z");
const at = (seconds: number): string => new Date(now.getTime() + seconds * 1000).toISOString();

describe("formatEta", () => {
  const eta = (iso: string | undefined, lang: "en" | "fr" | "ar" = "en"): string => {
    const tr = createTranslator(lang);
    return formatEta(iso, now, tr.lang, tr.t);
  };
  it("formats minutes", () => {
    expect(eta(at(12 * 60))).toBe("in 12 min");
  });
  it("rounds 60 seconds to one minute", () => {
    expect(eta(at(60))).toBe("in 1 min");
  });
  it("rounds a part minute up so the label never reads 0", () => {
    expect(eta(at(20))).toBe("in 1 min");
  });
  it("formats hours and minutes with the bundle's unit spelling", () => {
    expect(eta(at(125 * 60))).toBe("in 2 h 5 min");
  });
  it("formats whole hours", () => {
    expect(eta(at(120 * 60))).toBe("in 2 h");
  });
  it("uses the same units as the option labels in every language", () => {
    for (const lang of ["en", "fr", "ar"] as const) {
      const tr = createTranslator(lang);
      for (const [minutes, option] of [
        [12, "keep_on_12"],
        [120, "keep_on_120"],
        [125, "keep_on_125"],
      ] as const) {
        const unit = overrideLabel(option, tr.t);
        const text = eta(at(minutes * 60), lang);
        const spelled = tr.t("override.keep_on", { duration: "" }).trim();
        const duration = unit.replace(spelled, "").trim();
        expect(text.replace(/\s/g, " "), `${lang} ${minutes}`).toContain(duration.replace(/\s/g, " "));
      }
    }
  });
  it("localises to French", () => {
    // Intl puts narrow no-break spaces between words; compare with plain spaces.
    expect(eta(at(125 * 60), "fr").replace(/\s/g, " ")).toBe("dans 2 h 5 min");
  });
  it("localises to Arabic", () => {
    const text = eta(at(12 * 60), "ar");
    expect(text.startsWith("خلال")).toBe(true);
    expect(text).toContain("12");
  });
  it("uses Latin digits only, in every language", () => {
    for (const lang of ["en", "fr", "ar"] as const) {
      expect(eta(at(125 * 60), lang), lang).not.toMatch(/[\u0660-\u0669\u06F0-\u06F9]/);
      expect(eta(at(125 * 60), lang), lang).toMatch(/2.*5/);
    }
  });
  it("returns empty for the past, now, undefined and garbage", () => {
    expect(eta(at(-30))).toBe("");
    expect(eta(at(0))).toBe("");
    expect(eta(undefined)).toBe("");
    expect(eta("nonsense")).toBe("");
  });
  it("does not throw on an invalid language tag", () => {
    expect(formatEta(at(600), now, "not a tag", createTranslator("en").t)).toBe("in 10 min");
  });
});

describe("timeOfDay", () => {
  it("uses Latin digits in Arabic and tolerates an invalid tag", () => {
    expect(timeOfDay("2026-12-19T10:30:00Z", "ar")).not.toMatch(/[\u0660-\u0669]/);
    expect(timeOfDay("2026-12-19T10:30:00Z", "ar")).toMatch(/\d/);
    expect(timeOfDay("2026-12-19T10:30:00Z", "not a tag")).toMatch(/\d/);
  });
  it("is empty for an invalid time", () => {
    expect(timeOfDay("nonsense", "en")).toBe("");
  });
});

describe("overrideLabel", () => {
  const { t } = createTranslator("en");
  it("labels keep_on durations", () => {
    expect(overrideLabel("keep_on_60", t)).toBe("Keep on 1 h");
    expect(overrideLabel("keep_on_120", t)).toBe("Keep on 2 h");
    expect(overrideLabel("keep_on_30", t)).toBe("Keep on 30 min");
    expect(overrideLabel("keep_on_90", t)).toBe("Keep on 1 h 30 min");
  });
  it("labels keep_off and automatic", () => {
    expect(overrideLabel("keep_off", t)).toBe("Keep off");
    expect(overrideLabel("automatic", t)).toBe("Automatic");
  });
  it("returns an unknown option unchanged", () => {
    expect(overrideLabel("keep_on_x", t)).toBe("keep_on_x");
    expect(overrideLabel("surprise", t)).toBe("surprise");
  });
  it("is localised", () => {
    const ar = createTranslator("ar").t;
    expect(overrideLabel("keep_off", ar)).not.toBe("Keep off");
    expect(overrideLabel("keep_on_60", ar)).toContain("1");
  });
});

describe("timeUntil", () => {
  const { t } = createTranslator("en");
  const now = new Date("2026-12-19T12:00:00Z");
  it("is the bare duration, rounded up", () => {
    expect(timeUntil("2026-12-19T12:12:00Z", now, t)).toBe("12 min");
    expect(timeUntil("2026-12-19T12:00:10Z", now, t)).toBe("1 min");
    expect(timeUntil("2026-12-19T14:05:00Z", now, t)).toBe("2 h 5 min");
  });
  it("is empty for undefined, past or invalid input", () => {
    expect(timeUntil(undefined, now, t)).toBe("");
    expect(timeUntil("2026-12-19T11:00:00Z", now, t)).toBe("");
    expect(timeUntil("nope", now, t)).toBe("");
  });
});

describe("dateOf", () => {
  const noon = new Date(2026, 11, 17, 12, 0);
  it("names the weekday and day, and the year only when it is not this year", () => {
    const text = dateOf(noon.toISOString(), new Date(2026, 11, 20), "en");
    expect(text).toContain("Thursday");
    expect(text).toContain("17");
    expect(text).not.toContain("2026");
    expect(dateOf(noon.toISOString(), new Date(2027, 0, 1), "en")).toContain("2026");
  });
  it("uses Latin digits in Arabic and is empty for an invalid time", () => {
    expect(dateOf(noon.toISOString(), new Date(2026, 11, 20), "ar")).toMatch(/17/);
    expect(dateOf("nope", new Date(), "en")).toBe("");
  });
});
