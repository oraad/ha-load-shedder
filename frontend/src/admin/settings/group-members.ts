import type { Draft } from "./working-copy";
import type { InferGroupRequest, Item } from "../ws";

export const nameOf = (id: string, item: Item | undefined): string => {
  const name = item?.["name"];
  return typeof name === "string" && name !== "" ? name : id;
};

/** The ids in a group's `members`. */
export const memberIds = (group: Item | undefined): string[] =>
  Array.isArray(group?.["members"]) ? (group["members"] as unknown[]).map(String) : [];

/** The grid and generator members of a group, with the kinds the working copy gives them (a staged source counts). */
export function externalMembers(draft: Draft, group: Item): InferGroupRequest["members"] {
  const out: InferGroupRequest["members"] = [];
  for (const id of memberIds(group)) {
    const kind = draft.working.sources[id]?.["kind"];
    if (kind === "grid" || kind === "generator") out.push({ id, kind });
  }
  return out;
}
