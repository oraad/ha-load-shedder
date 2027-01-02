import { LitElement, css, html, nothing, type PropertyValues } from "lit";
import { define, fire } from "../../components/events";
import type { Translate } from "../../i18n";
import type { HassEntity, HomeAssistant } from "../../types/hass";
import { adminStyles } from "../admin-styles";
import { liveValues, type LiveValue } from "../ws";

export interface LiveValuesDetail {
  values: Record<string, LiveValue>;
  failed: Record<string, boolean>;
}

export interface LiveEntity {
  entity_id: string;
  sign?: 1 | -1;
}

const BATCH = 50;
const MIN_GAP_MS = 1000;

/**
 * One line per entity with the reading the backend would use (`live_values`). With `silent` it draws nothing and
 * reports the readings as `ls-live-values {values, failed}` for a host that shows them in its own words.
 */
export class LsAdminLiveValue extends LitElement {
  static override properties = {
    hass: { attribute: false },
    entities: { attribute: false },
    t: { attribute: false },
    silent: { type: Boolean },
    values: { state: true },
    failed: { state: true },
  };
  static override styles = [
    ...adminStyles,
    css`
      li {
        padding-block: 4px;
        overflow-wrap: anywhere;
      }
    `,
  ];

  declare hass: HomeAssistant;
  declare entities: LiveEntity[];
  declare t: Translate;
  declare silent: boolean;
  declare values: Record<string, LiveValue>;
  declare failed: Record<string, boolean>;
  private seen: Record<string, HassEntity | undefined> = {};
  private lastCall: Record<string, number> = {};
  private seq: Record<string, number> = {};
  private waiting = new Set<string>();
  private timer: ReturnType<typeof setTimeout> | undefined;

  constructor() {
    super();
    this.entities = [];
    this.t = (key) => key;
    this.silent = false;
    this.values = {};
    this.failed = {};
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    clearTimeout(this.timer);
    this.timer = undefined;
  }

  protected override willUpdate(changed: PropertyValues): void {
    if (changed.has("entities")) {
      const before = new Map(
        ((changed.get("entities") as LiveEntity[] | undefined) ?? []).map((e) => [e.entity_id, e.sign ?? 1])
      );
      const now = new Map(this.entities.map((e) => [e.entity_id, e.sign ?? 1]));
      const kept = (id: string): boolean => before.has(id) && before.get(id) === now.get(id);
      // Keep the readings of ids whose id and sign did not change; everything else is asked for again.
      this.values = Object.fromEntries(Object.entries(this.values).filter(([id]) => kept(id)));
      this.failed = Object.fromEntries(Object.entries(this.failed).filter(([id]) => kept(id)));
      for (const id of [...this.waiting]) if (!now.has(id)) this.waiting.delete(id);
      for (const id of Object.keys(this.seq)) if (!kept(id)) this.seq[id] = (this.seq[id] ?? 0) + 1;
      for (const id of now.keys()) if (!kept(id)) this.waiting.add(id);
    }
    if (changed.has("hass") && this.hass !== undefined) {
      for (const { entity_id: id } of this.entities) if (this.hass.states[id] !== this.seen[id]) this.waiting.add(id);
    }
    if (changed.has("entities") || changed.has("hass")) this.flushWaiting();
  }

  /** Ask for every waiting id that has not been asked within the last second; schedule the rest. */
  private flushWaiting(): void {
    const now = Date.now();
    const due: string[] = [];
    let nextIn = Infinity;
    for (const id of this.waiting) {
      const wait = (this.lastCall[id] ?? -Infinity) + MIN_GAP_MS - now;
      if (wait <= 0) due.push(id);
      else nextIn = Math.min(nextIn, wait);
    }
    for (const id of due) this.waiting.delete(id);
    if (due.length > 0) this.request(due);
    clearTimeout(this.timer);
    this.timer = undefined;
    if (this.waiting.size > 0) {
      this.timer = setTimeout(() => {
        this.timer = undefined;
        this.flushWaiting();
      }, nextIn);
    }
  }

  private request(wanted: string[]): void {
    if (this.hass === undefined) return;
    const now = Date.now();
    const ids = [...new Set(wanted)];
    const signs = new Map(this.entities.map((e) => [e.entity_id, e.sign]));
    for (let i = 0; i < ids.length; i += BATCH) {
      const batch = ids.slice(i, i + BATCH);
      const mine = new Map<string, number>();
      for (const id of batch) {
        this.lastCall[id] = now;
        this.seen[id] = this.hass.states[id];
        this.seq[id] = (this.seq[id] ?? 0) + 1;
        mine.set(id, this.seq[id]);
      }
      const payload = batch.map((id) => {
        const sign = signs.get(id);
        return sign === undefined ? { entity_id: id } : { entity_id: id, sign };
      });
      const current = (id: string): boolean => this.seq[id] === mine.get(id);
      liveValues(this.hass, payload).then(
        (result) => {
          const values = { ...this.values };
          const failed = { ...this.failed };
          const answered = new Map(result.map((v) => [v.entity_id, v]));
          for (const id of batch) {
            if (!current(id)) continue;
            const v = answered.get(id);
            if (v === undefined) {
              failed[id] = true;
            } else {
              values[id] = v;
              delete failed[id];
            }
          }
          this.values = values;
          this.failed = failed;
        },
        () => {
          const failed = { ...this.failed };
          for (const id of batch) if (current(id)) failed[id] = true;
          this.failed = failed;
        }
      );
    }
  }

  protected override updated(changed: PropertyValues): void {
    if (this.silent && (changed.has("values") || changed.has("failed"))) {
      fire<LiveValuesDetail>(this, "ls-live-values", { values: this.values, failed: this.failed });
    }
  }

  protected override render() {
    if (this.silent || this.entities.length === 0) return nothing;
    return html`<ul>
      ${this.entities.map((e) => {
        const id = e.entity_id;
        const text = this.failed[id]
          ? html`<span>⚠ ${this.t("admin.live.unavailable")}</span>`
          : html`<span dir="ltr">${this.values[id]?.text ?? "…"}</span>`;
        return html`<li><bdi>${id}</bdi> · ${text}</li>`;
      })}
    </ul>`;
  }
}
define("ls-admin-live-value", LsAdminLiveValue);
