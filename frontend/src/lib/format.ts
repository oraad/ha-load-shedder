/** Formatting of times and option ids for the household UI. */

import type { Translate } from "../i18n";

/** Latin digits everywhere, so the ETA, the option labels and the clock times never mix digit systems. */
const LATIN = { numberingSystem: "latn" } as const;

function relativeFormat(lang: string): Intl.RelativeTimeFormat {
  const options: Intl.RelativeTimeFormatOptions = { numeric: "always", style: "short", ...LATIN };
  try {
    return new Intl.RelativeTimeFormat(lang, options);
  } catch {
    return new Intl.RelativeTimeFormat("en", options);
  }
}

/** The words that open a relative time in this language ("in ", "dans "), read from Intl so no table is kept. */
function relativePrefix(rtf: Intl.RelativeTimeFormat): string {
  const parts = rtf.formatToParts(1234567, "minute");
  const first = parts.findIndex((p) => p.type === "integer");
  return parts
    .slice(0, Math.max(first, 0))
    .map((p) => p.value)
    .join("");
}

/** A length of time in the bundle's units ("1 h", "45 min"). */
export function duration(minutes: number, t: Translate): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return t("duration.min", { n: rest });
  if (rest === 0) return t("duration.hour", { n: hours });
  return t("duration.hour_min", { h: hours, m: rest });
}

/** Time until `iso` as a bare duration ("12 min"); empty for past, now or invalid input. */
export function timeUntil(iso: string | undefined, now: Date, t: Translate): string {
  if (iso === undefined) return "";
  const seconds = (Date.parse(iso) - now.getTime()) / 1000;
  return seconds > 0 ? duration(Math.ceil(seconds / 60), t) : "";
}

/**
 * Time until `iso` as a relative phrase ("in 12 min", "in 2 h 5 min"); empty for past, now or invalid input.
 * The units are the bundle's own, as in the option labels; Intl only supplies the opening words.
 */
export function formatEta(iso: string | undefined, now: Date, lang: string, t: Translate): string {
  if (iso === undefined) return "";
  const target = Date.parse(iso);
  if (Number.isNaN(target)) return "";
  const seconds = (target - now.getTime()) / 1000;
  if (!(seconds > 0)) return "";
  return `${relativePrefix(relativeFormat(lang))}${duration(Math.ceil(seconds / 60), t)}`;
}

/** The clock time of `iso` in this language with Latin digits; empty for an invalid time. */
export function timeOfDay(iso: string, lang: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const options: Intl.DateTimeFormatOptions = { timeStyle: "short", ...LATIN };
  try {
    return new Intl.DateTimeFormat(lang, options).format(date);
  } catch {
    return new Intl.DateTimeFormat("en", options).format(date);
  }
}

/**
 * The time of `iso` as a clock time when it falls on the local day of `now`, else with weekday and date before it
 * (and the year when it is not this year); empty for an invalid time.
 */
export function dateTimeOf(iso: string, now: Date, lang: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  if (date.toDateString() === now.toDateString()) return timeOfDay(iso, lang);
  const options: Intl.DateTimeFormatOptions = {
    weekday: "short",
    day: "numeric",
    month: "short",
    ...(date.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }),
    hour: "numeric",
    minute: "2-digit",
    ...LATIN,
  };
  try {
    return new Intl.DateTimeFormat(lang, options).format(date);
  } catch {
    return new Intl.DateTimeFormat("en", options).format(date);
  }
}

/**
 * The date of `iso` as a day heading in this language ("Thursday, 17 December", with the year when it is not this
 * year); empty for an invalid time.
 */
export function dateOf(iso: string, now: Date, lang: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const options: Intl.DateTimeFormatOptions = {
    weekday: "long",
    day: "numeric",
    month: "long",
    ...(date.getFullYear() === now.getFullYear() ? {} : { year: "numeric" }),
    ...LATIN,
  };
  try {
    return new Intl.DateTimeFormat(lang, options).format(date);
  } catch {
    return new Intl.DateTimeFormat("en", options).format(date);
  }
}

/** The minutes of an option id such as `keep_on_60`; undefined when the id has another prefix or no positive number. */
export function minutesAfter(option: string, prefix: string): number | undefined {
  if (!option.startsWith(prefix)) return undefined;
  const digits = option.slice(prefix.length);
  const minutes = /^\d+$/.test(digits) ? Number(digits) : NaN;
  return minutes > 0 ? minutes : undefined;
}

/** Label of an override select option (`keep_on_60` → "Keep on 1 h"); an unknown option comes back unchanged. */
export function overrideLabel(option: string, t: Translate): string {
  if (option === "automatic") return t("override.automatic");
  if (option === "keep_off") return t("override.keep_off");
  const minutes = minutesAfter(option, "keep_on_");
  return minutes === undefined ? option : t("override.keep_on", { duration: duration(minutes, t) });
}
