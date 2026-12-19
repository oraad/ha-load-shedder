/** Formatting of times and option ids for the household UI. */

import type { Translate } from "../i18n";

function relativeFormat(lang: string): Intl.RelativeTimeFormat {
  try {
    return new Intl.RelativeTimeFormat(lang, { numeric: "always", style: "short" });
  } catch {
    return new Intl.RelativeTimeFormat("en", { numeric: "always", style: "short" });
  }
}

function unitFormat(lang: string, unit: "hour" | "minute", n: number): string {
  const options: Intl.NumberFormatOptions = { style: "unit", unit, unitDisplay: "short" };
  try {
    return new Intl.NumberFormat(lang, options).format(n);
  } catch {
    return new Intl.NumberFormat("en", options).format(n);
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

/** Time until `iso` as a relative phrase ("in 12 min", "in 2 hr 5 min"); empty for past, now or invalid input. */
export function formatEta(iso: string | undefined, now: Date, lang: string): string {
  if (iso === undefined) return "";
  const target = Date.parse(iso);
  if (Number.isNaN(target)) return "";
  const seconds = (target - now.getTime()) / 1000;
  if (!(seconds > 0)) return "";
  const minutes = Math.ceil(seconds / 60);
  const rtf = relativeFormat(lang);
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  const tidy = (s: string): string => s.replace(/\.$/, "");
  if (hours === 0) return tidy(rtf.format(minutes, "minute"));
  if (rest === 0) return tidy(rtf.format(hours, "hour"));
  return `${relativePrefix(rtf)}${unitFormat(lang, "hour", hours)} ${unitFormat(lang, "minute", rest)}`;
}

function duration(minutes: number, t: Translate): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return t("duration.min", { n: rest });
  if (rest === 0) return t("duration.hour", { n: hours });
  return t("duration.hour_min", { h: hours, m: rest });
}

function minutesAfter(option: string, prefix: string): number | undefined {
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

/** Label of a pause select option (`pause_60` → "Pause 1 h", `automatic` → "Resume"). */
export function pauseLabel(option: string, t: Translate): string {
  if (option === "automatic") return t("pause.resume");
  const minutes = minutesAfter(option, "pause_");
  return minutes === undefined ? option : t("pause.for", { duration: duration(minutes, t) });
}
