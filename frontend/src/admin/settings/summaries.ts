/** What a collapsed row says about its item, and the sensors of a source. */

import type { Lang, Translate } from "../../i18n";
import type { Item, ItemType, SiteContext } from "../ws";
import type { Draft } from "./working-copy";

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
    if (id !== undefined && !found.some((sensor) => sensor.entity_id === id))
      found.push({ entity_id: id, ...extra, role });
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

/**
 * Where a tier sits in the switch-off order, in words, from the working copy: "First, before Kitchen and Laundry",
 * "After Comfort, before Laundry", "Last, after Comfort and Kitchen", "The only tier". Tiers staged for removal are
 * left out, so the words follow an unsaved reorder.
 */
export function tierPosition(draft: Draft, id: string, t: Translate, lang: Lang): string {
  const level = (tier: Item | undefined): number => (typeof tier?.["level"] === "number" ? tier["level"] : 0);
  const ids = Object.keys(draft.working.tiers)
    .filter((other) => other === id || !draft.removed.has(other))
    .sort((a, b) => level(draft.working.tiers[a]) - level(draft.working.tiers[b]));
  const at = ids.indexOf(id);
  const list = new Intl.ListFormat(lang, { type: "conjunction" });
  const names = (from: string[]): string =>
    list.format(from.map((other) => text(draft.working.tiers[other]?.["name"]) ?? t("admin.settings.new_tier")));
  const before = ids.slice(0, Math.max(at, 0));
  const after = ids.slice(at + 1);
  if (ids.length <= 1 || at < 0) return t("admin.tier.position.only");
  if (before.length === 0) return t("admin.tier.position.first", { names: names(after) });
  if (after.length === 0) return t("admin.tier.position.last", { names: names(before) });
  return t("admin.tier.position.middle", { before: names([before[before.length - 1]!]), after: names([after[0]!]) });
}
