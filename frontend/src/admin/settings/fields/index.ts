import type { Item, ItemType, SiteContext } from "../../ws";
import { foldSectionRefs, type FieldRef } from "../working-copy";
import { GROUP_FIELDS } from "./input-group";
import { LOAD_FIELDS } from "./load";
import { OPTIONS_FIELDS } from "./options";
import { sourceFields } from "./source";
import { TIER_FIELDS } from "./tier";
import { isVisible, resolveDefault, type ItemFields } from "./types";

/** The field list of an item type; a source's depends on its kind, visibility is decided per item. */
export function fieldsOf(type: ItemType | "options", item: Item): ItemFields {
  if (type === "options") return OPTIONS_FIELDS;
  if (type === "tier") return TIER_FIELDS;
  if (type === "load") return LOAD_FIELDS;
  if (type === "source") return sourceFields(item["kind"]);
  if (type === "input_group") return GROUP_FIELDS;
  throw new Error(`no editor fields for ${type}`);
}

/**
 * The stored keys of the fields visible under `ctx`, with their defaults resolved, as the diff of `working-copy.ts`
 * needs them. A load also has `action`, which is sent whole; a source's `flow`, `voltage`, `battery` and `evidence`
 * fields fold into one whole ref each.
 */
export function fieldRefs(type: ItemType | "options", item: Item, ctx: SiteContext): FieldRef[] {
  const list = fieldsOf(type, item);
  const refs: FieldRef[] = list.fields
    .filter((field) => isVisible(field, ctx, item))
    .map((field) => {
      const ref: FieldRef = { key: field.key };
      const value = resolveDefault(field, ctx, item);
      if (value !== undefined) ref.default = value;
      if (field.clearable !== undefined) ref.clearable = field.clearable;
      return ref;
    });
  if (type === "load") refs.push({ key: "action" });
  for (const key of (list.special ?? []).flatMap((piece) => piece.refs ?? [])) refs.push({ key });
  const seen = new Set<string>();
  return foldSectionRefs(type, refs).filter((ref) => !seen.has(ref.key) && seen.add(ref.key));
}
