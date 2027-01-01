import { LitElement, css, html, nothing } from "lit";
import { sharedStyles } from "../lib/styles";
import { define, fire } from "./events";

export interface SegmentedOption {
  value: string;
  label: string;
}
export interface SegmentedChangeDetail {
  value: string;
}

/** A single-choice control of a few options. Arrow keys move and select, following the reading direction. */
export class LsSegmented extends LitElement {
  static override properties = {
    options: { attribute: false },
    value: { type: String },
    label: { type: String },
    disabled: { type: Boolean },
  };
  static override styles = css`
    ${sharedStyles}
    :host {
      display: block;
    }
    .group {
      display: flex;
      max-inline-size: 480px;
      border: 1px solid var(--ls-accent);
      border-radius: var(--ls-radius);
      overflow: hidden;
    }
    button {
      box-sizing: border-box;
      flex: 1 1 0;
      min-block-size: 48px;
      min-inline-size: 0;
      padding-block: var(--ls-space-2);
      padding-inline: var(--ls-space-2);
      font: inherit;
      font-weight: 500;
      color: var(--ls-accent);
      background: transparent;
      border: 0;
      border-radius: 0;
      border-inline-start: 1px solid var(--ls-accent);
      cursor: pointer;
    }
    button:first-child {
      border-inline-start: 0;
    }
    button[aria-checked="true"] {
      background: var(--ls-accent);
      color: var(--ls-accent-text);
    }
    button:focus-visible {
      outline: 2px solid var(--ls-accent);
      outline-offset: -4px;
    }
    button:disabled {
      opacity: 0.5;
      cursor: default;
    }
  `;

  declare options: SegmentedOption[];
  declare value: string;
  declare label: string;
  declare disabled: boolean;

  constructor() {
    super();
    this.options = [];
    this.value = "";
    this.label = "";
    this.disabled = false;
  }

  protected override render() {
    const selected = this.options.findIndex((o) => o.value === this.value);
    const tabbable = selected === -1 ? 0 : selected;
    return html`<div class="group" role="radiogroup" aria-label=${this.label === "" ? nothing : this.label} @keydown=${this._onKey}>
      ${this.options.map(
        (o, i) => html`<button
          type="button"
          role="radio"
          aria-checked=${i === selected ? "true" : "false"}
          tabindex=${i === tabbable ? 0 : -1}
          ?disabled=${this.disabled}
          @click=${() => this._select(o.value)}
        >
          ${o.label}
        </button>`
      )}
    </div>`;
  }

  private _select(value: string): void {
    if (this.disabled) return;
    fire<SegmentedChangeDetail>(this, "ls-segmented-change", { value });
  }

  private _isRtl(): boolean {
    return this.closest("[dir]")?.getAttribute("dir") === "rtl" || getComputedStyle(this).direction === "rtl";
  }

  private readonly _onKey = (event: KeyboardEvent): void => {
    if (this.disabled || this.options.length === 0) return;
    const buttons = [...(this.shadowRoot?.querySelectorAll("button") ?? [])];
    const from = buttons.indexOf(event.target as HTMLButtonElement);
    if (from === -1) return;
    const last = this.options.length - 1;
    const forward = this._isRtl() ? "ArrowLeft" : "ArrowRight";
    const back = this._isRtl() ? "ArrowRight" : "ArrowLeft";
    let to: number;
    if (event.key === forward || event.key === "ArrowDown") to = from === last ? 0 : from + 1;
    else if (event.key === back || event.key === "ArrowUp") to = from === 0 ? last : from - 1;
    else if (event.key === "Home") to = 0;
    else if (event.key === "End") to = last;
    else return;
    event.preventDefault();
    buttons[to]?.focus();
    this._select(this.options[to]!.value);
  };
}
define("ls-segmented", LsSegmented);
