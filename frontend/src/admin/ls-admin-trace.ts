import { LitElement, html, nothing } from "lit";
import { define } from "../components/events";
import type { Lang, Translate } from "../i18n";
import { dateTimeOf } from "../lib/format";
import { renderIcon } from "../lib/ha-elements";
import { adminStyles } from "./admin-styles";
import type { TraceRecord } from "./ws";

export type OutcomeGroup = "applied" | "would" | "refused" | "failed";
const GROUPS: OutcomeGroup[] = ["applied", "would", "refused", "failed"];
const GROUP_ICONS: Record<OutcomeGroup, string> = {
  applied: "mdi:check-circle",
  would: "mdi:information-outline",
  refused: "mdi:alert-circle-outline",
  failed: "mdi:close-circle",
};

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

/** The decision trace of one site: newest first, filterable by target and outcome group. */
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
  static override styles = adminStyles;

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

  private actionLabel(action: string): string {
    const key = `admin.trace.action.${action}`;
    const label = this.t(key);
    return label === key ? action : label;
  }

  private change(field: "target" | "outcome", event: Event): void {
    this[field] = (event.target as HTMLSelectElement).value;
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
    return html`
      <h3>${t("admin.trace.title")}</h3>
      <div class="ls-row">
        <label
          >${t("admin.trace.filter_target")}
          <select name="target" .value=${this.target} @change=${(e: Event) => this.change("target", e)}>
            <option value="all">${t("admin.trace.filter.all")}</option>
            ${[...targets].sort((a, b) => a[1].localeCompare(b[1], this.lang)).map(([id, name]) => html`<option value=${id} ?selected=${id === this.target}>${name}</option>`)}
          </select></label
        >
        <label
          >${t("admin.trace.filter_outcome")}
          <select name="outcome" .value=${this.outcome} @change=${(e: Event) => this.change("outcome", e)}>
            <option value="all">${t("admin.trace.filter.all")}</option>
            ${GROUPS.map((group) => html`<option value=${group} ?selected=${group === this.outcome}>${t(`admin.trace.filter.${group}`)}</option>`)}
          </select></label
        >
        <button
          type="button"
          aria-pressed=${this.showForget ? "true" : "false"}
          @click=${() => (this.showForget = !this.showForget)}
        >
          ${t("admin.trace.show_forget")}
        </button>
      </div>
      ${
        visible.length === 0
          ? html`<div class="ls-text ls-secondary">${t("admin.empty.trace")}</div>`
          : html`<ul>
              ${visible.map((record) => {
                const group = outcomeGroup(record.outcome);
                return html`<li class="ls-item">
                  <div class="ls-row">
                    <time datetime=${record.time}>${dateTimeOf(record.time, this.now, this.lang)}</time>
                    <strong class="ls-grow">${this.targetName(record)}</strong>
                    <span>${this.actionLabel(record.action)}</span>
                    <span class="ls-state"
                      >${renderIcon(GROUP_ICONS[group])}<span>${t(`admin.trace.filter.${group}`)}</span></span
                    >
                  </div>
                  ${record.text === "" ? nothing : html`<div class="ls-text ls-secondary">${record.text}</div>`}
                </li>`;
              })}
            </ul>`
      }
    `;
  }
}
define("ls-admin-trace", LsAdminTrace);
