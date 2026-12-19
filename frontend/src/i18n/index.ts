/** Bundled translations (en, ar, fr) with English fallback per key. */

import ar from "./ar.json";
import en from "./en.json";
import fr from "./fr.json";

export type Params = Record<string, string | number>;
export type Translate = (key: string, params?: Params) => string;

const ENGLISH: Record<string, string> = en;
const BUNDLES: Record<string, Record<string, string>> = { en, ar, fr };
const RTL = new Set(["ar"]);

function base(language: string): string {
  return language.toLowerCase().split(/[-_]/)[0] ?? "";
}

export function createTranslator(language: string): { t: Translate; dir: "ltr" | "rtl" } {
  const code = base(language);
  const bundle = BUNDLES[code] ?? ENGLISH;
  const t: Translate = (key, params) => {
    const template = bundle[key] ?? ENGLISH[key] ?? key;
    if (params === undefined) return template;
    return template.replace(/\{(\w+)\}/g, (whole: string, name: string) =>
      name in params ? String(params[name]) : whole
    );
  };
  return { t, dir: RTL.has(code) ? "rtl" : "ltr" };
}
