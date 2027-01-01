import { LitElement, css, html, nothing, type TemplateResult } from "lit";
import { define, fire } from "../../components/events";
import type { Translate } from "../../i18n";
import { renderIcon } from "../../lib/ha-elements";
import { adminStyles } from "../admin-styles";

/** The change card at the bottom of every admin page, sticky: what changed, what is wrong, and Discard / Save. A conflict replaces it. */
export class LsAdminChangeBar extends LitElement {
  static override properties = {
    count: { type: Number },
    problems: { type: Number },
    canSave: { type: Boolean },
    saving: { type: Boolean },
    busy: { type: Boolean },
    notice: { type: String },
    conflict: { type: Boolean },
    conflictNames: { attribute: false },
    narrow: { type: Boolean },
    t: { attribute: false },
  };
  static override styles = [
    ...adminStyles,
    css`
      :host {
        display: block;
        position: sticky;
        inset-block-end: 0;
        z-index: 3;
      }
      .ls-bar {
        display: flex;
        align-items: center;
        gap: var(--ls-gap);
        margin-block-start: var(--ls-space-3);
        padding-block: 8px;
        padding-inline: 12px;
        background: var(--ls-surface);
        border: 1px solid var(--ls-divider);
        border-radius: 12px;
        box-shadow: 0 -2px 8px rgba(0, 0, 0, 0.06);
      }
      .ls-bar.ls-narrow {
        flex-wrap: wrap;
      }
      .ls-bar-text {
        flex: 1 1 16ch;
        min-inline-size: 0;
        overflow-wrap: anywhere;
      }
      .ls-bar-problem {
        color: var(--ls-error);
      }
      .ls-bar-actions {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--ls-space-2);
      }
      .ls-bar button {
        min-block-size: 48px;
        min-inline-size: 48px;
        padding-inline: 14px;
        border: 0;
        border-radius: 24px;
        background: transparent;
        color: var(--ls-accent);
        font-weight: 500;
      }
      .ls-bar button.ls-bar-save {
        background: var(--ls-accent);
        color: var(--text-primary-color, #fff);
      }
      .ls-bar button:disabled {
        opacity: 0.5;
        cursor: default;
      }
      .ls-conflict {
        font-weight: 600;
      }
    `,
  ];

  declare count: number;
  declare problems: number;
  declare canSave: boolean;
  declare saving: boolean;
  declare busy: boolean;
  declare notice: string;
  declare conflict: boolean;
  declare conflictNames: string[];
  declare narrow: boolean;
  declare t: Translate;

  constructor() {
    super();
    this.count = 0;
    this.problems = 0;
    this.canSave = false;
    this.saving = false;
    this.busy = false;
    this.notice = "none";
    this.conflict = false;
    this.conflictNames = [];
    this.narrow = false;
    this.t = (key) => key;
  }

  private tell(name: string): void {
    fire(this, name, undefined);
  }

  /** "2 changes" and, when there are problems, " · 1 problem" with the problem part in the error colour. */
  private counts(): TemplateResult {
    const { t } = this;
    const changes = this.count === 1 ? t("admin.settings.count_one") : t("admin.settings.count", { count: this.count });
    if (this.problems === 0) return html`${changes}`;
    const problems =
      this.problems === 1
        ? t("admin.settings.problem_count_one")
        : t("admin.settings.problem_count", { count: this.problems });
    return html`${changes} · <span class="ls-bar-problem">${problems}</span>`;
  }

  protected override render() {
    const { t } = this;
    const layout = `ls-bar ${this.narrow ? "ls-narrow" : ""}`;
    return html`<div class=${layout} role="region" aria-label=${t("admin.settings.changes_region")}>
      ${
        this.conflict
          ? html`<div class="ls-bar-text ls-conflict" role="alert">
              ${renderIcon("mdi:alert-circle-outline")} ${t("admin.settings.conflict")}
              <bdi>${this.conflictNames.join(", ")}</bdi>
            </div>`
          : nothing
      }
      <div class="ls-bar-text" role="status" aria-live="polite">${this.counts()}</div>
      <div class="ls-bar-actions">
        ${
          this.conflict
            ? html`<button type="button" ?disabled=${this.busy} @click=${() => this.tell("ls-reload")}>
                ${t("admin.settings.reload")}
              </button>`
            : nothing
        }
        ${
          this.conflict && this.notice === "conflict"
            ? html`<button type="button" @click=${() => this.tell("ls-keep-editing")}>
                ${t("admin.settings.keep_editing")}
              </button>`
            : nothing
        }
        ${
          this.problems > 0 && !this.conflict
            ? html`<button type="button" @click=${() => this.tell("ls-show-problems")}>
                ${t("admin.settings.show")}
              </button>`
            : nothing
        }
        <button type="button" ?disabled=${this.busy} @click=${() => this.tell("ls-discard")}>
          ${t("admin.settings.discard")}
        </button>
        <button type="button" class="ls-bar-save" ?disabled=${!this.canSave} @click=${() => this.tell("ls-save")}>
          ${this.saving ? t("admin.settings.saving") : t("admin.settings.save")}
        </button>
      </div>
    </div>`;
  }
}
define("ls-admin-change-bar", LsAdminChangeBar);
