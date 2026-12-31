import { LitElement, css, html, nothing, type PropertyValues } from "lit";
import { define, fire } from "../../components/events";
import { adminStyles } from "../admin-styles";
import "../controls/ls-admin-entity-picker";
import "../controls/ls-admin-live-value";
import { inferGroup } from "../ws";
import { errorText } from "./errors";
import type { EditorEnv } from "./fields/types";
import type { PieceUpdateDetail } from "./ls-admin-tier-preset";
import { externalMembers } from "./group-members";

const INPUT_DOMAINS = ["sensor", "binary_sensor"];

/**
 * The sensor that shows an input group's shared inverter input is live. Picking one asks the server for the whole
 * `input_present` (a threshold for a numeric sensor, on-states otherwise) and stages it as one section; the fields
 * beside it then edit its parts. A late or failed answer stages nothing. The element infers nothing itself.
 */
export class LsAdminGroupInput extends LitElement {
  static override properties = {
    env: { attribute: false },
    busy: { state: true },
    failed: { state: true },
  };
  static override styles = [
    ...adminStyles,
    css`
      :host {
        display: block;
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
  declare busy: boolean;
  declare failed: boolean;
  private seq = 0;
  private lastReset: unknown;

  constructor() {
    super();
    this.busy = false;
    this.failed = false;
  }

  protected override willUpdate(changed: PropertyValues): void {
    if (!changed.has("env") || this.env === undefined) return;
    if (this.lastReset !== this.env.resetKey) {
      this.lastReset = this.env.resetKey;
      this.seq++;
      this.busy = false;
      this.failed = false;
    }
  }

  private get current(): string | null {
    const stored = this.env.item["input_present"];
    const id = typeof stored === "object" && stored !== null ? (stored as Record<string, unknown>)["entity_id"] : null;
    return typeof id === "string" && id !== "" ? id : null;
  }

  private stage(value: unknown): void {
    fire<PieceUpdateDetail>(this, "ls-piece-update", { key: "input_present", value });
  }

  private async onPick(event: CustomEvent<{ value: unknown }>): Promise<void> {
    event.stopPropagation();
    const mine = ++this.seq;
    this.busy = false;
    this.failed = false;
    const value = event.detail.value;
    if (typeof value !== "string" || value === "") return this.stage(null);
    const { env } = this;
    if (env.entryId === undefined) return;
    this.busy = true;
    try {
      const answer = await inferGroup(env.hass, env.entryId, {
        members: externalMembers(env.draft, env.item),
        input_entity: value,
      });
      if (mine !== this.seq) return;
      this.busy = false;
      if (answer.input_present === null) {
        this.failed = true;
        return;
      }
      this.stage(answer.input_present);
    } catch {
      if (mine !== this.seq) return;
      this.busy = false;
      this.failed = true;
    }
  }

  protected override render() {
    const { env } = this;
    if (env === undefined) return nothing;
    return html`<ls-admin-entity-picker
        .hass=${env.hass}
        .filter=${{ domains: INPUT_DOMAINS }}
        .usedBy=${env.usedBy ?? {}}
        .value=${this.current}
        .label=${env.t("admin.field.input_group.input_present.entity_id")}
        .error=${""}
        .t=${env.t}
        .lang=${env.lang}
        @ls-field-change=${this.onPick}
      ></ls-admin-entity-picker>
      <ls-admin-live-value
        .hass=${env.hass}
        .entities=${this.current === null ? [] : [{ entity_id: this.current }]}
        .t=${env.t}
      ></ls-admin-live-value>
      ${this.busy ? html`<div class="ls-status" role="status">${env.t("admin.settings.working")}</div>` : nothing}
      ${this.failed ? html`<div class="ls-error" role="alert">${errorText(env.t, "infer_failed")}</div>` : nothing}`;
  }
}
define("ls-admin-group-input", LsAdminGroupInput);
