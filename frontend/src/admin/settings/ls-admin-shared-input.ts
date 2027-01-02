import { LitElement, css, html, nothing, type PropertyValues } from "lit";
import { define, fire } from "../../components/events";
import { adminStyles } from "../admin-styles";
import { isolate } from "./isolate";
import "../controls/ls-admin-entity-picker";
import { inferGroup } from "../ws";
import { errorText } from "./errors";
import type { EditorEnv } from "./fields/types";
import { memberIds, nameOf } from "./group-members";
import { formGroup, joinGroup, leaveGroup, removeItem } from "./operations";
import { newId, type Draft } from "./working-copy";

const NONE = "none";
const INPUT_DOMAINS = ["sensor", "binary_sensor"];
const EXTERNAL = ["grid", "generator"];

export interface DraftEditDetail {
  draft: Draft;
}

/**
 * Whether a grid or generator source shares an inverter input with another, as the add-source panel asks it: no
 * sharing, joining a group that exists, or forming a new one with a source that has none (which asks for the sensor
 * that shows the shared input is live). The group edits go up as `ls-draft-edit {draft}`; the server moves the
 * sensors and sets `group_id`, so none of that is sent. Leaving a group that would be left with one source asks to
 * remove the group too. Late or failed answers stage nothing.
 */
export class LsAdminSharedInput extends LitElement {
  static override properties = {
    env: { attribute: false },
    help: { type: String },
    forming: { state: true },
    leaving: { state: true },
    busy: { state: true },
    failed: { state: true },
  };
  static override styles = [
    ...adminStyles,
    css`
      :host {
        display: block;
      }
      label {
        display: flex;
        flex-direction: column;
        gap: 4px;
      }
      select,
      button {
        box-sizing: border-box;
        min-block-size: 48px;
        min-inline-size: 48px;
        padding-inline: 12px;
        font: inherit;
        color: var(--ls-text);
        background: var(--ls-surface);
        border: 1px solid var(--ls-divider);
        border-radius: var(--ls-radius);
      }
      button {
        cursor: pointer;
      }
      select:focus-visible,
      button:focus-visible {
        outline: 2px solid var(--ls-accent);
        outline-offset: 2px;
      }
      .ls-help {
        margin: 4px 0 0;
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small, 0.875rem);
      }
      .ls-block {
        margin-block-start: 8px;
      }
      .ls-actions {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        margin-block-start: 8px;
      }
      .ls-status,
      .ls-error {
        padding-block: 4px;
        overflow-wrap: anywhere;
      }
      .ls-error {
        color: var(--ls-error);
      }
    `,
  ];

  declare env: EditorEnv;
  declare help: string;
  declare forming: string | null;
  declare leaving: boolean;
  declare busy: boolean;
  declare failed: boolean;
  private seq = 0;
  private lastReset: unknown;

  constructor() {
    super();
    this.help = "";
    this.forming = null;
    this.leaving = false;
    this.busy = false;
    this.failed = false;
  }

  protected override willUpdate(changed: PropertyValues): void {
    if (!changed.has("env") || this.env === undefined) return;
    if (this.lastReset !== this.env.resetKey) {
      this.lastReset = this.env.resetKey;
      this.cancel();
    }
  }

  private cancel(): void {
    this.seq++;
    this.forming = null;
    this.leaving = false;
    this.busy = false;
    this.failed = false;
  }

  private get live(): [string, Record<string, unknown>][] {
    return Object.entries(this.env.draft.working.input_groups).filter(([id]) => !this.env.draft.removed.has(id));
  }

  /** The group the source is in, if any. */
  private get own(): string | undefined {
    return this.live.find(([, group]) => memberIds(group).includes(this.env.id))?.[0];
  }

  private options(): { value: string; label: string }[] {
    const { env } = this;
    const out = [{ value: NONE, label: env.t("admin.settings.shared.none") }];
    const own = this.own;
    const sources = env.draft.working.sources;
    const names = (ids: string[]): string => ids.map((id) => isolate(nameOf(id, sources[id]))).join(", ");
    if (own !== undefined) {
      const others = memberIds(env.draft.working.input_groups[own]).filter((id) => id !== env.id);
      out.push({ value: `join:${own}`, label: env.t("admin.settings.shared.form", { name: names(others) }) });
      return out;
    }
    for (const [id, group] of this.live) {
      out.push({
        value: `join:${id}`,
        label: env.t("admin.settings.shared.join", { name: isolate(nameOf(id, group)) }),
      });
    }
    const grouped = new Set(this.live.flatMap(([, group]) => memberIds(group)));
    for (const [id, source] of Object.entries(sources)) {
      if (id === env.id || env.draft.removed.has(id) || grouped.has(id)) continue;
      if (!EXTERNAL.includes(String(source["kind"]))) continue;
      out.push({
        value: `form:${id}`,
        label: env.t("admin.settings.shared.form", { name: isolate(nameOf(id, source)) }),
      });
    }
    return out;
  }

  private commit(draft: Draft): void {
    fire<DraftEditDetail>(this, "ls-draft-edit", { draft });
  }

  private onSelect(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    const { env } = this;
    this.cancel();
    const own = this.own;
    if (value === NONE) {
      if (own === undefined) return;
      const left = memberIds(env.draft.working.input_groups[own]).filter((id) => id !== env.id);
      if (new Set(left).size < 2) {
        this.leaving = true;
        void this.updateComplete.then(() =>
          this.renderRoot.querySelector<HTMLElement>("button[data-action=remove-group]")?.focus()
        );
        return;
      }
      return this.commit(leaveGroup(env.draft, own, env.id));
    }
    if (value.startsWith("join:")) {
      if (own === undefined) this.commit(joinGroup(env.draft, value.slice(5), env.id));
      return;
    }
    if (value.startsWith("form:")) this.forming = value.slice(5);
  }

  private onRemoveGroup(): void {
    const own = this.own;
    this.cancel();
    if (own !== undefined) this.commit(removeItem(this.env.draft, own));
  }

  private keepGroup(): void {
    this.cancel();
    void this.updateComplete.then(() => this.renderRoot.querySelector<HTMLElement>("select")?.focus());
  }

  /** Whether `other` can still form a group with this source: it exists, is not removed, and neither is grouped. */
  private eligible(other: string): boolean {
    const { draft, id } = this.env;
    const grouped = new Set(this.live.flatMap(([, group]) => memberIds(group)));
    return (
      other in draft.working.sources &&
      !draft.removed.has(other) &&
      !draft.removed.has(id) &&
      !grouped.has(other) &&
      !grouped.has(id)
    );
  }

  private async onInput(event: CustomEvent<{ value: unknown }>): Promise<void> {
    event.stopPropagation();
    const mine = ++this.seq;
    this.busy = false;
    this.failed = false;
    const value = event.detail.value;
    const { env } = this;
    const other = this.forming;
    if (other === null || typeof value !== "string" || value === "" || env.entryId === undefined) return;
    const kinds = [other, env.id].map((id) => ({ id, kind: env.draft.working.sources[id]?.["kind"] }));
    const members = kinds.filter((m): m is { id: string; kind: "grid" | "generator" } =>
      EXTERNAL.includes(String(m.kind))
    );
    this.busy = true;
    try {
      const answer = await inferGroup(env.hass, env.entryId, { members, input_entity: value });
      if (mine !== this.seq) return;
      this.busy = false;
      if (answer.input_present === null) {
        this.failed = true;
        return;
      }
      if (!this.eligible(other)) {
        this.forming = null;
        return;
      }
      const sources = this.env.draft.working.sources;
      const name = `${nameOf(other, sources[other])} / ${nameOf(env.id, sources[env.id])}`;
      this.forming = null;
      this.commit(formGroup(this.env.draft, newId(), other, env.id, answer.input_present, name));
    } catch {
      if (mine !== this.seq) return;
      this.busy = false;
      this.failed = true;
    }
  }

  private get value(): string {
    const own = this.own;
    return this.forming !== null ? `form:${this.forming}` : own === undefined ? NONE : `join:${own}`;
  }

  protected override updated(): void {
    const select = this.renderRoot.querySelector("select");
    if (select !== null) select.value = this.value;
  }

  protected override render() {
    const { env } = this;
    if (env === undefined) return nothing;
    const value = this.value;
    const options = this.options();
    return html`<label>
        <span>${env.t("admin.field.source.group")}</span>
        <select data-field="shared" @change=${this.onSelect}>
          ${options.map((o) => html`<option value=${o.value} ?selected=${o.value === value}>${o.label}</option>`)}
        </select>
      </label>
      ${this.help === "" ? nothing : html`<p class="ls-help">${this.help}</p>`}
      ${
        this.forming === null
          ? nothing
          : html`<ls-admin-entity-picker
              class="ls-block"
              .hass=${env.hass}
              .filter=${{ domains: INPUT_DOMAINS }}
              .usedBy=${env.usedBy ?? {}}
              .value=${null}
              .label=${env.t("admin.settings.input_sensor")}
              .error=${""}
              .t=${env.t}
              .lang=${env.lang}
              @ls-field-change=${this.onInput}
            ></ls-admin-entity-picker>`
      }
      ${this.busy ? html`<div class="ls-status" role="status">${env.t("admin.settings.working")}</div>` : nothing}
      ${this.failed ? html`<div class="ls-error" role="alert">${errorText(env.t, "infer_failed")}</div>` : nothing}
      ${
        this.leaving
          ? html`<div class="ls-block" role="alert">
              <p>${env.t("admin.settings.group_must_go")}</p>
              <div class="ls-actions">
                <button type="button" data-action="remove-group" @click=${this.onRemoveGroup}>
                  ${env.t("admin.settings.remove_group")}
                </button>
                <button type="button" data-action="keep-group" @click=${this.keepGroup}>
                  ${env.t("admin.action.cancel")}
                </button>
              </div>
            </div>`
          : nothing
      }`;
  }
}
define("ls-admin-shared-input", LsAdminSharedInput);
