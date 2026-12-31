/** Row rendering for the Settings tab: render functions that read the host's state and call its handlers. */

import { html, nothing, type TemplateResult } from "lit";
import type { Lang, Translate } from "../../i18n";
import { renderIcon } from "../../lib/ha-elements";
import type { HomeAssistant } from "../../types/hass";
import type { Item, ItemType, LoadSuggestion, SiteContext, SiteErrors } from "../ws";
import { fieldsOf } from "./fields/index";
import type { EditorEnv, ItemFields } from "./fields/types";
import { groupSensors, rowSummary, sourceSensors } from "./summaries";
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
  menuFor: string | undefined;
  resetNotices: Set<string>;
  failedRows: Set<string>;
  suggestions: Record<string, LoadSuggestion>;
  toggle(id: string): void;
  openMenu(id: string): void;
  closeMenu(id: string): void;
  onRemove(id: string): void;
  onRevert(id: string): void;
  onUndo(id: string): void;
  leave(event: Event): void;
}

const NEW_TITLE: Record<ItemType, string> = {
  tier: "admin.settings.new_tier",
  load: "admin.settings.new_load",
  source: "admin.settings.new_source",
  input_group: "admin.settings.new_group",
};

const str = (value: unknown): string => (typeof value === "string" ? value : "");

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
  const suggestion = host.suggestions[id];
  if (suggestion !== undefined) env.suggestion = suggestion;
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

export function renderMenu(host: RowHost, id: string, added: boolean): TemplateResult {
  const { t } = host;
  const open = host.menuFor === id;
  return html`<button
      type="button"
      class="ls-menu-trigger"
      aria-haspopup="true"
      aria-expanded=${open ? "true" : "false"}
      aria-label=${t("admin.settings.row_menu")}
      @click=${() => (open ? host.closeMenu(id) : host.openMenu(id))}
    >
      ⋮
    </button>
    ${
      open
        ? html`<div
            class="ls-menu"
            @keydown=${(e: KeyboardEvent) => {
              if (e.key !== "Escape") return;
              e.stopPropagation();
              host.closeMenu(id);
            }}
          >
            <button type="button" data-action="remove" @click=${() => host.onRemove(id)}>
              ${t("admin.settings.remove")}
            </button>
            <button type="button" data-action="revert" @click=${() => host.onRevert(id)}>
              ${t("admin.settings.revert")}
            </button>
            ${added ? nothing : renderHaLink(host)}
          </div>`
        : nothing
    }`;
}

export function renderHaLink(host: RowHost): TemplateResult {
  return html`<a data-action="open-in-ha" href=${HA_PATH} @click=${host.leave}
    >${host.t("admin.settings.open_in_ha")}</a
  >`;
}

/** One editable row: title, state words, menu and, when open, the item editor. */
export function renderRow(
  host: RowHost,
  type: ItemType | "options",
  id: string,
  item: Item,
  changed: Set<string>
): TemplateResult {
  const { t, draft } = host;
  const added = id in draft.added;
  const removed = draft.removed.has(id);
  const open = host.openRows.has(id) && !removed;
  const problems = Object.keys(host.errors[id] ?? {}).length;
  const title =
    str(item["name"]) ||
    (type === "options" ? t("admin.settings.section.options") : str(item["entity_id"])) ||
    t(NEW_TITLE[type === "options" ? "load" : type]);
  return html`<div class="ls-item ${removed ? "ls-removed" : ""}" data-row=${id}>
    <div class="ls-row">
      <button
        type="button"
        class="ls-row-toggle"
        aria-expanded=${open ? "true" : "false"}
        @click=${() => host.toggle(id)}
      >
        <strong><bdi>${title}</bdi></strong>
        <span class="ls-secondary"><bdi>${rowSummary(type, item, host.ctx, t, host.lang)}</bdi></span>
      </button>
      ${changed.has(id) && !removed ? badge("mdi:pencil", t("admin.settings.changed")) : nothing}
      ${
        problems === 0
          ? nothing
          : badge(
              "mdi:alert-circle-outline",
              t(problems === 1 ? "admin.settings.problem" : "admin.settings.problems", { count: problems }),
              true
            )
      }
      ${removed ? badge("mdi:close-circle", t("admin.settings.will_be_removed")) : nothing}
      ${
        removed && id in draft.removalSets
          ? html`<button type="button" data-action="undo" @click=${() => host.onUndo(id)}>
              ${t("admin.settings.undo")}
            </button>`
          : nothing
      }
      ${type === "options" || removed ? nothing : renderMenu(host, id, added)}
    </div>
    ${host.resetNotices.has(id) ? html`<div class="ls-notice" role="status">${t("admin.settings.action_reset")}</div>` : nothing}
    ${host.failedRows.has(id) ? html`<div class="ls-notice" role="status">${t("admin.settings.suggest_failed")}</div>` : nothing}
    ${
      open
        ? html`<ls-admin-item-editor
            .fields=${fieldsFor(host, type, id, item)}
            .env=${rowEnv(host, id, item)}
            .errors=${host.errors[id] ?? {}}
            .resetKey=${host.resetKey}
          ></ls-admin-item-editor>`
        : nothing
    }
  </div>`;
}

/** A read-only row: Sources and input groups are edited in Home Assistant for now. */
export function renderReadOnly(host: RowHost, type: "source" | "input_group", id: string, item: Item): TemplateResult {
  const { t } = host;
  const sensors = type === "source" ? sourceSensors(item) : groupSensors(item);
  const problems = Object.keys(host.errors[id] ?? {}).length;
  return html`<div class="ls-item" data-row=${id}>
    <div class="ls-row">
      <div class="ls-grow">
        <strong><bdi>${str(item["name"]) || id}</bdi></strong>
        <div class="ls-secondary"><bdi>${rowSummary(type, item, host.ctx, t, host.lang)}</bdi></div>
      </div>
      ${
        problems === 0
          ? nothing
          : badge(
              "mdi:alert-circle-outline",
              t(problems === 1 ? "admin.settings.problem" : "admin.settings.problems", { count: problems }),
              true
            )
      }
      ${renderHaLink(host)}
    </div>
    <ls-admin-live-value .hass=${host.hass} .entities=${sensors} .t=${t}></ls-admin-live-value>
  </div>`;
}
