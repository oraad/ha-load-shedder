/**
 * Pure operations on the working copy: additions, removals with their dependants, tier reorders, reverts and the
 * draft's round trip through `sessionStorage`. Each returns a new `Draft` and never changes its input.
 */

import type { Item, ItemType, LoadSuggestion, SiteConfig, SiteContext } from "../ws";
import { newId, setPath, startDraft, type Draft, type RemovalSet } from "./working-copy";

const STORAGE_VERSION = 1;

function copy(draft: Draft): Draft {
  return {
    stored: draft.stored,
    working: {
      options: draft.working.options,
      tiers: { ...draft.working.tiers },
      loads: { ...draft.working.loads },
    },
    added: { ...draft.added },
    removed: new Set(draft.removed),
    removalSets: { ...draft.removalSets },
  };
}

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

export function removeItem(draft: Draft, id: string, plan?: { moveTo: string } | "remove-loads"): Draft {
  const next = copy(draft);
  const set: RemovalSet = { moved: {}, removed: [id] };
  if (id in draft.working.tiers && plan !== undefined) {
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
  for (const gone of set.removed) {
    if (gone in draft.added) {
      delete next.working.tiers[gone];
      delete next.working.loads[gone];
      delete next.added[gone];
    } else {
      next.removed.add(gone);
    }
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
  delete next.removalSets[id];
  return next;
}

export function revertItem(draft: Draft, id: string): Draft {
  const next = copy(draft);
  const kinds: [ItemType, "tiers" | "loads"][] = [
    ["tier", "tiers"],
    ["load", "loads"],
  ];
  for (const [type, kind] of kinds) {
    if (!(id in draft.working[kind])) continue;
    if (draft.added[id] === type) {
      delete next.working[kind][id];
      delete next.added[id];
    } else if (id in draft.stored[kind]) {
      next.working[kind][id] = structuredClone(draft.stored[kind][id] as Item);
    }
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
    !isRecord(working["tiers"]) ||
    !isRecord(working["loads"]) ||
    !isRecord(data["added"]) ||
    !Array.isArray(data["removed"]) ||
    !isRecord(data["removalSets"])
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
    },
  };
}
