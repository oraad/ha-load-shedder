import { LitElement, css, html, nothing, type TemplateResult } from "lit";
import "../../components/ls-alert";
import "../../components/ls-button";
import "../../components/ls-card";
import "../../components/ls-status-pill";
import type { LsTone } from "../../components/ls-status-pill";
import { define, fire } from "../../components/events";
import type { Lang, Translate } from "../../i18n";
import { renderIcon } from "../../lib/ha-elements";
import { sharedStyles } from "../../lib/styles";
import type { HomeAssistant } from "../../types/hass";
import { configImport, errorCode, type ImportPreview } from "../ws";
import {
  documentIndex,
  fieldInfoOf,
  previewModel,
  type PreviewItem,
  type PreviewModel,
  type RichPart,
} from "./import-preview";

/** What the page keeps of the chosen file. */
export interface ImportFile {
  name: string;
  document: Record<string, unknown>;
}

type Phase = "choose" | "checking" | "preview" | "not_a_file" | "failed" | "conflict";

const MARK = "\u0000";
/** Unicode first-strong isolate, for a value inside a plain-text prop where no element can wrap it. */
const isolate = (value: string): string => `\u2068${value}\u2069`;

/**
 * The Import settings page: choose a file, see what it would change, and (from a preview with no blockers and no
 * item problems) ask to replace, inline, and run the replacement. Fires `ls-menu` with `{ action: "export" }` for
 * "Export settings", `ls-back`, and `ls-imported` once the server has replaced the configuration. The server judges
 * the file and the run; this page only words the answers.
 */
export class LsAdminImport extends LitElement {
  static override properties = {
    hass: { attribute: false },
    entryId: { type: String },
    siteName: { type: String },
    dirty: { type: Boolean },
    narrow: { type: Boolean, reflect: true },
    t: { attribute: false },
    lang: { type: String },
    _phase: { state: true },
    _file: { state: true },
    _preview: { state: true },
    _failure: { state: true },
    _confirming: { state: true },
    _lost: { state: true },
    _rechecking: { state: true },
    _replacing: { state: true },
    _replaceError: { state: true },
    _announce: { state: true },
  };
  static override styles = [
    sharedStyles,
    css`
      :host {
        display: block;
        min-inline-size: 0;
        max-inline-size: 1100px;
      }
      .back {
        display: flex;
        align-items: center;
        gap: var(--ls-space-3);
        padding-block: var(--ls-space-1) var(--ls-space-3);
        padding-inline: var(--ls-space-1);
      }
      .back h2 {
        margin: 0;
        font-size: 18px;
        font-weight: 500;
      }
      .back button {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        padding: 0;
        border: 0;
        border-radius: 50%;
        background: transparent;
        color: inherit;
      }
      :host(:dir(rtl)) .back .ls-icon {
        transform: scaleX(-1);
      }
      .stack {
        display: grid;
        gap: var(--ls-gap);
      }
      .intro {
        margin-block: 0;
      }
      .dropzone {
        display: grid;
        justify-items: center;
        gap: var(--ls-space-2);
        margin-block-start: var(--ls-space-3);
        padding: var(--ls-space-5);
        border: 2px dashed var(--ls-divider);
        border-radius: var(--ls-radius);
        text-align: center;
      }
      .hint,
      .why,
      .file {
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small);
      }
      .hint,
      .why {
        margin: 0;
      }
      .export-line {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--ls-space-2);
        margin-block-start: var(--ls-space-3);
        color: var(--ls-text-secondary);
      }
      .export-line .ls-grow {
        flex: 1 1 24ch;
      }
      .file {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--ls-space-1) var(--ls-space-2);
        margin-block-end: var(--ls-space-2);
      }
      .file .name {
        overflow-wrap: anywhere;
      }
      .group {
        margin-block-start: var(--ls-space-3);
      }
      .group h3 {
        display: flex;
        align-items: center;
        gap: var(--ls-space-2);
        margin-block: 0 var(--ls-space-1);
        font-size: 0.9rem;
        font-weight: 500;
      }
      .group.removed {
        padding-inline-start: 10px;
        border-inline-start: 4px solid var(--ls-error);
      }
      .group ul {
        list-style: none;
        margin: 0;
        padding: 0;
      }
      .group li {
        padding-block: 7px;
        border-block-start: 1px solid var(--ls-divider);
      }
      .group li:first-child {
        border-block-start: 0;
      }
      .kind,
      .keys {
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small);
      }
      .keys {
        display: block;
      }
      .options {
        margin: 0;
      }
      .warning {
        display: flex;
        gap: var(--ls-space-2);
        align-items: flex-start;
        margin-block: var(--ls-space-1) 0;
        color: var(--ls-error);
        font-size: var(--ls-font-small);
      }
      .actions {
        display: flex;
        flex-wrap: wrap;
        justify-content: flex-end;
        gap: var(--ls-space-2);
        margin-block-start: var(--ls-space-3);
        padding-block-start: var(--ls-space-3);
        border-block-start: 1px solid var(--ls-divider);
      }
      :host([narrow]) .actions {
        flex-direction: column-reverse;
        align-items: stretch;
      }
      .note {
        margin-block-start: var(--ls-space-2);
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small);
      }
      ls-alert {
        display: block;
        margin-block-start: var(--ls-space-2);
      }
      .small {
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small);
      }
      .confirm {
        padding: var(--ls-space-4);
        border: 1px solid var(--ls-error);
        border-radius: var(--ls-radius);
        background: var(--ls-surface);
      }
      .confirm b.title {
        display: block;
      }
      .confirm p {
        margin-block: var(--ls-space-1) 0;
      }
      .confirm-actions {
        display: flex;
        flex-wrap: wrap;
        justify-content: flex-end;
        gap: var(--ls-space-2);
        margin-block-start: var(--ls-space-3);
      }
      .sr-only {
        position: absolute;
        inline-size: 1px;
        block-size: 1px;
        overflow: hidden;
        clip-path: inset(50%);
        white-space: nowrap;
      }
      .line {
        margin-block-start: var(--ls-space-2);
      }
      .why {
        margin-block-start: var(--ls-space-2);
      }
      input[type="file"] {
        display: none;
      }
    `,
  ];

  declare hass: HomeAssistant | undefined;
  declare entryId: string;
  declare siteName: string;
  /** The working copy has unsaved changes: importing would replace them, so a file cannot be chosen. */
  declare dirty: boolean;
  declare narrow: boolean;
  declare t: Translate;
  declare lang: Lang;
  declare _phase: Phase;
  declare _file: ImportFile | undefined;
  declare _preview: ImportPreview | undefined;
  declare _failure: string;
  declare _confirming: boolean;
  /** The real run's answer never came: the site may or may not have been replaced. */
  declare _lost: boolean;
  /** Preview again is running: the card stays, its button busy. */
  declare _rechecking: boolean;
  declare _replacing: boolean;
  declare _replaceError: string;
  declare _announce: string;

  /** Bumped on every reset: an answer for an older file or site is dropped. */
  private _ticket = 0;
  private _model: PreviewModel | undefined;
  /** Where focus goes after the next render: the card's heading, or Cancel in the confirmation. */
  private _focusTo: "card" | "cancel" | "replace" | undefined;

  constructor() {
    super();
    this.entryId = "";
    this.siteName = "";
    this.dirty = false;
    this.narrow = false;
    this.t = (key) => key;
    this.lang = "en";
    this._phase = "choose";
    this._failure = "";
    this._confirming = false;
    this._lost = false;
    this._rechecking = false;
    this._replacing = false;
    this._replaceError = "";
    this._announce = "";
  }

  protected override willUpdate(changed: Map<string, unknown>): void {
    // A preview is about one site: another site starts over (the file is not kept, R3).
    if (changed.has("entryId") && changed.get("entryId") !== undefined) this._reset();
  }

  private _reset(): void {
    this._ticket += 1;
    this._phase = "choose";
    this._file = undefined;
    this._preview = undefined;
    this._model = undefined;
    this._failure = "";
    this._confirming = false;
    this._lost = false;
    this._rechecking = false;
    this._replacing = false;
    this._replaceError = "";
    this._moved("card", "");
    const input = this.renderRoot.querySelector<HTMLInputElement>("input[type=file]");
    if (input !== null) input.value = "";
  }

  private _pick(): void {
    if (this.dirty) return;
    this.renderRoot.querySelector<HTMLInputElement>("input[type=file]")?.click();
  }

  private async _onFile(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = "";
    if (file === undefined || this.dirty) return;
    const ticket = ++this._ticket;
    this._preview = undefined;
    this._model = undefined;
    this._failure = "";
    this._file = undefined;
    let document_: unknown;
    try {
      document_ = JSON.parse(await file.text());
    } catch {
      document_ = undefined;
    }
    if (ticket !== this._ticket) return;
    // Only an object can be a settings file; a list, a number, null or text never reaches the server.
    if (typeof document_ !== "object" || document_ === null || Array.isArray(document_)) {
      this._file = { name: file.name, document: {} };
      this._phase = "not_a_file";
      this._moved("card", this.t("admin.import.error.not_a_file"));
      return;
    }
    const chosen: ImportFile = { name: file.name, document: document_ as Record<string, unknown> };
    this._file = chosen;
    await this._dryRun(ticket);
  }

  /** Ask the server what the chosen file would change. */
  private async _dryRun(ticket: number, keepCard = false): Promise<void> {
    const chosen = this._file;
    if (chosen === undefined) return;
    if (!keepCard) this._phase = "checking";
    const hass = this.hass;
    if (hass === undefined) {
      this._fail(this._failureText({}));
      return;
    }
    try {
      const preview = await configImport(hass, this.entryId, chosen.document, true);
      if (ticket !== this._ticket) return;
      this._show(preview);
    } catch (error) {
      if (ticket !== this._ticket) return;
      this._fail(this._failureText(error));
    }
  }

  private _fail(text: string): void {
    this._failure = text;
    this._rechecking = false;
    this._phase = "failed";
    this._moved("card", text);
  }

  /** Show a preview (from a dry run, or the refusal of a real run) for the chosen file. */
  private _show(preview: ImportPreview): void {
    const index = documentIndex(this._file?.document);
    const model = previewModel(preview, this.t, fieldInfoOf, { lang: this.lang, ...index });
    this._model = model;
    this._preview = preview;
    this._confirming = false;
    this._lost = false;
    this._rechecking = false;
    this._phase = "preview";
    const { t } = this;
    this._moved(
      "card",
      model.canReplace
        ? `${t("admin.import.preview.title")}. ${this._summary(preview)}`
        : model.blockerLines.length > 0
          ? model.blockerLines.join(" ")
          : t("admin.import.error.problems", { count: model.problemCount })
    );
  }

  /** Ask for focus and an announcement after the next render. */
  private _moved(to: "card" | "cancel" | "replace", announce: string): void {
    this._focusTo = to;
    this._announce = announce;
  }

  protected override updated(): void {
    const to = this._focusTo;
    if (to === undefined) return;
    this._focusTo = undefined;
    void (async () => {
      if (to !== "card") {
        const target = this.renderRoot.querySelector<HTMLElement>(
          to === "cancel" ? "ls-button[data-cancel]" : "ls-button[data-replace]"
        );
        await (target as (HTMLElement & { updateComplete?: Promise<unknown> }) | null)?.updateComplete;
        target?.focus();
        return;
      }
      const card = this.renderRoot.querySelector<
        HTMLElement & { focusHeading?: () => void; updateComplete?: Promise<unknown> }
      >("ls-card");
      await card?.updateComplete;
      card?.focusHeading?.();
    })();
  }

  private _failureText(error: unknown): string {
    const message =
      typeof error === "object" && error !== null && typeof (error as { message?: unknown }).message === "string"
        ? (error as { message: string }).message
        : (errorCode(error) ?? "");
    return this.t("admin.import.error.failed", { message }).replace(/\s*[:：]\s*$/, "");
  }

  /** "2 items are added, 2 changed and 1 removed", by the dry run's counts. */
  private _summary(preview: ImportPreview): string {
    const { t } = this;
    const { diff } = preview;
    return t("admin.import.confirm.body", {
      added: t("admin.import.confirm.added", { count: diff.added.length }),
      changed: t("admin.import.confirm.changed", { count: diff.changed.length }),
      removed: t("admin.import.confirm.removed", { count: diff.removed.length }),
    });
  }

  /** Replace was pressed on the preview: ask again, inline (nothing is sent yet). */
  private _ask(): void {
    if (this._preview === undefined || this.dirty) return;
    this._replaceError = "";
    this._confirming = true;
    this._moved("cancel", this.t("admin.import.confirm.title", { site: isolate(this.siteName) }));
  }

  /** Cancel on the confirmation: back to the preview, focus on Replace. */
  private _cancelConfirm(): void {
    if (this._replacing) return;
    this._confirming = false;
    this._replaceError = "";
    this._moved("replace", "");
  }

  /** The real run. One at a time: a second press while it runs sends nothing. */
  private async _run(): Promise<void> {
    const file = this._file;
    const preview = this._preview;
    const hass = this.hass;
    if (this._replacing || this.dirty || file === undefined || preview === undefined) return;
    if (hass === undefined) {
      this._replaceError = this.t("admin.import.error.replace_failed", { message: "" }).replace(/\s*[:：]\s*$/, "");
      return;
    }
    const ticket = this._ticket;
    this._replacing = true;
    this._replaceError = "";
    try {
      const result = await configImport(hass, this.entryId, file.document, false, preview.revision);
      if (ticket !== this._ticket) return;
      this._replacing = false;
      if (result.saved) {
        fire(this, "ls-imported", undefined);
        return;
      }
      // The server refused the file: show what it refused, as a blocked preview. Nothing was changed.
      this._show({
        ...preview,
        blockers: result.blockers,
        errors: result.errors,
        error_limits: result.error_limits ?? {},
      });
    } catch (error) {
      if (ticket !== this._ticket) return;
      this._replacing = false;
      if (errorCode(error) === "conflict") {
        this._confirming = false;
        this._phase = "conflict";
        this._moved("card", this._conflictText());
        return;
      }
      if (errorCode(error) === undefined) {
        // No answer came (a lost connection has no server code): the site may or may not have been replaced.
        this._confirming = false;
        this._lost = true;
        this._phase = "conflict";
        this._moved("card", this.t("admin.import.error.lost"));
        return;
      }
      const message =
        typeof error === "object" && error !== null && typeof (error as { message?: unknown }).message === "string"
          ? (error as { message: string }).message
          : (errorCode(error) ?? "");
      this._replaceError = this.t("admin.import.error.replace_failed", { message });
      this._announce = this._replaceError;
    }
  }

  private _conflictText(): string {
    return this.t("admin.import.conflict", { site: isolate(this.siteName) });
  }

  /** Preview again: the same document, a fresh dry run (and so a fresh revision). */
  private _again(): void {
    if (this._rechecking) return;
    this._rechecking = true;
    void this._dryRun(++this._ticket, true);
  }

  /** A sentence with its inserted values as elements: each one isolated, so names do not reorder Arabic punctuation. */
  private _rich(key: string, values: Record<string, TemplateResult | TemplateResult[]>, count?: number) {
    const params: Record<string, string | number> = {};
    for (const name of Object.keys(values)) params[name] = `${MARK}${name}${MARK}`;
    if (count !== undefined) params["count"] = count;
    return this.t(key, params)
      .split(MARK)
      .map((chunk, at) => (at % 2 === 1 ? (values[chunk] ?? nothing) : chunk));
  }

  private _value(text: string, style: "name" | "site" | "id" | "plain" = "plain"): TemplateResult {
    if (style === "site") return html`<bdi><b>${text}</b></bdi>`;
    if (style === "id") return html`<bdi class="small">${text}</bdi>`;
    return html`<bdi>${text}</bdi>`;
  }

  private _parts(parts: RichPart[]): TemplateResult[] {
    return parts.map((part) => (part.value === undefined ? html`${part.text}` : this._value(part.text, part.value)));
  }

  private _header() {
    const { t } = this;
    return this.narrow
      ? nothing
      : html`<div class="back">
          <button
            type="button"
            class="ls-icon-button"
            aria-label=${t("admin.nav.back")}
            @click=${() => fire(this, "ls-back", undefined)}
          >
            ${renderIcon("mdi:arrow-left")}
          </button>
          <h2>${t("admin.import.title")}</h2>
        </div>`;
  }

  private _choose() {
    const { t } = this;
    return html`<ls-card .heading=${t("admin.import.choose.title")} .level=${3}>
      <p class="intro">
        ${this._rich("admin.import.choose.intro", { site: html`${this._value(this.siteName, "site")}` })}
      </p>
      <div class="dropzone">
        <input type="file" accept=".json,application/json" @change=${(e: Event) => void this._onFile(e)} />
        <ls-button
          variant="filled"
          .label=${t("admin.import.choose.button")}
          ?disabled=${this.dirty}
          ?busy=${this._phase === "checking"}
          @click=${() => this._pick()}
        ></ls-button>
        <p class="hint">${t("admin.import.choose.hint")}</p>
        ${this.dirty ? html`<p class="why">${t("admin.menu.import_dirty")}</p>` : nothing}
      </div>
      <div class="export-line">
        ${renderIcon("mdi:information-outline")}
        <span class="ls-grow">${t("admin.import.choose.export_line")}</span>
        <ls-button
          variant="text"
          .label=${t("admin.menu.export")}
          @click=${() => fire(this, "ls-menu", { action: "export" })}
        ></ls-button>
      </div>
    </ls-card>`;
  }

  private _group(key: "added" | "changed" | "removed", tone: LsTone, items: PreviewItem[]) {
    if (items.length === 0) return nothing;
    const { t } = this;
    return html`<section class="group ${key}">
      <h3>
        ${t(`admin.import.group.${key}`)}
        <ls-status-pill .tone=${tone} .label=${String(items.length)}></ls-status-pill>
      </h3>
      <ul>
        ${items.map(
          (item) =>
            html`<li>
              ${this._value(item.title)} ${item.kind === "" ? nothing : html`<span class="kind">· ${item.kind}</span>`}
              ${item.detail === "" ? nothing : html`<span class="keys">${item.detail}</span>`}
            </li>`
        )}
      </ul>
      ${
        key === "removed"
          ? html`<p class="warning">
              ${renderIcon("mdi:alert-outline")}<span>${t("admin.import.remove_warning")}</span>
            </p>`
          : nothing
      }
    </section>`;
  }

  private _fileLine() {
    return html`<div class="file">
      ${this._file === undefined ? nothing : html`<span class="name">${this._value(this._file.name)}</span><span aria-hidden="true">·</span>`}
      <ls-button variant="text" .label=${this.t("admin.import.another")} @click=${() => this._reset()}></ls-button>
    </div>`;
  }

  private _blocked(model: PreviewModel) {
    const { t } = this;
    const { problemCount } = model;
    const rich = model.blockerRich.map((parts) => this._parts(parts));
    const lines = rich.map((line) => html`<div class="line">${line}</div>`);
    return html`
      ${
        model.blockerLines.length === 0
          ? nothing
          : model.blockerHeading
            ? html`<ls-alert tone="error" .heading=${t("admin.import.error.heading")}>${lines}</ls-alert>`
            : rich.map((line) => html`<ls-alert tone="error"><span>${line}</span></ls-alert>`)
      }
      ${
        problemCount === 0
          ? nothing
          : html`<ls-alert tone="error" .heading=${t("admin.import.error.problems", { count: problemCount })}>
              ${model.problemItems.map(
                (item) =>
                  html`<div class="line">
                    ${this._value(item.title)}${item.lines.map((line) => html`<span class="keys">${line}</span>`)}
                  </div>`
              )}
            </ls-alert>`
      }
      ${problemCount === 0 ? nothing : html`<p class="why">${t("admin.import.error.fix_hint")}</p>`}
      ${model.blockerHeading || problemCount > 0 ? html`<p class="why">${t("admin.import.error.nothing_changed")}</p>` : nothing}
    `;
  }

  private _previewCard() {
    const { t } = this;
    const model = this._model;
    if (model === undefined) return nothing;
    const { groups } = model;
    return html`<ls-card .heading=${t("admin.import.preview.title")} .level=${3}>
        ${this._fileLine()}
        ${
          model.canReplace
            ? html`
                ${this._group("added", "ok", groups.added)} ${this._group("changed", "warning", groups.changed)}
                ${this._group("removed", "error", groups.removed)}
                ${
                  groups.options === ""
                    ? nothing
                    : html`<section class="group">
                        <h3>
                          ${t("admin.import.group.options")}
                          <ls-status-pill .tone=${"warning"} .label=${String(groups.optionCount)}></ls-status-pill>
                        </h3>
                        <p class="options">${groups.options}</p>
                      </section>`
                }
                <div class="actions">
                  <ls-button
                    variant="text"
                    .label=${t("admin.import.cancel")}
                    @click=${() => fire(this, "ls-back", undefined)}
                  ></ls-button>
                  <ls-button
                    data-replace
                    variant="danger-outlined"
                    .label=${t("admin.import.replace")}
                    @click=${() => this._ask()}
                  ></ls-button>
                </div>
              `
            : this._blocked(model)
        }
      </ls-card>
      ${model.canReplace ? html`<div class="note">${t("admin.import.note")}</div>` : nothing}`;
  }

  /** Frame 4: the confirmation, in place of the preview, with the counts of the dry run. */
  private _confirm() {
    const { t } = this;
    const preview = this._preview;
    if (preview === undefined) return nothing;
    const removed = preview.diff.removed.map((item) => item.title);
    const names = new Intl.ListFormat(this.lang, { type: "conjunction", style: "long" })
      .formatToParts(removed)
      .map((part) => (part.type === "element" ? this._value(part.value) : html`${part.value}`));
    return html`<div class="confirm" role="group" aria-labelledby="confirm-title">
      <b class="title" id="confirm-title"
        >${this._rich("admin.import.confirm.title", { site: this._value(this.siteName) })}</b
      >
      <p>
        ${this._summary(preview)}
        ${removed.length === 0 ? nothing : this._rich("admin.import.confirm.removed_names", { names }, removed.length)}
        ${t("admin.import.confirm.undone")}
      </p>
      ${this._replaceError === "" ? nothing : html`<ls-alert tone="error" .text=${this._replaceError}></ls-alert>`}
      <div class="confirm-actions">
        <ls-button
          data-cancel
          variant="outlined"
          .label=${t("admin.import.cancel")}
          ?disabled=${this._replacing}
          @click=${() => this._cancelConfirm()}
        ></ls-button>
        <ls-button
          variant="danger"
          .label=${t("admin.import.confirm.replace")}
          ?busy=${this._replacing}
          @click=${() => void this._run()}
        ></ls-button>
      </div>
    </div>`;
  }

  protected override render() {
    const { t } = this;
    let body;
    switch (this._phase) {
      case "preview":
        body = this._confirming ? this._confirm() : this._previewCard();
        break;
      case "conflict":
        body = html`<ls-card .heading=${t("admin.import.preview.title")} .level=${3}>
          ${this._fileLine()}
          <ls-alert
            tone="warning"
            .text=${this._lost ? t("admin.import.error.lost") : this._conflictText()}
            .actionLabel=${t("admin.import.preview_again")}
            .actionBusy=${this._rechecking}
            @ls-alert-action=${() => this._again()}
          ></ls-alert>
        </ls-card>`;
        break;
      case "not_a_file":
        body = html`<ls-card .heading=${t("admin.import.preview.title")} .level=${3}>
          ${this._fileLine()}
          <ls-alert tone="error" .text=${t("admin.import.error.not_a_file")}></ls-alert>
        </ls-card>`;
        break;
      case "failed":
        body = html`<ls-card .heading=${t("admin.import.preview.title")} .level=${3}>
          ${this._fileLine()}
          <ls-alert tone="error" .text=${this._failure}></ls-alert>
        </ls-card>`;
        break;
      default:
        body = this._choose();
    }
    return html`${this._header()}
      <div class="stack">${body}</div>
      <div class="sr-only" role="status" aria-live="polite">${this._announce}</div>`;
  }
}
define("ls-admin-import", LsAdminImport);
