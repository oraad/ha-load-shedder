import { describe, expect, it } from "vitest";
import { createTranslator } from "../i18n";
import { formatEta, overrideLabel, pauseLabel } from "./format";

const en = createTranslator("en").lang;
const now = new Date("2026-12-19T12:00:00Z");
const at = (seconds: number): string => new Date(now.getTime() + seconds * 1000).toISOString();

describe("formatEta", () => {
  it("formats minutes", () => {
    expect(formatEta(at(12 * 60), now, en)).toBe("in 12 min");
  });
  it("rounds 60 seconds to one minute", () => {
    expect(formatEta(at(60), now, en)).toBe("in 1 min");
  });
  it("rounds a part minute up so the label never reads 0", () => {
    expect(formatEta(at(20), now, en)).toBe("in 1 min");
  });
  it("formats hours and minutes", () => {
    expect(formatEta(at(125 * 60), now, en)).toBe("in 2 hr 5 min");
  });
  it("formats whole hours", () => {
    expect(formatEta(at(120 * 60), now, en)).toBe("in 2 hr");
  });
  it("localises to French", () => {
    // Intl puts narrow no-break spaces between number and unit; compare with plain spaces.
    expect(formatEta(at(125 * 60), now, createTranslator("fr").lang).replace(/\s/g, " ")).toBe("dans 2 h 5 min");
  });
  it("localises to Arabic", () => {
    const text = formatEta(at(12 * 60), now, createTranslator("ar").lang);
    expect(text.startsWith("خلال")).toBe(true);
    expect(text).toContain("دقيقة");
  });
  it("returns empty for the past, now, undefined and garbage", () => {
    expect(formatEta(at(-30), now, en)).toBe("");
    expect(formatEta(at(0), now, en)).toBe("");
    expect(formatEta(undefined, now, en)).toBe("");
    expect(formatEta("nonsense", now, en)).toBe("");
  });
  it("does not throw on an invalid language tag", () => {
    expect(formatEta(at(600), now, "not a tag")).toBe("in 10 min");
  });
});

describe("overrideLabel and pauseLabel", () => {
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
  it("labels pause options", () => {
    expect(pauseLabel("pause_60", t)).toBe("Pause 1 h");
    expect(pauseLabel("pause_15", t)).toBe("Pause 15 min");
    expect(pauseLabel("automatic", t)).toBe("Resume");
    expect(pauseLabel("other", t)).toBe("other");
  });
  it("is localised", () => {
    const ar = createTranslator("ar").t;
    expect(overrideLabel("keep_off", ar)).not.toBe("Keep off");
    expect(overrideLabel("keep_on_60", ar)).toContain("1");
  });
});
