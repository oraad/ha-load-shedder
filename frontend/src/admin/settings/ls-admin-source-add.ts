import { LitElement, css, html, nothing } from "lit";
import "../../components/ls-button";
import "../../components/ls-card";
import { define, fire } from "../../components/events";
import type { Lang, Translate } from "../../i18n";
import type { HomeAssistant } from "../../types/hass";
import { renderIcon } from "../../lib/ha-elements";
import { adminStyles } from "../admin-styles";
import "../controls/ls-admin-entity-picker";
import "../controls/ls-admin-field";
import {
  inferSource,
  isInferErrors,
  suggestSource,
  type InferSourceAnswer,
  type InferSourceRequest,
  type SiteContext,
  type SourceKind,
} from "../ws";
import defaults from "./defaults.json";
import { errorText } from "./errors";
import { isolate } from "./isolate";
import { stagingConflict } from "./operations";
import { filterOf, type JsonField } from "./fields/spec";
import "./ls-admin-roles";
import type { ReverseDetail } from "./ls-admin-roles";
import "./ls-admin-state-map";
import type { PieceUpdateDetail } from "./ls-admin-tier-preset";
import { usedByOf } from "./rows";
import { kindOf, newId, type Draft } from "./working-copy";
import { kindIcon } from "../words";

export interface SourceStagedDetail {
  id: string;
  answer: InferSourceAnswer;
}

const KINDS: SourceKind[] = ["grid", "generator", "battery", "solar"];
const OUTPUT_DOMAINS = ["switch", "input_boolean", "button", "input_button", "script"];
const INPUT_DOMAINS = ["sensor", "binary_sensor"];
const NO_SHARING = "none";

const sensorsSpec = (defaults.source as unknown as Record<string, JsonField>)["sensors"] ?? {};
const sameList = (a: string[], b: string[]): boolean => a.length === b.length && a.every((id) => b.includes(id));
const named = (name: unknown): name is string => typeof name === "string" && name !== "";

/** The groups `sourceId` is a member of, in the working copy (without groups staged for removal) or the stored one. */
function groupsOf(draft: Draft, sourceId: string, stored: boolean): string[] {
  const groups = stored ? draft.stored.input_groups : draft.working.input_groups;
  return Object.entries(groups)
    .filter(([id, group]) => {
      if (!stored && draft.removed.has(id)) return false;
      return Array.isArray(group["members"]) && group["members"].includes(sourceId);
    })
    .map(([id]) => id);
}

/**
 * The panel for adding a power source: pick a kind, the server suggests a name and sensors and works out their roles,
 * and each question the server still has (a shared input, its sensor, the position map, the meaning of states, the
 * generator's output) gets its own control. Every answer goes back to the server; the element infers nothing itself.
 * "Add to changes" emits `ls-source-staged {id, answer}` once the last answer asks nothing more.
 */
export class LsAdminSourceAdd extends LitElement {
  static override properties = {
    hass: { attribute: false },
    entryId: { attribute: false },
    draft: { attribute: false },
    ctx: { attribute: false },
    t: { attribute: false },
    lang: { attribute: false },
    kind: { state: true },
    focused: { state: true },
    name: { state: true },
    sensors: { state: true },
    signs: { state: true },
    breaker: { state: true },
    sharedWith: { state: true },
    canStart: { state: true },
    outputEntity: { state: true },
    mayStart: { state: true },
    inputEntity: { state: true },
    positionMap: { state: true },
    stateMap: { state: true },
    answer: { state: true },
    errors: { state: true },
    errorSensor: { state: true },
    failed: { state: true },
    busy: { state: true },
    applied: { state: true },
    conflict: { state: true },
  };
  static override styles = [
    ...adminStyles,
    css`
      :host {
        display: block;
      }
      .ls-cards {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
        gap: 16px;
        align-items: start;
        margin-block-start: 16px;
      }
      .ls-body {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .ls-tiles {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
        gap: 12px;
      }
      .ls-tile {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 4px;
        box-sizing: border-box;
        min-block-size: 64px;
        padding-block: 8px;
        padding-inline: 12px;
        font: inherit;
        color: var(--ls-text);
        background: var(--ls-surface);
        border: 1px solid var(--ls-divider);
        border-radius: 12px;
        cursor: pointer;
        --mdc-icon-size: 20px;
      }
      .ls-tile[aria-checked="true"] {
        border: 2px solid var(--ls-accent);
        background: color-mix(in srgb, var(--ls-accent) 8%, var(--ls-surface));
      }
      .ls-field {
        display: flex;
        flex-direction: column;
        gap: 4px;
        min-inline-size: 0;
      }
      .ls-field-label {
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small, 0.875rem);
        font-weight: 500;
      }
      .ls-card-help,
      .ls-reason {
        margin: 0;
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small, 0.875rem);
        overflow-wrap: anywhere;
      }
      .ls-block {
        display: block;
      }
      .ls-actions,
      .ls-stale {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
        padding-block: 4px;
      }
      .ls-status {
        margin-block-start: 16px;
      }
      .ls-notes p {
        margin: 0;
        padding-block: 2px;
      }
      .ls-error {
        color: var(--ls-error);
        padding-block: 4px;
        overflow-wrap: anywhere;
      }
      button {
        box-sizing: border-box;
        min-block-size: 48px;
        min-inline-size: 48px;
        padding-inline: 16px;
        font: inherit;
        color: var(--ls-text);
        background: var(--ls-surface);
        border: 1px solid var(--ls-divider);
        border-radius: var(--ls-radius);
        cursor: pointer;
      }
      button:disabled {
        cursor: default;
        opacity: 0.6;
      }
      button:focus-visible,
      input:focus-visible {
        outline: 2px solid var(--ls-accent);
        outline-offset: 2px;
      }
    `,
  ];

  declare hass: HomeAssistant;
  declare entryId: string;
  declare draft: Draft;
  declare ctx: SiteContext;
  declare t: Translate;
  declare lang: Lang;
  declare kind: SourceKind | null;
  /** The tile arrow keys last moved to; it holds the tab stop until a tile is chosen. */
  declare focused: number | null;
  declare name: string;
  declare sensors: string[];
  declare signs: Record<string, 1 | -1>;
  declare breaker: number | null;
  declare sharedWith: string | undefined;
  declare canStart: boolean;
  declare outputEntity: string;
  declare mayStart: boolean;
  declare inputEntity: string;
  declare positionMap: Record<string, string> | undefined;
  declare stateMap: Record<string, string>;
  declare answer: InferSourceAnswer | null;
  declare errors: string[];
  declare errorSensor: string | null;
  declare failed: boolean;
  declare busy: boolean;
  declare applied: string[] | null;
  declare conflict: string | null;
  private capacity: number | null = null;
  private readonly sourceId = newId();
  private groupId: string | undefined;
  private seq = 0;
  private asked = "";

  constructor() {
    super();
    this.t = (key) => key;
    this.lang = "en";
    this.kind = null;
    this.focused = null;
    this.name = "";
    this.sensors = [];
    this.signs = {};
    this.breaker = null;
    this.canStart = false;
    this.outputEntity = "";
    this.mayStart = false;
    this.inputEntity = "";
    this.stateMap = {};
    this.answer = null;
    this.errors = [];
    this.errorSensor = null;
    this.failed = false;
    this.busy = false;
    this.applied = null;
    this.conflict = null;
  }

  protected override willUpdate(changed: Map<string, unknown>): void {
    if (changed.has("draft")) this.conflict = null;
  }

  protected override firstUpdated(): void {
    this.tiles()[0]?.focus();
  }

  private tiles(): HTMLElement[] {
    return [...this.renderRoot.querySelectorAll<HTMLElement>("[data-kind]")];
  }

  /** Arrow keys move focus between the tiles; the tabbable tile follows focus, the checked one follows the choice. */
  private onTileKey(e: KeyboardEvent, at: number): void {
    const rtl = getComputedStyle(this).direction === "rtl";
    const step =
      e.key === "ArrowDown" || e.key === (rtl ? "ArrowLeft" : "ArrowRight")
        ? 1
        : e.key === "ArrowUp" || e.key === (rtl ? "ArrowRight" : "ArrowLeft")
          ? -1
          : 0;
    if (step === 0) return;
    e.preventDefault();
    const kinds = this.kinds;
    const to = (at + step + kinds.length) % kinds.length;
    // Arrows only move focus; Space, Enter and a click choose, so the form already filled in stays.
    this.focused = to;
    void this.updateComplete.then(() => this.tiles()[to]?.focus());
  }

  private get kinds(): SourceKind[] {
    const battery = Object.entries(this.draft.working.sources).some(
      ([id, item]) => item["kind"] === "battery" && !this.draft.removed.has(id)
    );
    return KINDS.filter((kind) => kind !== "battery" || !battery);
  }

  private get usedBy(): Record<string, string> {
    return usedByOf(this.draft, this.sourceId, true);
  }

  /**
   * The stored grid and generator sources the new one may share an input with: not staged for removal, and not in a
   * group other than the one they are stored in (an added group, or one they joined or left on this page).
   */
  private get shareOptions(): { id: string; name: string }[] {
    if (!this.external) return [];
    const { draft } = this;
    return Object.entries(draft.stored.sources)
      .filter(([id, item]) => (item["kind"] === "grid" || item["kind"] === "generator") && !draft.removed.has(id))
      .filter(([id]) => sameList(groupsOf(draft, id, false), groupsOf(draft, id, true)))
      .map(([id, item]) => ({ id, name: named(item["name"]) ? item["name"] : id }));
  }

  private get stale(): boolean {
    return this.applied !== null && !sameList(this.applied, this.sensors);
  }

  private get external(): boolean {
    return this.kind === "grid" || this.kind === "generator";
  }

  private get needsOutput(): boolean {
    return this.kind === "generator" && (this.canStart || (this.answer?.asks.includes("output_entity") ?? false));
  }

  private reset(kind: SourceKind): void {
    this.seq++;
    this.kind = kind;
    this.name = "";
    this.sensors = [];
    this.signs = {};
    this.breaker = null;
    this.sharedWith = undefined;
    this.canStart = false;
    this.outputEntity = "";
    this.mayStart = false;
    this.inputEntity = "";
    this.positionMap = undefined;
    this.stateMap = {};
    this.answer = null;
    this.errors = [];
    this.errorSensor = null;
    this.failed = false;
    this.busy = false;
    this.applied = null;
    this.conflict = null;
    this.capacity = null;
    this.groupId = undefined;
  }

  private async choose(kind: SourceKind): Promise<void> {
    if (kind === this.kind) return;
    this.reset(kind);
    const mine = this.seq;
    this.busy = true;
    try {
      const result = await suggestSource(this.hass, this.entryId, kind);
      if (mine !== this.seq) return;
      if (isInferErrors(result)) {
        this.busy = false;
        this.errors = Object.values(result.errors);
        this.errorSensor = result.sensor;
        return;
      }
      this.name = result.name;
      this.sensors = result.entity_ids;
      this.signs = result.signs;
      this.capacity = result.capacity_kwh;
      const known = this.shareOptions.map((o) => o.id);
      const prefill = result.entity_ids
        .map((id) => result.shared_with[id])
        .find((id) => id !== undefined && known.includes(id));
      if (prefill !== undefined) {
        this.sharedWith = prefill;
        this.groupId ??= newId();
      }
      if (result.entity_ids.length === 0) {
        this.busy = false;
        return;
      }
      await this.run();
    } catch {
      if (mine !== this.seq) return;
      this.busy = false;
      this.failed = true;
      this.answer = null;
    }
  }

  private request(): InferSourceRequest {
    const request: InferSourceRequest = {
      kind: this.kind as SourceKind,
      name: this.name,
      entity_ids: this.sensors,
      source_id: this.sourceId,
      signs: this.signs,
    };
    if (this.groupId !== undefined) request.group_id = this.groupId;
    if (this.capacity !== null) request.capacity_kwh = this.capacity;
    if (this.external && this.breaker !== null) request.breaker_a = this.breaker;
    if (this.sharedWith !== undefined) request.shared_with = this.sharedWith;
    if (this.kind === "generator") {
      request.can_start = this.canStart;
      request.household_may_start = this.mayStart;
      if (this.outputEntity !== "") request.output_entity = this.outputEntity;
    }
    if (this.inputEntity !== "") request.input_entity = this.inputEntity;
    if (this.positionMap !== undefined) request.position_map = this.positionMap;
    if (Object.keys(this.stateMap).length > 0) request.state_map = this.stateMap;
    return request;
  }

  /** Ask the server with every answer so far; an answer to an earlier request is dropped. */
  private async run(): Promise<void> {
    const mine = ++this.seq;
    const sensors = this.sensors;
    this.busy = true;
    this.failed = false;
    this.conflict = null;
    this.asked = this.name;
    try {
      const result = await inferSource(this.hass, this.entryId, this.request());
      if (mine !== this.seq) return;
      this.busy = false;
      if (isInferErrors(result)) {
        this.errors = Object.values(result.errors);
        this.errorSensor = result.sensor;
        this.answer = null;
        return;
      }
      this.errors = [];
      this.errorSensor = null;
      this.applied = sensors;
      this.answer = result;
      const candidate = result.shared_candidate;
      if (candidate !== null && this.sharedWith === undefined) {
        if (this.shareOptions.some((option) => option.id === candidate.id)) {
          this.sharedWith = candidate.id;
          this.groupId ??= newId();
        } else {
          this.sharedWith = NO_SHARING;
        }
        await this.run();
      }
    } catch {
      if (mine !== this.seq) return;
      this.busy = false;
      this.failed = true;
      this.answer = null;
    }
  }

  /** An answer changed: the page asks again, and nothing the earlier request returns may land. */
  private change(update: () => void): void {
    update();
    void this.run();
  }

  private onPickSensors(e: CustomEvent<{ value: unknown }>): void {
    e.stopPropagation();
    this.seq++;
    this.busy = false;
    const value = e.detail.value;
    this.sensors = Array.isArray(value) ? value.map(String) : [];
    this.answer = null;
    this.errors = [];
    this.errorSensor = null;
    this.failed = false;
    this.stateMap = {};
  }

  private onReverse(e: CustomEvent<ReverseDetail>): void {
    e.stopPropagation();
    const { entity_id: id, sign } = e.detail;
    this.change(() => (this.signs = { ...this.signs, [id]: sign }));
  }

  private onField(e: CustomEvent<{ value: unknown }>, set: (value: unknown) => void): void {
    e.stopPropagation();
    set(e.detail.value);
  }

  private onName = (e: CustomEvent<{ value: unknown }>): void =>
    this.onField(e, (value) => (this.name = typeof value === "string" ? value : ""));

  private onBreaker = (e: CustomEvent<{ value: unknown }>): void =>
    this.onField(e, (value) => this.change(() => (this.breaker = typeof value === "number" ? value : null)));

  private onShared(e: Event): void {
    const value = (e.target as HTMLSelectElement).value;
    this.change(() => {
      this.sharedWith = value;
      if (value !== NO_SHARING) this.groupId ??= newId();
    });
  }

  private onNameBlur = (): void => {
    const settled = this.answer !== null || this.errors.length > 0;
    if (this.name === this.asked || !settled || this.stale || this.sensors.length === 0) return;
    void this.run();
  };

  private onOutput(e: CustomEvent<{ value: unknown }>): void {
    this.onField(e, (value) =>
      this.change(() => {
        this.outputEntity = typeof value === "string" ? value : "";
        this.canStart = true;
      })
    );
  }

  private onCanStart = (e: CustomEvent<{ value: unknown }>): void =>
    this.onField(e, (value) => this.change(() => (this.canStart = value === true)));

  private onMayStart = (e: CustomEvent<{ value: unknown }>): void =>
    this.onField(e, (value) => this.change(() => (this.mayStart = value === true)));

  private onInput(e: CustomEvent<{ value: unknown }>): void {
    this.onField(e, (value) => this.change(() => (this.inputEntity = typeof value === "string" ? value : "")));
  }

  private onPosition(e: CustomEvent<PieceUpdateDetail>): void {
    e.stopPropagation();
    this.change(() => (this.positionMap = (e.detail.value as Record<string, string> | null) ?? {}));
  }

  private onStateMap(e: CustomEvent<PieceUpdateDetail>): void {
    e.stopPropagation();
    this.change(() => (this.stateMap = (e.detail.value as Record<string, string> | null) ?? {}));
  }

  private get ready(): boolean {
    const answer = this.answer;
    return (
      answer !== null &&
      !this.busy &&
      !this.stale &&
      !this.failed &&
      this.asked === this.name &&
      this.errors.length === 0 &&
      answer.asks.length === 0 &&
      this.name.trim() !== ""
    );
  }

  private stage(): void {
    const answer = this.answer;
    if (!this.ready || answer === null) return;
    const conflict = stagingConflict(this.draft, answer);
    if (conflict !== undefined) {
      this.conflict = conflict;
      return;
    }
    fire<SourceStagedDetail>(this, "ls-source-staged", { id: this.sourceId, answer });
  }

  /** The name of the item a refused staging names: its working name, else its stored name, else its id. */
  private nameOfItem(id: string): string {
    const kind = kindOf(this.draft, id);
    if (kind === undefined) return id;
    const working = this.draft.working[kind][id]?.["name"];
    const stored = this.draft.stored[kind][id]?.["name"];
    return named(working) ? working : named(stored) ? stored : id;
  }

  private noteText(key: string): string | undefined {
    const full = `admin.settings.note.${key}`;
    const text = this.t(full);
    return text === full ? undefined : text;
  }

  private renderKinds() {
    const { t } = this;
    const kinds = this.kinds;
    const tabbable =
      this.focused !== null && kinds[this.focused] !== undefined
        ? kinds[this.focused]
        : this.kind !== null && kinds.includes(this.kind)
          ? this.kind
          : kinds[0];
    return html`<ls-card data-card="kind" .heading=${t("admin.settings.source_kind")} .level=${3}>
      <div class="ls-tiles" role="radiogroup" aria-label=${t("admin.settings.source_kind")}>
        ${kinds.map(
          (kind, at) =>
            html`<button
              type="button"
              class="ls-tile"
              role="radio"
              data-kind=${kind}
              aria-checked=${this.kind === kind ? "true" : "false"}
              tabindex=${kind === tabbable ? "0" : "-1"}
              @click=${() => {
                this.focused = null;
                void this.choose(kind);
              }}
              @keydown=${(e: KeyboardEvent) => this.onTileKey(e, at)}
            >
              ${renderIcon(kindIcon(kind))}
              <span>${t(`admin.field.choice.source_kind.${kind}`)}</span>
            </button>`
        )}
      </div>
    </ls-card>`;
  }

  private renderShare() {
    const options = this.shareOptions;
    if (options.length === 0) return nothing;
    const value = this.sharedWith ?? NO_SHARING;
    return html`<label class="ls-field">
      <span class="ls-field-label">${this.t("admin.settings.shares_input_with")}</span>
      <select data-field="shared_with" @change=${this.onShared}>
        <option value=${NO_SHARING} ?selected=${value === NO_SHARING}>${this.t("admin.settings.shares_none")}</option>
        ${options.map(
          (option) => html`<option value=${option.id} ?selected=${value === option.id}>${option.name}</option>`
        )}
      </select>
    </label>`;
  }

  /** An ask the panel has no control for would leave the admin with a disabled button and no reason. */
  private stuck(answer: InferSourceAnswer): boolean {
    const sharing = this.sharedWith !== undefined && this.sharedWith !== NO_SHARING;
    return answer.asks.some(
      (ask) =>
        (ask === "position_map" && answer.position === null) ||
        (ask === "state_map" && answer.unmatched_states.length === 0) ||
        (ask === "input_entity" && !sharing) ||
        (ask === "output_entity" && this.kind !== "generator") ||
        (ask === "shared_with" && answer.shared_candidate === null)
    );
  }

  /** The questions about the shared input: its sensor and the map of which source is connected in each state. */
  private renderShareQuestions(answer: InferSourceAnswer) {
    const { t, lang, hass } = this;
    const position = answer.position;
    const sharing = this.sharedWith !== undefined && this.sharedWith !== NO_SHARING;
    return html`${
      sharing && (answer.asks.includes("input_entity") || this.inputEntity !== "")
        ? html`<ls-admin-entity-picker
            .hass=${hass}
            .filter=${{ domains: INPUT_DOMAINS }}
            .usedBy=${{}}
            .value=${this.inputEntity === "" ? null : this.inputEntity}
            .label=${t("admin.settings.input_sensor")}
            .error=${""}
            .t=${t}
            .lang=${lang}
            @ls-field-change=${this.onInput}
          ></ls-admin-entity-picker>`
        : nothing
    }
    ${
      position === null
        ? nothing
        : html`<ls-admin-state-map
              key="position_map"
              .label=${t("admin.settings.position_map")}
              .states=${position.states}
              .value=${this.positionMap ?? position.map}
              .choices=${position.members.map((member) => ({ value: member.id, label: member.name }))}
              .t=${t}
              .lang=${lang}
              @ls-piece-update=${this.onPosition}
            ></ls-admin-state-map>
            ${
              answer.asks.includes("position_map")
                ? html`<div class="ls-actions">
                    <button
                      type="button"
                      data-action="use-map"
                      @click=${() => this.change(() => (this.positionMap = { ...position.map }))}
                    >
                      ${t("admin.settings.use_map")}
                    </button>
                  </div>`
                : nothing
            }`
    }`;
  }

  /** The question about the meaning of a status sensor's states, in the card of the sensors. */
  private renderStateQuestion(answer: InferSourceAnswer) {
    const { t, lang } = this;
    if (answer.unmatched_states.length === 0) return nothing;
    return html`<ls-admin-state-map
      key="state_map"
      .label=${t("admin.field.source.evidence:status.state_map")}
      .states=${answer.unmatched_states}
      .value=${this.stateMap}
      .choices=${this.ctx.status_values.map((value) => ({
        value,
        label: t(`admin.field.choice.status_value.${value}`),
      }))}
      .t=${t}
      .lang=${lang}
      @ls-piece-update=${this.onStateMap}
    ></ls-admin-state-map>`;
  }

  private renderGenerator() {
    const { t, lang, hass } = this;
    return html`<ls-card data-card="generator" .heading=${t("admin.settings.topic.source.generator")} .level=${3}>
      <div class="ls-body">
        <ls-admin-field
          data-field="can_start"
          control="toggle"
          .label=${t("admin.settings.gate.generator")}
          .help=${t("admin.settings.generator_later")}
          .value=${this.canStart}
          .t=${t}
          .lang=${lang}
          @ls-field-change=${this.onCanStart}
        ></ls-admin-field>
        ${
          this.needsOutput
            ? html`<ls-admin-entity-picker
                  .hass=${hass}
                  .filter=${{ domains: OUTPUT_DOMAINS }}
                  .usedBy=${{}}
                  .value=${this.outputEntity === "" ? null : this.outputEntity}
                  .label=${t("admin.field.source.generator.output_entity")}
                  .error=${""}
                  .t=${t}
                  .lang=${lang}
                  @ls-field-change=${(e: CustomEvent<{ value: unknown }>) => this.onOutput(e)}
                ></ls-admin-entity-picker>
                <ls-admin-field
                  data-field="may_start"
                  control="toggle"
                  .label=${t("admin.field.source.generator.household_may_start")}
                  .value=${this.mayStart}
                  .t=${t}
                  .lang=${lang}
                  @ls-field-change=${this.onMayStart}
                ></ls-admin-field>`
            : nothing
        }
      </div>
    </ls-card>`;
  }

  private roleWord(slug: string): string {
    const generator = this.kind === "generator" && (slug === "line_live" || slug === "line_voltage");
    const key = `admin.settings.role_short.${slug}${generator ? "_generator" : ""}`;
    const text = this.t(key);
    return text === key ? slug : text;
  }

  private renderSensors(answer: InferSourceAnswer | null, stale: boolean) {
    const { t, lang, hass } = this;
    const kind = this.kind as SourceKind;
    const worked = answer === null || stale ? [] : answer.roles.filter((r) => this.sensors.includes(r.entity_id));
    const roleText = Object.fromEntries(worked.map((r) => [r.entity_id, this.roleWord(r.role)]));
    const valueText = Object.fromEntries(worked.filter((r) => r.text !== "").map((r) => [r.entity_id, r.text]));
    const reversible = worked.filter((r) => r.role === "flow" || r.role === "battery_power");
    return html`<ls-card data-card="sensors" .heading=${t("admin.settings.topic.source.sensors")} .level=${3}>
      <div class="ls-body">
        <ls-admin-field
          data-field="name"
          control="text"
          .label=${t("admin.field.source.name")}
          .value=${this.name}
          .t=${t}
          .lang=${lang}
          @ls-field-change=${this.onName}
          @ls-field-blur=${this.onNameBlur}
        ></ls-admin-field>
        <ls-admin-entity-picker
          .hass=${hass}
          .filter=${kind === "solar" ? { domains: ["sensor"] } : filterOf(sensorsSpec)}
          multiple
          .usedBy=${this.usedBy}
          .value=${this.sensors}
          .valueText=${valueText}
          .roleText=${roleText}
          .addLabel=${t("admin.picker.add_sensor")}
          .label=${t("admin.field.source.sensors")}
          .help=${t("admin.settings.sensors_help")}
          .error=${""}
          .t=${t}
          .lang=${lang}
          @ls-field-change=${this.onPickSensors}
        ></ls-admin-entity-picker>
        ${
          (answer === null || stale) && this.sensors.length > 0 && !this.busy
            ? html`<div class="ls-stale">
                ${stale ? html`<span role="note">${t("admin.settings.roles_stale")}</span>` : nothing}
                <button type="button" data-action="work-out" @click=${() => void this.run()}>
                  ${t("admin.settings.work_out_roles")}
                </button>
              </div>`
            : nothing
        }
        ${
          reversible.length === 0
            ? nothing
            : html`<ls-admin-roles
                .roles=${reversible}
                .reversible=${reversible.map((r) => r.entity_id)}
                .hass=${hass}
                .t=${t}
                .lang=${lang}
                @ls-reverse=${this.onReverse}
              ></ls-admin-roles>`
        }
        ${answer === null || stale ? nothing : this.renderStateQuestion(answer)}
      </div>
    </ls-card>`;
  }

  private renderLimit(answer: InferSourceAnswer | null, stale: boolean) {
    const { t, lang } = this;
    return html`<ls-card data-card="limit" .heading=${t("admin.settings.topic.source.limit")} .level=${3}>
      <div class="ls-body">
        <ls-admin-field
          data-field="breaker"
          control="number"
          step="any"
          unit="A"
          placeholder="—"
          .label=${t("admin.settings.breaker_size")}
          .help=${t("admin.settings.breaker_help")}
          .value=${this.breaker}
          .t=${t}
          .lang=${lang}
          @ls-field-change=${this.onBreaker}
        ></ls-admin-field>
        ${this.renderShare()} ${answer === null || stale ? nothing : this.renderShareQuestions(answer)}
      </div>
    </ls-card>`;
  }

  protected override render() {
    if (this.ctx === undefined || this.draft === undefined) return nothing;
    const { t } = this;
    const answer = this.answer;
    const kind = this.kind;
    const stale = this.stale;
    const notes = [...(answer?.notes ?? []), ...(answer?.warnings ?? [])]
      .map((key) => this.noteText(key))
      .filter((text): text is string => text !== undefined);
    const missingName = kind !== null && !this.busy && this.name.trim() === "";
    return html`${this.renderKinds()}
      ${
        kind === null
          ? nothing
          : html`<div class="ls-cards">
              ${this.renderSensors(answer, stale)} ${this.external ? this.renderLimit(answer, stale) : nothing}
              ${kind === "generator" ? this.renderGenerator() : nothing}
            </div>`
      }
      <div class="ls-status">
        ${this.busy ? html`<div class="ls-block" role="status">${t("admin.settings.working")}</div>` : nothing}
        ${this.errors.map(
          (code) =>
            html`<div class="ls-error" role="alert">
              ${errorText(t, code)}${this.errorSensor === null ? nothing : html` <bdi>${this.errorSensor}</bdi>`}
            </div>`
        )}
        ${
          this.conflict === null
            ? nothing
            : html`<div class="ls-error" role="alert">
                ${t("admin.error.other_source_edited", { name: isolate(this.nameOfItem(this.conflict)) })}
              </div>`
        }
        ${
          this.failed || (answer !== null && !stale && this.stuck(answer))
            ? html`<div class="ls-error" role="alert">${errorText(t, "infer_failed")}</div>`
            : nothing
        }
        ${
          notes.length === 0
            ? nothing
            : html`<div class="ls-notes">${notes.map((text) => html`<p role="note">${text}</p>`)}</div>`
        }
      </div>
      <div class="ls-actions">
        <ls-button
          variant="filled"
          data-action="add-to-changes"
          .label=${t("admin.settings.add_to_changes")}
          ?disabled=${!this.ready}
          @click=${() => this.stage()}
        ></ls-button>
        <ls-button
          variant="text"
          data-action="cancel"
          .label=${t("admin.action.cancel")}
          @click=${() => fire(this, "ls-cancel", undefined)}
        ></ls-button>
      </div>
      ${missingName ? html`<p class="ls-reason" data-reason role="note">${errorText(t, "name_required")}</p>` : nothing}`;
  }
}
define("ls-admin-source-add", LsAdminSourceAdd);
