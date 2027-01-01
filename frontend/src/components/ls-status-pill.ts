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
      padding-block: 2px;
      padding-inline: var(--ls-space-2);
      --ls-pill-tint: color-mix(in srgb, var(--ls-pill-color) 16%, transparent);
      background: var(--ls-pill-tint);
      border: 0;
      border-radius: 10px;
      color: color-mix(in srgb, var(--ls-pill-color) 75%, var(--ls-text));
      font-size: 12px;
      font-weight: 500;
      overflow-wrap: break-word;
    }
    .pill .ls-icon {
      color: inherit;
      --mdc-icon-size: 14px;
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
