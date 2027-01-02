/** What the Import page says about a dry run: the server's answer put into the panel's words. No rule of its own. */

import type { Lang, Translate } from "../../i18n";
import { errorText } from "../settings/errors";
import { fieldsOf } from "../settings/fields";
import type { ImportBlocker, ImportDiffItem, ImportPreview, ItemType } from "../ws";

type Kind = ItemType | "options";

/** How the panel names a setting, and how its box shows a number (for a range error's limits). */
export interface FieldInfo {
  label: string;
  scale?: number;
  unit?: string;
}

/** Looks a stored key of an item type up in the panel's field lists; `undefined` when the panel has no label for it. */
export type FieldInfoOf = (type: Kind, key: string, t: Translate) => FieldInfo | undefined;

export interface PreviewItem {
  title: string;
  /** The kind in words: "power source", "load". */
  kind: string;
  /** The changed settings by their labels, joined; empty for an added or removed item. */
  detail: string;
}

export interface ProblemItem {
  title: string;
  lines: string[];
}

export interface PreviewModel {
  groups: {
    added: PreviewItem[];
    changed: PreviewItem[];
    removed: PreviewItem[];
    /** The changed site options by their labels, joined. */
    options: string;
    /** How many labels `options` names. */
    optionCount: number;
  };
  /** What stops the import, in words; empty for a file that can be imported. */
  blockerLines: string[];
  /** "This file can't be imported" belongs above the lines (not for a file that is no settings file at all). */
  blockerHeading: boolean;
  problemItems: ProblemItem[];
  /** Field errors over all items, for "The file has {count} problems". */
  problemCount: number;
  canReplace: boolean;
}

/** What the page takes from the file itself: names by the file's ids, which the server's blockers speak in. */
export interface PreviewContext {
  lang?: Lang;
  titles?: Record<string, string>;
  types?: Record<string, string>;
}

const SOURCE_KINDS = ["grid", "generator", "battery", "solar"];
const ITEM_TYPES = ["source", "input_group", "tier", "load"];
const OTHER = "admin.import.other_settings";

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const text = (value: unknown): string => (typeof value === "string" ? value : "");

function listsOf(type: Kind) {
  return type === "source" ? SOURCE_KINDS.map((kind) => fieldsOf("source", { kind })) : [fieldsOf(type, {})];
}

/** The label of a stored key: the field's own, or, for a key that holds several fields, the card they sit in. */
export const fieldInfoOf: FieldInfoOf = (type, key, t) => {
  const known = (label: string): string | undefined => (t(label) === label ? undefined : t(label));
  const lists = listsOf(type);
  for (const list of lists) {
    const exact = list.fields.find((field) => field.key === key || (field.errorKeys ?? []).includes(key));
    const label = exact === undefined ? undefined : known(exact.label);
    if (exact !== undefined && label !== undefined) {
      const info: FieldInfo = { label };
      if (exact.scale !== undefined) info.scale = exact.scale;
      if (typeof exact.unit === "string") info.unit = exact.unit;
      return info;
    }
  }
  const inside = (candidate: string): boolean => candidate.startsWith(`${key}.`) || candidate.startsWith(`${key}:`);
  for (const list of lists) {
    const children = list.fields.filter((field) => inside(field.key));
    const only = children.length === 1 ? children[0] : undefined;
    if (only !== undefined) {
      const label = known(only.label);
      if (label !== undefined) return { label };
    }
    const topic = children[0]?.topic;
    if (topic !== undefined) {
      const label = known(`admin.settings.topic.${type}.${topic}`);
      if (label !== undefined) return { label };
    }
  }
  for (const list of lists) {
    const piece = (list.special ?? []).find(
      (special) => special.key === key || (special.refs ?? []).some((ref) => ref === key || inside(ref))
    );
    if (piece !== undefined) {
      const label = known(`admin.settings.topic.${type}.${piece.topic}`);
      if (label !== undefined) return { label };
    }
  }
  return undefined;
};

/** The names and types of the items of an exported file, by the file's ids; a stranger's file gives nothing. */
export function documentIndex(document: unknown): { titles: Record<string, string>; types: Record<string, string> } {
  const titles: Record<string, string> = {};
  const types: Record<string, string> = {};
  const items = isObject(document) && Array.isArray(document["subentries"]) ? document["subentries"] : [];
  for (const item of items) {
    if (!isObject(item) || text(item["subentry_id"]) === "") continue;
    const id = text(item["subentry_id"]);
    const data = isObject(item["data"]) ? item["data"] : {};
    const title = text(data["name"]) || text(data["entity_id"]);
    if (title !== "") titles[id] = title;
    const type = text(item["subentry_type"]);
    if (ITEM_TYPES.includes(type)) types[id] = type;
  }
  return { titles, types };
}

interface BlockerTools {
  list: (values: string[]) => string;
  names: (ids: string[] | undefined) => string[];
  add: (line: string) => void;
  t: Translate;
  heading: () => void;
}

function describeBlocker(blocker: ImportBlocker, tools: BlockerTools): void {
  const { t, list, names, add } = tools;
  const notAFile = () => add(t("admin.import.error.not_a_file"));
  switch (blocker.code) {
    case "unsupported_version":
      add(t("admin.import.error.newer_version"));
      return;
    case "unknown_entities":
      tools.heading();
      add(t("admin.import.error.unknown_entities", { entities: list(blocker.entity_ids ?? []) }));
      return;
    case "id_clash": {
      const found = names(blocker.ids);
      if (found.length === 0) return notAFile();
      tools.heading();
      add(t("admin.import.error.id_clash", { site: blocker.site ?? "", names: list(found) }));
      return;
    }
    case "invalid_format": {
      const found = names(blocker.ids);
      if (found.length === 0) return notAFile();
      tools.heading();
      add(t("admin.import.error.retyped", { names: list(found) }));
      return;
    }
    default:
      notAFile();
  }
}

/** Put a dry run into words; `fieldInfo` says how the panel names a setting. */
export function previewModel(
  preview: ImportPreview,
  t: Translate,
  fieldInfo: FieldInfoOf,
  context: PreviewContext = {}
): PreviewModel {
  const lang = context.lang ?? "en";
  const { diff } = preview;
  const list = (values: string[]): string => new Intl.ListFormat(lang, { type: "unit", style: "short" }).format(values);
  const labelListOf = (type: Kind, keys: string[]): string[] => {
    const labels: string[] = [];
    for (const key of keys) {
      const label = fieldInfo(type, key, t)?.label ?? t(OTHER);
      if (!labels.includes(label)) labels.push(label);
    }
    return labels;
  };
  const labelsOf = (type: Kind, keys: string[]): string => list(labelListOf(type, keys));
  const optionLabels = labelListOf("options", diff.options);
  const row = (item: ImportDiffItem, detail: string): PreviewItem => ({
    title: item.title,
    kind: t(`admin.import.kind.${item.type}`),
    detail,
  });
  const groups = {
    added: diff.added.map((item) => row(item, "")),
    changed: diff.changed.map((item) => row(item, labelsOf(item.type, item.keys ?? []))),
    removed: diff.removed.map((item) => row(item, "")),
    options: list(optionLabels),
    optionCount: optionLabels.length,
  };

  const lines: string[] = [];
  let blockerHeading = false;
  const tools: BlockerTools = {
    list,
    t,
    names: (ids) => (ids ?? []).flatMap((id) => (context.titles?.[id] === undefined ? [] : [context.titles[id]])),
    add: (line) => {
      if (!lines.includes(line)) lines.push(line);
    },
    heading: () => {
      blockerHeading = true;
    },
  };
  for (const blocker of preview.blockers) describeBlocker(blocker, tools);

  const known = [...diff.added, ...diff.changed];
  const titleOf = (id: string): string =>
    id === "options"
      ? t("admin.settings.section.options")
      : (known.find((item) => item.id === id)?.title ?? context.titles?.[id] ?? t("admin.import.other_items"));
  const typeOf = (id: string): Kind =>
    id === "options"
      ? "options"
      : ((known.find((item) => item.id === id)?.type ?? context.types?.[id] ?? "load") as Kind);
  const problemItems: ProblemItem[] = [];
  let problemCount = 0;
  for (const [id, fields] of Object.entries(preview.errors)) {
    const entries = Object.entries(fields);
    if (entries.length === 0) continue;
    const type = typeOf(id);
    problemItems.push({
      title: titleOf(id),
      lines: entries.map(([key, code]) => {
        problemCount += 1;
        const info = fieldInfo(type, key, t);
        const display = {
          lang,
          ...(info?.scale === undefined ? {} : { scale: info.scale }),
          ...(info?.unit === undefined ? {} : { unit: info.unit }),
        };
        const message = errorText(t, code, preview.error_limits[id]?.[key], display);
        return info === undefined ? message : `${info.label}: ${message}`;
      }),
    });
  }

  return {
    groups,
    blockerLines: lines,
    blockerHeading,
    problemItems,
    problemCount,
    canReplace: preview.blockers.length === 0 && problemItems.length === 0,
  };
}
