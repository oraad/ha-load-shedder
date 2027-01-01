import { LitElement, css, html, nothing } from "lit";
import "../components/ls-card";
import "../components/ls-empty-state";
import "../components/ls-segmented";
import "../components/ls-status-pill";
import { define } from "../components/events";
import type { LsTone } from "../components/ls-status-pill";
import type { Lang, Translate } from "../i18n";
import { dateOf, timeOfDay } from "../lib/format";
import { renderIcon } from "../lib/ha-elements";
import { adminStyles } from "./admin-styles";
import type { TraceRecord } from "./ws";

export type OutcomeGroup = "applied" | "would" | "refused" | "failed";
const GROUPS: OutcomeGroup[] = ["applied", "would", "refused", "failed"];
const GROUP_TONES: Record<OutcomeGroup, LsTone> = {
  applied: "ok",
  would: "neutral",
  refused: "error",
  failed: "error",
};
const ACTION_ICONS: Record<string, string> = {
  tier_off: "mdi:format-list-numbered",
  tier_on: "mdi:format-list-numbered",
  gen_start: "mdi:engine",
  gen_stop: "mdi:engine",
  floor_reset: "mdi:battery-alert",
};
const ACTION_ICON_DEFAULT = "mdi:power-plug";
const GENERATOR_ACTIONS = new Set(["gen_start", "gen_stop"]);

interface DayGroup {
  key: string;
  heading: string;
  records: TraceRecord[];
}

/**
 * Group a backend outcome (coordinator/actuator.py `Outcome`, plus `would_start`/`would_stop`/`applied`/`error` of the
 * generator actions in coordinator/base.py).
 * - applied: the state asked for holds (`applied`, `already_off`, `was_off`, `no_snapshot`).
 * - would: monitor-only dry run (`would_*`).
 * - refused: nothing was sent because the state could not be read (`snapshot_unavailable`).
 * - failed: `error`, and any outcome this code does not know, so a new failure is never hidden as success.
 */
export function outcomeGroup(outcome: string): OutcomeGroup {
  if (outcome.startsWith("would_")) return "would";
  if (outcome === "applied" || outcome === "already_off" || outcome === "was_off" || outcome === "no_snapshot")
    return "applied";
  if (outcome === "snapshot_unavailable") return "refused";
  return "failed";
}

/** The activity of one site: what Load Shedder did, and why, newest first, grouped by day and filterable. */
export class LsAdminTrace extends LitElement {
  static override properties = {
    records: { attribute: false },
    now: { attribute: false },
    t: { attribute: false },
    lang: { type: String },
    target: { state: true },
    outcome: { state: true },
    showForget: { state: true },
  };
  static override styles = [
    ...adminStyles,
    css`
      :host {
        display: block;
      }
      .ls-filters {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--ls-space-3);
        margin-block-end: var(--ls-space-3);
      }
      .ls-target {
        display: inline-flex;
        align-items: center;
        gap: var(--ls-space-2);
        font-size: var(--ls-font-small);
      }
      ls-segmented {
        flex: 1 1 320px;
        min-inline-size: 0;
      }
      /* On a phone the five words wrap at the space, never inside a word. */
      ls-segmented::part(segment) {
        overflow-wrap: normal;
        word-break: normal;
        min-inline-size: min-content;
        padding-inline: var(--ls-space-1);
      }
      .ls-check {
        display: inline-flex;
        align-items: center;
        gap: var(--ls-space-2);
        min-block-size: 48px;
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small);
      }
      .ls-check input {
        inline-size: 20px;
        block-size: 20px;
        margin: 0;
      }
      .ls-day {
        margin-block: var(--ls-space-3) var(--ls-space-1);
        margin-inline: 0;
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small);
        font-weight: 500;
      }
      section.ls-group:first-child .ls-day {
        margin-block-start: 0;
      }
      li.ls-row {
        display: flex;
        align-items: center;
        gap: var(--ls-space-3);
        padding-block: var(--ls-space-2);
        border-block-end: 0;
        border-block-start: 1px solid var(--ls-divider);
      }
      li.ls-row:first-child {
        border-block-start: 0;
      }
      .ls-time {
        flex: none;
        inline-size: 56px;
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small);
        white-space: nowrap;
      }
      .ls-action-icon {
        display: inline-flex;
        flex: none;
        align-items: center;
        justify-content: center;
        inline-size: 28px;
        block-size: 28px;
        border-radius: 50%;
        background: color-mix(in srgb, var(--ls-text-secondary) 16%, transparent);
        color: var(--ls-text-secondary);
        --mdc-icon-size: 16px;
      }
      .ls-action-icon.ls-generator {
        background: color-mix(in srgb, var(--ls-info) 16%, transparent);
        color: var(--ls-info);
      }
      .ls-what {
        flex: 1 1 0;
        min-inline-size: 0;
      }
      .ls-title {
        overflow-wrap: anywhere;
      }
      .ls-reason {
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small);
        overflow-wrap: anywhere;
      }
      li.ls-row ls-status-pill {
        flex: none;
      }
    `,
  ];

  declare records: TraceRecord[] | undefined;
  declare now: Date;
  declare t: Translate;
  declare lang: Lang;
  declare target: string;
  declare outcome: string;
  declare showForget: boolean;

  constructor() {
    super();
    this.now = new Date();
    this.t = (key) => key;
    this.lang = "en";
    this.target = "all";
    this.outcome = "all";
    this.showForget = false;
  }

  private targetName(record: TraceRecord): string {
    return record.target_name === "" ? this.t("admin.trace.target_removed") : record.target_name;
  }

  /** The action in words with the target's name: "Water heater switched off". */
  private rowTitle(record: TraceRecord): string {
    const key = `admin.trace.action.${record.action}`;
    const target = this.targetName(record);
    const label = this.t(key, { target });
    return label === key ? `${target}: ${record.action}` : label;
  }

  /** The server's reason is a sentence part ("the supply limit was exceeded"); start it with a capital where the language has them. */
  private sentence(text: string): string {
    return text.charAt(0).toLocaleUpperCase(this.lang) + text.slice(1);
  }

  private dayOf(iso: string): { key: string; heading: string } {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return { key: "", heading: "" };
    const yesterday = new Date(this.now);
    yesterday.setDate(yesterday.getDate() - 1);
    const key = date.toDateString();
    if (key === this.now.toDateString()) return { key, heading: this.t("admin.trace.day.today") };
    if (key === yesterday.toDateString()) return { key, heading: this.t("admin.trace.day.yesterday") };
    return { key, heading: dateOf(iso, this.now, this.lang) };
  }

  private groups(records: TraceRecord[]): DayGroup[] {
    const groups: DayGroup[] = [];
    for (const record of records) {
      const day = this.dayOf(record.time);
      const last = groups[groups.length - 1];
      if (last !== undefined && last.key === day.key) last.records.push(record);
      else groups.push({ ...day, records: [record] });
    }
    return groups;
  }

  private row(record: TraceRecord) {
    const group = outcomeGroup(record.outcome);
    const icon = ACTION_ICONS[record.action] ?? ACTION_ICON_DEFAULT;
    const generator = GENERATOR_ACTIONS.has(record.action);
    return html`<li class="ls-row ls-item" data-action=${record.action}>
      <time class="ls-time" datetime=${record.time}>${timeOfDay(record.time, this.lang)}</time>
      <span class="ls-action-icon ${generator ? "ls-generator" : ""}">${renderIcon(icon)}</span>
      <div class="ls-what">
        <div class="ls-title">${this.rowTitle(record)}</div>
        ${record.reason_text === "" ? nothing : html`<div class="ls-reason">${this.sentence(record.reason_text)}</div>`}
      </div>
      <ls-status-pill .tone=${GROUP_TONES[group]} .label=${this.t(`admin.trace.filter.${group}`)}></ls-status-pill>
    </li>`;
  }

  private showAll(): void {
    this.target = "all";
    this.outcome = "all";
  }

  protected override render() {
    const t = this.t;
    const all = Array.isArray(this.records) ? this.records : [];
    const shown = all.filter((record) => this.showForget || record.action !== "forget");
    const targets = new Map<string, string>();
    for (const record of shown) if (!targets.has(record.target)) targets.set(record.target, this.targetName(record));
    const visible = shown
      .filter(
        (record) =>
          (this.target === "all" || record.target === this.target) &&
          (this.outcome === "all" || outcomeGroup(record.outcome) === this.outcome)
      )
      .sort((a, b) => b.seq - a.seq);
    const options = [
      { value: "all", label: t("admin.trace.filter.all") },
      ...GROUPS.map((group) => ({ value: group, label: t(`admin.trace.filter.${group}`) })),
    ];
    return html`
      <div class="ls-filters">
        <label class="ls-target"
          >${t("admin.trace.filter_target")}
          <select
            name="target"
            .value=${this.target}
            @change=${(e: Event) => (this.target = (e.target as HTMLSelectElement).value)}
          >
            <option value="all">${t("admin.trace.filter.all")}</option>
            ${[...targets]
              .sort((a, b) => a[1].localeCompare(b[1], this.lang))
              .map(([id, name]) => html`<option value=${id} ?selected=${id === this.target}>${name}</option>`)}
          </select></label
        >
        <ls-segmented
          .options=${options}
          .value=${this.outcome}
          .label=${t("admin.trace.filter_outcome")}
          @ls-segmented-change=${(e: CustomEvent<{ value: string }>) => (this.outcome = e.detail.value)}
        ></ls-segmented>
        <label class="ls-check"
          ><input
            type="checkbox"
            name="forget"
            .checked=${this.showForget}
            @change=${(e: Event) => (this.showForget = (e.target as HTMLInputElement).checked)}
          />${t("admin.trace.show_forget")}</label
        >
      </div>
      <ls-card>
        ${
          shown.length === 0
            ? html`<ls-empty-state
                variant="nothing-yet"
                icon="mdi:history"
                .heading=${t("admin.trace.empty.nothing.title")}
                .text=${t("admin.trace.empty.nothing.text")}
              ></ls-empty-state>`
            : visible.length === 0
              ? html`<ls-empty-state
                  variant="no-results"
                  icon="mdi:filter-off-outline"
                  .heading=${t("admin.trace.empty.none.title")}
                  .text=${t("admin.trace.empty.none.text")}
                  .actionLabel=${t("admin.trace.show_all")}
                  @ls-empty-action=${() => this.showAll()}
                ></ls-empty-state>`
              : this.groups(visible).map(
                  (group) =>
                    html`<section class="ls-group">
                      ${group.heading === "" ? nothing : html`<h3 class="ls-day">${group.heading}</h3>`}
                      <ul>
                        ${group.records.map((record) => this.row(record))}
                      </ul>
                    </section>`
                )
        }
      </ls-card>
    `;
  }
}
define("ls-admin-trace", LsAdminTrace);
