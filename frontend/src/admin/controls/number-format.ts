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
