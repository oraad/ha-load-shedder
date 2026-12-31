/** What a collapsed row says about its item, and the sensors a read-only source row shows live. */

import type { Lang, Translate } from "../../i18n";
import type { Item, ItemType, SiteContext } from "../ws";

export interface SourceSensor {
  entity_id: string;
  sign?: 1 | -1;
  role: string;
}

const isItem = (value: unknown): value is Item => typeof value === "object" && value !== null && !Array.isArray(value);
const text = (value: unknown): string | undefined => (typeof value === "string" && value !== "" ? value : undefined);
const signOf = (value: unknown): { sign?: 1 | -1 } => (value === 1 || value === -1 ? { sign: value } : {});

/** The sensors of a source, each once under its first role: evidence, flow, voltage, the battery's own and solar. */
export function sourceSensors(source: Item): SourceSensor[] {
  const found: SourceSensor[] = [];
  const add = (id: string | undefined, role: string, extra: { sign?: 1 | -1 } = {}): void => {
    if (id !== undefined && !found.some((sensor) => sensor.entity_id === id)) found.push({ entity_id: id, ...extra, role });
  };
  const evidence = Array.isArray(source["evidence"]) ? source["evidence"] : [];
  for (const entry of evidence) {
    if (isItem(entry)) add(text(entry["entity_id"]), text(entry["role"]) ?? "evidence");
  }
  const flow = source["flow"];
  if (isItem(flow)) add(text(flow["entity_id"]), "flow", signOf(flow["sign"]));
  const voltage = source["voltage"];
  if (isItem(voltage)) {
    add(text(voltage["voltage_entity"]), "voltage");
    add(text(voltage["current_entity"]), "current");
  }
  const battery = source["battery"];
  if (isItem(battery)) {
    add(text(battery["soc_entity"]), "soc");
    add(text(battery["voltage_entity"]), "voltage");
    add(text(battery["power_entity"]), "power", signOf(battery["power_sign"]));
    add(text(battery["capacity_entity"]), "capacity");
  }
  const solar = Array.isArray(source["solar_entities"]) ? source["solar_entities"] : [];
  for (const id of solar) add(text(id), "solar");
  return found;
}

/** The sensors of an input group: the input-present evidence and the position evidence, as stored. */
export function groupSensors(group: Item): SourceSensor[] {
  const found: SourceSensor[] = [];
  for (const key of ["input_present", "position"]) {
    const evidence = group[key];
    const id = isItem(evidence) ? text(evidence["entity_id"]) : undefined;
    if (id !== undefined) found.push({ entity_id: id, role: key });
  }
  return found;
}

export function rowSummary(type: ItemType | "options", item: Item, ctx: SiteContext, t: Translate, lang: Lang): string {
  const number = (value: number): string => new Intl.NumberFormat(lang, { useGrouping: false }).format(value);
  if (type === "options") {
    const margin = item["margin_w"];
    return typeof margin === "number" ? `${number(margin)} W` : "";
  }
  if (type === "source") {
    const kind = text(item["kind"]) ?? "";
    return `${kind} · ${t("admin.settings.sensors", { count: number(sourceSensors(item).length) })}`;
  }
  if (type === "input_group") {
    const members = Array.isArray(item["members"]) ? item["members"].length : 0;
    return t("admin.settings.members", { count: number(members) });
  }
  if (type === "tier") {
    const level = typeof item["level"] === "number" ? number(item["level"]) : "";
    const names = Array.isArray(item["allowed_sources"])
      ? item["allowed_sources"].map((id) => ctx.tier_sources.find((s) => s.id === id)?.name ?? String(id))
      : [];
    return [t("admin.tier.level", { level }), names.join(", ")].filter((part) => part !== "").join(" · ");
  }
  const action = isItem(item["action"]) ? text(item["action"]["kind"]) : undefined;
  return [text(item["entity_id"]), action].filter((part) => part !== undefined).join(" · ");
}
