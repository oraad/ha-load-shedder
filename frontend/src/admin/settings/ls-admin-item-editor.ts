import { disclosureMarker, disclosureStyles } from "../disclosure";
import { LitElement, css, html, nothing, type TemplateResult } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { define, fire } from "../../components/events";
import "../../components/ls-alert";
import "../../components/ls-card";
import "../../components/ls-switch";
import type { SwitchChangeDetail } from "../../components/ls-switch";
import { adminStyles } from "../admin-styles";
import type { FieldChangeDetail, FieldChoice, FieldPendingDetail } from "../controls/ls-admin-field";
import "../controls/ls-admin-entity-picker";
import "../controls/ls-admin-field";
import { errorKeysOf, errorText, placeErrors, type PlacedError } from "./errors";
import {
  isVisible,
  resolve,
  resolveDefault,
  type EditorEnv,
  type FieldDescriptor,
  type ItemFields,
  type SpecialPiece,
  type TopicSpec,
} from "./fields/types";
import type { ErrorLimit } from "../ws";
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

/** The layout facts a field and a piece share. */
function metaOf(entry: Entry): {
  topic: string;
  advanced?: boolean;
  sub?: string;
  more?: string;
  pair?: boolean | "group";
} {
  return entry.kind === "field" ? entry.field : entry.piece;
}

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
    errorLimits: { attribute: false },
    resetKey: { attribute: false },
    disabled: { type: Boolean },
    gateOn: { state: true },
    openMore: { state: true },
    openCards: { state: true },
  };
  static override styles = [
    disclosureStyles,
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
      ls-alert.ls-top {
        display: block;
        margin-block-end: 12px;
      }
      .ls-cards {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
        gap: 16px;
        align-items: start;
      }
      .ls-cards > .ls-wide {
        grid-column: 1 / -1;
      }
      .ls-wide ls-admin-field,
      .ls-wide ls-admin-entity-picker {
        max-inline-size: 32rem;
      }
      .ls-card-body {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .ls-card-help {
        margin: 0;
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small, 0.875rem);
        overflow-wrap: anywhere;
      }
      .ls-sub {
        margin-block: 8px 0;
        margin-inline: 0;
        padding-block-start: 16px;
        border-block-start: 1px solid var(--ls-divider);
        font-size: 1rem;
        font-weight: 600;
      }
      .ls-pair {
        display: flex;
        flex-wrap: wrap;
        gap: 0 16px;
      }
      .ls-pair > * {
        flex: 1 1 140px;
        min-inline-size: 0;
      }
      .ls-disclosure {
        display: inline-flex;
        align-items: center;
        gap: 6px;
        align-self: flex-start;
        box-sizing: border-box;
        min-block-size: 48px;
        padding-inline: 4px;
        font: inherit;
        color: var(--ls-accent);
        background: transparent;
        border: 0;
        cursor: pointer;
      }
      .ls-disclosure:focus-visible {
        outline: 2px solid var(--ls-accent);
        outline-offset: 2px;
      }
      .ls-readonly {
        display: flex;
        flex-direction: column;
        gap: 4px;
        padding-block: 4px;
      }
      .ls-readonly .ls-field-label {
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small, 0.875rem);
        font-weight: 500;
      }
      .ls-readonly .ls-help {
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small, 0.875rem);
      }
      .ls-band-line {
        margin: 0;
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small, 0.875rem);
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
  /** The limits of the range errors in `errors`, by the same keys. */
  declare errorLimits: Record<string, ErrorLimit>;
  declare resetKey: unknown;
  declare disabled: boolean;
  /** R10: gates the admin turned on in this page view, by `<item id>:<topic>`. Turning one on writes nothing. */
  declare gateOn: Set<string>;
  /** "More ..." lines and closed Advanced cards the admin opened, by `<item id>:<topic>[:<more>]`. */
  declare openMore: Set<string>;
  declare openCards: Set<string>;

  constructor() {
    super();
    this.errors = {};
    this.errorLimits = {};
    this.disabled = false;
    this.gateOn = new Set();
    this.openMore = new Set();
    this.openCards = new Set();
  }

  private static withKey(set: Set<string>, key: string, on: boolean): Set<string> {
    const next = new Set(set);
    if (on) next.add(key);
    else next.delete(key);
    return next;
  }

  /** The id of a "More ..." line: the last segment of its i18n key. */
  private static moreId(more: string): string {
    return more.split(".").pop() ?? more;
  }

  /** Every entry of the page, its visibility and where each error goes; shared by render and `focusField`. */
  private layout() {
    const { ctx, item } = this.env;
    const entries: Entry[] = this.fields.fields.map((field): Entry => ({ kind: "field", field }));
    // Pieces follow the fields, except a piece that names the field it sits before.
    for (const piece of this.fields.special ?? []) {
      const at =
        piece.before === undefined ? -1 : entries.findIndex((e) => e.kind === "field" && e.field.key === piece.before);
      entries.splice(at < 0 ? entries.length : at, 0, { kind: "piece", piece });
    }
    const visible = entries.map((entry) =>
      entry.kind === "field"
        ? isVisible(entry.field, ctx, item)
        : entry.piece.visible === undefined || entry.piece.visible(this.env)
    );
    // A piece that shows some errors itself keeps them out of the placement, so none shows twice.
    const owned = new Set(
      entries.flatMap((entry, i) => (entry.kind === "piece" && visible[i] === true ? (entry.piece.own ?? []) : []))
    );
    const { byField, top } = placeErrors(
      Object.fromEntries(Object.entries(this.errors).filter(([key]) => !owned.has(key))),
      entries.map((entry, i) => ({
        errorKeys: entry.kind === "field" ? errorKeysOf(entry.field) : entry.piece.errorKeys,
        visible: visible[i] ?? false,
      }))
    );
    return { entries, visible, byField, top };
  }

  private gateIsOn(topic: string, spec: TopicSpec | undefined, hasError: boolean): boolean {
    if (spec?.gate === undefined) return true;
    const value = getPath(this.env.item, spec.gate.key);
    return hasError || !isBlank(value) || this.gateOn.has(`${this.env.id}:${topic}`);
  }

  /**
   * Open whatever hides a field (a gate, a "More ..." line, a closed Advanced card) and focus its control. `false`
   * when the page has no such field.
   */
  async focusField(key: string): Promise<boolean> {
    await this.updateComplete;
    if (this.env === undefined || this.fields === undefined) return false;
    const { entries, visible } = this.layout();
    let index = entries.findIndex((entry) => entry.kind === "field" && entry.field.key === key);
    // A piece answers for the keys it writes; it finds the control itself.
    if (index < 0) index = entries.findIndex((entry) => entry.kind === "piece" && entry.piece.refs?.includes(key));
    const found = entries[index];
    if (found === undefined || visible[index] !== true) return false;
    const meta = metaOf(found);
    if (this.fields.cards === true) {
      const id = this.env.id;
      const spec = this.fields.topicSpecs?.[meta.topic];
      if (spec?.gate !== undefined) this.gateOn = LsAdminItemEditor.withKey(this.gateOn, `${id}:${meta.topic}`, true);
      if (meta.more !== undefined)
        this.openMore = LsAdminItemEditor.withKey(
          this.openMore,
          `${id}:${meta.topic}:${LsAdminItemEditor.moreId(meta.more)}`,
          true
        );
      if (meta.advanced === true)
        this.openCards = LsAdminItemEditor.withKey(this.openCards, `${id}:${meta.topic}`, true);
    } else {
      const details = this.renderRoot.querySelector<HTMLDetailsElement>(`[data-topic="${meta.topic}"] details`);
      if (details !== null) details.open = true;
    }
    if (found.kind === "piece") {
      await this.updateComplete;
      const host = this.renderRoot.querySelector<
        HTMLElement & { focusTarget?: (key: string) => Promise<HTMLElement | null> }
      >(`[data-piece="${found.piece.key}"]`);
      const inner = (await host?.focusTarget?.(key)) ?? null;
      if (inner === null) return false;
      await this.focusControl(inner);
      return true;
    }
    await this.updateComplete;
    const target = this.renderRoot.querySelector<HTMLElement>(`[data-field="${key}"]`);
    if (target === null) return false;
    await this.focusControl(target);
    return true;
  }

  private async focusControl(target: HTMLElement): Promise<void> {
    const inner = target as HTMLElement & { updateComplete?: Promise<unknown> };
    await inner.updateComplete;
    const control = target.shadowRoot?.querySelector<HTMLElement>(
      "input, select, textarea, button, ls-switch, ls-segmented, [tabindex]"
    );
    (control ?? target).focus();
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
    await this.focusControl(target);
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
          const level = draft.working.tiers[id]?.["level"];
          return {
            value: id,
            label: typeof name === "string" && name !== "" ? name : id,
            ...(typeof level === "number" ? { badge: String(level) } : {}),
          };
        });
    }
    if (typeof choices === "function") return resolve(choices, this.env) ?? [];
    return choices.map((c) => ({ value: c.value, label: t(c.label) }));
  }

  /** A single sensor chip's reading ("1.1 kW"), from the live state. */
  private readings(value: unknown): Record<string, string> {
    if (typeof value !== "string") return {};
    const state = this.env.hass.states[value];
    if (state === undefined || state.state === "unavailable" || state.state === "unknown") return {};
    const unit = state.attributes.unit_of_measurement;
    return { [value]: `${state.state}${typeof unit === "string" && unit !== "" ? ` ${unit}` : ""}` };
  }

  private renderField(field: FieldDescriptor, error: string): TemplateResult {
    const { ctx, item, t, lang } = this.env;
    const raw = getPath(item, field.key);
    const value = raw === undefined ? null : raw;
    const label = t(field.label);
    const helpText =
      field.help === undefined ? "" : typeof field.help === "function" ? (field.help(this.env) ?? "") : t(field.help);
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
        .help=${helpText}
        .secondary=${field.secondary ?? ""}
        .display=${field.display === "chip" ? "chip" : ""}
        .valueText=${this.readings(value)}
        .addLabel=${field.addLabel === undefined ? "" : t(field.addLabel)}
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
      .help=${helpText}
      .placeholder=${field.placeholder === undefined ? "" : t(field.placeholder)}
      .display=${field.display ?? ""}
      .addLabel=${field.addLabel === undefined ? "" : t(field.addLabel)}
      ?labelHidden=${field.labelHidden === true}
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
    byField: Map<number, PlacedError>
  ): TemplateResult {
    const { t } = this.env;
    const body = repeat(
      entries,
      ({ entry }) => (entry.kind === "field" ? `f:${entry.field.key}` : `p:${entry.piece.key}`),
      ({ entry, index }) => {
        const error = this.placedText(byField.get(index), entry);
        if (entry.kind === "field") return this.renderField(entry.field, error);
        return html`${entry.piece.render(this.pieceEnv(entry.piece), (key, value) => this.emitChange(key, value))}${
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

  /**
   * The text of a placed error. A range error names the limits its server answer carried, in what the box shows:
   * the field's scale and unit, resolved as the field renders them; a piece says so with `limitDisplay`.
   */
  private placedText(placed: PlacedError | undefined, entry?: Entry): string {
    if (placed === undefined) return "";
    const { t, lang } = this.env;
    let shown: { scale?: number; unit?: string } = {};
    if (entry?.kind === "field") {
      const unit = resolve(entry.field.unit, this.env) ?? "";
      shown = {
        ...(entry.field.scale === undefined ? {} : { scale: entry.field.scale }),
        ...(unit === "" ? {} : { unit }),
      };
    } else if (entry?.kind === "piece") shown = entry.piece.limitDisplay?.(this.env) ?? {};
    return errorText(t, placed.code, this.errorLimits[placed.key], { ...shown, lang });
  }

  /** What a piece renders with: the editor's env, plus the errors and limits on the keys the piece shows itself. */
  private pieceEnv(piece: SpecialPiece): EditorEnv {
    if (piece.own === undefined) return this.env;
    const own = (key: string): boolean => piece.own!.includes(key);
    const errors = Object.fromEntries(Object.entries(this.errors).filter(([key]) => own(key)));
    const errorLimits = Object.fromEntries(Object.entries(this.errorLimits).filter(([key]) => own(key)));
    return { ...this.env, errors, errorLimits };
  }

  private renderEntry(entry: Entry, error: string): TemplateResult {
    if (entry.kind === "field") return this.renderField(entry.field, error);
    return html`${entry.piece.render(this.pieceEnv(entry.piece), (key, value) => this.emitChange(key, value))}${
      error === "" ? nothing : html`<div class="ls-error" role="alert">${error}</div>`
    }`;
  }

  /** A list of entries as rows; consecutive `pair` entries go two to a row, beside each other while there is room. */
  private renderRows(list: { entry: Entry; index: number }[], byField: Map<number, PlacedError>): TemplateResult[] {
    const { t } = this.env;
    const one = ({ entry, index }: { entry: Entry; index: number }): TemplateResult => {
      return this.renderEntry(entry, this.placedText(byField.get(index), entry));
    };
    const rows: TemplateResult[] = [];
    for (let i = 0; i < list.length; i++) {
      const a = list[i]!;
      const b = list[i + 1];
      if (metaOf(a.entry).pair === "group") {
        let end = i + 1;
        while (end < list.length && metaOf(list[end]!.entry).pair === "group") end++;
        const run = list.slice(i, end);
        rows.push(run.length === 1 ? one(a) : html`<div class="ls-pair">${run.map(one)}</div>`);
        i = end - 1;
      } else if (metaOf(a.entry).pair === true && b !== undefined && metaOf(b.entry).pair === true) {
        rows.push(html`<div class="ls-pair">${one(a)}${one(b)}</div>`);
        i++;
      } else rows.push(one(a));
    }
    return rows;
  }

  private renderCard(
    topic: string,
    list: { entry: Entry; index: number }[],
    byField: Map<number, PlacedError>
  ): TemplateResult {
    const { t, id } = this.env;
    const spec = this.fields.topicSpecs?.[topic];
    const title = t(`admin.settings.topic.${this.fields.type}.${topic}`);
    const hasError = list.some(({ index }) => byField.has(index));
    const help = spec?.help === undefined ? nothing : html`<p class="ls-card-help">${t(spec.help)}</p>`;
    const cardKey = `${id}:${topic}`;
    // A bare topic's piece draws its own card, so no second one wraps it.
    if (spec?.bare === true) {
      return html`<div data-card=${topic} class=${spec.wide === true ? "ls-wide" : ""}>
        ${this.renderRows(list, byField)}
      </div>`;
    }
    const advanced = list.every(({ entry }) => metaOf(entry).advanced === true);
    if (advanced) {
      const open = hasError || this.openCards.has(cardKey);
      const toggle = (): void => {
        this.openCards = LsAdminItemEditor.withKey(this.openCards, cardKey, !open);
      };
      return html`<ls-card data-card=${topic} class=${open || spec?.wide === true ? "ls-wide" : ""}>
        <div class="ls-card-body">
          <button
            type="button"
            class="ls-disclosure"
            data-toggle
            aria-expanded=${open ? "true" : "false"}
            @click=${toggle}
          >
            ${disclosureMarker(open)}<strong>${title}</strong>
          </button>
          ${help} ${open ? this.renderRows(list, byField) : nothing}
        </div>
      </ls-card>`;
    }
    let shown = list;
    let gate: TemplateResult | typeof nothing = nothing;
    let off: TemplateResult | typeof nothing = nothing;
    if (spec?.gate !== undefined) {
      const on = this.gateIsOn(topic, spec, hasError);
      const { key } = spec.gate;
      gate = html`<ls-switch
        data-gate=${topic}
        .checked=${on}
        .label=${t(spec.gate.label)}
        .description=${on ? "" : t(spec.gate.helpOff)}
        ?disabled=${this.disabled}
        @ls-switch-change=${(e: CustomEvent<SwitchChangeDetail>) => {
          e.stopPropagation();
          if (e.detail.checked) this.gateOn = LsAdminItemEditor.withKey(this.gateOn, cardKey, true);
          else {
            this.gateOn = LsAdminItemEditor.withKey(this.gateOn, cardKey, false);
            this.emitChange(key, null);
          }
        }}
      ></ls-switch>`;
      if (!on) {
        shown = [];
        off = nothing;
      }
    }
    const body: TemplateResult[] = [];
    // Sub-groups in order of first appearance; a group's "More ..." lines close it.
    const groups: { sub: string | undefined; entries: typeof list }[] = [];
    for (const item of shown) {
      const sub = metaOf(item.entry).sub;
      let group = groups.find((g) => g.sub === sub);
      if (group === undefined) {
        group = { sub, entries: [] };
        groups.push(group);
      }
      group.entries.push(item);
    }
    for (const group of groups) {
      if (group.sub !== undefined) body.push(html`<h4 class="ls-sub">${t(group.sub)}</h4>`);
      body.push(
        ...this.renderRows(
          group.entries.filter(({ entry }) => metaOf(entry).more === undefined),
          byField
        )
      );
      const mores = [...new Set(group.entries.map(({ entry }) => metaOf(entry).more).filter((m) => m !== undefined))];
      for (const more of mores as string[]) {
        const inMore = group.entries.filter(({ entry }) => metaOf(entry).more === more);
        const moreKey = `${cardKey}:${LsAdminItemEditor.moreId(more)}`;
        const open = inMore.some(({ index }) => byField.has(index)) || this.openMore.has(moreKey);
        body.push(
          html`<button
              type="button"
              class="ls-disclosure"
              data-more=${LsAdminItemEditor.moreId(more)}
              aria-expanded=${open ? "true" : "false"}
              @click=${() => {
                this.openMore = LsAdminItemEditor.withKey(this.openMore, moreKey, !open);
              }}
            >
              ${disclosureMarker(open)}${t(more)}
            </button>
            ${open ? this.renderRows(inMore, byField) : nothing}`
        );
      }
    }
    return html`<ls-card data-card=${topic} .heading=${title} .level=${3} class=${spec?.wide === true ? "ls-wide" : ""}>
      <div class="ls-card-body">${help} ${gate} ${off} ${body}</div>
    </ls-card>`;
  }

  protected override render() {
    if (this.env === undefined || this.fields === undefined) return nothing;
    const { t } = this.env;
    const { entries, visible, byField, top } = this.layout();
    const topics = this.fields.topics.map((topic) => ({
      topic,
      entries: entries
        .map((entry, index) => ({ entry, index }))
        .filter(({ entry, index }) => visible[index] === true && metaOf(entry).topic === topic),
    }));
    const present = topics.filter((x) => x.entries.length > 0);
    // Server errors no field claims: one alert for all of them.
    const alert =
      top.length === 0
        ? nothing
        : html`<ls-alert
            class="ls-top"
            tone="error"
            role="alert"
            .text=${top.map((placed) => this.placedText(placed)).join(" ")}
          ></ls-alert>`;
    if (this.fields.cards === true) {
      return html`${alert}
        <div class="ls-cards">${present.map((x) => this.renderCard(x.topic, x.entries, byField))}</div>`;
    }
    return html`${alert} ${present.map((x) => this.renderTopic(x.topic, x.entries, byField))}`;
  }
}
define("ls-admin-item-editor", LsAdminItemEditor);
