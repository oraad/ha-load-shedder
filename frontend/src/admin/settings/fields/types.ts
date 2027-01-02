/** Field descriptors: what an item editor renders, and what the diff of `working-copy.ts` needs from the same list. */

import type { nothing, TemplateResult } from "lit";
import type { Lang, Translate } from "../../../i18n";
import type { HomeAssistant } from "../../../types/hass";
import type { EntityFilter } from "../../controls/entity-search";
import type { AdminLoad, AdminOverview, ErrorLimit, Item, ItemType, LoadSuggestion, SiteContext } from "../../ws";
import type { Draft, FieldRef } from "../working-copy";

export interface EditorEnv {
  ctx: SiteContext;
  draft: Draft;
  item: Item;
  id: string;
  hass: HomeAssistant;
  t: Translate;
  lang: Lang;
  /** The latest `suggest_load` answer for a load's current target. */
  suggestion?: LoadSuggestion;
  /** Entity id → name of the working load that already targets it, for the load target picker. */
  usedBy?: Record<string, string>;
  /** The draft generation: a field that holds typed text drops it when this changes (Discard). */
  resetKey?: unknown;
  /** The config entry the editor belongs to, for the commands an editor piece calls itself. */
  entryId?: string;
  /** A saved load's row of the overview feed; set only for a load the feed lists, never for a new one. */
  live?: AdminLoad;
  /** The page clock the row lines already use. */
  now?: Date;
  /** The overview feed, for the state words of the devices a page lists. */
  overview?: AdminOverview;
  /** Server errors (key → code) on the keys a piece lists in `own`; set only for that piece's render. */
  errors?: Record<string, string>;
  /** The limits of this item's range errors, by key; set with `errors`. */
  errorLimits?: Record<string, ErrorLimit>;
}

export interface FieldChoiceSpec {
  /** A number for a stored sign (1, -1); the field maps the chosen option back to it. */
  value: string | number;
  /** Shown in front of the name by a `badged` display. */
  badge?: string;
  /** An i18n key for a static list; already-translated text for the lists built at run time. */
  label: string;
}

export interface FieldDescriptor extends FieldRef {
  key: string;
  control: "number" | "text" | "time" | "choice" | "toggle" | "sensor";
  multiple?: boolean;
  topic: string;
  advanced?: boolean;
  /** An i18n key. */
  label: string;
  unit?: string | ((env: EditorEnv) => string);
  /** `min` and `max` feed the drift test only; they are never passed to the control. */
  min?: number;
  max?: number | ((env: EditorEnv) => number);
  step?: number | "any";
  scale?: number;
  /** A function takes the context and the item, never the whole env, so `fieldRefs` can resolve it. */
  default?: unknown;
  clearable?: boolean;
  /** Static labels are i18n keys; `"tiers"`, `"tier_sources"` and functions give ready text. */
  choices?: FieldChoiceSpec[] | "tiers" | "tier_sources" | ((env: EditorEnv) => FieldChoiceSpec[]);
  filter?: EntityFilter;
  /** Reads only the context and the item's own values, so `fieldRefs` can decide it without the rest of the env. */
  visible?: (ctx: SiteContext, item: Item) => boolean;
  /** Defaults to the key and its first part. */
  errorKeys?: string[];
  /** Card layout: an i18n key of the sub-heading this field sits under inside its card. */
  sub?: string;
  /** Card layout: an i18n key of the collapsed line ("More ...") this field sits behind. */
  more?: string;
  /** Card layout: beside the next `pair` field on wide screens; `"group"` puts a whole run of them in one row. */
  pair?: boolean | "group";
  /** Text under the control: an i18n key, or a function giving ready text (or nothing). */
  help?: string | ((env: EditorEnv) => string | undefined);
  /** An i18n key, shown while the control is empty. */
  placeholder?: string;
  /** A choice drawn as `ls-segmented`, or as a box with a badge; a multiple choice as chips with a button to add the free ones; "chip": a single sensor as a chip with its live value; "toggles": a multiple choice as one chip per choice, pressed while chosen. */
  display?: "segmented" | "chips" | "badged" | "chip" | "toggles";
  /** Chips: an i18n key, the text of the add button. */
  addLabel?: string;
  /** Keep the label for assistive technology only, where the card draws its own caption. */
  labelHidden?: boolean;
  /** A sensor box that shows the entity id as secondary text under it. */
  secondary?: "entity_id";
}

/** A piece of an editor that is not one field: the tier preset, the load action, a state map. */
export interface SpecialPiece {
  topic: string;
  key: string;
  render: (env: EditorEnv, update: (key: string, value: unknown) => void) => TemplateResult | typeof nothing;
  errorKeys: string[];
  /** Stored keys whose errors the piece shows itself, under their controls, through `env.errors`. */
  own?: string[];
  /** How the piece's box shows a number, for a range error the editor places under it; without it the server's unit. */
  limitDisplay?: (env: EditorEnv) => { scale?: number; unit?: string };
  visible?: (env: EditorEnv) => boolean;
  /** Set for a piece that belongs in a collapsed Advanced topic. */
  advanced?: boolean;
  /** The stored keys the piece writes, for the diff; `fieldRefs` adds them to those of the fields. */
  refs?: string[];
  /** The key of the field this piece renders in front of; without it a piece follows all the fields of its topic. */
  before?: string;
  /** Card layout, as on a field. */
  sub?: string;
  more?: string;
  pair?: boolean | "group";
}

/** What a card shows besides its fields. */
export interface TopicSpec {
  /** An i18n key: one line under the card's heading. */
  help?: string;
  /** The card spans the whole row. */
  wide?: boolean;
  /** The topic's piece draws its own card: the editor adds no heading and no frame around it. */
  bare?: boolean;
  /** A switch as the card's first control: the other entries show only while it is on. */
  gate?: { key: string; label: string; helpOff: string };
}

export interface ItemFields {
  type: ItemType | "options";
  topics: string[];
  fields: FieldDescriptor[];
  special?: SpecialPiece[];
  /** Topics as cards in a grid instead of plain sections. */
  cards?: boolean;
  topicSpecs?: Record<string, TopicSpec>;
}

export function resolve<T>(value: T | ((env: EditorEnv) => T) | undefined, env: EditorEnv): T | undefined {
  return typeof value === "function" ? (value as (env: EditorEnv) => T)(env) : value;
}

/** A default that is a function of the context and the item is resolved here; a default is never itself a function. */
export function resolveDefault(field: FieldDescriptor, ctx: SiteContext, item: Item): unknown {
  const value = field.default;
  return typeof value === "function" ? (value as (c: SiteContext, i: Item) => unknown)(ctx, item) : value;
}

export function isVisible(field: FieldDescriptor, ctx: SiteContext, item: Item): boolean {
  return field.visible === undefined || field.visible(ctx, item);
}
