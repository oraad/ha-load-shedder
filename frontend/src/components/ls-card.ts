import { LitElement, css, html, nothing } from "lit";
import { sharedStyles } from "../lib/styles";
import { define } from "./events";

/** A card in Home Assistant's look: one heading, a body, and an optional actions row. */
export class LsCard extends LitElement {
  static override properties = {
    heading: { type: String },
    level: { type: Number },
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
    .actions {
      display: flex;
      flex-wrap: wrap;
      gap: var(--ls-space-2);
      margin-block-start: var(--ls-space-4);
    }
    .actions:not(:has(::slotted(*))) {
      display: none;
    }
  `;

  declare heading?: string;
  declare level: 2 | 3;

  constructor() {
    super();
    this.level = 2;
  }

  protected override render() {
    const text = this.heading ?? "";
    const heading = text === "" ? nothing : this.level === 3 ? html`<h3>${text}</h3>` : html`<h2>${text}</h2>`;
    return html`<div class="card">
      ${heading}
      <slot></slot>
      <div class="actions"><slot name="actions"></slot></div>
    </div>`;
  }
}
define("ls-card", LsCard);
