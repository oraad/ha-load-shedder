/**
 * The working copy of a site and its diff against the stored one: the write rule of the editors, pure and without
 * Lit or `hass`. A key is sent only if its field is shown and its value differs from the shown value; blank is
 * `unset`; `0` is a value; an unchanged working copy sends nothing.
 */

import type { Changes, Item, ItemChange, ItemType, SiteConfig } from "../ws";

export interface RemovalSet {
  /** Load id → the `tier_id` it had before it moved. */
  moved: Record<string, string>;
  removed: string[];
}

export interface Draft {
  stored: SiteConfig;
  /** Sources and input groups are not edited in C1, so they are not here. */
  working: { options: Item; tiers: Record<string, Item>; loads: Record<string, Item> };
  added: Record<string, ItemType>;
  removed: Set<string>;
  removalSets: Record<string, RemovalSet>;
}

/** The part of a field descriptor the diff needs. `default` is already resolved to a value. */
export interface FieldRef {
  key: string;
  default?: unknown;
  clearable?: boolean;
}

export type FieldsOf = (type: ItemType | "options", item: Item) => FieldRef[];

/** Keys that never travel, whatever a field list says. */
const NEVER_SENT = new Set(["monitor_only", "group_id"]);
const EDITED_KINDS = [
  ["tier", "tiers"],
  ["load", "loads"],
] as const;

export function startDraft(config: SiteConfig): Draft {
  return {
    stored: config,
    working: {
      options: structuredClone(config.options),
      tiers: structuredClone(config.tiers),
      loads: structuredClone(config.loads),
    },
    added: {},
    removed: new Set(),
    removalSets: {},
  };
}

export function isBlank(value: unknown): boolean {
  return value === "" || value === null || value === undefined || (Array.isArray(value) && value.length === 0);
}

export function sameValue(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (Array.isArray(a) || Array.isArray(b)) {
    return Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.every((v, i) => sameValue(v, b[i]));
  }
  if (typeof a === "object" && typeof b === "object" && a !== null && b !== null) {
    const left = a as Item;
    const right = b as Item;
    const keys = Object.keys(left);
    return (
      keys.length === Object.keys(right).length && keys.every((key) => key in right && sameValue(left[key], right[key]))
    );
  }
  return false;
}

const isItem = (value: unknown): value is Item => typeof value === "object" && value !== null && !Array.isArray(value);

export function getPath(item: Item, key: string): unknown {
  const [section, name] = key.split(".", 2);
  if (name === undefined) return item[key];
  const inner = item[section ?? ""];
  return isItem(inner) ? inner[name] : undefined;
}

/** A copy of `item` with `key` set; a blank value deletes the key and drops a section that is left empty. */
export function setPath(item: Item, key: string, value: unknown): Item {
  const next = { ...item };
  const [section, name] = key.split(".", 2);
  if (name === undefined) {
    if (isBlank(value)) delete next[key];
    else next[key] = value;
    return next;
  }
  const inner: Item = isItem(next[section ?? ""]) ? { ...(next[section ?? ""] as Item) } : {};
  if (isBlank(value)) delete inner[name];
  else inner[name] = value;
  if (Object.keys(inner).length === 0) delete next[section ?? ""];
  else next[section ?? ""] = inner;
  return next;
}

/** What a field shows: the stored value, else its default. */
export function shownValue(stored: Item | undefined, field: FieldRef): unknown {
  const value = stored === undefined ? undefined : getPath(stored, field.key);
  return value === undefined || value === null ? field.default : value;
}

const fieldsToSend = (fields: FieldRef[]): FieldRef[] => fields.filter((field) => !NEVER_SENT.has(field.key));

/** A load's blank name is filled with the target's name before it is compared or sent. */
function withFilledName(type: ItemType | "options", item: Item, nameOf: (entityId: string) => string): Item {
  if (type !== "load" || !isBlank(item["name"]) || typeof item["entity_id"] !== "string") return item;
  return { ...item, name: nameOf(item["entity_id"]) };
}

function newData(fields: FieldRef[], item: Item): Item {
  let data: Item = {};
  for (const field of fieldsToSend(fields)) {
    const value = getPath(item, field.key);
    if (!isBlank(value)) data = setPath(data, field.key, value);
  }
  return data;
}

function patchOf(
  fields: FieldRef[],
  stored: Item | undefined,
  working: Item
): { set: Record<string, unknown>; unset: string[] } {
  const set: Record<string, unknown> = {};
  const unset: string[] = [];
  for (const field of fieldsToSend(fields)) {
    const value = getPath(working, field.key);
    const shown = shownValue(stored, field);
    if (isBlank(value)) {
      if (field.clearable === false) continue;
      const held = stored === undefined ? undefined : getPath(stored, field.key);
      if (!isBlank(held)) unset.push(field.key);
    } else if (!sameValue(value, shown)) {
      set[field.key] = value;
    }
  }
  return { set, unset };
}

export function buildChanges(draft: Draft, fieldsOf: FieldsOf, nameOf: (entityId: string) => string): Changes {
  const adds: ItemChange[] = [];
  const updates: ItemChange[] = [];
  const removes: ItemChange[] = [];
  for (const [type, kind] of EDITED_KINDS) {
    for (const [id, raw] of Object.entries(draft.working[kind])) {
      if (draft.removed.has(id)) continue;
      const item = withFilledName(type, raw, nameOf);
      if (id in draft.added) {
        adds.push({ op: "add", type, id, data: newData(fieldsOf(type, item), item) });
        continue;
      }
      const { set, unset } = patchOf(fieldsOf(type, item), draft.stored[kind][id], item);
      if (Object.keys(set).length > 0 || unset.length > 0) updates.push({ op: "update", id, set, unset });
    }
    for (const id of Object.keys(draft.stored[kind])) {
      if (draft.removed.has(id)) removes.push({ op: "remove", id });
    }
  }
  const changes: Changes = { items: [...adds, ...updates, ...removes] };
  const options = patchOf(fieldsOf("options", draft.working.options), draft.stored.options, draft.working.options);
  if (Object.keys(options.set).length > 0 || options.unset.length > 0) changes.options = options;
  return changes;
}

/** Each added, removed or changed item counts once, and the site options once. */
export function changeCount(draft: Draft, fieldsOf: FieldsOf, nameOf: (entityId: string) => string): number {
  const changes = buildChanges(draft, fieldsOf, nameOf);
  return changes.items.length + (changes.options === undefined ? 0 : 1);
}

const CROCKFORD = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

/** A ULID: a 48-bit millisecond time and 80 random bits, in 26 Crockford base32 characters. */
export function newId(): string {
  let time = Date.now();
  let head = "";
  for (let i = 0; i < 10; i++) {
    head = CROCKFORD.charAt(time % 32) + head;
    time = Math.floor(time / 32);
  }
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  let tail = "";
  for (const byte of bytes) tail += CROCKFORD.charAt(byte & 31);
  return head + tail;
}
