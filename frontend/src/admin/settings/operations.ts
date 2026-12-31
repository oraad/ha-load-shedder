/**
 * Pure operations on the working copy: additions, removals with their dependants, tier reorders, reverts and the
 * draft's round trip through `sessionStorage`. Each returns a new `Draft` and never changes its input.
 */

import type { InferSourceAnswer, Item, ItemChange, LoadSuggestion, SiteConfig, SiteContext } from "../ws";
import {
  EDITED_KINDS,
  kindOf,
  newId,
  setPath,
  startDraft,
  type Bundle,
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

/** Puts back the working copies of `before` in `next`; `null` drops an item that did not exist. */
function putBack(next: Draft, before: Record<string, Item | null>): void {
  for (const [id, item] of Object.entries(before)) {
    if (item === null) {
      dropAdded(next, id);
      continue;
    }
    const kind = kindOf(next, id);
    if (kind !== undefined) next.working[kind][id] = structuredClone(item);
  }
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

/**
 * Stages an added source with the changes `infer_source` returned beside it (a new group, a joined group, the other
 * source of a shared input), and records them as the source's bundle so removing or reverting it takes them back.
 */
export function addSource(draft: Draft, id: string, answer: InferSourceAnswer): Draft {
  const next = copy(draft);
  next.working.sources[id] = structuredClone(answer.data);
  next.added[id] = "source";
  if (answer.items.length === 0) return next;
  const bundle: Bundle = { items: structuredClone(answer.items), before: {} };
  for (const change of answer.items) {
    if (change.op === "remove") continue;
    const kind = kindOf(next, change.id);
    if (!(change.id in bundle.before)) {
      bundle.before[change.id] = kind === undefined ? null : structuredClone(next.working[kind][change.id] as Item);
    }
    if (change.op === "add") {
      const [, target] = EDITED_KINDS.find(([type]) => type === change.type) as (typeof EDITED_KINDS)[number];
      next.working[target][change.id] = structuredClone(change.data);
      next.added[change.id] = change.type;
    } else if (kind !== undefined) {
      next.working[kind][change.id] = patched(next.working[kind][change.id] as Item, change);
    }
  }
  next.addedWith[id] = bundle;
  return next;
}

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

/** A copy of `item` without `id` in the list at `key`. */
const without = (item: Item, key: string, id: string): Item => ({
  ...item,
  [key]: (Array.isArray(item[key]) ? (item[key] as unknown[]) : []).filter((value) => value !== id),
});

/**
 * Stages a removal and records it as one set for `undoRemoval`. A tier takes its loads along or moves them
 * (`plan`); a source given `{removeGroups}` leaves every tier's `allowed_sources` and every group's `members`, and the
 * listed groups go too. An added item is dropped instead; an added source with a bundle puts its `before` back.
 */
export type RemoveItemPlan = { moveTo: string } | "remove-loads" | { removeGroups: string[] };

const isSourcePlan = (plan: RemoveItemPlan | undefined): plan is { removeGroups: string[] } =>
  typeof plan === "object" && "removeGroups" in plan;

export function removeItem(draft: Draft, id: string, plan?: RemoveItemPlan): Draft {
  const next = copy(draft);
  const set: RemovalSet = { moved: {}, removed: [id] };
  const bundle = draft.addedWith[id];
  if (id in draft.added && bundle !== undefined) putBack(next, bundle.before);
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
  if (id in draft.working.sources && isSourcePlan(plan)) {
    const before: Record<string, Item> = {};
    const { tiers, groups } = sourceDependants(next, id);
    for (const tierId of tiers) {
      const tier = next.working.tiers[tierId] as Item;
      before[tierId] = tier;
      next.working.tiers[tierId] = without(tier, "allowed_sources", id);
    }
    for (const groupId of groups) {
      const group = next.working.input_groups[groupId] as Item;
      before[groupId] = group;
      next.working.input_groups[groupId] = without(group, "members", id);
    }
    for (const groupId of plan.removeGroups) {
      if (groupId in next.working.input_groups && !set.removed.includes(groupId)) set.removed.push(groupId);
    }
    if (Object.keys(before).length > 0) set.before = before;
  }
  for (const gone of set.removed) {
    if (gone in next.added) dropAdded(next, gone);
    else next.removed.add(gone);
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
  for (const [itemId, item] of Object.entries(set.before ?? {})) {
    const kind = kindOf(next, itemId);
    if (kind !== undefined) next.working[kind][itemId] = item;
  }
  delete next.removalSets[id];
  return next;
}

/** Puts the stored copy back; an added item is dropped, and an added source's bundle restores what it changed. */
export function revertItem(draft: Draft, id: string): Draft {
  const next = copy(draft);
  const kind: ItemKind | undefined = kindOf(draft, id);
  if (kind === undefined) return next;
  if (id in draft.added) {
    const bundle = draft.addedWith[id];
    if (bundle !== undefined) putBack(next, bundle.before);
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
