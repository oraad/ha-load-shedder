import { LitElement, css, html, nothing } from "lit";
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
import { documentIndex, fieldInfoOf, previewModel, type PreviewItem, type PreviewModel } from "./import-preview";

/** What the page keeps of the chosen file. */
export interface ImportFile {
  name: string;
  document: Record<string, unknown>;
}

/** The detail of `ls-import-replace`: what the confirmation and the real run need. */
export interface ImportReplaceDetail {
  file: ImportFile;
  preview: ImportPreview;
}

type Phase = "choose" | "checking" | "preview" | "not_a_file" | "failed";

/**
 * The Import settings page: choose a file, see what it would change, and (from a preview with no blockers and no
 * item problems) ask to replace. Fires `ls-menu` with `{ action: "export" }` for "Export settings", `ls-back`, and
 * `ls-import-replace`. The server judges the file; this page only words the answer.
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

  /** Bumped on every reset: an answer for an older file or site is dropped. */
  private _ticket = 0;
  private _model: PreviewModel | undefined;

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
      return;
    }
    const chosen: ImportFile = { name: file.name, document: document_ as Record<string, unknown> };
    this._file = chosen;
    this._phase = "checking";
    const hass = this.hass;
    if (hass === undefined) return;
    try {
      const preview = await configImport(hass, this.entryId, chosen.document, true);
      if (ticket !== this._ticket) return;
      const index = documentIndex(chosen.document);
      this._model = previewModel(preview, this.t, fieldInfoOf, { lang: this.lang, ...index });
      this._preview = preview;
      this._phase = "preview";
    } catch (error) {
      if (ticket !== this._ticket) return;
      this._failure = this._failureText(error);
      this._phase = "failed";
    }
  }

  private _failureText(error: unknown): string {
    const message =
      typeof error === "object" && error !== null && typeof (error as { message?: unknown }).message === "string"
        ? (error as { message: string }).message
        : (errorCode(error) ?? "");
    return this.t("admin.import.error.failed", { message });
  }

  private _replace(): void {
    if (this._file === undefined || this._preview === undefined) return;
    fire<ImportReplaceDetail>(this, "ls-import-replace", { file: this._file, preview: this._preview });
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
        ${t("admin.import.choose.intro", { site: "\u0000" })
          .split("\u0000")
          .flatMap((part, at) => (at === 0 ? [part] : [html`<b>${this.siteName}</b>`, part]))}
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
              ${item.title} <span class="kind">· ${item.kind}</span>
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
      ${this._file === undefined ? nothing : html`<span class="name">${this._file.name}</span><span aria-hidden="true">·</span>`}
      <ls-button variant="text" .label=${this.t("admin.import.another")} @click=${() => this._reset()}></ls-button>
    </div>`;
  }

  private _blocked(model: PreviewModel) {
    const { t } = this;
    const { problemCount } = model;
    const lines = model.blockerLines.map((line) => html`<div class="line">${line}</div>`);
    return html`
      ${
        model.blockerLines.length === 0
          ? nothing
          : model.blockerHeading
            ? html`<ls-alert tone="error" .heading=${t("admin.import.error.heading")}>${lines}</ls-alert>`
            : model.blockerLines.map((line) => html`<ls-alert tone="error" .text=${line}></ls-alert>`)
      }
      ${
        problemCount === 0
          ? nothing
          : html`<ls-alert tone="error" .heading=${t("admin.import.error.problems", { count: problemCount })}>
              ${model.problemItems.map(
                (item) =>
                  html`<div class="line">
                    ${item.title}${item.lines.map((line) => html`<span class="keys">${line}</span>`)}
                  </div>`
              )}
            </ls-alert>`
      }
      ${problemCount === 0 ? nothing : html`<p class="why">${t("admin.import.error.fix_hint")}</p>`}
      <p class="why">${t("admin.import.error.nothing_changed")}</p>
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
                    variant="danger-outlined"
                    .label=${t("admin.import.replace")}
                    @click=${() => this._replace()}
                  ></ls-button>
                </div>
              `
            : this._blocked(model)
        }
      </ls-card>
      ${model.canReplace ? html`<div class="note">${t("admin.import.note")}</div>` : nothing}`;
  }

  protected override render() {
    const { t } = this;
    let body;
    switch (this._phase) {
      case "preview":
        body = this._previewCard();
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
      <div class="stack">${body}</div>`;
  }
}
define("ls-admin-import", LsAdminImport);
