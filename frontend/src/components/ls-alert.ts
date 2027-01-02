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

/**
 * An inline message with an icon and an optional action; the tone never relies on colour alone. Children of the
 * element follow the text, for a heading over several lines. Children are counted when the alert renders: an alert
 * whose only content is children that arrive later stays empty until it renders again.
 */
export class LsAlert extends LitElement {
  static override properties = {
    tone: { type: String },
    text: { type: String },
    heading: { type: String },
    actionLabel: { type: String },
    actionBusy: { type: Boolean },
    quiet: { type: Boolean },
  };
  static override styles = css`
    ${sharedStyles}
    .alert {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 10px;
      min-inline-size: 0;
      padding-block: 10px;
      padding-inline: 12px;
      border-radius: 10px;
      background: color-mix(in srgb, var(--ls-alert-color) 14%, var(--ls-surface));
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
  /** Optional bold lead-in shown before the text, such as the name of the item the message is about. */
  declare heading?: string;
  /** Label of the optional action button; it raises `ls-alert-action`. Empty: no button. */
  declare actionLabel?: string;
  /** The action button shows it is working and ignores clicks. */
  declare actionBusy?: boolean;
  /** A standing notice that is not news: read in turn, never announced as it appears. */
  declare quiet?: boolean;

  constructor() {
    super();
    this.tone = "info";
    this.text = "";
  }

  protected override render() {
    if (this.text === "" && this.childElementCount === 0) return nothing;
    const role = !this.quiet && (this.tone === "error" || this.tone === "warning") ? "alert" : "status";
    const action = this.actionLabel ?? "";
    return html`<div class="alert ${this.tone}" role=${role}>
      ${renderIcon(ICONS[this.tone])}<span class="ls-grow"
        >${this.heading === undefined || this.heading === "" ? nothing : html`<b>${this.heading}</b> `}${this.text}<slot
        ></slot></span
      >${
        action === ""
          ? nothing
          : html`<ls-button
              variant="outlined"
              .label=${action}
              ?busy=${this.actionBusy === true}
              @click=${() => fire(this, "ls-alert-action", undefined)}
            ></ls-button>`
      }
    </div>`;
  }
}
define("ls-alert", LsAlert);
