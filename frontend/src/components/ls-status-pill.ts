import { LitElement, css, html } from "lit";
import { renderIcon } from "../lib/ha-elements";
import { sharedStyles } from "../lib/styles";
import { define } from "./events";

export type LsTone = "ok" | "warning" | "error" | "neutral";

const TONE_ICONS: Record<LsTone, string> = {
  ok: "mdi:check-circle",
  warning: "mdi:alert-circle-outline",
  error: "mdi:close-circle",
  neutral: "mdi:information-outline",
};

/** A small status chip: icon and words, never colour alone. */
export class LsStatusPill extends LitElement {
  static override properties = {
    tone: { type: String },
    label: { type: String },
    icon: { type: String },
  };
  static override styles = css`
    ${sharedStyles}
    :host {
      display: inline-block;
      min-inline-size: 0;
    }
    .pill {
      display: inline-flex;
      align-items: center;
      gap: var(--ls-space-1);
      padding-block: var(--ls-space-1);
      padding-inline: var(--ls-space-3);
      border: 1px solid var(--ls-pill-color);
      border-radius: 999px;
      color: var(--ls-text);
      font-size: var(--ls-font-small);
      font-weight: 500;
      overflow-wrap: break-word;
    }
    .pill .ls-icon {
      color: var(--ls-pill-color);
      --mdc-icon-size: 18px;
    }
    .ok {
      --ls-pill-color: var(--ls-success);
    }
    .warning {
      --ls-pill-color: var(--ls-warning);
    }
    .error {
      --ls-pill-color: var(--ls-error);
    }
    .neutral {
      --ls-pill-color: var(--ls-text-secondary);
    }
  `;

  declare tone: LsTone;
  declare label: string;
  declare icon?: string;

  constructor() {
    super();
    this.tone = "neutral";
    this.label = "";
  }

  protected override render() {
    const icon = this.icon === undefined || this.icon === "" ? TONE_ICONS[this.tone] : this.icon;
    return html`<span class="pill ${this.tone}">${renderIcon(icon)}<span>${this.label}</span></span>`;
  }
}
define("ls-status-pill", LsStatusPill);
