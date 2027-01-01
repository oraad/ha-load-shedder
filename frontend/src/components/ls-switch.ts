import { LitElement, css, html } from "lit";
import { sharedStyles } from "../lib/styles";
import { define, fire } from "./events";

export interface SwitchChangeDetail {
  checked: boolean;
}

/** A toggle. It asks for the next value and leaves `checked` to the host, which sets it from the real state. */
export class LsSwitch extends LitElement {
  static override properties = {
    checked: { type: Boolean },
    disabled: { type: Boolean },
    label: { type: String },
    compact: { type: Boolean, reflect: true },
  };
  static override styles = css`
    ${sharedStyles}
    :host {
      display: inline-block;
      flex: none;
    }
    button {
      display: inline-flex;
      align-items: center;
      gap: var(--ls-space-3);
      box-sizing: border-box;
      min-block-size: 48px;
      min-inline-size: 48px;
      padding-block: var(--ls-space-2);
      padding-inline: var(--ls-space-1);
      font: inherit;
      color: var(--ls-text);
      background: transparent;
      border: 0;
      cursor: pointer;
    }
    .track {
      position: relative;
      flex: none;
      inline-size: 40px;
      block-size: 24px;
      border-radius: 12px;
      box-sizing: border-box;
      border: 1px solid var(--ls-text-secondary);
      background: transparent;
      transition: background 0.15s;
    }
    .thumb {
      position: absolute;
      inset-block-start: 2px;
      inset-inline-start: 2px;
      inline-size: 18px;
      block-size: 18px;
      border-radius: 50%;
      background: var(--ls-text-secondary);
      transition: inset-inline-start 0.15s;
    }
    button[aria-checked="true"] .track {
      background: var(--ls-accent);
      border-color: var(--ls-accent);
    }
    button[aria-checked="true"] .thumb {
      background: var(--ls-accent-text);
      inset-inline-start: 18px;
    }
    :host([compact]) #label {
      position: absolute;
      inline-size: 1px;
      block-size: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }
    button:focus-visible {
      outline: 2px solid var(--ls-accent);
      outline-offset: 2px;
    }
    button:disabled {
      opacity: 0.5;
      cursor: default;
    }
    @media (prefers-reduced-motion: reduce) {
      .track,
      .thumb {
        transition: none;
      }
    }
  `;

  declare checked: boolean;
  declare disabled: boolean;
  declare label: string;
  /** Hide the label visually (it stays the accessible name) where the row's own words state what the switch does. */
  declare compact: boolean;

  constructor() {
    super();
    this.checked = false;
    this.disabled = false;
    this.label = "";
    this.compact = false;
  }

  protected override render() {
    return html`<button
      type="button"
      role="switch"
      aria-checked=${this.checked ? "true" : "false"}
      aria-labelledby="label"
      ?disabled=${this.disabled}
      @click=${this._onClick}
    >
      <span class="track" aria-hidden="true"><span class="thumb"></span></span>
      <span id="label">${this.label}</span>
    </button>`;
  }

  private readonly _onClick = (): void => {
    if (this.disabled) return;
    fire<SwitchChangeDetail>(this, "ls-switch-change", { checked: !this.checked });
  };
}
define("ls-switch", LsSwitch);
