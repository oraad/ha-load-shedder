import { LitElement, css, html, nothing } from "lit";
import { define, fire } from "../../components/events";
import type { Translate } from "../../i18n";
import { renderIcon } from "../../lib/ha-elements";
import { adminStyles } from "../admin-styles";

/** The sticky bar under the Settings tab: what changed, what is wrong, and Discard / Save. A conflict replaces it. */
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
        padding-block: 8px;
        padding-inline: 16px;
        background: var(--ls-surface);
        border-block-start: 2px solid var(--ls-accent);
      }
      .ls-bar.ls-narrow {
        flex-wrap: wrap;
      }
      .ls-bar-text {
        flex: 1 1 16ch;
        min-inline-size: 0;
        overflow-wrap: anywhere;
      }
      .ls-bar-actions {
        display: flex;
        flex-wrap: wrap;
        gap: var(--ls-gap);
      }
      .ls-bar button {
        min-block-size: 48px;
        min-inline-size: 48px;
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

  private counts(): string {
    const { t } = this;
    const changes = this.count === 1 ? t("admin.settings.count_one") : t("admin.settings.count", { count: this.count });
    if (this.problems === 0) return changes;
    const problems =
      this.problems === 1
        ? t("admin.settings.problem_count_one")
        : t("admin.settings.problem_count", { count: this.problems });
    return `${changes} · ${problems}`;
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
        <button type="button" ?disabled=${!this.canSave} @click=${() => this.tell("ls-save")}>
          ${this.saving ? t("admin.settings.saving") : t("admin.settings.save")}
        </button>
      </div>
    </div>`;
  }
}
define("ls-admin-change-bar", LsAdminChangeBar);
