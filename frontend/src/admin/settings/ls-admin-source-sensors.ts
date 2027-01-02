import { LitElement, css, html, nothing, type PropertyValues } from "lit";
import { define, fire } from "../../components/events";
import { adminStyles } from "../admin-styles";
import "../controls/ls-admin-entity-picker";
import "../controls/ls-admin-live-value";
import type { LiveValuesDetail } from "../controls/ls-admin-live-value";
import { inferSource, isInferErrors, type InferSourceAnswer, type Item } from "../ws";
import defaults from "./defaults.json";
import { errorText } from "./errors";
import type { EditorEnv } from "./fields/types";
import { filterOf, type JsonField } from "./fields/spec";
import "./ls-admin-roles";
import type { ReverseDetail } from "./ls-admin-roles";
import "./ls-admin-state-map";
import type { PieceUpdateDetail } from "./ls-admin-tier-preset";
import { sourceSensors } from "./summaries";
import { isBlank, sameValue } from "./working-copy";

/** The top-level keys the sensors of a source decide; a re-worked list rewrites each of them whole. */
const SENSOR_KEYS = ["flow", "evidence", "voltage", "battery", "solar_entities"];
/** The roles whose direction the user may reverse. */
const REVERSIBLE_ROLES = ["flow", "battery_power"];

const sensorsSpec = (defaults.source as unknown as Record<string, JsonField>)["sensors"] ?? {};
const isRecord = (value: unknown): value is Item =>
  typeof value === "object" && value !== null && !Array.isArray(value);
/** The same sensors, in any order: the stored item lists them in its own structural order. */
const sameList = (a: string[], b: string[]): boolean => a.length === b.length && a.every((id) => b.includes(id));

/**
 * The sensors of an existing source: a picker for the list, and after the list changes a button that asks the server to
 * work out the roles again. The answer is staged as whole sections (`ls-piece-update` per changed top-level key, a
 * `null` for a key the answer no longer has); nothing is staged while the answer still asks for the meaning of states.
 * The element infers nothing itself.
 */
export class LsAdminSourceSensors extends LitElement {
  static override properties = {
    env: { attribute: false },
    help: { type: String },
    chosen: { state: true },
    answer: { state: true },
    errors: { state: true },
    errorSensor: { state: true },
    failed: { state: true },
    busy: { state: true },
    stateMap: { state: true },
    live: { state: true },
  };
  static override styles = [
    ...adminStyles,
    css`
      :host {
        display: block;
      }
      .ls-stale,
      .ls-actions,
      .ls-notes {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
        padding-block: 4px;
      }
      .ls-notes {
        flex-direction: column;
        align-items: stretch;
      }
      .ls-notes p {
        margin: 0;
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
      button:focus-visible {
        outline: 2px solid var(--ls-accent);
        outline-offset: 2px;
      }
    `,
  ];

  declare env: EditorEnv;
  declare help: string;
  declare chosen: string[] | null;
  declare answer: InferSourceAnswer | null;
  declare errors: string[];
  declare errorSensor: string | null;
  declare failed: boolean;
  declare busy: boolean;
  declare stateMap: Record<string, string>;
  declare live: LiveValuesDetail;
  private applied: string[] | null = null;
  private lastBase = "";
  private lastReset: unknown;
  private seq = 0;

  constructor() {
    super();
    this.help = "";
    this.chosen = null;
    this.answer = null;
    this.errors = [];
    this.errorSensor = null;
    this.failed = false;
    this.busy = false;
    this.stateMap = {};
    this.live = { values: {}, failed: {} };
  }

  private get base(): string[] {
    if (this.env === undefined) return [];
    return [...new Set(sourceSensors(this.env.item).map((s) => s.entity_id))];
  }

  /** Each listed sensor's reading in words, for its chip; a sensor not asked about yet has none. */
  private get valueText(): Record<string, string> {
    const text: Record<string, string> = {};
    for (const id of this.list) {
      if (this.live.failed[id]) text[id] = `⚠ ${this.env.t("admin.live.unavailable")}`;
      else {
        const reading = this.live.values[id]?.text;
        if (reading !== undefined && reading !== "") text[id] = reading;
      }
    }
    return text;
  }

  private lastEntities: { entity_id: string; sign?: 1 | -1 }[] = [];

  /**
   * The sensors to ask `live_values` about: the listed ones, with the direction the stored item gives them. The same
   * array comes back while the content is unchanged, so the silent reader is not told to start over on every render.
   */
  private get liveEntities(): { entity_id: string; sign?: 1 | -1 }[] {
    const signs = new Map(sourceSensors(this.env.item).map((s) => [s.entity_id, s.sign]));
    const next = this.list.map((entity_id) => {
      const sign = signs.get(entity_id);
      return sign === undefined ? { entity_id } : { entity_id, sign };
    });
    if (JSON.stringify(next) !== JSON.stringify(this.lastEntities)) this.lastEntities = next;
    return this.lastEntities;
  }

  private get list(): string[] {
    return this.chosen ?? this.base;
  }

  private get stale(): boolean {
    return this.chosen !== null && !sameList(this.chosen, this.applied ?? this.base);
  }

  private clear(): void {
    this.chosen = null;
    this.answer = null;
    this.errors = [];
    this.errorSensor = null;
    this.failed = false;
    this.stateMap = {};
    this.applied = null;
    this.busy = false;
    this.seq++;
  }

  protected override willUpdate(changed: PropertyValues): void {
    if (!changed.has("env") || this.env === undefined) return;
    if (this.lastReset !== this.env.resetKey) {
      this.lastReset = this.env.resetKey;
      this.lastBase = this.base.join("\n");
      this.clear();
      return;
    }
    const base = this.base.join("\n");
    if (base === this.lastBase) return;
    this.lastBase = base;
    const keep = this.applied !== null && sameList(this.applied, this.base) && this.answer !== null;
    const answer = this.answer;
    this.clear();
    if (keep) this.answer = answer;
  }

  private group(): Item | undefined {
    const { working } = this.env.draft;
    return Object.values(working.input_groups).find(
      (group) => Array.isArray(group["members"]) && group["members"].includes(this.env.id)
    );
  }

  private async run(): Promise<void> {
    const { env } = this;
    if (env.entryId === undefined) return;
    const group = this.group();
    const ids = this.list;
    const request = {
      kind: String(env.item["kind"]) as "grid" | "generator" | "battery" | "solar",
      name: typeof env.item["name"] === "string" ? env.item["name"] : "",
      entity_ids: ids,
      source_id: env.id,
      current: env.item,
      ...(group === undefined ? {} : { group }),
      ...(Object.keys(this.stateMap).length === 0 ? {} : { state_map: this.stateMap }),
    };
    const mine = ++this.seq;
    this.busy = true;
    this.failed = false;
    try {
      const result = await inferSource(env.hass, env.entryId, request);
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
      this.answer = result;
      if (result.asks.length > 0) return;
      this.applied = ids;
      this.stage(result.data);
    } catch {
      if (mine !== this.seq) return;
      this.busy = false;
      this.failed = true;
    }
  }

  private stage(data: Item): void {
    for (const key of SENSOR_KEYS) {
      const next = data[key];
      const current = this.env.item[key];
      if (next === undefined || next === null) {
        if (!isBlank(current)) fire<PieceUpdateDetail>(this, "ls-piece-update", { key, value: null });
      } else if (!sameValue(next, current)) {
        fire<PieceUpdateDetail>(this, "ls-piece-update", { key, value: next });
      }
    }
  }

  private onPick(e: CustomEvent<{ value: unknown }>): void {
    e.stopPropagation();
    this.seq++;
    this.busy = false;
    const value = e.detail.value;
    this.chosen = Array.isArray(value) ? value.map(String) : [];
    this.answer = null;
    this.errors = [];
    this.errorSensor = null;
    this.failed = false;
    this.stateMap = {};
  }

  /**
   * Set the direction of a flow or battery power sensor as the edit flow does, with no server call: -1 when reversed,
   * 1 when normal, except that a key the stored section never had stays unwritten, so a round trip sends nothing.
   */
  private onReverse(e: CustomEvent<ReverseDetail>): void {
    e.stopPropagation();
    const { entity_id: id, sign } = e.detail;
    const item = this.env.item;
    const flow = item["flow"];
    const battery = item["battery"];
    let key: "flow" | "battery";
    let field: "sign" | "power_sign";
    let identity: string[];
    if (isRecord(flow) && flow["entity_id"] === id) {
      [key, field, identity] = ["flow", "sign", ["entity_id"]];
    } else if (isRecord(battery) && battery["power_entity"] === id) {
      [key, field, identity] = ["battery", "power_sign", ["soc_entity", "voltage_entity", "power_entity"]];
    } else {
      return;
    }
    const section = item[key] as Item;
    const stored = this.env.draft.stored.sources[this.env.id]?.[key];
    const original = isRecord(stored) && identity.every((name) => stored[name] === section[name]) ? stored : section;
    const next: Item = { ...section, [field]: sign };
    if (sign === 1 && !(field in original)) delete next[field];
    if (this.answer !== null) {
      this.answer = { ...this.answer, roles: this.answer.roles.map((r) => (r.entity_id === id ? { ...r, sign } : r)) };
    }
    fire<PieceUpdateDetail>(this, "ls-piece-update", { key, value: next });
  }

  private onStateMap(e: CustomEvent<PieceUpdateDetail>): void {
    e.stopPropagation();
    this.stateMap = (e.detail.value as Record<string, string> | null) ?? {};
    void this.run();
  }

  /** The status sensor the state-map question is about: its friendly name, else its entity id. */
  private statusName(): string {
    const fromRoles = this.answer?.roles.find((r) => r.role === "status")?.entity_id;
    const evidence = this.answer?.data["evidence"] ?? this.env.item["evidence"];
    const entry = Array.isArray(evidence) ? evidence.find((e) => isRecord(e) && e["role"] === "status") : undefined;
    const stored = isRecord(entry) && typeof entry["entity_id"] === "string" ? entry["entity_id"] : undefined;
    const id = fromRoles ?? stored ?? this.list[0];
    if (id === undefined) return "";
    const name = this.env.hass.states[id]?.attributes.friendly_name;
    return typeof name === "string" && name.trim() !== "" ? name : id;
  }

  private noteText(key: string): string | undefined {
    const full = `admin.settings.note.${key}`;
    const text = this.env.t(full);
    return text === full ? undefined : text;
  }

  protected override render() {
    if (this.env === undefined) return nothing;
    const { t, lang, hass } = this.env;
    const kind = this.env.item["kind"];
    const filter = kind === "solar" ? { domains: ["sensor"] } : filterOf(sensorsSpec);
    const answer = this.answer;
    const reversible = (answer?.roles ?? []).filter((r) => REVERSIBLE_ROLES.includes(r.role)).map((r) => r.entity_id);
    const notes = [...(answer?.notes ?? []), ...(answer?.warnings ?? [])]
      .map((key) => this.noteText(key))
      .filter((text): text is string => text !== undefined);
    const asking = answer !== null && answer.asks.includes("state_map");
    return html`<ls-admin-entity-picker
        .hass=${hass}
        .filter=${filter}
        multiple
        .usedBy=${this.env.usedBy ?? {}}
        .value=${this.list}
        .valueText=${this.valueText}
        .addLabel=${t("admin.picker.add_sensor")}
        .label=${t("admin.field.source.sensors")}
        .help=${this.help}
        .error=${""}
        .t=${t}
        .lang=${lang}
        @ls-field-change=${this.onPick}
      ></ls-admin-entity-picker>
      <ls-admin-live-value
        silent
        .hass=${hass}
        .entities=${this.liveEntities}
        .t=${t}
        @ls-live-values=${(e: CustomEvent<LiveValuesDetail>) => {
          e.stopPropagation();
          this.live = e.detail;
        }}
      ></ls-admin-live-value>
      ${
        this.stale
          ? html`<div class="ls-stale">
              <span role="note">${t("admin.settings.roles_stale")}</span>
              <button type="button" data-action="work-out" ?disabled=${this.busy} @click=${() => void this.run()}>
                ${t("admin.settings.work_out_roles")}
              </button>
            </div>`
          : nothing
      }
      ${this.errors.map(
        (code) =>
          html`<div class="ls-error" role="alert">
            ${errorText(t, code)}${this.errorSensor === null ? nothing : html` <bdi>${this.errorSensor}</bdi>`}
          </div>`
      )}
      ${this.failed ? html`<div class="ls-error" role="alert">${errorText(t, "infer_failed")}</div>` : nothing}
      ${
        asking
          ? html`<ls-admin-state-map
              key="state_map"
              .label=${t("admin.field.source.evidence:status.state_map")}
              .sensorName=${this.statusName()}
              .states=${answer.unmatched_states}
              .value=${this.stateMap}
              .choices=${this.env.ctx.status_values.map((value) => ({
                value,
                label: t(`admin.field.choice.status_value.${value}`),
              }))}
              .t=${t}
              .lang=${lang}
              @ls-piece-update=${this.onStateMap}
            ></ls-admin-state-map>`
          : nothing
      }
      ${
        answer === null || reversible.length === 0
          ? nothing
          : html`<ls-admin-roles
              .roles=${answer.roles}
              .reversible=${reversible}
              .hass=${hass}
              .t=${t}
              .lang=${lang}
              @ls-reverse=${this.onReverse}
            ></ls-admin-roles>`
      }
      ${
        notes.length === 0
          ? nothing
          : html`<div class="ls-notes">${notes.map((text) => html`<p role="note">${text}</p>`)}</div>`
      }`;
  }
}
define("ls-admin-source-sensors", LsAdminSourceSensors);
