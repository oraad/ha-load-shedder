import { html } from "lit";
import defaults from "../defaults.json";
import "../ls-admin-group-input";
import "../ls-admin-group-position";
import { getPath } from "../working-copy";
import { choicesOf, numberSpec, type JsonField } from "./spec";
import type { EditorEnv, FieldChoiceSpec, FieldDescriptor, ItemFields, SpecialPiece } from "./types";

const spec = defaults.input_group as unknown as Record<string, JsonField>;
const label = (path: string): string => `admin.field.input_group.${path}`;
const get = (path: string): JsonField => spec[path] ?? {};

const nameOf = (id: string, item: Record<string, unknown> | undefined): string => {
  const name = item?.["name"];
  return typeof name === "string" && name !== "" ? name : id;
};
const membersOf = (item: Record<string, unknown>): string[] =>
  Array.isArray(item["members"]) ? (item["members"] as unknown[]).map(String) : [];

/** The grid and generator sources of the working copy that no other group holds, plus the group's own members. */
const memberChoices = (env: EditorEnv): FieldChoiceSpec[] => {
  const { sources, input_groups: groups } = env.draft.working;
  const taken = new Set(
    Object.entries(groups)
      .filter(([id]) => id !== env.id && !env.draft.removed.has(id))
      .flatMap(([, group]) => membersOf(group))
  );
  const own = new Set(membersOf(env.item));
  return Object.entries(sources)
    .filter(([id, item]) => {
      if (own.has(id)) return true;
      return !env.draft.removed.has(id) && ["grid", "generator"].includes(String(item["kind"])) && !taken.has(id);
    })
    .map(([id, item]) => ({ value: id, label: nameOf(id, item) }));
};

const preferredChoices = (env: EditorEnv): FieldChoiceSpec[] =>
  membersOf(env.item).map((id) => ({ value: id, label: nameOf(id, env.draft.working.sources[id]) }));

const hasPresent = (path: string) => (_ctx: unknown, item: Record<string, unknown>) =>
  getPath(item, path) !== undefined;

const onPiece =
  (update: (key: string, value: unknown) => void) =>
  (e: CustomEvent<{ key: string; value: unknown }>): void => {
    e.stopPropagation();
    update(e.detail.key, e.detail.value);
  };

const MORE = "admin.settings.more.input_sensors";

const GROUP_INPUT: SpecialPiece = {
  topic: "mode",
  more: MORE,
  before: "input_present.threshold",
  key: "input_present",
  errorKeys: ["input_present"],
  refs: [
    "input_present.entity_id",
    "input_present.role",
    "input_present.threshold",
    "input_present.on_states",
    "input_present.max_age_s",
  ],
  render: (env, update) =>
    html`<ls-admin-group-input .env=${env} @ls-piece-update=${onPiece(update)}></ls-admin-group-input>`,
};

const POSITION: SpecialPiece = {
  topic: "mode",
  more: MORE,
  key: "position",
  errorKeys: ["position"],
  refs: ["position"],
  render: (env, update) =>
    html`<ls-admin-group-position .env=${env} @ls-piece-update=${onPiece(update)}></ls-admin-group-position>`,
};

const presentField = (path: string, extra: Partial<FieldDescriptor>): FieldDescriptor => ({
  key: path,
  control: "number",
  topic: "mode",
  more: MORE,
  label: label(path),
  errorKeys: [path, "input_present"],
  ...numberSpec(get(path)),
  ...extra,
});

export const GROUP_FIELDS: ItemFields = {
  type: "input_group",
  cards: true,
  topics: ["members", "mode"],
  fields: [
    { key: "name", control: "text", topic: "members", label: label("name") },
    {
      key: "members",
      control: "choice",
      multiple: true,
      topic: "members",
      label: label("members"),
      choices: memberChoices,
      display: "chips",
      addLabel: "admin.field.input_group.add_source",
      help: "admin.help.input_group.members",
    },
    presentField("input_present.threshold", { visible: hasPresent("input_present.threshold") }),
    presentField("input_present.on_states", {
      control: "text",
      multiple: true,
      visible: hasPresent("input_present.on_states"),
    }),
    presentField("input_present.max_age_s", { visible: hasPresent("input_present.entity_id") }),
    {
      key: "mode",
      control: "choice",
      topic: "mode",
      label: label("mode"),
      choices: choicesOf("group_mode", ["manual", "ats"]),
      default: get("mode").default,
      display: "segmented",
      labelHidden: true,
      help: "admin.help.input_group.mode",
    },
    {
      key: "preferred",
      control: "choice",
      topic: "mode",
      label: label("preferred"),
      choices: preferredChoices,
      help: "admin.help.input_group.preferred",
      visible: (_ctx, item) => (item["mode"] ?? "manual") === "ats",
    },
  ],
  special: [GROUP_INPUT, POSITION],
};
