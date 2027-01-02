import { LitElement, css, html, nothing } from "lit";
import { sharedStyles } from "../lib/styles";
import { define } from "./events";

/** A card in Home Assistant's look: one heading, a body, and an optional actions row. */
export class LsCard extends LitElement {
  static override properties = {
    heading: { type: String },
    headingNote: { type: String },
    level: { type: Number },
    _hasActions: { state: true },
  };
  static override styles = css`
    ${sharedStyles}
    :host {
      display: block;
      box-sizing: border-box;
      min-inline-size: 0;
      background: var(--ls-surface);
      border: 1px solid var(--divider-color, #e0e0e0);
      border-radius: var(--ha-card-border-radius, 12px);
      box-shadow: var(--ha-card-box-shadow, none);
    }
    .card {
      padding-block: var(--ls-space-4);
      padding-inline: var(--ls-space-4);
      min-inline-size: 0;
    }
    h2,
    h3 {
      margin-block: 0 var(--ls-space-2);
      margin-inline: 0;
      font-size: var(--ls-font-heading);
      font-weight: 600;
      overflow-wrap: anywhere;
    }
    h2:focus,
    h3:focus {
      outline: none;
    }
    h2:focus-visible,
    h3:focus-visible {
      outline: 2px solid var(--ls-accent);
      outline-offset: 2px;
    }
    .note {
      color: var(--ls-text-secondary);
      font-size: var(--ls-font-small);
      font-weight: 400;
    }
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: var(--ls-space-2);
      margin-block-start: var(--ls-space-4);
    }
  `;

  declare heading?: string;
  declare headingNote?: string;
  declare level: 2 | 3;
  declare _hasActions: boolean;

  constructor() {
    super();
    this.level = 2;
    this._hasActions = false;
  }

  protected override firstUpdated(): void {
    this._hasActions = this.querySelector(':scope > [slot="actions"]') !== null;
  }

  /** Move focus to the heading (for a page that replaces its content and must not drop the reader's place). */
  focusHeading(): void {
    this.renderRoot.querySelector<HTMLElement>("h2, h3")?.focus();
  }

  private readonly _onActionsChange = (event: Event): void => {
    this._hasActions = (event.target as HTMLSlotElement).assignedNodes({ flatten: true }).length > 0;
  };

  protected override render() {
    const text = this.heading ?? "";
    const note = this.headingNote ?? "";
    const inner = note === "" ? text : html`${text} <span class="note">${note}</span>`;
    const heading =
      text === ""
        ? nothing
        : this.level === 3
          ? html`<h3 tabindex="-1">${inner}</h3>`
          : html`<h2 tabindex="-1">${inner}</h2>`;
    return html`<div class="card">
      ${heading}
      <slot></slot>
      <slot name="actions" class=${this._hasActions ? "actions" : ""} @slotchange=${this._onActionsChange}></slot>
    </div>`;
  }
}
define("ls-card", LsCard);
