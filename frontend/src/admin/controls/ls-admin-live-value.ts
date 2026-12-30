import { LitElement, css, html, nothing, type PropertyValues } from "lit";
import { define } from "../../components/events";
import type { Translate } from "../../i18n";
import type { HassEntity, HomeAssistant } from "../../types/hass";
import { adminStyles } from "../admin-styles";
import { liveValues, type LiveValue } from "../ws";

export interface LiveEntity {
  entity_id: string;
  sign?: 1 | -1;
  role?: string;
}

const BATCH = 50;
const MIN_GAP_MS = 1000;

/** One line per entity with the reading the backend would use (`live_values`). */
export class LsAdminLiveValue extends LitElement {
  static override properties = {
    hass: { attribute: false },
    entities: { attribute: false },
    t: { attribute: false },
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
  declare values: Record<string, LiveValue>;
  declare failed: Record<string, boolean>;
  private key = "";
  private seen: Record<string, HassEntity | undefined> = {};
  private lastCall: Record<string, number> = {};
  private waiting = new Set<string>();
  private timer: ReturnType<typeof setTimeout> | undefined;
  private generation = 0;

  constructor() {
    super();
    this.entities = [];
    this.t = (key) => key;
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
      const key = JSON.stringify(this.entities.map((e) => [e.entity_id, e.sign ?? 1]));
      if (key !== this.key) {
        this.key = key;
        this.generation += 1;
        this.waiting.clear();
        this.values = {};
        this.failed = {};
        this.request(this.entities.map((e) => e.entity_id));
        return;
      }
    }
    if (changed.has("hass") && this.hass !== undefined) {
      const changedIds = this.entities.map((e) => e.entity_id).filter((id) => this.hass.states[id] !== this.seen[id]);
      for (const id of changedIds) this.waiting.add(id);
      this.flushWaiting();
    }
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

  private request(ids: string[]): void {
    const now = Date.now();
    const generation = this.generation;
    const signs = new Map(this.entities.map((e) => [e.entity_id, e.sign]));
    for (let i = 0; i < ids.length; i += BATCH) {
      const batch = ids.slice(i, i + BATCH);
      for (const id of batch) {
        this.lastCall[id] = now;
        this.seen[id] = this.hass?.states[id];
      }
      const payload = batch.map((id) => {
        const sign = signs.get(id);
        return sign === undefined ? { entity_id: id } : { entity_id: id, sign };
      });
      liveValues(this.hass, payload).then(
        (result) => {
          if (generation !== this.generation) return;
          const values = { ...this.values };
          const failed = { ...this.failed };
          for (const v of result) {
            values[v.entity_id] = v;
            delete failed[v.entity_id];
          }
          this.values = values;
          this.failed = failed;
        },
        () => {
          if (generation !== this.generation) return;
          const failed = { ...this.failed };
          for (const id of batch) failed[id] = true;
          this.failed = failed;
        }
      );
    }
  }

  protected override render() {
    if (this.entities.length === 0) return nothing;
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
