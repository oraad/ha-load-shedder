import { LitElement, css, html, nothing } from "lit";
import { sharedStyles } from "../lib/styles";
import { define } from "./events";

/** A percentage bar with the reading as text under it. Tone follows the thresholds; a null value shows the text only. */
export class LsMeter extends LitElement {
  static override properties = {
    value: { attribute: false },
    label: { type: String },
    name: { type: String },
    warnAt: { type: Number },
    errorAt: { type: Number },
    markAt: { attribute: false },
  };
  static override styles = css`
    ${sharedStyles}
    :host {
      display: block;
    }
    .track {
      position: relative;
    }
    .mark {
      position: absolute;
      inset-block: -4px;
      inline-size: 2px;
      background: var(--ls-text);
      border-radius: 1px;
    }
    .bar {
      block-size: 10px;
      border-radius: 5px;
      background: var(--ls-divider);
      overflow: hidden;
    }
    .fill {
      block-size: 100%;
      background: var(--ls-accent);
    }
    .ok .fill {
      background: var(--ls-success);
    }
    .warning .fill {
      background: var(--ls-warning);
    }
    .error .fill {
      background: var(--ls-error);
    }
    .label {
      margin-block-start: var(--ls-space-1);
      color: var(--ls-text-secondary);
      font-size: var(--ls-font-small);
      overflow-wrap: anywhere;
    }
  `;

  declare value: number | null;
  declare label: string;
  declare name: string;
  declare warnAt: number;
  declare errorAt: number;
  /** Where on the bar switching off starts, in percent; null draws no mark. */
  declare markAt: number | null;

  constructor() {
    super();
    this.value = null;
    this.label = "";
    this.name = "";
    this.warnAt = 90;
    this.errorAt = 100;
    this.markAt = null;
  }

  protected override render() {
    if (this.value === null) return html`<div class="label">${this.label}</div>`;
    const now = Math.min(100, Math.max(0, this.value));
    const tone = this.value >= this.errorAt ? "error" : this.value >= this.warnAt ? "warning" : "ok";
    // A mark at 100 % stops its own width short of the end, so it stays inside the bar.
    const markAt = this.markAt === null ? null : Math.min(100, Math.max(0, this.markAt));
    const mark =
      markAt === null
        ? nothing
        : html`<div
            class="mark"
            aria-hidden="true"
            style="inset-inline-start: ${markAt >= 100 ? "calc(100% - 2px)" : `${markAt}%`}"
          ></div>`;
    return html`<div class="track"><div
        class="bar ${tone}"
        role="meter"
        aria-valuemin="0"
        aria-valuemax="100"
        aria-label=${this.name === "" ? nothing : this.name}
        aria-valuenow=${now}
        aria-valuetext=${this.label}
      >
        <div class="fill" style="inline-size: ${now}%"></div>
      </div>${mark}</div>
      ${this.label === "" ? nothing : html`<div class="label">${this.label}</div>`}`;
  }
}
define("ls-meter", LsMeter);
