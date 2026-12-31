import { LitElement, css, html, nothing, type PropertyValues } from "lit";
import { define, fire } from "../../components/events";
import { adminStyles } from "../admin-styles";
import { isolate } from "./isolate";
import "../controls/ls-admin-entity-picker";
import "../controls/ls-admin-live-value";
import { inferGroup, type Item } from "../ws";
import { errorText } from "./errors";
import type { EditorEnv } from "./fields/types";
import { externalMembers, memberIds, nameOf } from "./group-members";
import "./ls-admin-state-map";
import type { PieceUpdateDetail } from "./ls-admin-tier-preset";

const POSITION_DOMAINS = ["sensor", "select", "binary_sensor"];

const isRecord = (value: unknown): value is Item =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/**
 * The sensor that says which member of an input group is connected, and the map from each state it reports to a
 * member. Picking a sensor asks the server for its states and the map it can work out (none when two members are of
 * the same kind) and stages the whole `position`; a partial map stages as it is. Clearing the picker drops
 * `position`. A late or failed answer stages nothing. The element infers nothing itself.
 */
export class LsAdminGroupPosition extends LitElement {
  static override properties = {
    env: { attribute: false },
    states: { state: true },
    busy: { state: true },
    failed: { state: true },
  };
  static override styles = [
    ...adminStyles,
    css`
      :host {
        display: block;
      }
      ls-admin-state-map {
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
  declare states: { entity: string; list: string[] } | null;
  declare busy: boolean;
  declare failed: boolean;
  private seq = 0;
  private lastReset: unknown;
  private asked: string | null = null;

  constructor() {
    super();
    this.states = null;
    this.busy = false;
    this.failed = false;
  }

  protected override willUpdate(changed: PropertyValues): void {
    if (!changed.has("env") || this.env === undefined) return;
    if (this.lastReset !== this.env.resetKey) {
      this.lastReset = this.env.resetKey;
      this.seq++;
      this.asked = null;
      this.states = null;
      this.busy = false;
      this.failed = false;
    }
  }

  protected override updated(changed: PropertyValues): void {
    if (!changed.has("env") || this.env === undefined) return;
    const entity = this.position === null ? null : String(this.position["entity_id"]);
    if (entity === null || entity === this.asked || this.states?.entity === entity) return;
    void this.learn(entity);
  }

  /** Asks once for the states of a stored position sensor so its map can be edited; nothing is staged. */
  private async learn(entity: string): Promise<void> {
    const { env } = this;
    if (env.entryId === undefined) return;
    this.asked = entity;
    const mine = ++this.seq;
    try {
      const answer = await inferGroup(env.hass, env.entryId, {
        members: externalMembers(env.draft, env.item),
        position_entity: entity,
      });
      if (mine !== this.seq || answer.position === null) return;
      this.states = { entity, list: answer.position.states };
    } catch {
      return;
    }
  }

  private get position(): Item | null {
    const stored = this.env.item["position"];
    return isRecord(stored) && typeof stored["entity_id"] === "string" && stored["entity_id"] !== "" ? stored : null;
  }

  private stage(value: unknown): void {
    fire<PieceUpdateDetail>(this, "ls-piece-update", { key: "position", value });
  }

  private async onPick(event: CustomEvent<{ value: unknown }>): Promise<void> {
    event.stopPropagation();
    const mine = ++this.seq;
    this.busy = false;
    this.failed = false;
    const value = event.detail.value;
    if (typeof value !== "string" || value === "") {
      this.states = null;
      return this.stage(null);
    }
    const { env } = this;
    if (env.entryId === undefined) return;
    this.busy = true;
    try {
      const answer = await inferGroup(env.hass, env.entryId, {
        members: externalMembers(env.draft, env.item),
        position_entity: value,
      });
      if (mine !== this.seq) return;
      this.busy = false;
      if (answer.position === null) {
        this.failed = true;
        return;
      }
      const { entity_id, states, map } = answer.position;
      this.states = { entity: entity_id, list: states };
      this.stage({
        entity_id,
        role: "position",
        ...(Object.keys(map).length === 0 ? {} : { state_map: map }),
      });
    } catch {
      if (mine !== this.seq) return;
      this.busy = false;
      this.failed = true;
    }
  }

  private onMap(event: CustomEvent<{ value: unknown }>): void {
    event.stopPropagation();
    const position = this.position;
    if (position === null) return;
    const { state_map: _old, ...rest } = position;
    const map = event.detail.value;
    this.stage(isRecord(map) ? { ...rest, state_map: map } : rest);
  }

  protected override render() {
    const { env } = this;
    if (env === undefined) return nothing;
    const position = this.position;
    const entity = position === null ? null : String(position["entity_id"]);
    const known = this.states !== null && this.states.entity === entity ? this.states.list : [];
    const map = isRecord(position?.["state_map"]) ? (position["state_map"] as Record<string, string>) : null;
    const choices = memberIds(env.item).map((id) => ({
      value: id,
      label: isolate(nameOf(id, env.draft.working.sources[id])),
    }));
    return html`<ls-admin-entity-picker
        .hass=${env.hass}
        .filter=${{ domains: POSITION_DOMAINS }}
        .usedBy=${env.usedBy ?? {}}
        .value=${entity}
        .label=${env.t("admin.settings.position_sensor")}
        .error=${""}
        .t=${env.t}
        .lang=${env.lang}
        @ls-field-change=${this.onPick}
      ></ls-admin-entity-picker>
      <ls-admin-live-value
        .hass=${env.hass}
        .entities=${entity === null ? [] : [{ entity_id: entity }]}
        .t=${env.t}
      ></ls-admin-live-value>
      ${this.busy ? html`<div class="ls-status" role="status">${env.t("admin.settings.working")}</div>` : nothing}
      ${this.failed ? html`<div class="ls-error" role="alert">${errorText(env.t, "infer_failed")}</div>` : nothing}
      ${
        position === null
          ? nothing
          : html`<ls-admin-state-map
              key="state_map"
              .label=${env.t("admin.settings.position_map")}
              .states=${known}
              .value=${map}
              .choices=${choices}
              .t=${env.t}
              .lang=${env.lang}
              @ls-piece-update=${this.onMap}
            ></ls-admin-state-map>`
      }`;
  }
}
define("ls-admin-group-position", LsAdminGroupPosition);
