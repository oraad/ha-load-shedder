import { LitElement, css, html, nothing, type PropertyValues, type TemplateResult } from "lit";
import { define, fire } from "../../components/events";
import type { Lang, Translate } from "../../i18n";
import "../../components/ls-button";
import "../../components/ls-segmented";
import "../../components/ls-switch";
import type { SwitchChangeDetail } from "../../components/ls-switch";
import type { SegmentedChangeDetail } from "../../components/ls-segmented";
import { duration } from "../../lib/format";
import { adminStyles } from "../admin-styles";
import { formatNumber, formatTime, parseNumber, parseTime } from "./number-format";

export interface FieldChoice {
  value: string | number;
  label: string;
  /** "badged" display: a short mark (a tier's level) drawn in front of the name in the closed box. */
  badge?: string;
}
export interface FieldChangeDetail {
  value: unknown;
}
export interface FieldPendingDetail {
  pending: boolean;
}

let nextId = 0;

/**
 * One form control: number, text, time, choice or toggle, single or `multiple`. It checks nothing but whether typed text
 * parses as a number; limits and every other rule stay on the server and arrive through `error`.
 *
 * Listen on the field itself: a removed field fires `ls-field-pending {false}` but, being detached, cannot bubble.
 */
export class LsAdminField extends LitElement {
  static override properties = {
    control: { type: String },
    multiple: { type: Boolean },
    label: { type: String },
    value: { attribute: false },
    shownDefault: { attribute: false },
    isDefault: { type: Boolean },
    unit: { type: String },
    step: { type: String },
    scale: { type: Number },
    choices: { attribute: false },
    error: { type: String },
    t: { attribute: false },
    lang: { type: String },
    disabled: { type: Boolean },
    resetKey: { attribute: false },
    help: { type: String },
    placeholder: { type: String },
    display: { type: String },
    labelHidden: { type: Boolean },
    addLabel: { type: String },
    adding: { state: true },
    held: { state: true },
    addText: { state: true },
    addInvalid: { state: true },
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
      .ls-badged {
        position: relative;
        display: flex;
      }
      .ls-badged select {
        position: absolute;
        inset: 0;
        inline-size: 100%;
        opacity: 0;
        cursor: pointer;
      }
      .ls-badged .ls-box {
        display: flex;
        align-items: center;
        gap: 8px;
        box-sizing: border-box;
        inline-size: 100%;
        min-block-size: 48px;
        padding-inline: 8px;
        background: var(--ls-surface);
        border: 1px solid var(--ls-divider);
        border-radius: var(--ls-radius);
      }
      .ls-badged .ls-box .ls-grow {
        flex: 1 1 auto;
      }
      .ls-badged:focus-within .ls-box {
        outline: 2px solid var(--ls-accent);
        outline-offset: 2px;
      }
      .ls-lvl {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex: none;
        inline-size: 24px;
        block-size: 24px;
        box-sizing: border-box;
        border-radius: 50%;
        background: var(--ls-divider);
        color: var(--ls-text-secondary);
        font-size: 12px;
        font-weight: 600;
      }
      .ls-numbox {
        display: flex;
        align-items: center;
        box-sizing: border-box;
        inline-size: 8rem;
        max-inline-size: 100%;
        min-block-size: 48px;
        padding-inline: 8px;
        gap: 4px;
        background: var(--ls-surface);
        border: 1px solid var(--ls-divider);
        border-radius: var(--ls-radius);
      }
      .ls-numbox:focus-within {
        outline: 2px solid var(--ls-accent);
        outline-offset: 2px;
      }
      .ls-numbox.ls-invalid {
        border: 2px solid var(--ls-error);
      }
      .ls-numbox input[type="text"] {
        flex: 1 1 auto;
        inline-size: 0;
        min-block-size: 44px;
        padding: 0;
        border-radius: 0;
        background: transparent;
        border: none;
        outline: none;
        text-align: start;
      }
      .ls-unit {
        flex: none;
        color: var(--ls-text-secondary);
      }
      input.ls-default {
        color: var(--ls-text-secondary);
      }
      input[type="text"] {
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
      select:focus-visible {
        outline: 2px solid var(--ls-accent);
        outline-offset: 2px;
      }
      .ls-error {
        display: flex;
        gap: 6px;
        align-items: center;
        color: var(--ls-error);
        font-weight: 600;
        overflow-wrap: anywhere;
      }
      .ls-chips {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
      }
      .ls-chip {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        min-block-size: 48px;
        padding-inline-start: 12px;
        border: 1px solid var(--ls-divider);
        border-radius: 24px;
      }
      .ls-chip button {
        min-inline-size: 48px;
        min-block-size: 48px;
        color: inherit;
        font: inherit;
        background: transparent;
        border: none;
        cursor: pointer;
      }
      .ls-chip button:focus-visible,
      select:focus-visible {
        outline: 2px solid var(--ls-accent);
        outline-offset: 2px;
      }
      .ls-add-choice {
        align-self: flex-start;
        min-block-size: 48px;
        max-inline-size: 100%;
        padding-inline: 8px;
        font: inherit;
        color: var(--ls-text);
        background: var(--ls-surface);
        border: 1px solid var(--ls-divider);
        border-radius: var(--ls-radius);
      }
      ls-button.ls-add {
        align-self: flex-start;
      }
      .ls-toggle {
        box-sizing: border-box;
        min-block-size: 48px;
        padding-inline: 16px;
        color: var(--ls-text);
        font: inherit;
        background: var(--ls-surface);
        border: 1px solid var(--ls-divider);
        border-radius: 24px;
        cursor: pointer;
      }
      .ls-toggle[aria-pressed="true"] {
        color: var(--ls-accent);
        font-weight: 400;
        background: color-mix(in srgb, var(--ls-accent) 12%, var(--ls-surface));
        border-color: var(--ls-accent);
        box-shadow: none;
      }
      .ls-toggle:focus-visible {
        outline: 2px solid var(--ls-accent);
        outline-offset: 2px;
      }
      .ls-check {
        display: flex;
        align-items: center;
        gap: 8px;
        min-block-size: 48px;
      }
      ls-switch {
        max-inline-size: 100%;
        margin-block: 12px;
      }
      .ls-check input {
        inline-size: 24px;
        block-size: 24px;
        margin: 0;
      }
    `,
  ];

  declare control: "number" | "text" | "choice" | "toggle" | "time";
  declare multiple: boolean;
  declare label: string;
  declare value: unknown;
  declare shownDefault: unknown;
  declare isDefault: boolean;
  declare unit: string;
  declare step: string;
  declare scale: number;
  declare choices: FieldChoice[];
  declare error: string;
  declare t: Translate;
  declare lang: Lang;
  declare disabled: boolean;
  /** Change it to drop typed text the field is holding (Discard, Revert, reload with an unchanged value). */
  declare resetKey: unknown;
  /** Ready text shown under the control and linked to it. */
  declare help: string;
  /** Ready text shown while a number or text is empty; numbers without a default fall back to "—". */
  declare placeholder: string;
  declare display: "" | "segmented" | "chips" | "badged" | "toggles";
  /** Keep the label for assistive technology only, where the page draws its own caption. */
  declare labelHidden: boolean;
  /** Chips: the text of the button that reveals the list of choices still free to add ("+ Add source"). */
  declare addLabel: string;
  /** Chips: the list of free choices is showing. */
  declare adding: boolean;
  private refocusAdd = false;
  declare held: string | null;
  declare addText: string;
  declare addInvalid: boolean;
  private readonly uid = `ls-field-${nextId++}`;
  private addFraction = false;
  private pending = false;
  private lastEmitted: unknown = undefined;

  constructor() {
    super();
    this.control = "text";
    this.multiple = false;
    this.label = "";
    this.value = null;
    this.shownDefault = null;
    this.isDefault = false;
    this.unit = "";
    this.step = "";
    this.scale = 1;
    this.choices = [];
    this.error = "";
    this.t = (key) => key;
    this.lang = "en";
    this.disabled = false;
    this.help = "";
    this.placeholder = "";
    this.display = "";
    this.labelHidden = false;
    this.addLabel = "";
    this.adding = false;
    this.held = null;
    this.addText = "";
    this.addInvalid = false;
  }

  protected override willUpdate(changed: PropertyValues): void {
    if (!this.hasUpdated) return;
    const valueChanged = changed.has("value") && JSON.stringify(this.value) !== JSON.stringify(this.lastEmitted);
    if (!valueChanged && !changed.has("resetKey")) return;
    // The parent replaced the value (discard, revert, reload): drop whatever was typed.
    this.held = null;
    this.addText = "";
    this.addInvalid = false;
    this.lastEmitted = undefined;
    this.setPending(false);
  }

  override connectedCallback(): void {
    super.connectedCallback();
    if (this.held !== null || this.addInvalid) this.setPending(true);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.setPending(false);
  }

  private setPending(pending: boolean): void {
    if (pending === this.pending) return;
    this.pending = pending;
    fire<FieldPendingDetail>(this, "ls-field-pending", { pending });
  }

  private emit(value: unknown): void {
    this.lastEmitted = value;
    fire<FieldChangeDetail>(this, "ls-field-change", { value });
  }

  private onBlur(): void {
    fire(this, "ls-field-blur", undefined);
  }

  /** Display text of a stored number. */
  private show(value: unknown): string {
    if (typeof value !== "number") return "";
    return formatNumber(value / this.scale, this.lang);
  }

  /** Parse text and scale it back to the stored unit. */
  private read(text: string): number | null | "invalid" {
    const n = parseNumber(text, this.lang);
    return typeof n === "number" ? Number((n * this.scale).toFixed(9)) : n;
  }

  private onNumberInput(event: Event): void {
    const text = (event.target as HTMLInputElement).value;
    const n = this.read(text);
    if (n === "invalid") {
      this.held = text;
      this.setPending(true);
      return;
    }
    this.held = null;
    this.setPending(false);
    this.emit(n);
  }

  private onTimeInput(event: Event): void {
    const text = (event.target as HTMLInputElement).value;
    const time = parseTime(text, this.lang);
    if (time === "invalid") {
      this.held = text;
      this.setPending(true);
      return;
    }
    this.held = null;
    this.setPending(false);
    this.emit(time);
  }

  private onTextInput(event: Event): void {
    const text = (event.target as HTMLInputElement).value;
    this.emit(text === "" ? null : text);
  }

  /** The list a multiple field shows: its value (an empty list is a value), or its default while it has none. */
  private list(): unknown[] {
    if (Array.isArray(this.value)) return this.value as unknown[];
    return Array.isArray(this.shownDefault) ? (this.shownDefault as unknown[]) : [];
  }

  private removeAt(index: number): void {
    this.emit(this.list().filter((_, i) => i !== index));
  }

  private commitAdd(): void {
    const text = this.addText.trim();
    if (text === "") {
      this.addInvalid = false;
      this.setPending(false);
      return;
    }
    let item: unknown = text;
    if (this.control === "number") {
      const n = this.read(text);
      if (n === "invalid" || n === null) {
        this.addInvalid = true;
        this.setPending(true);
        return;
      }
      // Duration chips are whole minutes; a fraction keeps the box open with the duration message.
      this.addFraction = this.display === "chips" && !Number.isInteger(n);
      if (this.addFraction) {
        this.addInvalid = true;
        this.setPending(true);
        return;
      }
      item = n;
    }
    this.addText = "";
    this.addInvalid = false;
    this.setPending(false);
    if (this.display === "chips" && this.list().includes(item)) return this.closeAdd();
    const next = [...this.list(), item];
    // Duration chips keep their minutes ascending, like the config flow's list.
    if (this.display === "chips" && this.control === "number") next.sort((a, b) => Number(a) - Number(b));
    this.emit(next);
    if (this.display === "chips") this.closeAdd();
  }

  /** Duration chips: the number box goes away and focus returns to "+ Add". */
  private closeAdd(): void {
    this.adding = false;
    this.refocusAdd = true;
  }

  private onAddInput(event: Event): void {
    this.addText = (event.target as HTMLInputElement).value;
    if (this.addInvalid) {
      this.addInvalid = false;
      this.setPending(false);
    }
  }

  private onAddKey(event: KeyboardEvent): void {
    if (event.key === "Enter") {
      event.preventDefault();
      this.commitAdd();
    } else if (event.key === "Escape" && this.display === "chips") {
      event.preventDefault();
      event.stopPropagation();
      this.addText = "";
      this.addInvalid = false;
      this.setPending(false);
      this.closeAdd();
    }
  }

  private onChoiceChange(event: Event): void {
    const v = (event.target as HTMLSelectElement).value;
    // A choice with a number value (a sign) is sent back as that number, not as the option's text.
    this.emit(v === "" ? null : (this.choices.find((c) => String(c.value) === v)?.value ?? v));
  }

  private onCheck(choice: string, checked: boolean): void {
    const current = this.list().map(String);
    const next = checked ? [...current.filter((v) => v !== choice), choice] : current.filter((v) => v !== choice);
    // Keep the choices' own order.
    const order = this.choices.map((c) => String(c.value));
    next.sort((a, b) => order.indexOf(a) - order.indexOf(b));
    this.emit(next);
  }

  private get localError(): string {
    if (this.held === null && !this.addInvalid) return "";
    if (this.addInvalid && this.addFraction) return this.t("admin.error.invalid_duration");
    return this.t(this.control === "time" ? "admin.field.not_a_time" : "admin.field.not_a_number");
  }

  private aria(message: string) {
    const ids = [this.help === "" ? "" : `${this.uid}-help`, message === "" ? "" : `${this.uid}-error`].filter(
      (id) => id !== ""
    );
    return {
      invalid: message === "" ? nothing : "true",
      described: ids.length === 0 ? nothing : ids.join(" "),
    };
  }

  private unitNote() {
    return this.unit === "" ? nothing : html`<span class="ls-secondary"><bdi>${this.unit}</bdi></span>`;
  }

  private placeholderText(isNumber: boolean): string {
    if (this.placeholder !== "") return this.placeholder;
    return isNumber && (this.shownDefault === null || this.shownDefault === undefined) ? "—" : "";
  }

  private renderSingleNumberOrText(message: string): TemplateResult {
    const a = this.aria(message);
    const isNumber = this.control === "number";
    const isTime = this.control === "time";
    const shown =
      this.held ??
      (this.value === null || this.value === undefined
        ? isNumber
          ? this.show(this.shownDefault)
          : typeof this.shownDefault === "string"
            ? isTime
              ? formatTime(this.shownDefault, this.lang)
              : this.shownDefault
            : ""
        : isNumber
          ? this.show(this.value)
          : isTime
            ? formatTime(this.value, this.lang)
            : String(this.value));
    const empty = this.value === null || this.value === undefined;
    const input = html`<input
      id=${this.uid}
      type="text"
      class=${this.isDefault && empty ? "ls-grow ls-default" : "ls-grow"}
      dir=${isNumber || isTime ? "ltr" : nothing}
      inputmode=${isNumber ? "decimal" : isTime ? "numeric" : nothing}
      placeholder=${this.placeholderText(isNumber) || nothing}
      .value=${shown}
      ?disabled=${this.disabled}
      aria-invalid=${a.invalid}
      aria-describedby=${a.described}
      @input=${isNumber ? this.onNumberInput : isTime ? this.onTimeInput : this.onTextInput}
      @blur=${this.onBlur}
    />`;
    if (!isNumber) return html`<div class="ls-row">${input}${this.unitNote()}</div>`;
    return html`<div class="ls-numbox ${message === "" ? "" : "ls-invalid"}">
      ${input}${this.unit === "" ? nothing : html`<span class="ls-unit"><bdi>${this.unit}</bdi></span>`}
    </div>`;
  }

  private renderChips(message: string): TemplateResult {
    const a = this.aria(message);
    const isNumber = this.control === "number";
    return html`<div class="ls-chips">
        ${this.list().map((item, index) => {
          const text = isNumber ? this.show(item) : String(item);
          return html`<span class="ls-chip"
            ><bdi>${text}</bdi
            ><button
              type="button"
              aria-label=${this.t("admin.field.remove_value", { value: text })}
              ?disabled=${this.disabled}
              @click=${() => this.removeAt(index)}
            >
              ✕
            </button></span
          >`;
        })}
      </div>
      <div class="ls-row">
        <input
          id=${this.uid}
          type="text"
          class="ls-grow"
          dir=${isNumber ? "ltr" : nothing}
          inputmode=${isNumber ? "decimal" : nothing}
          .value=${this.addText}
          ?disabled=${this.disabled}
          aria-invalid=${a.invalid}
          aria-describedby=${a.described}
          @input=${this.onAddInput}
          @keydown=${this.onAddKey}
          @blur=${() => {
            this.commitAdd();
            this.onBlur();
          }}
        />
        ${this.unitNote()}
        <button type="button" ?disabled=${this.disabled} @click=${this.commitAdd}>
          ${this.t("admin.field.add_value")}
        </button>
      </div>`;
  }

  /** A list of whole minutes as duration chips ("1 h", "30 min"), a button that reveals a box to type one more. */
  private renderDurationChips(message: string): TemplateResult {
    const a = this.aria(message);
    return html`<div role="group" class="ls-chips" aria-labelledby="${this.uid}-label" aria-describedby=${a.described}>
        ${this.list().map((item, index) => {
          const text = typeof item === "number" ? duration(item, this.t) : String(item);
          return html`<span class="ls-chip" data-chip=${String(item)}
              ><bdi>${text}</bdi
              ><button
                type="button"
                aria-label=${this.t("admin.field.remove_value", { value: text })}
                ?disabled=${this.disabled}
                @click=${() => this.removeAt(index)}
              >
                ✕
              </button></span
            >`;
        })}
        ${
          this.adding
            ? html`<div class="ls-numbox ${message === "" && !this.addInvalid ? "" : "ls-invalid"}">
                <input
                  id=${this.uid}
                  data-add-box
                  type="text"
                  dir="ltr"
                  inputmode="decimal"
                  aria-label=${this.label}
                  .value=${this.addText}
                  ?disabled=${this.disabled}
                  aria-invalid=${a.invalid}
                  aria-describedby=${a.described}
                  @input=${this.onAddInput}
                  @keydown=${this.onAddKey}
                  @blur=${() => {
                    this.commitAdd();
                    this.onBlur();
                  }}
                />${this.unitNote()}
              </div>`
            : html`<ls-button
                class="ls-add"
                data-add
                variant="outlined"
                .label=${this.addLabel}
                ?disabled=${this.disabled}
                @click=${() => (this.adding = true)}
              ></ls-button>`
        }
      </div>`;
  }

  /** The option a single choice shows: the stored value, else the default, else none. */
  private currentChoice(): string {
    if (this.value !== null && this.value !== undefined) return String(this.value);
    return typeof this.shownDefault === "string" || typeof this.shownDefault === "number"
      ? String(this.shownDefault)
      : "";
  }

  protected override updated(changed: PropertyValues): void {
    if (changed.has("adding") && this.adding)
      this.shadowRoot?.querySelector<HTMLElement>("[data-add-choice], [data-add-box]")?.focus();
    if (this.refocusAdd) {
      const add = this.shadowRoot?.querySelector<HTMLElement>("[data-add]");
      if (add !== null && add !== undefined) {
        this.refocusAdd = false;
        add.focus();
      }
    }
    // The options render after the select's own value binding, so select the option once they exist.
    if (this.control !== "choice" || this.multiple) return;
    const select = this.shadowRoot?.querySelector("select");
    if (select !== null && select !== undefined) select.value = this.currentChoice();
  }

  private onAddChoice(event: Event): void {
    const select = event.target as HTMLSelectElement;
    const picked = select.value;
    if (picked === "") return;
    // onCheck keeps the choices' own order.
    this.onCheck(picked, true);
    this.adding = false;
    this.refocusAdd = true;
  }

  private onAddChoiceKey(event: KeyboardEvent): void {
    if (event.key !== "Escape") return;
    event.stopPropagation();
    this.adding = false;
    this.refocusAdd = true;
  }

  /** A multiple choice as removable chips and a button that reveals the choices not yet chosen. */
  private renderChoiceChips(message: string): TemplateResult {
    const a = this.aria(message);
    const selected = this.list().map(String);
    const nameOf = (id: string): string => this.choices.find((c) => String(c.value) === id)?.label ?? id;
    const free = this.choices.filter((c) => !selected.includes(String(c.value)));
    return html`<div role="group" class="ls-chips" aria-labelledby="${this.uid}-label" aria-describedby=${a.described}>
        ${selected.map(
          (id) =>
            html`<span class="ls-chip" data-chip=${id}
              ><bdi>${nameOf(id)}</bdi
              ><button
                type="button"
                aria-label=${this.t("admin.field.remove_value", { value: nameOf(id) })}
                ?disabled=${this.disabled}
                @click=${() => this.onCheck(id, false)}
              >
                ✕
              </button></span
            >`
        )}
      </div>
      ${
        free.length === 0 || this.adding
          ? nothing
          : html`<ls-button
              class="ls-add"
              data-add
              variant="outlined"
              .label=${this.addLabel}
              ?disabled=${this.disabled}
              @click=${() => (this.adding = true)}
            ></ls-button>`
      }
      ${
        this.adding && free.length > 0
          ? html`<select
              class="ls-add-choice"
              data-add-choice
              aria-label=${this.addLabel}
              @change=${this.onAddChoice}
              @keydown=${this.onAddChoiceKey}
              @blur=${() => (this.adding = false)}
            >
              <option value="" selected>${this.t("admin.field.choose")}</option>
              ${free.map((c) => html`<option value=${String(c.value)}>${c.label}</option>`)}
            </select>`
          : nothing
      }`;
  }

  private renderChoice(message: string): TemplateResult {
    const a = this.aria(message);
    if (this.multiple && this.display === "chips") return this.renderChoiceChips(message);
    if (this.multiple && this.display === "toggles") {
      const on = new Set(this.list().map(String));
      return html`<div
        role="group"
        class="ls-chips"
        aria-labelledby="${this.uid}-label"
        aria-describedby=${a.described}
      >
        ${this.choices.map((c) => {
          const pressed = on.has(String(c.value));
          return html`<button
            type="button"
            class="ls-toggle"
            data-toggle=${String(c.value)}
            aria-pressed=${pressed ? "true" : "false"}
            ?disabled=${this.disabled}
            @click=${() => this.onCheck(String(c.value), !pressed)}
            @blur=${this.onBlur}
          >
            ${pressed ? "✓ " : ""}${c.label}
          </button>`;
        })}
      </div>`;
    }
    if (this.multiple) {
      const selected = new Set(this.list().map(String));
      return html`<div role="group" aria-labelledby="${this.uid}-label" aria-describedby=${a.described}>
        ${this.choices.map(
          (c) =>
            html`<label class="ls-check"
              ><input
                type="checkbox"
                .checked=${selected.has(String(c.value))}
                ?disabled=${this.disabled}
                @change=${(e: Event) => this.onCheck(String(c.value), (e.target as HTMLInputElement).checked)}
                @blur=${this.onBlur}
              />${c.label}</label
            >`
        )}
      </div>`;
    }
    const current = this.currentChoice();
    if (this.display === "segmented") {
      return html`<ls-segmented
        id=${this.uid}
        .options=${this.choices.map((c) => ({ value: String(c.value), label: c.label }))}
        .value=${current}
        .label=${this.label}
        ?disabled=${this.disabled}
        aria-describedby=${a.described}
        @ls-segmented-change=${(e: CustomEvent<SegmentedChangeDetail>) => {
          e.stopPropagation();
          this.emit(this.choices.find((c) => String(c.value) === e.detail.value)?.value ?? e.detail.value);
        }}
      ></ls-segmented>`;
    }
    const shown = this.choices.find((c) => String(c.value) === current);
    return html`<div class="ls-row ${this.display === "badged" ? "ls-badged" : ""}">
      ${
        this.display === "badged"
          ? html`<div class="ls-box" aria-hidden="true" data-box>
              ${shown?.badge === undefined ? nothing : html`<span class="ls-lvl" data-level>${shown.badge}</span>`}
              <bdi class="ls-grow">${shown?.label ?? this.t("admin.field.none")}</bdi>
              <span>▾</span>
            </div>`
          : nothing
      }
      <select
        id=${this.uid}
        class="ls-grow"
        .value=${current}
        ?disabled=${this.disabled}
        aria-invalid=${a.invalid}
        aria-describedby=${a.described}
        @change=${this.onChoiceChange}
        @blur=${this.onBlur}
      >
        <option value="" ?selected=${current === ""}>${this.t("admin.field.none")}</option>
        ${this.choices.map((c) => html`<option value=${String(c.value)} ?selected=${String(c.value) === current}>${c.label}</option>`)}
      </select>
    </div>`;
  }

  private renderToggle(message: string): TemplateResult {
    const on = (this.value === null || this.value === undefined ? this.shownDefault : this.value) === true;
    return html`<ls-switch
      id=${this.uid}
      .checked=${on}
      .label=${this.label}
      .description=${this.help}
      .errorText=${message}
      ?disabled=${this.disabled}
      @ls-switch-change=${(e: CustomEvent<SwitchChangeDetail>) => {
        e.stopPropagation();
        this.emit(e.detail.checked);
      }}
    ></ls-switch>`;
  }

  private renderLabel() {
    if (this.control === "toggle") return nothing;
    // A multiple choice is a group of checkboxes: its caption labels the group, not one input.
    if ((this.control === "choice" && this.multiple) || (this.multiple && this.display === "chips"))
      return html`<span id="${this.uid}-label" class="ls-field-label">${this.label}</span>`;
    return html`<label id="${this.uid}-label" class="ls-field-label ${this.labelHidden ? "ls-sr" : ""}" for=${this.uid}
      >${this.label}</label
    >`;
  }

  protected override render() {
    const message = this.localError || this.error;
    let body: TemplateResult;
    if (this.control === "toggle") body = this.renderToggle(message);
    else if (this.control === "choice") body = this.renderChoice(message);
    else if (this.multiple && this.display === "chips") body = this.renderDurationChips(message);
    else if (this.multiple) body = this.renderChips(message);
    else body = this.renderSingleNumberOrText(message);
    // A toggle's own shadow draws and links its help and error; an id cannot point across a shadow root.
    const toggle = this.control === "toggle";
    return html`<div class="ls-field">
      ${this.renderLabel()} ${body}
      ${this.help === "" || toggle ? nothing : html`<div id="${this.uid}-help" class="ls-help">${this.help}</div>`}
      ${
        message === "" || toggle
          ? nothing
          : html`<div id="${this.uid}-error" class="ls-error" role="alert">
              <span aria-hidden="true">⚠</span><span>${message}</span>
            </div>`
      }
    </div>`;
  }
}
define("ls-admin-field", LsAdminField);
