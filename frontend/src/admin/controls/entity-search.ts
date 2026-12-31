import type { HassEntity, HomeAssistant } from "../../types/hass";

export interface EntityFilter {
  domains?: string[];
  device_class?: string | string[];
  units?: string[];
}

const OWN_PLATFORM = "load_shedder";
const DEFAULT_LIMIT = 50;
// Arabic marks (U+064B–U+065F, U+0670) and tatweel (U+0640).
const ARABIC_MARKS = /[ً-ٰٟـ]/g;

function normalise(text: string): string {
  return text.replace(ARABIC_MARKS, "").toLowerCase();
}

/** The name shown for an entity: its friendly name, else its object id with spaces (HA's `State.name`), else the id. */
export function friendlyName(hass: HomeAssistant, entityId: string): string {
  const state = hass.states[entityId];
  if (state === undefined) return entityId;
  const name = state.attributes.friendly_name;
  if (typeof name === "string" && name.trim() !== "") return name;
  return entityId.split(".").slice(1).join(".").replaceAll("_", " ");
}

/** Entities that match the filter, leaving out this integration's own. */
export function candidates(hass: HomeAssistant, filter: EntityFilter): HassEntity[] {
  const classes = filter.device_class === undefined ? undefined : [filter.device_class].flat();
  return Object.values(hass.states).filter((entity) => {
    const id = entity.entity_id;
    if (hass.entities[id]?.platform === OWN_PLATFORM) return false;
    if (filter.domains !== undefined && !filter.domains.includes(id.split(".")[0] ?? "")) return false;
    if (classes !== undefined) {
      const cls = entity.attributes.device_class;
      if (typeof cls !== "string" || !classes.includes(cls)) return false;
    }
    if (filter.units !== undefined) {
      const unit = entity.attributes.unit_of_measurement;
      if (typeof unit !== "string" || !filter.units.includes(unit)) return false;
    }
    return true;
  });
}

function sortName(entity: HassEntity): string {
  const name = entity.attributes.friendly_name;
  if (typeof name === "string" && name.trim() !== "") return name;
  return entity.entity_id.split(".").slice(1).join(".").replaceAll("_", " ");
}

/**
 * Substring match on friendly name and id, sorted by friendly name (`locale` order) before the cap; at most `limit`
 * matches, with `more` when there were others.
 */
export function search(
  entities: HassEntity[],
  query: string,
  limit = DEFAULT_LIMIT,
  locale?: string
): { matches: HassEntity[]; more: boolean } {
  const needle = normalise(query.trim());
  const found = entities.filter((entity) => {
    if (needle === "") return true;
    const name = entity.attributes.friendly_name;
    return normalise(`${typeof name === "string" ? name : ""} ${entity.entity_id}`).includes(needle);
  });
  const collator = new Intl.Collator(locale);
  found.sort((a, b) => collator.compare(sortName(a), sortName(b)) || a.entity_id.localeCompare(b.entity_id));
  return { matches: found.slice(0, limit), more: found.length > limit };
}
