import { LitElement, css, html, nothing } from "lit";
import { renderIcon } from "../lib/ha-elements";
import { sharedStyles } from "../lib/styles";
import { define } from "./events";

export type LsButtonVariant = "filled" | "outlined" | "text" | "danger" | "danger-outlined";

/** A button with a visual rank: filled (primary), outlined, text, danger (filled) or danger-outlined. Clicks are ignored while busy or disabled. */
export class LsButton extends LitElement {
  static override properties = {
    variant: { type: String },
    busy: { type: Boolean },
    disabled: { type: Boolean },
    label: { type: String },
    accessibleLabel: { type: String },
    icon: { type: String },
  };
  static override styles = css`
    ${sharedStyles}
    :host {
      display: inline-block;
    }
    button {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: var(--ls-space-2);
      box-sizing: border-box;
      min-block-size: 48px;
      min-inline-size: 48px;
      padding-block: var(--ls-space-2);
      padding-inline: var(--ls-space-4);
      font: inherit;
      font-weight: 500;
      border-radius: 24px;
      border: 1px solid transparent;
      cursor: pointer;
      background: transparent;
      color: var(--ls-accent);
    }
    button.filled {
      background: var(--ls-accent);
      color: var(--ls-accent-text);
      border-color: var(--ls-accent);
    }
    button.outlined {
      border-color: var(--ls-accent);
    }
    button.danger {
      background: var(--ls-error);
      color: var(--ls-accent-text);
      border-color: var(--ls-error);
    }
    button.danger-outlined {
      border-color: var(--ls-error);
      color: var(--ls-error);
    }
    button:focus-visible {
      outline: 2px solid var(--ls-accent);
      outline-offset: 2px;
    }
    button:disabled {
      opacity: 0.5;
      cursor: default;
    }
    button[aria-busy="true"] {
      cursor: progress;
    }
    .spinner {
      inline-size: 1em;
      block-size: 1em;
      border: 2px solid currentcolor;
      border-block-start-color: transparent;
      border-radius: 50%;
      animation: spin 0.8s linear infinite;
    }
    @keyframes spin {
      to {
        transform: rotate(360deg);
      }
    }
    @media (prefers-reduced-motion: reduce) {
      .spinner {
        animation: none;
      }
    }
  `;

  declare variant: LsButtonVariant;
  declare busy: boolean;
  declare disabled: boolean;
  declare label: string;
  /** The accessible name when the visible label alone is not distinct (several "Fix" buttons). */
  declare accessibleLabel: string;
  declare icon?: string;

  constructor() {
    super();
    this.variant = "outlined";
    this.busy = false;
    this.disabled = false;
    this.label = "";
    this.accessibleLabel = "";
    this.addEventListener("click", this._guard, true);
  }

  protected override render() {
    const iconPart = this.busy
      ? html`<span class="spinner" aria-hidden="true"></span>`
      : this.icon === undefined || this.icon === ""
        ? nothing
        : renderIcon(this.icon);
    return html`<button
      type="button"
      class=${this.variant}
      ?disabled=${this.disabled}
      aria-label=${this.accessibleLabel === "" ? nothing : this.accessibleLabel}
      aria-busy=${this.busy ? "true" : nothing}
    >
      ${iconPart}<span>${this.label}</span>
    </button>`;
  }

  override focus(options?: FocusOptions): void {
    this.shadowRoot?.querySelector<HTMLElement>("button")?.focus(options);
  }

  private readonly _guard = (event: Event): void => {
    if (this.busy || this.disabled) {
      event.stopImmediatePropagation();
      event.preventDefault();
    }
  };
}
define("ls-button", LsButton);
