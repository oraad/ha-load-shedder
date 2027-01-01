/** The drawn rows of the section pages: one button per item, opening the item's own page. */

import { css, html, nothing, type TemplateResult } from "lit";
import "../../components/ls-status-pill";
import { fire } from "../../components/events";
import type { Lang, Translate } from "../../i18n";
import { renderIcon } from "../../lib/ha-elements";
import type { ItemType, SiteErrors } from "../ws";
import type { Live } from "../words";
import { type Draft } from "./working-copy";

/** What a list row reads from, and calls on, the page that shows it. */
export interface ListRowHost {
  t: Translate;
  lang: Lang;
  draft: Draft;
  errors: SiteErrors;
  onUndo(id: string): void;
}

export interface ListRow {
  id: string;
  type: ItemType;
  icon: string;
  /** A tier's level: its badge takes the icon's place. */
  level?: number;
  /** Grey icon: the item is not live, or not saved yet. */
  iconOff?: boolean;
  /** Error tint: the item is locked out. */
  iconError?: boolean;
  name: string;
  /** The whole second line, live words included. */
  line: string;
  /** The live part of `line`, for its tone. */
  live?: Live;
}

/** The card, row and chevron rules of every section page; each page's element adds them to its styles. */
export const listRowStyles = css`
  .ls-card {
    background: var(--ls-surface);
    border: 1px solid var(--ls-divider);
    border-radius: var(--ls-radius-card, 12px);
    padding-block: var(--ls-space-4);
    padding-inline: var(--ls-space-4);
    margin-block-end: var(--ls-space-4);
  }
  .ls-card > h3 {
    margin-block: 0 var(--ls-space-2);
    font-size: var(--ls-font-heading);
    font-weight: 500;
  }
  .ls-card > .ls-card-line {
    margin: 0;
    padding-block-end: var(--ls-space-2);
    color: var(--ls-text-secondary);
    font-size: var(--ls-font-body);
  }
  .ls-lrows {
    border-block-start: 1px solid var(--ls-divider);
  }
  .ls-card > h3 + .ls-lrows {
    border-block-start: none;
  }
  .ls-lrow {
    display: flex;
    align-items: center;
    gap: var(--ls-space-2);
    border-block-end: 1px solid var(--ls-divider);
  }
  .ls-lrow:last-child {
    border-block-end: none;
  }
  .ls-lrow-main {
    flex: 1 1 auto;
    display: flex;
    align-items: center;
    gap: var(--ls-space-3);
    min-inline-size: 0;
    min-block-size: 56px;
    padding-block: var(--ls-space-2);
    padding-inline: 0;
    border: 0;
    background: none;
    color: inherit;
    font: inherit;
    text-align: start;
    cursor: pointer;
  }
  .ls-lrow-main:focus-visible {
    outline: 2px solid var(--ls-accent);
    outline-offset: 2px;
  }
  .ls-lrow-icon {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex: none;
    inline-size: 28px;
    block-size: 28px;
    box-sizing: border-box;
    border-radius: 50%;
    background: color-mix(in srgb, var(--ls-accent) 16%, transparent);
    color: var(--ls-accent);
    --mdc-icon-size: 18px;
  }
  .ls-lrow-icon.ls-off {
    background: var(--ls-divider);
    color: var(--ls-text-secondary);
  }
  .ls-lrow-icon.ls-err {
    background: color-mix(in srgb, var(--ls-error) 16%, transparent);
    color: var(--ls-error);
  }
  .ls-lvl {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    flex: none;
    inline-size: 24px;
    block-size: 24px;
    box-sizing: border-box;
    border-radius: 50%;
    background: var(--ls-divider);
    color: var(--ls-text-secondary);
    font-size: 12px;
    font-weight: 600;
  }
  .ls-lrow-name.ls-bold {
    font-weight: 600;
  }
  .ls-lrow-text {
    flex: 1 1 auto;
    display: flex;
    flex-direction: column;
    min-inline-size: 0;
    overflow-wrap: anywhere;
  }
  .ls-lrow-name {
    font-weight: 500;
  }
  .ls-lrow-line {
    color: var(--ls-text-secondary);
    font-size: var(--ha-font-size-s, 12.5px);
  }
  .ls-lrow-pills {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: var(--ls-space-1);
    flex: none;
    max-inline-size: 40%;
  }
  .ls-lrow-chev {
    flex: none;
    color: var(--ls-text-secondary);
    --mdc-icon-size: 20px;
    font-size: 20px;
  }
  .ls-card > .ls-lrows + ls-button,
  .ls-card > .ls-lrows-flush + ls-button {
    margin-block-start: var(--ls-space-2);
  }
  .ls-card > .ls-lrows-flush {
    border: 0;
  }
  .ls-card-after {
    display: block;
    margin-block-end: var(--ls-space-4);
  }
  .ls-card-stack > ls-alert {
    display: block;
    margin-block-end: var(--ls-space-3);
  }
  .ls-lrow-chev:dir(rtl) {
    transform: scaleX(-1);
  }
  .ls-lrow.ls-removed .ls-lrow-text,
  .ls-lrow.ls-removed .ls-lrow-icon {
    opacity: 0.6;
  }
  .ls-lrow.ls-removed .ls-lrow-name {
    text-decoration: line-through;
  }
  .ls-lrow-static {
    flex: 1 1 auto;
    display: flex;
    align-items: center;
    gap: var(--ls-space-3);
    min-inline-size: 0;
    min-block-size: 56px;
    padding-block: var(--ls-space-2);
  }
  .ls-lrow [data-action="undo"] {
    min-block-size: 48px;
    min-inline-size: 48px;
    padding-inline: var(--ls-space-2);
    border: 0;
    background: none;
    color: var(--ls-accent);
    font: inherit;
    font-weight: 500;
    cursor: pointer;
  }
`;

/** One list row: icon circle, name, second line, the state pills and a chevron; the whole row opens the page. */
export function renderListRow(host: ListRowHost, row: ListRow, changed: Set<string>): TemplateResult {
  const { t, draft } = host;
  const removed = draft.removed.has(row.id);
  const problems = Object.keys(host.errors[row.id] ?? {}).length;
  const pills = html`<span class="ls-lrow-pills">
    ${
      removed
        ? html`<ls-status-pill
            tone="neutral"
            icon="mdi:close-circle"
            .label=${t("admin.row.will_be_removed")}
          ></ls-status-pill>`
        : html`${
            changed.has(row.id)
              ? html`<ls-status-pill
                  tone="neutral"
                  icon="mdi:pencil"
                  .label=${t("admin.row.changed")}
                ></ls-status-pill>`
              : nothing
          }${
            problems > 0
              ? html`<ls-status-pill
                  tone="error"
                  .label=${t("admin.row.problems", { count: problems })}
                ></ls-status-pill>`
              : nothing
          }`
    }
  </span>`;
  const mark =
    row.level === undefined
      ? html`<span
          class="ls-lrow-icon ${row.iconOff === true ? "ls-off" : ""} ${row.iconError === true ? "ls-err" : ""}"
          >${renderIcon(row.icon)}</span
        >`
      : html`<span class="ls-lvl" data-level>${row.level}</span>`;
  const body = html`${mark}
    <span class="ls-lrow-text">
      <span class="ls-lrow-name ${row.level === undefined ? "" : "ls-bold"}"><bdi>${row.name}</bdi></span>
      <span class="ls-lrow-line" data-tone=${row.live?.tone ?? nothing}><bdi>${row.line}</bdi></span>
    </span>
    ${pills}`;
  if (removed) {
    return html`<div class="ls-lrow ls-removed" data-row=${row.id}>
      <span class="ls-lrow-static">${body}</span>
      ${
        row.id in draft.removalSets
          ? html`<button type="button" data-action="undo" @click=${() => host.onUndo(row.id)}>
              ${t("admin.row.undo")}
            </button>`
          : nothing
      }
    </div>`;
  }
  return html`<div class="ls-lrow" data-row=${row.id}>
    <button
      type="button"
      class="ls-lrow-main"
      @click=${(event: Event) => fire<{ id: string }>(event.currentTarget as HTMLElement, "ls-open-item", { id: row.id })}
    >
      ${body}<span class="ls-lrow-chev" aria-hidden="true">${renderIcon("mdi:chevron-right")}</span>
    </button>
  </div>`;
}
