/** The power and limit readings of the Overview cards, as words with units. */

import type { Translate } from "../../i18n";
import type { AdminOverview, AdminSource } from "../ws";

/** A number in this language with Latin digits, no grouping, at most `digits` decimals. */
export function numberText(value: number, lang: string, digits = 0): string {
  const options: Intl.NumberFormatOptions = {
    maximumFractionDigits: digits,
    useGrouping: false,
    numberingSystem: "latn",
  };
  try {
    return new Intl.NumberFormat(lang, options).format(value);
  } catch {
    return new Intl.NumberFormat("en", options).format(value);
  }
}

/** Watts under a kilowatt, else kilowatts with one decimal. */
export function powerText(watts: number, lang: string, t: Translate): string {
  return Math.abs(watts) < 1000
    ? t("admin.power.w", { value: numberText(watts, lang) })
    : t("admin.power.kw", { value: numberText(watts / 1000, lang, 1) });
}

/** The source that supplies the house: the one the active limit names, else the one the supply names. */
export function activeSource(o: AdminOverview): AdminSource | undefined {
  const id = o.active_headroom?.source_id;
  return (
    (id === undefined ? undefined : o.sources.find((source) => source.id === id)) ??
    o.sources.find((source) => source.id === o.supply.state)
  );
}

/** Whether the server could not tell which source supplies the house: undetermined, or several candidates. */
export function supplyUnknown(o: AdminOverview): boolean {
  return o.supply.state === "undetermined" || o.supply.state === "ambiguous";
}

/** The name of the supplying source ("Battery" and "Off" too); empty when the supply is unknown. */
export function supplyName(o: AdminOverview): string {
  if (supplyUnknown(o)) return "";
  return o.supply.source !== "" ? o.supply.source : (activeSource(o)?.name ?? "");
}

/** The candidates of an unclear supply by name; an id no source has any more reads as a removed one. */
export function candidateNames(o: AdminOverview, t: Translate): string {
  return o.supply.candidates
    .map((id) => o.sources.find((source) => source.id === id)?.name ?? t("admin.supply.removed"))
    .join(", ");
}

/** "545 W · 236 V"; each part only when there is a reading. */
export function powerLine(o: AdminOverview, lang: string, t: Translate, withVoltage = true): string {
  const source = activeSource(o);
  const parts: string[] = [];
  if (source?.flow_w !== null && source?.flow_w !== undefined) parts.push(powerText(source.flow_w, lang, t));
  if (withVoltage && source?.voltage_v !== null && source?.voltage_v !== undefined) {
    parts.push(t("admin.power.v", { value: numberText(source.voltage_v, lang) }));
  }
  return parts.join(" · ");
}

export interface LimitReading {
  /** Used of the size of the limit, in percent; above 100 when over. */
  pct: number;
  /** Where switching off starts, in percent of the size. */
  markPct: number;
  /** "7.2 A of the generator's 10 A". */
  label: string;
  /** "Switches devices off from 9 A", or with "Over the limit" in front when the load is over the size. */
  markLine: string;
}

/** An amount in the unit of the cap: amps with one decimal, power through `powerText`. */
function amountText(value: number, unit: "a" | "w", lang: string, t: Translate): string {
  return unit === "a" ? t("admin.power.a", { value: numberText(value, lang, 1) }) : powerText(value, lang, t);
}

/** The load against the size of the limit that binds now, the mark where switching off starts, both in that limit's unit. */
export function limitReading(o: AdminOverview, lang: string, t: Translate): LimitReading | undefined {
  const a = o.active_headroom;
  if (a == null || a.target_pct === null) return undefined;
  const amps = a.cap_a !== null && a.cap_a > 0 && a.target_a !== null && a.room_a !== null;
  const watts = a.cap_w !== null && a.cap_w > 0 && a.target_w !== null && a.room_w !== null;
  const unit = a.binding === "w" ? (watts ? "w" : amps ? "a" : undefined) : amps ? "a" : watts ? "w" : undefined;
  if (unit === undefined) return undefined;
  const size = (unit === "a" ? a.cap_a : a.cap_w) as number;
  const target = (unit === "a" ? a.target_a : a.target_w) as number;
  const room = (unit === "a" ? a.room_a : a.room_w) as number;
  const used = Math.max(0, target - room);
  // Whole percents, as the household feed rounds them, so one tick gets one tone in both panels.
  const pct = Math.round((used / size) * 100);
  const kind = a.limit_kind === "inverter" ? "inverter" : activeSource(o)?.kind === "generator" ? "generator" : "grid";
  const from = amountText(target, unit, lang, t);
  return {
    pct,
    markPct: Math.round(a.target_pct),
    label: t(`admin.power.of.${kind}`, { used: amountText(used, unit, lang, t), size: amountText(size, unit, lang, t) }),
    markLine: t(pct > 100 ? "admin.power.over" : "admin.power.mark", { target: from }),
  };
}

/** "about 5 h left", or "less than a minute left"; empty for a runtime that is not a number. */
export function runtimeText(hours: number, t: Translate): string {
  if (!Number.isFinite(hours)) return "";
  const minutes = Math.round(hours * 60);
  if (!(minutes >= 1)) return t("supply.runtime_none");
  // From 59.5 minutes up it is an hour: "about 60 min" never shows.
  const text = minutes >= 60 ? t("duration.hour", { n: Math.round(hours) }) : t("duration.min", { n: minutes });
  return t("supply.runtime", { hours: text });
}

/** "78 % · about 5 h left"; each part only when it is known. */
export function batteryLine(battery: AdminOverview["battery"] | undefined, lang: string, t: Translate): string {
  if (battery === null || battery === undefined) return "";
  const parts: string[] = [];
  if (battery.soc !== null) parts.push(t("admin.battery.percent", { soc: numberText(battery.soc, lang) }));
  if (battery.runtime_h !== null) parts.push(runtimeText(battery.runtime_h, t));
  return parts.filter((part) => part !== "").join(" · ");
}
