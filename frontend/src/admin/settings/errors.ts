/** Error text and placement: where a server error code is shown in an item editor. */

import type { Lang, Translate } from "../../i18n";
import { formatNumber } from "../controls/number-format";
import type { ErrorLimit } from "../ws";

/** How the box shows a number: its divisor and unit, as the field renders them. */
export interface LimitDisplay {
  scale?: number;
  unit?: string;
}

/**
 * The text of an error code. A range error with a limit names it in the box's own scale and unit (the server's unit
 * only where the box has none); without a limit, or for any other code, the short text.
 */
export function errorText(
  t: Translate,
  code: string,
  limit?: ErrorLimit,
  display?: LimitDisplay & { lang: Lang }
): string {
  if (code === "out_of_range" && limit !== undefined && display !== undefined) {
    const scale = display.scale ?? 1;
    const unit = display.unit ?? limit.unit;
    return t(limit.max === undefined ? "admin.error.out_of_range_min" : "admin.error.out_of_range_between", {
      min: formatNumber(limit.min / scale, display.lang),
      max: formatNumber((limit.max ?? 0) / scale, display.lang),
      unit: unit === undefined || unit === "" ? "" : `\u00a0${unit}`,
    });
  }
  const key = `admin.error.${code}`;
  const text = t(key);
  return text === key ? t("admin.error.unknown", { code }) : text;
}

/** The error keys a field claims: its own key and the part before the first dot. */
export function errorKeysOf(field: { key: string; errorKeys?: string[] }): string[] {
  return field.errorKeys ?? [field.key, field.key.split(".")[0] ?? field.key];
}

/** An error with the key it came under, so its limit can be found. */
export interface PlacedError {
  key: string;
  code: string;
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
): { byField: Map<number, PlacedError>; top: PlacedError[] } {
  const byField = new Map<number, PlacedError>();
  const top: PlacedError[] = [];
  for (const [key, code] of Object.entries(errors)) {
    const index = fields.findIndex((field) => field.visible && field.errorKeys.includes(key));
    if (index === -1 || byField.has(index)) top.push({ key, code });
    else byField.set(index, { key, code });
  }
  return { byField, top };
}
