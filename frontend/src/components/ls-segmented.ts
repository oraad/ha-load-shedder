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
    wrap: { type: Boolean, reflect: true },
  };
  static override styles = css`
    ${sharedStyles}
    :host {
      display: block;
    }
    .group {
      display: flex;
      box-sizing: border-box;
      inline-size: 100%;
      border: 1px solid var(--ls-divider);
      border-radius: 18px;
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
      color: var(--ls-text);
      background: transparent;
      border: 0;
      border-radius: 0;
      cursor: pointer;
    }
    button[aria-checked="true"] {
      background: rgba(var(--rgb-primary-color, 3, 169, 244), 0.12);
      color: var(--ls-accent);
    }
    button:focus-visible {
      outline: 2px solid var(--ls-accent);
      outline-offset: -4px;
    }
    :host([wrap]) {
      container-type: inline-size;
    }
    @container (max-width: 479.98px) {
      :host([wrap]) .group {
        flex-wrap: wrap;
      }
      :host([wrap]) button {
        flex: 1 1 40%;
      }
      :host([wrap]) button:nth-child(n + 3) {
        border-block-start: 1px solid var(--ls-divider);
      }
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
  /** Opt in: in a narrow container the segments wrap, two per line, instead of squeezing into one row. */
  declare wrap: boolean;

  constructor() {
    super();
    this.options = [];
    this.value = "";
    this.label = "";
    this.disabled = false;
    this.wrap = false;
  }

  protected override render() {
    const selected = this.options.findIndex((o) => o.value === this.value);
    const tabbable = selected === -1 ? 0 : selected;
    return html`<div class="group" role="radiogroup" aria-label=${this.label === "" ? nothing : this.label} @keydown=${this._onKey}>
      ${this.options.map(
        (o, i) => html`<button
          type="button"
          role="radio"
          part=${i === selected ? "segment selected" : "segment"}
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

  /** Focus the selected segment, else the first: the radio group's one tab stop. */
  override focus(options?: FocusOptions): void {
    const buttons = [...(this.shadowRoot?.querySelectorAll("button") ?? [])];
    const selected = this.options.findIndex((o) => o.value === this.value);
    buttons[selected === -1 ? 0 : selected]?.focus(options);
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
