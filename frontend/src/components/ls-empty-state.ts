import { LitElement, css, html, nothing } from "lit";
import { renderIcon } from "../lib/ha-elements";
import { sharedStyles } from "../lib/styles";
import { define, fire } from "./events";
import "./ls-button";

export type LsEmptyVariant = "nothing-yet" | "no-results";

/** What a list shows when it has nothing to show: icon, heading, one line of help and an optional next step. */
export class LsEmptyState extends LitElement {
  static override properties = {
    variant: { type: String },
    icon: { type: String },
    heading: { type: String },
    text: { type: String },
    actionLabel: { type: String },
    actionVariant: { type: String },
  };
  static override styles = css`
    ${sharedStyles}
    :host {
      display: block;
    }
    .empty {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: var(--ls-space-2);
      padding-block: var(--ls-space-6);
      padding-inline: var(--ls-space-4);
      text-align: center;
    }
    .empty .ls-icon {
      color: var(--disabled-text-color, #9e9e9e);
      --mdc-icon-size: 48px;
      font-size: 48px;
    }
    h3 {
      margin: 0;
      font-size: var(--ls-font-heading);
      font-weight: 500;
    }
    ls-button {
      margin-block-start: 10px;
    }
    p {
      margin: 0;
      color: var(--ls-text-secondary);
      font-size: var(--ls-font-body);
    }
  `;

  declare variant: LsEmptyVariant;
  declare icon?: string;
  declare heading: string;
  declare text: string;
  declare actionLabel?: string;
  /** How the next-step button ranks: outlined by default, filled where the page's one primary step is this. */
  declare actionVariant: "outlined" | "filled";

  constructor() {
    super();
    this.variant = "nothing-yet";
    this.heading = "";
    this.text = "";
    this.actionVariant = "outlined";
  }

  protected override render() {
    const hasIcon = this.icon !== undefined && this.icon !== "";
    const hasAction = this.actionLabel !== undefined && this.actionLabel !== "";
    return html`<div class="empty ${this.variant}">
      ${hasIcon ? renderIcon(this.icon!) : nothing}
      <h3>${this.heading}</h3>
      <p>${this.text}</p>
      ${
        hasAction
          ? html`<ls-button
              .variant=${this.actionVariant}
              .label=${this.actionLabel!}
              @click=${() => fire(this, "ls-empty-action", {})}
            ></ls-button>`
          : nothing
      }
    </div>`;
  }
}
define("ls-empty-state", LsEmptyState);
