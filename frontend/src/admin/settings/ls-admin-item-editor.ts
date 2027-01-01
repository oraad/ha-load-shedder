import { LitElement, css, html, nothing, type TemplateResult } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { define, fire } from "../../components/events";
import { adminStyles } from "../admin-styles";
import type { FieldChangeDetail, FieldChoice, FieldPendingDetail } from "../controls/ls-admin-field";
import "../controls/ls-admin-entity-picker";
import "../controls/ls-admin-field";
import { errorKeysOf, errorText, placeErrors } from "./errors";
import {
  isVisible,
  resolve,
  resolveDefault,
  type EditorEnv,
  type FieldDescriptor,
  type ItemFields,
  type SpecialPiece,
} from "./fields/types";
import { getPath, isBlank } from "./working-copy";

export interface ItemChangeDetail {
  id: string;
  key: string;
  value: unknown;
}
export interface ItemPendingDetail {
  id: string;
  key: string;
  pending: boolean;
}

type Entry = { kind: "field"; field: FieldDescriptor } | { kind: "piece"; piece: SpecialPiece };

/**
 * Renders any item (a tier, a load, the site options) from its field list. It holds no rule: the diff is the
 * working copy's, the errors come from the server, and the editor only decides which fields to show.
 *
 * `resetKey` is the draft generation; it is forwarded to every field so Discard drops text a field is holding. The
 * entity picker gets neither `resetKey` nor a pending listener: it never fires `ls-field-pending`, because the search
 * text it holds is not a value (blur and Escape discard it).
 */
export class LsAdminItemEditor extends LitElement {
  static override properties = {
    fields: { attribute: false },
    env: { attribute: false },
    errors: { attribute: false },
    resetKey: { attribute: false },
    disabled: { type: Boolean },
  };
  static override styles = [
    ...adminStyles,
    css`
      section,
      details {
        display: flex;
        flex-direction: column;
        gap: 8px;
        padding-block: 8px;
      }
      details {
        border-block-start: 1px solid var(--ls-divider);
      }
      .ls-topic-title {
        margin: 0;
        font-size: 1rem;
        font-weight: 600;
      }
      summary {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
        min-block-size: 48px;
        cursor: pointer;
      }
      summary:focus-visible {
        outline: 2px solid var(--ls-accent);
        outline-offset: 2px;
      }
      ul.ls-top-errors {
        margin: 0;
        padding-inline-start: 20px;
        color: var(--ls-error);
        font-weight: 600;
      }
      .ls-error {
        color: var(--ls-error);
        font-weight: 600;
        overflow-wrap: anywhere;
      }
    `,
  ];

  declare fields: ItemFields;
  declare env: EditorEnv;
  declare errors: Record<string, string>;
  declare resetKey: unknown;
  declare disabled: boolean;

  constructor() {
    super();
    this.errors = {};
    this.disabled = false;
  }

  /** Focus the first control with a problem, else the first control: where an item page starts (R6). */
  async focusFirst(): Promise<void> {
    await this.updateComplete;
    const root = this.renderRoot;
    const marked = root.querySelector<HTMLElement>("[data-invalid], .ls-error");
    const bad = marked?.classList.contains("ls-error") ? marked.previousElementSibling : marked;
    const target =
      (bad as HTMLElement | null) ??
      root.querySelector<HTMLElement>("ls-admin-field, ls-admin-entity-picker, input, select, button, textarea");
    if (target === null) return;
    const inner = target as HTMLElement & { updateComplete?: Promise<unknown> };
    await inner.updateComplete;
    const control = target.shadowRoot?.querySelector<HTMLElement>("input, select, textarea, button, [tabindex]");
    (control ?? target).focus();
  }

  private emitChange(key: string, value: unknown): void {
    fire<ItemChangeDetail>(this, "ls-item-change", { id: this.env.id, key, value });
  }

  private onFieldChange(field: FieldDescriptor, event: CustomEvent<FieldChangeDetail>): void {
    event.stopPropagation();
    const { ctx, item } = this.env;
    let value = event.detail.value;
    // A field that may not be cleared goes back to what it showed instead of being emptied.
    if (isBlank(value) && field.clearable === false) value = resolveDefault(field, ctx, item) ?? null;
    this.emitChange(field.key, value);
  }

  private onFieldPending(field: FieldDescriptor, event: CustomEvent<FieldPendingDetail>): void {
    event.stopPropagation();
    fire<ItemPendingDetail>(this, "ls-item-pending", {
      id: this.env.id,
      key: field.key,
      pending: event.detail.pending,
    });
  }

  private choicesOf(field: FieldDescriptor): FieldChoice[] {
    const { choices } = field;
    const { ctx, draft, t } = this.env;
    if (choices === undefined) return [];
    if (choices === "tier_sources") return ctx.tier_sources.map((s) => ({ value: s.id, label: s.name ?? s.id }));
    if (choices === "tiers") {
      const level = (id: string): number => {
        const n = draft.working.tiers[id]?.["level"];
        return typeof n === "number" ? n : Number.MAX_SAFE_INTEGER;
      };
      return Object.keys(draft.working.tiers)
        .filter((id) => !draft.removed.has(id))
        .sort((a, b) => level(a) - level(b))
        .map((id) => {
          const name = draft.working.tiers[id]?.["name"];
          return { value: id, label: typeof name === "string" && name !== "" ? name : id };
        });
    }
    if (typeof choices === "function") return resolve(choices, this.env) ?? [];
    return choices.map((c) => ({ value: c.value, label: t(c.label) }));
  }

  private renderField(field: FieldDescriptor, error: string): TemplateResult {
    const { ctx, item, t, lang } = this.env;
    const raw = getPath(item, field.key);
    const value = raw === undefined ? null : raw;
    const label = t(field.label);
    const common = {
      onChange: (e: Event) => this.onFieldChange(field, e as CustomEvent<FieldChangeDetail>),
      onPending: (e: Event) => this.onFieldPending(field, e as CustomEvent<FieldPendingDetail>),
    };
    if (field.control === "sensor") {
      return html`<ls-admin-entity-picker
        .hass=${this.env.hass}
        .filter=${field.filter ?? {}}
        .usedBy=${field.key === "entity_id" ? (this.env.usedBy ?? {}) : {}}
        ?multiple=${field.multiple === true}
        data-field=${field.key}
        ?data-invalid=${error !== ""}
        .value=${value}
        .label=${label}
        .error=${error}
        .t=${t}
        .lang=${lang}
        ?disabled=${this.disabled}
        @ls-field-change=${common.onChange}
      ></ls-admin-entity-picker>`;
    }
    const shownDefault = resolveDefault(field, ctx, item);
    return html`<ls-admin-field
      .control=${field.control}
      data-field=${field.key}
      ?data-invalid=${error !== ""}
      ?multiple=${field.multiple === true}
      .label=${label}
      .value=${value}
      .shownDefault=${shownDefault ?? null}
      ?isDefault=${isBlank(value) && shownDefault !== undefined}
      .unit=${resolve(field.unit, this.env) ?? ""}
      .step=${field.step === undefined ? "" : String(field.step)}
      .scale=${field.scale ?? 1}
      .choices=${this.choicesOf(field)}
      .error=${error}
      .t=${t}
      .lang=${lang}
      .resetKey=${this.resetKey}
      ?disabled=${this.disabled}
      @ls-field-change=${common.onChange}
      @ls-field-pending=${common.onPending}
    ></ls-admin-field>`;
  }

  private renderTopic(
    topic: string,
    entries: { entry: Entry; index: number }[],
    byField: Map<number, string>
  ): TemplateResult {
    const { t } = this.env;
    const body = repeat(
      entries,
      ({ entry }) => (entry.kind === "field" ? `f:${entry.field.key}` : `p:${entry.piece.key}`),
      ({ entry, index }) => {
        const code = byField.get(index);
        const error = code === undefined ? "" : errorText(t, code);
        if (entry.kind === "field") return this.renderField(entry.field, error);
        return html`${entry.piece.render(this.env, (key, value) => this.emitChange(key, value))}${
          error === "" ? nothing : html`<div class="ls-error" role="alert">${error}</div>`
        }`;
      }
    );
    const title = t(`admin.settings.topic.${this.fields.type}.${topic}`);
    // A topic collapses into Advanced only when every entry in it is an `advanced` field or piece.
    const advanced = entries.every(({ entry }) =>
      entry.kind === "field" ? entry.field.advanced === true : entry.piece.advanced === true
    );
    if (!advanced) {
      return html`<section data-topic=${topic}>
        <h3 class="ls-topic-title">${title}</h3>
        ${body}
      </section>`;
    }
    const hasError = entries.some(({ index }) => byField.has(index));
    return html`<section data-topic=${topic}>
      <details ?open=${hasError}>
        <summary>
          <span class="ls-topic-title">${title}</span>
          <span class="ls-secondary">${t("admin.settings.advanced")}</span>
        </summary>
        ${body}
      </details>
    </section>`;
  }

  protected override render() {
    if (this.env === undefined || this.fields === undefined) return nothing;
    const { ctx, item, t } = this.env;
    const entries: Entry[] = [
      ...this.fields.fields.map((field): Entry => ({ kind: "field", field })),
      ...(this.fields.special ?? []).map((piece): Entry => ({ kind: "piece", piece })),
    ];
    const visible = entries.map((entry) =>
      entry.kind === "field"
        ? isVisible(entry.field, ctx, item)
        : entry.piece.visible === undefined || entry.piece.visible(this.env)
    );
    const { byField, top } = placeErrors(
      this.errors,
      entries.map((entry, i) => ({
        errorKeys: entry.kind === "field" ? errorKeysOf(entry.field) : entry.piece.errorKeys,
        visible: visible[i] ?? false,
      }))
    );
    const topics = this.fields.topics.map((topic) => ({
      topic,
      entries: entries
        .map((entry, index) => ({ entry, index }))
        .filter(
          ({ entry, index }) =>
            visible[index] === true && (entry.kind === "field" ? entry.field.topic : entry.piece.topic) === topic
        ),
    }));
    return html`${
      top.length === 0
        ? nothing
        : html`<ul class="ls-top-errors" role="alert">
            ${top.map((code) => html`<li>${errorText(t, code)}</li>`)}
          </ul>`
    }
    ${topics.filter((x) => x.entries.length > 0).map((x) => this.renderTopic(x.topic, x.entries, byField))}`;
  }
}
define("ls-admin-item-editor", LsAdminItemEditor);
