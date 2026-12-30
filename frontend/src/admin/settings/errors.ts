/** Error text and placement: where a server error code is shown in an item editor. */

import type { Translate } from "../../i18n";

export function errorText(t: Translate, code: string): string {
  const key = `admin.error.${code}`;
  const text = t(key);
  return text === key ? t("admin.error.unknown", { code }) : text;
}

/** The error keys a field claims: its own key and the part before the first dot. */
export function errorKeysOf(field: { key: string; errorKeys?: string[] }): string[] {
  return field.errorKeys ?? [field.key, field.key.split(".")[0] ?? field.key];
}

export interface PlaceableField {
  errorKeys: string[];
  visible: boolean;
}

/**
 * Put each error (key → code) under the first visible field that claims its key and has no error yet. `base`, an
 * unclaimed key, a hidden field's error and a second error for one field go to `top`, so none is lost.
 */
export function placeErrors(
  errors: Record<string, string>,
  fields: PlaceableField[]
): { byField: Map<number, string>; top: string[] } {
  const byField = new Map<number, string>();
  const top: string[] = [];
  for (const [key, code] of Object.entries(errors)) {
    const index = fields.findIndex((field) => field.visible && field.errorKeys.includes(key));
    if (index === -1 || byField.has(index)) top.push(code);
    else byField.set(index, code);
  }
  return { byField, top };
}
