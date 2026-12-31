import { LitElement, css, html, nothing, type PropertyValues } from "lit";
import { define, fire } from "../../components/events";
import type { Translate } from "../../i18n";
import { renderIcon } from "../../lib/ha-elements";
import { adminStyles } from "../admin-styles";

const isolate = (names: string[]): string => names.map((name) => `⁨${name}⁩`).join(", ");

/**
 * Says what a source is still used by before it is removed, and which of the input groups it would leave with a
 * single member go with it (all checked). It follows `ls-admin-remove-prompt`: an inline region that takes focus,
 * and Escape cancels. It stages nothing itself; the host applies the plan it fires.
 */
export class LsAdminSourceRemovePrompt extends LitElement {
  static override properties = {
    open: { type: Boolean },
    sourceName: { type: String },
    tierNames: { attribute: false },
    groupNames: { attribute: false },
    dissolving: { attribute: false },
    t: { attribute: false },
    unchecked: { state: true },
  };
  static override styles = [
    ...adminStyles,
    css`
      .ls-confirm {
        padding-block: 12px;
        padding-inline: 16px;
        border: 2px solid var(--ls-warning);
        border-radius: var(--ls-radius);
        background: var(--ls-surface);
      }
      .ls-confirm:focus {
        outline: 2px solid var(--ls-accent);
        outline-offset: 2px;
      }
      button {
        min-block-size: 48px;
        min-inline-size: 48px;
      }
      label {
        display: flex;
        align-items: center;
        gap: 8px;
        min-block-size: 48px;
      }
      input[type="checkbox"] {
        inline-size: 24px;
        block-size: 24px;
      }
    `,
  ];

  declare open: boolean;
  declare sourceName: string;
  declare tierNames: string[];
  declare groupNames: string[];
  declare dissolving: { id: string; name: string }[];
  declare t: Translate;
  declare unchecked: Set<string>;

  constructor() {
    super();
    this.open = false;
    this.sourceName = "";
    this.tierNames = [];
    this.groupNames = [];
    this.dissolving = [];
    this.t = (key) => key;
    this.unchecked = new Set();
  }

  protected override updated(changed: PropertyValues): void {
    if (this.open && changed.has("open")) {
      this.renderRoot.querySelector<HTMLElement>("[role=alertdialog]")?.focus();
    }
  }

  protected override willUpdate(changed: PropertyValues): void {
    if (changed.has("open") && !this.open) this.unchecked = new Set();
  }

  private keydown(event: KeyboardEvent): void {
    if (event.key === "Escape") {
      event.stopPropagation();
      fire(this, "ls-cancel", undefined);
    }
  }

  private toggle(id: string, checked: boolean): void {
    const next = new Set(this.unchecked);
    if (checked) next.delete(id);
    else next.add(id);
    this.unchecked = next;
  }

  private confirm(): void {
    const removeGroups = this.dissolving.filter(({ id }) => !this.unchecked.has(id)).map(({ id }) => id);
    fire<{ plan: { removeGroups: string[] } }>(this, "ls-remove-plan", { plan: { removeGroups } });
  }

  protected override render() {
    if (!this.open) return nothing;
    const { t } = this;
    return html`<div
      class="ls-confirm"
      role="alertdialog"
      tabindex="-1"
      aria-labelledby="ls-source-remove-title"
      aria-describedby="ls-source-remove-body"
      @keydown=${this.keydown}
    >
      <div class="ls-row">
        ${renderIcon("mdi:alert-circle-outline")}
        <strong id="ls-source-remove-title" class="ls-grow"
          >${t("admin.settings.remove_source_title", { name: `⁨${this.sourceName}⁩` })}</strong
        >
      </div>
      <div id="ls-source-remove-body" class="ls-text">
        ${
          this.tierNames.length === 0
            ? nothing
            : html`<p>${t("admin.settings.used_by_tiers", { names: isolate(this.tierNames) })}</p>`
        }
        ${
          this.groupNames.length === 0
            ? nothing
            : html`<p>${t("admin.settings.used_by_groups", { names: isolate(this.groupNames) })}</p>`
        }
      </div>
      ${this.dissolving.map(
        ({ id, name }) => html`<label>
          <input
            type="checkbox"
            data-group=${id}
            .checked=${!this.unchecked.has(id)}
            @change=${(e: Event) => this.toggle(id, (e.target as HTMLInputElement).checked)}
          />
          ${t("admin.settings.remove_group_too", { name: `⁨${name}⁩` })}
        </label>`
      )}
      <div class="ls-row">
        <button type="button" class="ls-primary" @click=${this.confirm}>${t("admin.settings.take_out_of_them")}</button>
        <button type="button" @click=${() => fire(this, "ls-cancel", undefined)}>${t("admin.action.cancel")}</button>
      </div>
    </div>`;
  }
}
define("ls-admin-source-remove-prompt", LsAdminSourceRemovePrompt);
