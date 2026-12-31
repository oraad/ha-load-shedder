import { LitElement, css, html, nothing } from "lit";
import { define, fire } from "../../components/events";
import type { Lang, Translate } from "../../i18n";
import { adminStyles } from "../admin-styles";
import type { FieldChoiceSpec } from "./fields/types";
import type { PieceUpdateDetail } from "./ls-admin-tier-preset";

/**
 * Maps each state a sensor reports to one of a few choices, such as an input group's position states to its members.
 * The host passes the choices with their labels already translated; the element holds no rule and sends the whole map
 * as `ls-piece-update {key, value}` (a blank choice drops the state, an empty map is `null`). States are free text,
 * so each is shown in `<bdi>` and kept verbatim as the key.
 */
export class LsAdminStateMap extends LitElement {
  static override properties = {
    key: { type: String },
    label: { type: String },
    states: { attribute: false },
    value: { attribute: false },
    choices: { attribute: false },
    t: { attribute: false },
    lang: { type: String },
    disabled: { type: Boolean },
  };
  static override styles = [
    ...adminStyles,
    css`
      :host {
        display: block;
      }
      fieldset {
        margin: 0;
        padding: 0;
        border: none;
        min-inline-size: 0;
      }
      legend {
        padding: 0;
        font-weight: 600;
      }
      .ls-state {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
        min-block-size: 48px;
      }
      .ls-state-name {
        flex: 1 1 8em;
        min-inline-size: 0;
        overflow-wrap: anywhere;
      }
      select {
        box-sizing: border-box;
        flex: 1 1 10em;
        min-block-size: 48px;
        min-inline-size: 0;
        padding-inline: 8px;
        font: inherit;
        color: var(--ls-text);
        background: var(--ls-surface);
        border: 1px solid var(--ls-divider);
        border-radius: var(--ls-radius);
      }
      select:focus-visible {
        outline: 2px solid var(--ls-accent);
        outline-offset: 2px;
      }
    `,
  ];

  declare key: string;
  declare label: string;
  declare states: string[];
  declare value: Record<string, string> | null;
  declare choices: FieldChoiceSpec[];
  declare t: Translate;
  declare lang: Lang;
  declare disabled: boolean;

  constructor() {
    super();
    this.key = "";
    this.label = "";
    this.states = [];
    this.value = {};
    this.choices = [];
    this.t = (key) => key;
    this.lang = "en";
    this.disabled = false;
  }

  private get map(): Record<string, string> {
    return this.value ?? {};
  }

  /** Mapped states first, in their stored order, then the states the sensor can report that are not mapped yet. */
  private get rows(): string[] {
    const mapped = Object.keys(this.map);
    return [...mapped, ...this.states.filter((s) => !mapped.includes(s))];
  }

  private onChange(state: string, choice: string): void {
    const next: Record<string, string> = {};
    for (const s of this.rows) {
      const v = s === state ? choice : this.map[s];
      if (v !== undefined && v !== "") next[s] = v;
    }
    fire<PieceUpdateDetail>(this, "ls-piece-update", {
      key: this.key,
      value: Object.keys(next).length === 0 ? null : next,
    });
  }

  protected override updated(): void {
    this.shadowRoot?.querySelectorAll("select").forEach((select) => {
      select.value = this.map[select.dataset["state"] ?? ""] ?? "";
    });
  }

  protected override render() {
    return html`<fieldset>
      ${this.label === "" ? nothing : html`<legend>${this.label}</legend>`}
      ${this.rows.map(
        (state) =>
          html`<div class="ls-state">
            <span class="ls-state-name"><bdi>${state}</bdi></span>
            <select
              data-state=${state}
              aria-label=${this.t("admin.settings.state_map.state", { state })}
              ?disabled=${this.disabled}
              @change=${(e: Event) => this.onChange(state, (e.target as HTMLSelectElement).value)}
            >
              <option value="">${this.t("admin.settings.state_map.unmapped")}</option>
              ${this.choices.map((c) => html`<option value=${c.value}>${c.label}</option>`)}
            </select>
          </div>`
      )}
    </fieldset>`;
  }
}
define("ls-admin-state-map", LsAdminStateMap);
