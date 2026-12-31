import type { Item, ItemType, SiteContext } from "../../ws";
import type { FieldRef } from "../working-copy";
import { LOAD_FIELDS } from "./load";
import { OPTIONS_FIELDS } from "./options";
import { TIER_FIELDS } from "./tier";
import { isVisible, resolveDefault, type ItemFields } from "./types";

/** The field list of an item type; it is the same list for every item, visibility is decided per item. */
export function fieldsOf(type: ItemType | "options", _item: Item): ItemFields {
  if (type === "options") return OPTIONS_FIELDS;
  if (type === "tier") return TIER_FIELDS;
  if (type === "load") return LOAD_FIELDS;
  throw new Error(`no editor fields for ${type}`);
}

/**
 * The stored keys of the fields visible under `ctx`, with their defaults resolved, as the diff of `working-copy.ts`
 * needs them. A load also has `action`, which is sent whole.
 */
export function fieldRefs(type: ItemType | "options", item: Item, ctx: SiteContext): FieldRef[] {
  if (type === "source" || type === "input_group") return [];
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
  return refs;
}
