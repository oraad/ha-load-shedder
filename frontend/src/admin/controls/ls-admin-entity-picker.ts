import { LitElement, css, html, nothing, type PropertyValues, type TemplateResult } from "lit";
import "../../components/ls-button";
import { define, fire } from "../../components/events";
import type { Lang, Translate } from "../../i18n";
import type { HassEntity, HomeAssistant } from "../../types/hass";
import { adminStyles } from "../admin-styles";
import { candidates, friendlyName, search, type EntityFilter } from "./entity-search";
import type { FieldChangeDetail } from "./ls-admin-field";

let nextId = 0;

/**
 * Searchable entity picker built from `hass.states` (combobox pattern). Typed search text is not a value: it never
 * fires `ls-field-pending`, never blocks Save, and Escape or blur discards it.
 */
export class LsAdminEntityPicker extends LitElement {
  static override properties = {
    hass: { attribute: false },
    filter: { attribute: false },
    multiple: { type: Boolean },
    value: { attribute: false },
    usedBy: { attribute: false },
    label: { type: String },
    error: { type: String },
    t: { attribute: false },
    lang: { type: String },
    disabled: { type: Boolean },
    help: { type: String },
    secondary: { type: String },
    display: { type: String },
    labelHidden: { type: Boolean },
    valueText: { attribute: false },
    roleText: { attribute: false },
    addLabel: { type: String },
    adding: { state: true },
    editing: { state: true },
    open: { state: true },
    query: { state: true },
    active: { state: true },
  };
  static override styles = [
    ...adminStyles,
    css`
      .ls-field {
        display: flex;
        flex-direction: column;
        gap: 4px;
        min-inline-size: 0;
        padding-block: 4px;
      }
      .ls-field-label {
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small, 0.875rem);
        font-weight: 500;
        overflow-wrap: anywhere;
      }
      .ls-sr {
        position: absolute;
        inline-size: 1px;
        block-size: 1px;
        overflow: hidden;
        clip-path: inset(50%);
        white-space: nowrap;
      }
      .ls-help {
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small, 0.875rem);
        overflow-wrap: anywhere;
      }
      .ls-box {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        box-sizing: border-box;
        inline-size: 100%;
        min-block-size: 48px;
        padding-inline: 8px;
        font: inherit;
        color: var(--ls-text);
        text-align: start;
        background: var(--ls-surface);
        border: 1px solid var(--ls-divider);
        border-radius: var(--ls-radius);
        cursor: pointer;
      }
      .ls-box[aria-invalid="true"] {
        border: 2px solid var(--ls-error);
      }
      .ls-box:focus-visible {
        outline: 2px solid var(--ls-accent);
        outline-offset: 2px;
      }
      .ls-combo {
        position: relative;
      }
      input {
        box-sizing: border-box;
        min-block-size: 48px;
        min-inline-size: 0;
        inline-size: 100%;
        padding-inline: 8px;
        font: inherit;
        color: var(--ls-text);
        background: var(--ls-surface);
        border: 1px solid var(--ls-divider);
        border-radius: var(--ls-radius);
      }
      input[aria-invalid="true"] {
        border: 2px solid var(--ls-error);
      }
      input:focus-visible,
      .ls-chip button:focus-visible {
        outline: 2px solid var(--ls-accent);
        outline-offset: 2px;
      }
      .ls-listbox {
        position: absolute;
        inset-inline: 0;
        z-index: 2;
        max-block-size: 320px;
        overflow-y: auto;
        margin-block-start: 2px;
        background: var(--ls-surface);
        border: 1px solid var(--ls-divider);
        border-radius: var(--ls-radius);
      }
      .ls-option {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        column-gap: 8px;
        min-block-size: 48px;
        padding-block: 4px;
        padding-inline: 12px;
        cursor: pointer;
        overflow-wrap: anywhere;
      }
      .ls-option.ls-active {
        outline: 2px solid var(--ls-accent);
        outline-offset: -2px;
      }
      .ls-note {
        padding-block: 8px;
        padding-inline: 12px;
        color: var(--ls-text-secondary);
      }
      .ls-chips {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
      }
      .ls-add {
        align-self: flex-start;
      }
      .ls-chip {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        box-sizing: border-box;
        max-inline-size: 100%;
        min-inline-size: 0;
        min-block-size: 48px;
        padding-inline-start: 12px;
        border: 1px solid var(--ls-divider);
        border-radius: 24px;
      }
      .ls-chip-value {
        white-space: nowrap;
      }
      .ls-chip-text {
        flex: 1 1 auto;
        min-inline-size: 0;
        overflow-wrap: anywhere;
      }
      .ls-chip button {
        flex: none;
        min-inline-size: 48px;
        min-block-size: 48px;
        border: none;
      }
      .ls-missing {
        color: var(--ls-error);
        font-weight: 600;
      }
      .ls-error {
        display: flex;
        gap: 6px;
        align-items: center;
        color: var(--ls-error);
        font-weight: 600;
        overflow-wrap: anywhere;
      }
    `,
  ];

  declare hass: HomeAssistant;
  declare filter: EntityFilter;
  declare multiple: boolean;
  declare value: string | string[] | null;
  declare usedBy: Record<string, string>;
  declare label: string;
  declare error: string;
  declare t: Translate;
  declare lang: Lang;
  declare disabled: boolean;
  /** Ready text under the control. */
  declare help: string;
  /** "entity_id": a single value also shows its entity id as secondary text under the box. */
  declare secondary: "" | "entity_id";
  /** "chip": a single value is a chip with its value and a remove button, like the chips of a multiple picker. */
  declare display: "" | "chip";
  /** Keep the label for assistive technology only, where the page draws its own caption. */
  declare labelHidden: boolean;
  /** Multiple: entity id → its reading ("236 V"), shown in the chip after the name. */
  declare valueText: Record<string, string>;
  /** Multiple: entity id → the job the server found for it, shown last in the chip. */
  declare roleText: Record<string, string>;
  /** Multiple: the text of the button that reveals the search ("+ Add sensor"). */
  declare addLabel: string;
  /** Multiple: the search was revealed by the add button. */
  declare adding: boolean;
  /** A single value's box was activated: the search input shows in its place. */
  declare editing: boolean;
  declare open: boolean;
  declare query: string;
  declare active: number;
  private readonly uid = `ls-picker-${nextId++}`;

  constructor() {
    super();
    this.filter = {};
    this.multiple = false;
    this.value = null;
    this.usedBy = {};
    this.label = "";
    this.error = "";
    this.t = (key) => key;
    this.lang = "en";
    this.disabled = false;
    this.help = "";
    this.secondary = "";
    this.display = "";
    this.labelHidden = false;
    this.valueText = {};
    this.roleText = {};
    this.addLabel = "";
    this.adding = false;
    this.editing = false;
    this.open = false;
    this.query = "";
    this.active = -1;
  }

  protected override updated(changed: PropertyValues): void {
    if (changed.has("editing") && this.editing) {
      this.refocusBox = false;
      this.renderRoot.querySelector<HTMLInputElement>("input")?.focus();
    }
    if (changed.has("adding") && this.adding) {
      this.refocusAdd = false;
      this.open = true;
      this.renderRoot.querySelector<HTMLInputElement>("input")?.focus();
    }
    if (this.refocusAdd) {
      const add = this.renderRoot.querySelector<HTMLElement>("[data-add]");
      if (add !== null) {
        this.refocusAdd = false;
        add.focus();
      }
    }
    if (this.refocusBox) {
      const box = this.renderRoot.querySelector<HTMLElement>("[data-box]");
      if (box !== null) {
        this.refocusBox = false;
        box.focus();
      }
    }
    if (!changed.has("active") || !this.open || this.active < 0) return;
    this.renderRoot.querySelector(`#${this.uid}-opt-${this.active}`)?.scrollIntoView({ block: "nearest" });
  }

  private chosen(): string[] {
    if (Array.isArray(this.value)) return this.value;
    return typeof this.value === "string" && this.value !== "" ? [this.value] : [];
  }

  private shown(): { matches: HassEntity[]; more: boolean } {
    if (!this.open) return { matches: [], more: false };
    return search(candidates(this.hass, this.filter), this.query, undefined, this.lang);
  }

  private emit(value: string | string[] | null): void {
    fire<FieldChangeDetail>(this, "ls-field-change", { value });
  }

  /** Set by a pick or Escape on a single value: the box gets focus back once it is shown again. */
  private refocusBox = false;
  /** Set by a pick or Escape on a multiple value: the add button gets focus back once it is shown again. */
  private refocusAdd = false;

  private close(refocus = false): void {
    if (refocus) {
      if (this.multiple) this.refocusAdd = true;
      else this.refocusBox = true;
    }
    this.editing = false;
    this.adding = false;
    this.open = false;
    this.query = "";
    this.active = -1;
  }

  private pick(id: string): void {
    if (this.multiple) {
      const current = this.chosen();
      this.emit(current.includes(id) ? current.filter((v) => v !== id) : [...current, id]);
    } else {
      this.emit(id);
    }
    this.close(true);
  }

  private removeId(id: string): void {
    this.emit(this.multiple ? this.chosen().filter((v) => v !== id) : null);
    // A cleared chip opens the search at once, so the next pick needs no extra click.
    if (!this.multiple && this.display === "chip") {
      this.editing = true;
      this.open = true;
    }
  }

  private onInput(event: Event): void {
    this.query = (event.target as HTMLInputElement).value;
    this.open = true;
    this.active = -1;
  }

  private onKey(event: KeyboardEvent): void {
    const count = this.shown().matches.length;
    switch (event.key) {
      case "ArrowDown":
      case "ArrowUp": {
        event.preventDefault();
        if (!this.open) {
          this.open = true;
          return;
        }
        if (count === 0) return;
        const step = event.key === "ArrowDown" ? 1 : -1;
        this.active =
          this.active < 0 ? (step === 1 ? 0 : count - 1) : Math.min(count - 1, Math.max(0, this.active + step));
        return;
      }
      case "Home":
      case "End":
        if (!this.open || count === 0) return;
        event.preventDefault();
        this.active = event.key === "Home" ? 0 : count - 1;
        return;
      case "Enter": {
        if (!this.open) return;
        event.preventDefault();
        const match = this.shown().matches[this.active];
        if (match !== undefined) this.pick(match.entity_id);
        return;
      }
      case "Escape":
        if (!this.open) return;
        event.preventDefault();
        event.stopPropagation();
        this.close(true);
        return;
      default:
    }
  }

  private onBlur(): void {
    this.close();
    fire(this, "ls-field-blur", undefined);
  }

  private get searching(): boolean {
    return !this.multiple || this.adding;
  }

  private showsBox(chosen: string[]): boolean {
    return !this.multiple && !this.editing && !(this.display === "chip" && chosen.length > 0);
  }

  /** A single value shows as a chip: the search input is hidden, so the chips group carries the label instead. */
  private chipShown(chosen: string[]): boolean {
    return !this.multiple && this.display === "chip" && !this.editing && chosen.length > 0;
  }

  private describedBy(errId: string): string | undefined {
    const ids = [this.help === "" ? "" : `${this.uid}-help`, this.error === "" ? "" : errId].filter((x) => x !== "");
    return ids.length === 0 ? undefined : ids.join(" ");
  }

  private renderBox(id: string | null, errId: string): TemplateResult {
    const exists = id !== null && this.hass.states[id] !== undefined;
    return html`<button
        type="button"
        id="${this.uid}-box"
        class="ls-box"
        data-box
        aria-haspopup="listbox"
        aria-expanded="false"
        aria-labelledby="${this.uid}-label ${this.uid}-value"
        aria-invalid=${this.error === "" ? nothing : "true"}
        aria-describedby=${this.describedBy(errId) ?? nothing}
        ?disabled=${this.disabled}
        @click=${() => {
          this.editing = true;
          this.open = true;
        }}
      >
        ${
          id === null
            ? html`<span id="${this.uid}-value" class="ls-secondary" data-placeholder
                >${this.t("admin.picker.choose")}</span
              >`
            : exists
              ? html`<span id="${this.uid}-value">${friendlyName(this.hass, id)}</span>`
              : html`<span id="${this.uid}-value"><bdi>${id}</bdi></span>
                  <span class="ls-missing">⚠ ${this.t("admin.picker.missing")}</span>`
        }
        <span aria-hidden="true">▾</span>
      </button>
      ${this.secondary === "entity_id" && exists && id !== null ? html`<bdi class="ls-secondary">${id}</bdi>` : nothing}`;
  }

  private renderChip(id: string): TemplateResult {
    const exists = this.hass.states[id] !== undefined;
    const name = friendlyName(this.hass, id);
    const value = this.valueText[id];
    const role = this.roleText[id];
    const text = html`${exists ? html`<bdi>${name}</bdi>` : nothing}${
      value === undefined
        ? nothing
        : html`${exists ? " · " : nothing}<bdi dir="ltr" class="ls-chip-value">${value}</bdi>`
    }${role === undefined ? nothing : html` · ${role}`}`;
    return html`<span class="ls-chip"
      ><span class="ls-chip-text"
        >${
          exists
            ? html`${text}${value === undefined ? html` <bdi class="ls-secondary">${id}</bdi>` : nothing}`
            : html`<bdi>${id}</bdi> <span class="ls-missing">⚠ ${this.t("admin.picker.missing")}</span>${
                  value === undefined ? nothing : html` <span dir="ltr" class="ls-chip-value">· ${value}</span>`
                }`
        }</span
      ><button
        type="button"
        aria-label=${this.t("admin.picker.remove", { name: exists ? name : id })}
        ?disabled=${this.disabled}
        @click=${() => this.removeId(id)}
      >
        ✕
      </button></span
    >`;
  }

  private renderOption(entity: HassEntity, index: number, chosen: string[]): TemplateResult {
    const id = entity.entity_id;
    const user = this.usedBy[id];
    const unit = entity.attributes.unit_of_measurement;
    const reading = `${entity.state}${typeof unit === "string" && unit !== "" ? ` ${unit}` : ""}`;
    const isChosen = chosen.includes(id);
    // Multiple: aria-selected is "chosen" (the active option is named by aria-activedescendant); single: it follows the cursor.
    const selected = this.multiple ? isChosen : index === this.active;
    return html`<div
      id="${this.uid}-opt-${index}"
      class="ls-option ${index === this.active ? "ls-active" : ""}"
      role="option"
      aria-selected=${selected ? "true" : "false"}
      @click=${() => this.pick(id)}
    >
      ${isChosen ? html`<span aria-hidden="true">✓</span>` : nothing}
      <span>${friendlyName(this.hass, id)}</span>
      <bdi class="ls-secondary">${id}</bdi>
      <span class="ls-secondary" dir="ltr">${reading}</span>
      ${user === undefined ? nothing : html`<span class="ls-secondary">${this.t("admin.picker.used_by", { name: user })}</span>`}
    </div>`;
  }

  private renderCombo(
    chosen: string[],
    matches: HassEntity[],
    more: boolean,
    listId: string,
    errId: string
  ): TemplateResult {
    return html`
      <div
        class="ls-combo"
        ?hidden=${this.showsBox(chosen) || (this.display === "chip" && !this.editing && chosen.length > 0)}
      >
        <input
          id=${this.uid}
          type="text"
          role="combobox"
          autocomplete="off"
          aria-autocomplete="list"
          aria-expanded=${this.open ? "true" : "false"}
          aria-controls=${listId}
          aria-activedescendant=${this.open && this.active >= 0 ? `${this.uid}-opt-${this.active}` : nothing}
          aria-invalid=${this.error === "" ? nothing : "true"}
          aria-describedby=${this.describedBy(errId) ?? nothing}
          placeholder=${this.t("admin.picker.search")}
          .value=${this.query}
          ?disabled=${this.disabled}
          @input=${this.onInput}
          @keydown=${this.onKey}
          @click=${() => (this.open = true)}
          @blur=${this.onBlur}
        />
        <div
          id=${listId}
          class="ls-listbox"
          role="listbox"
          aria-label=${this.label}
          aria-multiselectable=${this.multiple ? "true" : nothing}
          ?hidden=${!this.open}
          @mousedown=${(e: Event) => e.preventDefault()}
        >
          ${matches.map((e, i) => this.renderOption(e, i, chosen))}
          ${this.open && matches.length === 0 ? html`<div class="ls-note">${this.t("admin.picker.no_match")}</div>` : nothing}
          ${more ? html`<div class="ls-note">${this.t("admin.picker.narrow")}</div>` : nothing}
        </div>
      </div>
    `;
  }

  protected override render() {
    const chosen = this.chosen();
    const { matches, more } = this.shown();
    const listId = `${this.uid}-list`;
    const errId = `${this.uid}-error`;
    return html`<div class="ls-field">
      <label
        id="${this.uid}-label"
        class="ls-field-label ${this.labelHidden ? "ls-sr" : ""}"
        for=${this.showsBox(chosen) ? `${this.uid}-box` : this.searching && !this.chipShown(chosen) ? this.uid : nothing}
        >${this.label}</label
      >
      ${chosen.length === 0 || (!this.multiple && this.display !== "chip") ? nothing : html`<div class="ls-chips" role="group" aria-labelledby="${this.uid}-label">${chosen.map((id) => this.renderChip(id))}</div>`}
      ${this.showsBox(chosen) ? this.renderBox(chosen[0] ?? null, errId) : nothing}
      ${
        this.multiple && !this.adding
          ? html`<ls-button
              class="ls-add"
              data-add
              variant="outlined"
              .label=${this.addLabel === "" ? this.t("admin.picker.add") : this.addLabel}
              ?disabled=${this.disabled}
              aria-describedby=${this.help === "" ? nothing : `${this.uid}-help`}
              @click=${() => (this.adding = true)}
            ></ls-button>`
          : nothing
      }
      ${this.searching ? this.renderCombo(chosen, matches, more, listId, errId) : nothing}
      ${this.help === "" ? nothing : html`<div id="${this.uid}-help" class="ls-help">${this.help}</div>`}
      ${
        this.error === ""
          ? nothing
          : html`<div id=${errId} class="ls-error" role="alert">
              <span aria-hidden="true">⚠</span><span>${this.error}</span>
            </div>`
      }
    </div>`;
  }
}
define("ls-admin-entity-picker", LsAdminEntityPicker);
