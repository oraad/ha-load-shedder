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
  /** Tier or group id → the list the removed source left and its index there, for `undoRemoval` to put it back. */
  pulled?: Record<string, { key: string; index: number }>;
}

/** A key a bundle wrote on another item: the value before and the value written; `undefined` = absent. */
export interface BundleKey {
  before?: unknown;
  after?: unknown;
}

/**
 * What staging an added source changed besides the source: the changes, and per touched item the keys they wrote, so
 * removing the source takes back only what the admin has not changed since. `members` is not recorded: the source's
 * id leaves every group instead.
 */
export interface Bundle {
  items: ItemChange[];
  keys: Record<string, Record<string, BundleKey>>;
}

export interface Draft {
  stored: SiteConfig;
  working: {
    options: Item;
    sources: Record<string, Item>;
    input_groups: Record<string, Item>;
    tiers: Record<string, Item>;
    loads: Record<string, Item>;
  };
  added: Record<string, ItemType>;
  removed: Set<string>;
  removalSets: Record<string, RemovalSet>;
  /** Added source id → what came with it. */
  addedWith: Record<string, Bundle>;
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
export const EDITED_KINDS = [
  ["source", "sources"],
  ["input_group", "input_groups"],
  ["tier", "tiers"],
  ["load", "loads"],
] as const;

export type ItemKind = (typeof EDITED_KINDS)[number][1];

/** The working-copy map that holds `id`, or `undefined`. */
export function kindOf(draft: Draft, id: string): ItemKind | undefined {
  return EDITED_KINDS.find(([, kind]) => id in draft.working[kind])?.[1];
}

export function startDraft(config: SiteConfig): Draft {
  return {
    stored: config,
    working: {
      options: structuredClone(config.options),
      sources: structuredClone(config.sources),
      input_groups: structuredClone(config.input_groups),
      tiers: structuredClone(config.tiers),
      loads: structuredClone(config.loads),
    },
    added: {},
    removed: new Set(),
    removalSets: {},
    addedWith: {},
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

const EVIDENCE = "evidence:";

function evidenceOf(item: Item): Item[] {
  const list = item["evidence"];
  return Array.isArray(list) ? (list as Item[]) : [];
}

/**
 * The value at `key`: `"key"`, `"section.key"` (one level), or `"evidence:<role>.key"` (the first evidence item of
 * that role).
 */
export function getPath(item: Item, key: string): unknown {
  const [section, name] = key.split(".", 2);
  if (name === undefined) return item[key];
  const head = section ?? "";
  if (head.startsWith(EVIDENCE)) {
    const role = head.slice(EVIDENCE.length);
    const found = evidenceOf(item).find((entry) => isItem(entry) && entry["role"] === role);
    return found === undefined ? undefined : found[name];
  }
  const inner = item[head];
  return isItem(inner) ? inner[name] : undefined;
}

/**
 * A copy of `item` with the evidence item of `role` changed: a value goes into its first item, or a new
 * `{role, key}` at the end; a blank `entity_id` removes that item; an emptied list removes `evidence`.
 */
function setEvidence(item: Item, role: string, name: string, value: unknown): Item {
  const list = [...evidenceOf(item)];
  const index = list.findIndex((entry) => isItem(entry) && entry["role"] === role);
  if (isBlank(value) && index < 0) return item;
  if (isBlank(value) && name === "entity_id") {
    list.splice(index, 1);
  } else if (index < 0) {
    list.push({ role, [name]: value });
  } else {
    const entry = { ...(list[index] as Item) };
    if (isBlank(value)) delete entry[name];
    else entry[name] = value;
    list[index] = entry;
  }
  const next = { ...item };
  if (list.length === 0) delete next["evidence"];
  else next["evidence"] = list;
  return next;
}

/** A copy of `item` with `key` set; a blank value deletes the key and drops a section that is left empty. */
export function setPath(item: Item, key: string, value: unknown): Item {
  const [section, name] = key.split(".", 2);
  const head = section ?? "";
  if (name !== undefined && head.startsWith(EVIDENCE)) {
    return setEvidence(item, head.slice(EVIDENCE.length), name, value);
  }
  const next = { ...item };
  if (name === undefined) {
    if (isBlank(value)) delete next[key];
    else next[key] = value;
    return next;
  }
  const inner: Item = isItem(next[head]) ? { ...(next[head] as Item) } : {};
  if (isBlank(value)) delete inner[name];
  else inner[name] = value;
  if (Object.keys(inner).length === 0) delete next[head];
  else next[head] = inner;
  return next;
}

/** Source sections sent whole: staging refuses a section patched both whole and by key, so one value goes. */
const WHOLE_SOURCE_SECTIONS = ["flow", "voltage", "battery"];

/**
 * The refs the diff compares for `type`: a source's `flow.*`, `voltage.*`, `battery.*` and `evidence:*` refs fold
 * into one whole ref for their section, in the place of the first; other types are returned unchanged.
 */
export function foldSectionRefs(type: ItemType | "options", refs: FieldRef[]): FieldRef[] {
  if (type !== "source") return refs;
  const folded: FieldRef[] = [];
  const seen = new Set<string>();
  for (const ref of refs) {
    const [section, name] = ref.key.split(".", 2);
    let whole: string | undefined;
    if (ref.key.startsWith(EVIDENCE)) whole = "evidence";
    else if (name !== undefined && WHOLE_SOURCE_SECTIONS.includes(section ?? "")) whole = section;
    if (whole === undefined) {
      folded.push(ref);
    } else if (!seen.has(whole)) {
      seen.add(whole);
      folded.push({ key: whole });
    }
  }
  return folded;
}

/** What a field shows: the stored value, else its default. */
export function shownValue(stored: Item | undefined, field: FieldRef): unknown {
  const value = stored === undefined ? undefined : getPath(stored, field.key);
  return value === undefined || value === null ? field.default : value;
}

const fieldsToSend = (fields: FieldRef[]): FieldRef[] => fields.filter((field) => !NEVER_SENT.has(field.key));

/**
 * A blank name is filled before it is compared or sent: a load's with its target's name, a group's with its members'
 * names joined by " / " (a member's blank working name falls back to its stored name, then its id).
 */
function withFilledName(
  draft: Draft,
  type: ItemType | "options",
  item: Item,
  nameOf: (entityId: string) => string
): Item {
  if (!isBlank(item["name"])) return item;
  if (type === "load" && typeof item["entity_id"] === "string") return { ...item, name: nameOf(item["entity_id"]) };
  if (type === "input_group" && Array.isArray(item["members"]) && item["members"].length > 0) {
    const named = (name: unknown): name is string => typeof name === "string" && name.trim() !== "";
    const names = (item["members"] as unknown[]).map((id) => {
      const working = draft.working.sources[String(id)]?.["name"];
      const stored = draft.stored.sources[String(id)]?.["name"];
      return named(working) ? working : named(stored) ? stored : String(id);
    });
    return { ...item, name: names.join(" / ") };
  }
  return item;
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
      const item = withFilledName(draft, type, raw, nameOf);
      if (id in draft.added) {
        const data = newData(fieldsOf(type, item), item);
        if (type === "source" && typeof item["kind"] === "string") data["kind"] = item["kind"];
        adds.push({ op: "add", type, id, data });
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
