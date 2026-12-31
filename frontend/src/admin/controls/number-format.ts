import type { Lang } from "../../i18n";

const LOCALE: Record<Lang, string> = { en: "en", ar: "ar-u-nu-arab", fr: "fr" };

/** Map Arabic-Indic and Persian digits to ASCII. */
function asciiDigits(text: string): string {
  return text.replace(/[٠-٩۰-۹]/g, (c) => {
    const code = c.charCodeAt(0);
    return String(code >= 0x06f0 ? code - 0x06f0 : code - 0x0660);
  });
}

const EN_GROUPED = /^[+-]?\d{1,3}(,\d{3})+(\.\d*)?$/;

/** Parse typed text as a number in the user's language: `null` when blank, `"invalid"` when it is not a number. */
export function parseNumber(text: string, lang: Lang): number | null | "invalid" {
  let s = asciiDigits(text).replace(/[\s\u00a0\u202f\u061c\u200e\u200f]/g, "");
  if (s === "") return null;
  s = s.replace(/\u2212/g, "-");
  if (lang === "en") {
    if (s.includes(",")) {
      if (!EN_GROUPED.test(s)) return "invalid";
      s = s.replace(/,/g, "");
    }
    s = s.replace(/\u066b/g, ".").replace(/\u066c/g, "");
  } else s = s.replace(/\u066c/g, "").replace(/[\u066b,]/g, ".");
  if (!/^[+-]?(\d+\.?\d*|\.\d+)$/.test(s)) return "invalid";
  const n = Number(s);
  return Number.isFinite(n) ? n : "invalid";
}

/** Format a number for display in the user's language, without grouping so it can be edited and parsed back. */
export function formatNumber(value: number, lang: Lang): string {
  return new Intl.NumberFormat(LOCALE[lang], { useGrouping: false, maximumFractionDigits: 6 }).format(value);
}

/** Parse typed `H:M` or `H:M:S` (ASCII or Arabic-Indic digits, 24 h) to `"HH:MM:SS"`: `null` when blank, `"invalid"` otherwise. */
export function parseTime(text: string, lang: Lang): string | null | "invalid" {
  void lang;
  const s = asciiDigits(text).replace(/[\s  ؜‎‏]/g, "");
  if (s === "") return null;
  const m = /^(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?$/.exec(s);
  if (m === null) return "invalid";
  const [h, min, sec] = [Number(m[1]), Number(m[2]), Number(m[3] ?? 0)];
  if (h > 23 || min > 59 || sec > 59) return "invalid";
  const two = (n: number): string => String(n).padStart(2, "0");
  return `${two(h)}:${two(min)}:${two(sec)}`;
}

/** Display a stored `"HH:MM:SS"` as `HH:MM` (24 h) in the user's digits; blank for anything else. */
export function formatTime(value: unknown, lang: Lang): string {
  if (typeof value !== "string") return "";
  const m = /^(\d{2}):(\d{2})/.exec(value);
  if (m === null) return "";
  const digits = new Intl.NumberFormat(LOCALE[lang], { useGrouping: false, minimumIntegerDigits: 2 });
  return `${digits.format(Number(m[1]))}:${digits.format(Number(m[2]))}`;
}
