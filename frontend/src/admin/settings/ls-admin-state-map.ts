import { LitElement, css, html, nothing } from "lit";
import { define, fire } from "../../components/events";
import type { Lang, Translate } from "../../i18n";
import type { HomeAssistant } from "../../types/hass";
import { liveValues } from "../ws";
import { adminStyles } from "../admin-styles";
import type { FieldChoiceSpec } from "./fields/types";
import type { PieceUpdateDetail } from "./ls-admin-tier-preset";

/**
 * Maps each state a sensor reports to one of a few choices, such as an input group's position states to its members.
 * The host passes the choices with their labels already translated; the element holds no rule and sends the whole map
 * as `ls-piece-update {key, value}` (a blank choice drops the state, an empty map is `null`). States are free text,
 * so each is shown in `<bdi>` and kept verbatim as the key.
 */
export class LsAdminStateMap extends LitElement {
  static override properties = {
    key: { type: String },
    label: { type: String },
    sensorName: { type: String },
    states: { attribute: false },
    hass: { attribute: false },
    entityId: { type: String },
    fetched: { state: true },
    value: { attribute: false },
    choices: { attribute: false },
    t: { attribute: false },
    lang: { type: String },
    disabled: { type: Boolean },
  };
  static override styles = [
    ...adminStyles,
    css`
      :host {
        display: block;
      }
      fieldset {
        margin: 0;
        padding: 0;
        border: none;
        min-inline-size: 0;
      }
      legend {
        padding: 0;
        font-weight: 600;
      }
      table {
        inline-size: 100%;
        border-collapse: collapse;
      }
      caption {
        padding-block-end: 8px;
        text-align: start;
        color: var(--ls-text-secondary);
      }
      caption strong {
        color: var(--ls-text);
      }
      tr {
        border-block-start: 1px solid var(--ls-divider);
      }
      th,
      td {
        padding-block: 4px;
        padding-inline: 4px 8px;
        text-align: start;
        font-weight: 400;
        overflow-wrap: anywhere;
      }
      td {
        inline-size: 60%;
      }
      .ls-help {
        margin: 8px 0 0;
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small, 0.875rem);
      }
      .ls-state {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
        min-block-size: 48px;
      }
      .ls-state-name {
        flex: 1 1 8em;
        min-inline-size: 0;
        overflow-wrap: anywhere;
      }
      select {
        box-sizing: border-box;
        flex: 1 1 10em;
        min-block-size: 48px;
        min-inline-size: 0;
        padding-inline: 8px;
        font: inherit;
        color: var(--ls-text);
        background: var(--ls-surface);
        border: 1px solid var(--ls-divider);
        border-radius: var(--ls-radius);
      }
      select:focus-visible {
        outline: 2px solid var(--ls-accent);
        outline-offset: 2px;
      }
    `,
  ];

  declare key: string;
  declare label: string;
  /** The sensor the states belong to: when set the map is a table headed "What each state of {name} means". */
  declare sensorName: string;
  declare states: string[];
  /** With `entityId`, the element asks the server for every state the sensor can report. */
  declare hass: HomeAssistant | null;
  declare entityId: string;
  declare fetched: string[];
  private asked = "";
  declare value: Record<string, string> | null;
  declare choices: FieldChoiceSpec[];
  declare t: Translate;
  declare lang: Lang;
  declare disabled: boolean;

  constructor() {
    super();
    this.key = "";
    this.label = "";
    this.sensorName = "";
    this.states = [];
    this.hass = null;
    this.entityId = "";
    this.fetched = [];
    this.value = {};
    this.choices = [];
    this.t = (key) => key;
    this.lang = "en";
    this.disabled = false;
  }

  private get map(): Record<string, string> {
    return this.value ?? {};
  }

  /** Mapped states first, in their stored order, then the states the sensor can report that are not mapped yet. */
  private get rows(): string[] {
    const mapped = Object.keys(this.map);
    const rest = [...this.states, ...this.fetched].filter((s, i, all) => !mapped.includes(s) && all.indexOf(s) === i);
    return [...mapped, ...rest];
  }

  /** Asks again only when the sensor or the set of mapped states changed, and drops an answer for another sensor. */
  private refetch(): void {
    const { hass, entityId } = this;
    const key = hass === null || entityId === "" ? "" : `${entityId}\u0000${Object.keys(this.map).join("\u0000")}`;
    if (key === this.asked) return;
    const sensorChanged = key.split("\u0000")[0] !== this.asked.split("\u0000")[0];
    this.asked = key;
    if (sensorChanged) this.fetched = [];
    if (key === "" || hass === null) return;
    void liveValues(hass, [{ entity_id: entityId, mapped: Object.keys(this.map) }])
      .then((values) => {
        if (this.entityId !== entityId) return;
        this.fetched = values.find((v) => v.entity_id === entityId)?.states ?? [];
      })
      .catch(() => undefined);
  }

  protected override willUpdate(): void {
    this.refetch();
  }

  private onChange(state: string, choice: string): void {
    const next: Record<string, string> = {};
    for (const s of this.rows) {
      const v = s === state ? choice : this.map[s];
      if (v !== undefined && v !== "") next[s] = v;
    }
    fire<PieceUpdateDetail>(this, "ls-piece-update", {
      key: this.key,
      value: Object.keys(next).length === 0 ? null : next,
    });
  }

  protected override updated(): void {
    this.shadowRoot?.querySelectorAll("select").forEach((select) => {
      select.value = this.map[select.dataset["state"] ?? ""] ?? "";
    });
  }

  private renderSelect(state: string) {
    return html`<select
      data-state=${state}
      aria-label=${this.t("admin.settings.state_map.state", { state })}
      ?disabled=${this.disabled}
      @change=${(e: Event) => this.onChange(state, (e.target as HTMLSelectElement).value)}
    >
      <option value="">${this.t("admin.settings.state_map.unmapped")}</option>
      ${this.choices.map((c) => html`<option value=${c.value}>${c.label}</option>`)}
    </select>`;
  }

  /** The heading with the sensor's name in bold; the name sits in the translated sentence where the host put it. */
  private renderTitle() {
    const mark = "\u0001";
    const [before = "", after = ""] = this.t("admin.settings.state_map.title", { name: mark }).split(mark);
    return html`${before}<strong><bdi>${this.sensorName}</bdi></strong
      >${after}`;
  }

  private renderTable() {
    return html`<table>
        <caption>
          ${this.renderTitle()}
        </caption>
        ${this.rows.map(
          (state) =>
            html`<tr>
              <th scope="row"><bdi>${state}</bdi></th>
              <td>${this.renderSelect(state)}</td>
            </tr>`
        )}
      </table>
      <p class="ls-help">${this.t("admin.settings.state_map.help")}</p>`;
  }

  protected override render() {
    if (this.sensorName !== "") return this.renderTable();
    return html`<fieldset>
      ${this.label === "" ? nothing : html`<legend>${this.label}</legend>`}
      ${this.rows.map(
        (state) =>
          html`<div class="ls-state">
            <span class="ls-state-name"><bdi>${state}</bdi></span>
            ${this.renderSelect(state)}
          </div>`
      )}
    </fieldset>`;
  }
}
define("ls-admin-state-map", LsAdminStateMap);
