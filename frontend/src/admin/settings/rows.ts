/** Row rendering for the Settings tab: render functions that read the host's state and call its handlers. */

import { html, nothing, type TemplateResult } from "lit";
import type { Lang, Translate } from "../../i18n";
import { renderIcon } from "../../lib/ha-elements";
import type { HomeAssistant } from "../../types/hass";
import type { AdminOverview, Item, ItemType, LoadSuggestion, SiteContext, SiteErrors } from "../ws";
import { fieldsOf } from "./fields/index";
import type { EditorEnv, ItemFields } from "./fields/types";
import { rowSummary, sourceSensors } from "./summaries";
import { isBlank, type Draft } from "./working-copy";

export const HA_PATH = "/config/integrations/integration/load_shedder";

/** What the rows read from, and call on, the Settings element. */
export interface RowHost {
  hass: HomeAssistant;
  entryId?: string;
  draft: Draft;
  ctx: SiteContext;
  errors: SiteErrors;
  resetKey: unknown;
  t: Translate;
  lang: Lang;
  openRows: Set<string>;
  suggestions: Record<string, LoadSuggestion>;
  /** The overview feed and the page clock (ms), for a saved load's "Right now" card. */
  overview?: AdminOverview | undefined;
  now?: number;
  toggle(id: string): void;
}

const NEW_TITLE: Record<ItemType, string> = {
  tier: "admin.settings.new_tier",
  load: "admin.settings.new_load",
  source: "admin.settings.new_source",
  input_group: "admin.settings.new_group",
};

const str = (value: unknown): string => (typeof value === "string" ? value : "");

/** What a row or an item page calls an item: its name, else its target, else what a new one of its kind is called. */
export function itemTitle(type: ItemType | "options", item: Item, t: Translate): string {
  return (
    str(item["name"]) ||
    (type === "options" ? t("admin.settings.section.options") : str(item["entity_id"])) ||
    t(NEW_TITLE[type === "options" ? "load" : type])
  );
}

/** The entities already in use, by the name of the load or source that holds them (`id`'s own are left out). */
export function usedByOf(draft: Draft, id: string, withSources: boolean): Record<string, string> {
  const usedBy: Record<string, string> = {};
  for (const [other, load] of Object.entries(draft.working.loads)) {
    if (other !== id && !draft.removed.has(other) && str(load["entity_id"]) !== "") {
      usedBy[str(load["entity_id"])] = str(load["name"]) || str(load["entity_id"]);
    }
  }
  if (!withSources) return usedBy;
  for (const [other, source] of Object.entries(draft.working.sources)) {
    if (other === id || draft.removed.has(other)) continue;
    for (const sensor of sourceSensors(source)) usedBy[sensor.entity_id] = str(source["name"]) || other;
  }
  return usedBy;
}

export function rowEnv(host: RowHost, id: string, item: Item): EditorEnv {
  const usedBy = usedByOf(host.draft, id, id in host.draft.working.sources);
  const env: EditorEnv = {
    ctx: host.ctx,
    draft: host.draft,
    item,
    id,
    hass: host.hass,
    t: host.t,
    lang: host.lang,
    usedBy,
    resetKey: host.resetKey,
    ...(host.entryId === undefined ? {} : { entryId: host.entryId }),
  };
  if (host.overview !== undefined) {
    env.overview = host.overview;
    env.now = new Date(host.now === undefined || host.now === 0 ? Date.now() : host.now);
  }
  const suggestion = host.suggestions[id];
  if (suggestion !== undefined) env.suggestion = suggestion;
  if (id in host.draft.working.loads && !(id in host.draft.added)) {
    const live = host.overview?.loads.find((load) => load.id === id);
    if (live !== undefined) {
      env.live = live;
      env.now = new Date(host.now === undefined || host.now === 0 ? Date.now() : host.now);
    }
  }
  return env;
}

export function fieldsFor(host: RowHost, type: ItemType | "options", id: string, item: Item): ItemFields {
  const fields = fieldsOf(type, item);
  if (type !== "load" || id in host.draft.stored.loads || !isBlank(item["entity_id"])) return fields;
  return {
    ...fields,
    fields: fields.fields.filter((f) => f.key === "entity_id" || f.key === "tier_id"),
    special: [],
  };
}

export function badge(icon: string, text: string, problem = false): TemplateResult {
  return html`<span class="ls-badge ${problem ? "ls-problem" : ""}">${renderIcon(icon)}${text}</span>`;
}

/** The site options row: title, state words and the options editor, open. */
export function renderRow(host: RowHost, id: "options", item: Item, changed: Set<string>): TemplateResult {
  const { t } = host;
  const open = host.openRows.has(id);
  const problems = Object.keys(host.errors[id] ?? {}).length;
  return html`<div class="ls-item" data-row=${id}>
    <div class="ls-row">
      <button
        type="button"
        class="ls-row-toggle"
        aria-expanded=${open ? "true" : "false"}
        @click=${() => host.toggle(id)}
      >
        <strong><bdi>${itemTitle("options", item, t)}</bdi></strong>
        <span class="ls-secondary"><bdi>${rowSummary("options", item, host.ctx, t, host.lang)}</bdi></span>
      </button>
      ${changed.has(id) ? badge("mdi:pencil", t("admin.settings.changed")) : nothing}
      ${
        problems === 0
          ? nothing
          : badge(
              "mdi:alert-circle-outline",
              t(problems === 1 ? "admin.settings.problem" : "admin.settings.problems", { count: problems }),
              true
            )
      }
    </div>
    ${
      open
        ? html`<ls-admin-item-editor
            .fields=${fieldsFor(host, "options", id, item)}
            .env=${rowEnv(host, id, item)}
            .errors=${host.errors[id] ?? {}}
            .resetKey=${host.resetKey}
          ></ls-admin-item-editor>`
        : nothing
    }
  </div>`;
}
