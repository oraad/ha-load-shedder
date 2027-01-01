/** Bundled translations (en, ar, fr) with English fallback per key. */

import ar from "./ar.json";
import en from "./en.json";
import fr from "./fr.json";

export type Params = Record<string, string | number>;
export type Translate = (key: string, params?: Params) => string;

const BUNDLES: Record<string, Record<string, string>> = { en, ar, fr };
const RTL = new Set(["ar"]);

function base(language: string): string {
  return language.toLowerCase().split(/[-_]/)[0] ?? "";
}

export type Lang = "en" | "ar" | "fr";
type Bundles = Record<string, Record<string, string>>;

export interface Translator {
  t: Translate;
  dir: "ltr" | "rtl";
  lang: Lang;
}

/** Build a translator from explicit bundles; a missing key falls back to `en`, then to the key. */
export function buildTranslator(language: string, bundles: Bundles): Translator {
  const code = base(language);
  const lang: Lang = code === "ar" || code === "fr" ? code : "en";
  const bundle = bundles[lang] ?? {};
  const english = bundles["en"] ?? {};
  const rules = new Intl.PluralRules(lang);
  const englishRules = lang === "en" ? rules : new Intl.PluralRules("en");
  /** A key is plural only when `<key>.other` exists; then the count picks the form. */
  const plural = (key: string, count: number): string | undefined => {
    if (!(`${key}.other` in bundle) && !(`${key}.other` in english)) return undefined;
    return (
      bundle[`${key}.${rules.select(count)}`] ??
      bundle[`${key}.other`] ??
      english[`${key}.${englishRules.select(count)}`] ??
      english[`${key}.other`]
    );
  };
  const t: Translate = (key, params) => {
    const count = params?.["count"];
    const pluralForm = typeof count === "number" ? plural(key, count) : undefined;
    const template = pluralForm ?? bundle[key] ?? english[key] ?? key;
    if (params === undefined) return template;
    return template.replace(/\{(\w+)\}/g, (whole: string, name: string) =>
      name in params ? String(params[name]) : whole
    );
  };
  return { t, dir: RTL.has(lang) ? "rtl" : "ltr", lang };
}

export function createTranslator(language: string): Translator {
  return buildTranslator(language, BUNDLES);
}
