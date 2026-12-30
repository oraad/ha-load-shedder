import { LitElement, css, html, nothing, type PropertyValues } from "lit";
import { define, fire } from "../../components/events";
import type { Translate } from "../../i18n";
import { renderIcon } from "../../lib/ha-elements";
import { adminStyles } from "../admin-styles";

export type RemovalPlan = { moveTo: string } | "remove-loads";

/**
 * Asks where the loads of a tier go before the tier is removed. It follows `ls-admin-confirm`: an inline region that
 * takes focus, and Escape cancels. It stages nothing itself; the host applies the plan it fires.
 */
export class LsAdminRemovePrompt extends LitElement {
  static override properties = {
    open: { type: Boolean },
    tierName: { type: String },
    loadNames: { attribute: false },
    targets: { attribute: false },
    t: { attribute: false },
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
    `,
  ];

  declare open: boolean;
  declare tierName: string;
  declare loadNames: string[];
  declare targets: { id: string; label: string }[];
  declare t: Translate;

  constructor() {
    super();
    this.open = false;
    this.tierName = "";
    this.loadNames = [];
    this.targets = [];
    this.t = (key) => key;
  }

  protected override updated(changed: PropertyValues): void {
    if (this.open && changed.has("open")) {
      this.renderRoot.querySelector<HTMLElement>("[role=alertdialog]")?.focus();
    }
  }

  private keydown(event: KeyboardEvent): void {
    if (event.key === "Escape") {
      event.stopPropagation();
      fire(this, "ls-cancel", undefined);
    }
  }

  private plan(plan: RemovalPlan): void {
    fire<{ plan: RemovalPlan }>(this, "ls-remove-plan", { plan });
  }

  private moveLoads(): void {
    const value = this.renderRoot.querySelector("select")?.value ?? this.targets[0]?.id;
    if (value !== undefined && value !== "") this.plan({ moveTo: value });
  }

  protected override render() {
    if (!this.open) return nothing;
    const { t } = this;
    return html`<div
      class="ls-confirm"
      role="alertdialog"
      tabindex="-1"
      aria-labelledby="ls-remove-title"
      aria-describedby="ls-remove-body"
      @keydown=${this.keydown}
    >
      <div class="ls-row">
        ${renderIcon("mdi:alert-circle-outline")}
        <strong id="ls-remove-title" class="ls-grow"
          >${t("admin.settings.remove_tier_title", { name: this.tierName })}</strong
        >
      </div>
      <div id="ls-remove-body" class="ls-text">
        <bdi>${this.loadNames.join(", ")}</bdi>
      </div>
      <div class="ls-row">
        ${
          this.targets.length === 0
            ? nothing
            : html`<button type="button" class="ls-primary" @click=${this.moveLoads}>
                  ${t("admin.settings.move_loads_to")}
                </button>
                <select aria-label=${t("admin.settings.move_loads_to")}>
                  ${this.targets.map((target) => html`<option value=${target.id}>${target.label}</option>`)}
                </select>`
        }
      </div>
      <div class="ls-row">
        <button type="button" @click=${() => this.plan("remove-loads")}>${t("admin.settings.remove_loads_too")}</button>
        <button type="button" @click=${() => fire(this, "ls-cancel", undefined)}>${t("admin.action.cancel")}</button>
      </div>
    </div>`;
  }
}
define("ls-admin-remove-prompt", LsAdminRemovePrompt);
