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
    description: { type: String },
    errorText: { type: String },
    invalid: { type: Boolean },
  };
  static override styles = css`
    ${sharedStyles}
    :host {
      display: inline-flex;
      align-items: center;
      flex: none;
      block-size: 24px;
    }
    :host([described]) {
      display: inline-flex;
      flex-direction: column;
      align-items: flex-start;
      flex: 0 1 auto;
      block-size: auto;
      gap: 0;
    }
    :host([described]) button {
      margin-block: 0;
    }
    .description,
    .error {
      margin-block-start: 4px;
      font-size: var(--ls-font-small, 0.875rem);
      overflow-wrap: anywhere;
    }
    .description {
      color: var(--ls-text-secondary);
    }
    .error {
      display: flex;
      gap: 6px;
      color: var(--ls-error);
      font-weight: 600;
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
  /** Optional help text drawn under the switch and linked to it (`aria-describedby`). */
  declare description: string;
  /** Optional error text drawn under the switch and linked to it; it also sets `aria-invalid`. */
  declare errorText: string;
  /** The value is refused (`aria-invalid`), even without text of its own. */
  declare invalid: boolean;

  constructor() {
    super();
    this.checked = false;
    this.disabled = false;
    this.label = "";
    this.accessibleLabel = "";
    this.description = "";
    this.errorText = "";
    this.invalid = false;
  }

  protected override updated(): void {
    this.toggleAttribute("described", this.description !== "" || this.errorText !== "");
  }

  protected override render() {
    const ids = [this.description === "" ? "" : "description", this.errorText === "" ? "" : "error"].filter(
      (id) => id !== ""
    );
    const invalid = this.invalid || this.errorText !== "";
    return html`<button
      type="button"
      role="switch"
      aria-invalid=${invalid ? "true" : nothing}
      aria-describedby=${ids.length === 0 ? nothing : ids.join(" ")}
      aria-checked=${this.checked ? "true" : "false"}
      aria-labelledby=${this.accessibleLabel === "" && this.label !== "" ? "label" : nothing}
      aria-label=${this.accessibleLabel === "" ? nothing : this.accessibleLabel}
      ?disabled=${this.disabled}
      @click=${this._onClick}
    >
      <span class="track" aria-hidden="true"><span class="thumb"></span></span>
      ${this.label === "" ? nothing : html`<span id="label">${this.label}</span>`}
    </button>
    ${this.description === "" ? nothing : html`<div id="description" class="description">${this.description}</div>`}
    ${
      this.errorText === ""
        ? nothing
        : html`<div id="error" class="error" role="alert"><span aria-hidden="true">⚠</span><span>${this.errorText}</span></div>`
    }`;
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
