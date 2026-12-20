import { LitElement, css, html, nothing, type PropertyValues } from "lit";
import { define, fire } from "../components/events";
import { renderIcon } from "../lib/ha-elements";
import { adminStyles } from "./admin-styles";

/** An inline confirmation region (no Home Assistant dialog): focus moves to it, Escape cancels. */
export class LsAdminConfirm extends LitElement {
  static override properties = {
    open: { type: Boolean },
    title: { type: String },
    body: { type: String },
    confirmLabel: { type: String },
    cancelLabel: { type: String },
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
    `,
  ];

  declare open: boolean;
  declare title: string;
  declare body: string;
  declare confirmLabel: string;
  declare cancelLabel: string;

  constructor() {
    super();
    this.open = false;
    this.title = "";
    this.body = "";
    this.confirmLabel = "";
    this.cancelLabel = "";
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

  protected override render() {
    if (!this.open) return nothing;
    return html`<div
      class="ls-confirm"
      role="alertdialog"
      tabindex="-1"
      aria-labelledby="ls-confirm-title"
      aria-describedby="ls-confirm-body"
      @keydown=${this.keydown}
    >
      <div class="ls-row">
        ${renderIcon("mdi:alert-circle-outline")}<strong id="ls-confirm-title" class="ls-grow">${this.title}</strong>
      </div>
      <div id="ls-confirm-body" class="ls-text">${this.body}</div>
      <div class="ls-row">
        <button type="button" class="ls-primary" @click=${() => fire(this, "ls-confirm", undefined)}>
          ${this.confirmLabel}
        </button>
        <button type="button" @click=${() => fire(this, "ls-cancel", undefined)}>${this.cancelLabel}</button>
      </div>
    </div>`;
  }
}
define("ls-admin-confirm", LsAdminConfirm);
