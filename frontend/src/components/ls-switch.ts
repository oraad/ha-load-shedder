import { LitElement, css, html, nothing } from "lit";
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
    accessibleLabel: { type: String },
  };
  static override styles = css`
    ${sharedStyles}
    :host {
      display: inline-flex;
      align-items: center;
      flex: none;
      block-size: 24px;
    }
    button {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: var(--ls-space-3);
      box-sizing: border-box;
      min-block-size: 48px;
      min-inline-size: 48px;
      margin-block: -12px;
      padding: 0;
      font: inherit;
      color: var(--ls-text);
      background: transparent;
      border: 0;
      cursor: pointer;
      text-align: start;
    }
    #label {
      min-inline-size: 0;
      overflow-wrap: anywhere;
    }
    .track {
      position: relative;
      flex: none;
      inline-size: 34px;
      block-size: 14px;
      border-radius: 7px;
      box-sizing: border-box;
      border: 0;
      background: color-mix(in srgb, var(--ls-text) 50%, var(--ls-surface));
      transition: background 0.15s;
    }
    .thumb {
      position: absolute;
      inset-block-start: -3px;
      inset-inline-start: -2px;
      inline-size: 20px;
      block-size: 20px;
      border-radius: 50%;
      background: var(--switch-unchecked-button-color, #fafafa);
      box-shadow:
        0 1px 2px rgba(0, 0, 0, 0.3),
        0 0 0 1px color-mix(in srgb, var(--ls-text) 50%, var(--ls-surface));
      transition: inset-inline-start 0.15s;
    }
    button[aria-checked="true"] .track {
      background: var(--switch-checked-track-color, color-mix(in srgb, var(--ls-accent) 50%, transparent));
    }
    button[aria-checked="true"] .thumb {
      background: var(--switch-checked-button-color, var(--ls-accent));
      inset-inline-start: 16px;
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
  /** The accessible name when it must say more than the short visible label (for example, which tier). */
  declare accessibleLabel: string;

  constructor() {
    super();
    this.checked = false;
    this.disabled = false;
    this.label = "";
    this.accessibleLabel = "";
  }

  protected override render() {
    return html`<button
      type="button"
      role="switch"
      aria-checked=${this.checked ? "true" : "false"}
      aria-labelledby=${this.accessibleLabel === "" && this.label !== "" ? "label" : nothing}
      aria-label=${this.accessibleLabel === "" ? nothing : this.accessibleLabel}
      ?disabled=${this.disabled}
      @click=${this._onClick}
    >
      <span class="track" aria-hidden="true"><span class="thumb"></span></span>
      ${this.label === "" ? nothing : html`<span id="label">${this.label}</span>`}
    </button>`;
  }

  override focus(options?: FocusOptions): void {
    this.shadowRoot?.querySelector<HTMLElement>("button")?.focus(options);
  }

  private readonly _onClick = (): void => {
    if (this.disabled) return;
    fire<SwitchChangeDetail>(this, "ls-switch-change", { checked: !this.checked });
  };
}
define("ls-switch", LsSwitch);
