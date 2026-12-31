/**
 * Pure operations on the working copy: additions, removals with their dependants, tier reorders, reverts and the
 * draft's round trip through `sessionStorage`. Each returns a new `Draft` and never changes its input.
 */

import type { InferSourceAnswer, Item, ItemChange, LoadSuggestion, SiteConfig, SiteContext } from "../ws";
import {
  EDITED_KINDS,
  getPath,
  kindOf,
  newId,
  sameValue,
  setPath,
  startDraft,
  type Bundle,
  type BundleKey,
  type Draft,
  type ItemKind,
  type RemovalSet,
} from "./working-copy";

export const STORAGE_VERSION = 2;

function copy(draft: Draft): Draft {
  return {
    stored: draft.stored,
    working: {
      options: draft.working.options,
      sources: { ...draft.working.sources },
      input_groups: { ...draft.working.input_groups },
      tiers: { ...draft.working.tiers },
      loads: { ...draft.working.loads },
    },
    added: { ...draft.added },
    removed: new Set(draft.removed),
    removalSets: { ...draft.removalSets },
    addedWith: { ...draft.addedWith },
  };
}

/** Deletes an added item from `next` (working copy, `added`, its bundle); a stored one is left alone. */
function dropAdded(next: Draft, id: string): void {
  const kind = kindOf(next, id);
  if (kind !== undefined) delete next.working[kind][id];
  delete next.added[id];
  delete next.addedWith[id];
}

/** A copy of `item` with `key` back at `value` exactly; `undefined` deletes it and drops a section left empty. */
function restoreKey(item: Item, key: string, value: unknown): Item {
  if (value !== undefined) {
    const [section, name] = key.split(".", 2);
    if (name === undefined || section === undefined) return { ...item, [key]: structuredClone(value) };
    const inner = item[section];
    const base: Item = typeof inner === "object" && inner !== null && !Array.isArray(inner) ? (inner as Item) : {};
    return { ...item, [section]: { ...base, [name]: structuredClone(value) } };
  }
  return setPath(item, key, null);
}

const LISTS: Partial<Record<ItemKind, string>> = { tiers: "allowed_sources", input_groups: "members" };

/** Takes `sourceId` out of every tier's `allowed_sources` and every group's `members`; returns where it was. */
function pullSource(next: Draft, sourceId: string): Record<string, { key: string; index: number }> {
  const pulled: Record<string, { key: string; index: number }> = {};
  for (const kind of ["tiers", "input_groups"] as const) {
    const key = LISTS[kind] as string;
    for (const [itemId, item] of Object.entries(next.working[kind])) {
      const list = Array.isArray(item[key]) ? (item[key] as unknown[]) : [];
      const index = list.indexOf(sourceId);
      if (index < 0) continue;
      pulled[itemId] = { key, index };
      next.working[kind][itemId] = { ...item, [key]: list.filter((value) => value !== sourceId) };
    }
  }
  return pulled;
}

/**
 * Takes back what an added source's bundle wrote: a group the bundle added goes when only the members it was added
 * with are left; every other key goes back to its value before, unless the admin has changed it since.
 */
function undoBundle(next: Draft, sourceId: string, bundle: Bundle): void {
  for (const change of bundle.items) {
    if (change.op !== "add" || !(change.id in next.added)) continue;
    const kind = kindOf(next, change.id);
    if (kind === undefined) continue;
    const added = members(change.data).filter((id) => id !== sourceId);
    if (members(next.working[kind][change.id]).every((id) => id === sourceId || added.includes(id))) {
      dropAdded(next, change.id);
    }
  }
  for (const [itemId, keys] of Object.entries(bundle.keys)) {
    const kind = kindOf(next, itemId);
    if (kind === undefined) continue;
    let item = next.working[kind][itemId] as Item;
    for (const [key, { before, after }] of Object.entries(keys)) {
      if (sameValue(getPath(item, key), after)) item = restoreKey(item, key, before);
    }
    next.working[kind][itemId] = item;
  }
}

/**
 * Drops an added source: its bundle is taken back, its id leaves every tier and group, an added group it was in that
 * is left with fewer than two members goes too, and the source goes.
 */
function unstageSource(next: Draft, sourceId: string): void {
  const bundle = next.addedWith[sourceId];
  if (bundle !== undefined) undoBundle(next, sourceId, bundle);
  for (const itemId of Object.keys(pullSource(next, sourceId))) {
    const group = next.working.input_groups[itemId];
    if (group !== undefined && itemId in next.added && new Set(members(group)).size < 2) dropAdded(next, itemId);
  }
  dropAdded(next, sourceId);
}

/** Applies a server `update`: each key is `"key"` or `"section.key"`, as staging reads it. */
function patched(item: Item, change: Extract<ItemChange, { op: "update" }>): Item {
  let next = item;
  for (const [key, value] of Object.entries(change.set)) next = setPath(next, key, value);
  for (const key of change.unset) next = setPath(next, key, null);
  return next;
}

const members = (group: Item | undefined): string[] =>
  Array.isArray(group?.["members"]) ? (group["members"] as unknown[]).map(String) : [];

const levelOf = (item: Item | undefined): number => (typeof item?.["level"] === "number" ? item["level"] : 0);

export function addTier(draft: Draft, ctx: SiteContext): [Draft, string] {
  const next = copy(draft);
  const id = newId();
  const levels = Object.values(draft.working.tiers).map(levelOf);
  next.working.tiers[id] = {
    name: "",
    level: levels.length === 0 ? 1 : Math.max(...levels) + 1,
    allowed_sources: [...ctx.tier_default_sources],
  };
  next.added[id] = "tier";
  return [next, id];
}

export function addLoad(draft: Draft, tierId: string): [Draft, string] {
  const next = copy(draft);
  const id = newId();
  next.working.loads[id] = { entity_id: "", tier_id: tierId, name: "" };
  next.added[id] = "load";
  return [next, id];
}

/** The keys an update writes on an item, without a group's `members`, which staging merges instead. */
const writtenKeys = (kind: ItemKind, change: Extract<ItemChange, { op: "update" }>): string[] =>
  [...Object.keys(change.set), ...change.unset].filter((key) => kind !== "input_groups" || key !== "members");

/**
 * The first item an `infer_source` answer would change that the admin has staged a change on: it is staged for
 * removal, or a key the answer writes on it already differs from the stored value.
 *
 * Returns:
 *   Its id, or `undefined` when the answer can be staged without overwriting anything.
 */
export function stagingConflict(draft: Draft, answer: InferSourceAnswer): string | undefined {
  for (const change of answer.items) {
    if (change.op !== "update") continue;
    if (draft.removed.has(change.id)) return change.id;
    const kind = kindOf(draft, change.id);
    const stored = kind === undefined ? undefined : draft.stored[kind][change.id];
    if (kind === undefined || stored === undefined) continue;
    const working = draft.working[kind][change.id] as Item;
    if (writtenKeys(kind, change).some((key) => !sameValue(getPath(working, key), getPath(stored, key)))) {
      return change.id;
    }
  }
  return undefined;
}

/**
 * Stages an added source with the changes `infer_source` returned beside it (a new group, a joined group, the other
 * source of a shared input), and records them as the source's bundle so removing or reverting it takes them back.
 * A joined group gets the source's id added to its working `members`, so the admin's staged joins and leaves stay.
 * An answer that `stagingConflict` refuses stages nothing: the same draft comes back.
 */
export function addSource(draft: Draft, id: string, answer: InferSourceAnswer): Draft {
  if (stagingConflict(draft, answer) !== undefined) return draft;
  const next = copy(draft);
  next.working.sources[id] = structuredClone(answer.data);
  next.added[id] = "source";
  if (answer.items.length === 0) return next;
  const bundle: Bundle = { items: structuredClone(answer.items), keys: {} };
  for (const change of answer.items) {
    if (change.op === "add") {
      const [, target] = EDITED_KINDS.find(([type]) => type === change.type) as (typeof EDITED_KINDS)[number];
      next.working[target][change.id] = structuredClone(change.data);
      next.added[change.id] = change.type;
      continue;
    }
    const kind = kindOf(next, change.id);
    if (change.op === "remove" || kind === undefined) continue;
    const before = next.working[kind][change.id] as Item;
    const written = writtenKeys(kind, change);
    let after = patched(before, {
      op: "update",
      id: change.id,
      set: Object.fromEntries(Object.entries(change.set).filter(([key]) => written.includes(key))),
      unset: change.unset.filter((key) => written.includes(key)),
    });
    if (kind === "input_groups" && "members" in change.set && !members(after).includes(id)) {
      after = { ...after, members: [...members(after), id] };
    }
    next.working[kind][change.id] = after;
    const keys = (bundle.keys[change.id] ??= {});
    for (const key of written) {
      const seen = keys[key];
      const entry: BundleKey = {};
      const was = seen === undefined ? getPath(before, key) : seen.before;
      const now = getPath(after, key);
      if (was !== undefined) entry.before = structuredClone(was);
      if (now !== undefined) entry.after = structuredClone(now);
      keys[key] = entry;
    }
  }
  next.addedWith[id] = bundle;
  return next;
}

/** Stages a new input group with the id the page chose. */
export function addGroup(draft: Draft, id: string, data: Item): Draft {
  const next = copy(draft);
  next.working.input_groups[id] = structuredClone(data);
  next.added[id] = "input_group";
  return next;
}

function withMembers(draft: Draft, groupId: string, edit: (ids: string[]) => string[]): Draft {
  const group = draft.working.input_groups[groupId];
  if (group === undefined) return draft;
  const next = copy(draft);
  next.working.input_groups[groupId] = { ...group, members: edit(members(group)) };
  return next;
}

/** Adds `sourceId` to the group's `members`; the server moves the sensors and sets `group_id`. */
export function joinGroup(draft: Draft, groupId: string, sourceId: string): Draft {
  return withMembers(draft, groupId, (ids) => (ids.includes(sourceId) ? ids : [...ids, sourceId]));
}

/** Takes `sourceId` out of the group's `members`; the server gives a leaver its sensors back. */
export function leaveGroup(draft: Draft, groupId: string, sourceId: string): Draft {
  return withMembers(draft, groupId, (ids) => ids.filter((id) => id !== sourceId));
}

/** Stages a new manual group of `otherId` and `sourceId` that share the input `inputPresent`. */
export function formGroup(
  draft: Draft,
  groupId: string,
  otherId: string,
  sourceId: string,
  inputPresent: Item,
  name: string
): Draft {
  return addGroup(draft, groupId, {
    name,
    members: [otherId, sourceId],
    mode: "manual",
    input_present: inputPresent,
  });
}

/**
 * What uses a source: the tiers that allow it, the groups it is a member of, and of those the groups left with fewer
 * than two members without it.
 */
export function sourceDependants(
  draft: Draft,
  sourceId: string
): { tiers: string[]; groups: string[]; dissolving: string[] } {
  const live = (entries: [string, Item][]) => entries.filter(([id]) => !draft.removed.has(id));
  const tiers = live(Object.entries(draft.working.tiers))
    .filter(([, tier]) => Array.isArray(tier["allowed_sources"]) && tier["allowed_sources"].includes(sourceId))
    .map(([id]) => id);
  const groups = live(Object.entries(draft.working.input_groups)).filter(([, group]) =>
    members(group).includes(sourceId)
  );
  const dissolving = groups
    .filter(([, group]) => new Set(members(group).filter((id) => id !== sourceId)).size < 2)
    .map(([id]) => id);
  return { tiers, groups: groups.map(([id]) => id), dissolving };
}

const orderOf = (item: Item | undefined): number => (typeof item?.["order"] === "number" ? item["order"] : 0);

export function applySuggestion(
  draft: Draft,
  loadId: string,
  s: LoadSuggestion,
  opts: { isNew: boolean }
): { draft: Draft; actionReset: boolean } {
  const next = copy(draft);
  let load: Item = { ...(draft.working.loads[loadId] ?? {}) };
  if (opts.isNew) {
    load = { ...load, ...structuredClone(s.defaults) };
    if (s.power_entity !== null) load["power_entity"] = s.power_entity;
    load["related_entities"] = [...s.related_entities];
    const tierId = load["tier_id"];
    const siblings = Object.entries(draft.working.loads).filter(
      ([id, other]) => id !== loadId && id in draft.added && other["tier_id"] === tierId
    );
    const after = siblings.length === 0 ? 0 : Math.max(...siblings.map(([, other]) => orderOf(other))) + 1;
    load["order"] = Math.max(s.next_order ?? 1, after);
  } else {
    load = setPath(load, "power_entity", s.power_entity);
    load = setPath(load, "current_entity", null);
    load = setPath(load, "related_entities", [...s.related_entities]);
  }
  let actionReset = false;
  const action = load["action"];
  const kind = typeof action === "object" && action !== null ? (action as { kind?: unknown }).kind : undefined;
  if (kind === undefined) {
    if (s.default_action !== null) load["action"] = { ...s.default_action };
  } else if (typeof kind !== "string" || !s.kinds.includes(kind)) {
    actionReset = true;
    if (s.default_action === null) delete load["action"];
    else load["action"] = { ...s.default_action };
  }
  next.working.loads[loadId] = load;
  return { draft: next, actionReset };
}

export function reorderTiers(draft: Draft, orderedIds: string[]): Draft {
  const next = copy(draft);
  const levels = orderedIds.map((id) => levelOf(draft.working.tiers[id])).sort((a, b) => a - b);
  orderedIds.forEach((id, index) => {
    const tier = draft.working.tiers[id];
    if (tier !== undefined) next.working.tiers[id] = { ...tier, level: levels[index] };
  });
  return next;
}

export function moveTier(draft: Draft, tierId: string, delta: -1 | 1): Draft {
  const ids = Object.entries(draft.working.tiers)
    .filter(([id]) => !draft.removed.has(id))
    .sort(([, a], [, b]) => levelOf(a) - levelOf(b))
    .map(([id]) => id);
  const from = ids.indexOf(tierId);
  const to = from + delta;
  if (from < 0 || to < 0 || to >= ids.length) return draft;
  const ordered = [...ids];
  [ordered[from], ordered[to]] = [ordered[to] as string, ordered[from] as string];
  return reorderTiers(draft, ordered);
}

export function tierDependants(draft: Draft, tierId: string): string[] {
  return Object.entries(draft.working.loads)
    .filter(([id, load]) => load["tier_id"] === tierId && !draft.removed.has(id))
    .map(([id]) => id);
}

export type RemoveItemPlan = { moveTo: string } | "remove-loads" | { removeGroups: string[] };

const isSourcePlan = (plan: RemoveItemPlan | undefined): plan is { removeGroups: string[] } =>
  typeof plan === "object" && "removeGroups" in plan;

/**
 * Stages a removal and records it as one set for `undoRemoval`. A tier takes its loads along or moves them
 * (`plan`). A source leaves every tier's `allowed_sources` and every group's `members` (no plan means
 * `{removeGroups: []}`), and the groups in `removeGroups` go too. An added item is dropped instead; an added source's
 * bundle is taken back.
 */
export function removeItem(draft: Draft, id: string, plan?: RemoveItemPlan): Draft {
  const next = copy(draft);
  const set: RemovalSet = { moved: {}, removed: [id] };
  if (id in draft.working.tiers && plan !== undefined && !isSourcePlan(plan)) {
    for (const loadId of tierDependants(draft, id)) {
      const load = draft.working.loads[loadId] as Item;
      if (plan === "remove-loads") {
        set.removed.push(loadId);
      } else {
        set.moved[loadId] = String(load["tier_id"]);
        next.working.loads[loadId] = { ...load, tier_id: plan.moveTo };
      }
    }
  }
  if (id in draft.working.sources) {
    const groups = isSourcePlan(plan) ? plan.removeGroups : [];
    if (id in draft.added) {
      unstageSource(next, id);
    } else {
      const pulled = pullSource(next, id);
      if (Object.keys(pulled).length > 0) set.pulled = pulled;
    }
    for (const groupId of groups) {
      if (groupId in next.working.input_groups && !set.removed.includes(groupId)) set.removed.push(groupId);
    }
  }
  for (const gone of set.removed) {
    if (gone in next.added) dropAdded(next, gone);
    else if (kindOf(next, gone) !== undefined) next.removed.add(gone);
  }
  next.removalSets[id] = set;
  return next;
}

export function undoRemoval(draft: Draft, id: string): Draft {
  const set = draft.removalSets[id];
  if (set === undefined || !draft.removed.has(id)) return draft;
  const next = copy(draft);
  for (const gone of set.removed) next.removed.delete(gone);
  for (const [loadId, tierId] of Object.entries(set.moved)) {
    const load = next.working.loads[loadId];
    if (load !== undefined) next.working.loads[loadId] = { ...load, tier_id: tierId };
  }
  for (const [itemId, { key, index }] of Object.entries(set.pulled ?? {})) {
    const kind = kindOf(next, itemId);
    const item = kind === undefined ? undefined : next.working[kind][itemId];
    if (kind === undefined || item === undefined) continue;
    const list = Array.isArray(item[key]) ? [...(item[key] as unknown[])] : [];
    if (list.includes(id)) continue;
    list.splice(Math.min(index, list.length), 0, id);
    next.working[kind][itemId] = { ...item, [key]: list };
  }
  delete next.removalSets[id];
  return next;
}

/** Puts the stored copy back; an added item is dropped, and an added source's bundle is taken back. */
export function revertItem(draft: Draft, id: string): Draft {
  const next = copy(draft);
  const kind: ItemKind | undefined = kindOf(draft, id);
  if (kind === undefined) return next;
  if (kind === "sources" && id in draft.added) {
    unstageSource(next, id);
  } else if (id in draft.added) {
    dropAdded(next, id);
  } else if (id in draft.stored[kind]) {
    next.working[kind][id] = structuredClone(draft.stored[kind][id] as Item);
  }
  return next;
}

export function discard(draft: Draft): Draft {
  return startDraft(draft.stored);
}

export function serialise(draft: Draft): string {
  return JSON.stringify({
    v: STORAGE_VERSION,
    base_revision: draft.stored.revision,
    working: draft.working,
    added: draft.added,
    removed: [...draft.removed],
    removalSets: draft.removalSets,
    addedWith: draft.addedWith,
  });
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

export function restore(config: SiteConfig, raw: string | null): { draft: Draft } | { stale: true } | null {
  if (raw === null) return null;
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(data) || data["v"] !== STORAGE_VERSION) return null;
  const working = data["working"];
  if (
    typeof data["base_revision"] !== "string" ||
    !isRecord(working) ||
    !isRecord(working["options"]) ||
    !isRecord(working["sources"]) ||
    !isRecord(working["input_groups"]) ||
    !isRecord(working["tiers"]) ||
    !isRecord(working["loads"]) ||
    !isRecord(data["added"]) ||
    !Array.isArray(data["removed"]) ||
    !isRecord(data["removalSets"]) ||
    !isRecord(data["addedWith"])
  ) {
    return null;
  }
  if (data["base_revision"] !== config.revision) return { stale: true };
  return {
    draft: {
      stored: config,
      working: working as unknown as Draft["working"],
      added: data["added"] as Draft["added"],
      removed: new Set(data["removed"] as string[]),
      removalSets: data["removalSets"] as Draft["removalSets"],
      addedWith: data["addedWith"] as Draft["addedWith"],
    },
  };
}
