import { LitElement, css, html, nothing } from "lit";
import { renderIcon } from "../lib/ha-elements";
import { sharedStyles } from "../lib/styles";
import { define, fire } from "./events";
import "./ls-button";

export type LsAlertTone = "info" | "warning" | "error" | "success";

const ICONS: Record<LsAlertTone, string> = {
  info: "mdi:information-outline",
  warning: "mdi:alert-circle-outline",
  error: "mdi:close-circle",
  success: "mdi:check-circle",
};

/** An inline message with an icon and an optional action; the tone never relies on colour alone. */
export class LsAlert extends LitElement {
  static override properties = {
    tone: { type: String },
    text: { type: String },
    actionLabel: { type: String },
  };
  static override styles = css`
    ${sharedStyles}
    .alert {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: var(--ls-space-3);
      min-inline-size: 0;
      padding-block: var(--ls-space-2);
      padding-inline: var(--ls-space-3);
      border: 1px solid var(--ls-alert-color);
      border-inline-start-width: 4px;
      border-radius: var(--ls-radius);
      overflow-wrap: anywhere;
    }
    .alert .ls-icon {
      color: var(--ls-alert-color);
    }
    .info {
      --ls-alert-color: var(--ls-info);
    }
    .warning {
      --ls-alert-color: var(--ls-warning);
    }
    .error {
      --ls-alert-color: var(--ls-error);
    }
    .success {
      --ls-alert-color: var(--ls-success);
    }
  `;

  declare tone: LsAlertTone;
  declare text: string;
  /** Label of the optional action button; it raises `ls-alert-action`. Empty: no button. */
  declare actionLabel?: string;

  constructor() {
    super();
    this.tone = "info";
    this.text = "";
  }

  protected override render() {
    if (this.text === "") return nothing;
    const role = this.tone === "error" || this.tone === "warning" ? "alert" : "status";
    const action = this.actionLabel ?? "";
    return html`<div class="alert ${this.tone}" role=${role}>
      ${renderIcon(ICONS[this.tone])}<span class="ls-grow">${this.text}</span>${
        action === ""
          ? nothing
          : html`<ls-button
              variant="outlined"
              .label=${action}
              @click=${() => fire(this, "ls-alert-action", undefined)}
            ></ls-button>`
      }
    </div>`;
  }
}
define("ls-alert", LsAlert);
