import { LitElement, css, html, nothing } from "lit";
import "../../components/ls-card";
import { define } from "../../components/events";
import type { Lang, Translate } from "../../i18n";
import { renderIcon } from "../../lib/ha-elements";
import { sharedStyles } from "../../lib/styles";
import type { AdminOverview } from "../ws";
import { activeSource, batteryLine, candidateNames, numberText, powerText, supplyName } from "./power";

interface DetailRow {
  label: string;
  value: string;
}

/** "Details": how Load Shedder decided, closed until asked for. */
export class LsAdminDetailsCard extends LitElement {
  static override properties = {
    overview: { attribute: false },
    t: { attribute: false },
    lang: { type: String },
    _open: { state: true },
  };
  static override styles = [
    sharedStyles,
    css`
      :host {
        display: block;
        min-inline-size: 0;
      }
      button.toggle {
        display: flex;
        align-items: center;
        gap: var(--ls-space-2);
        box-sizing: border-box;
        inline-size: 100%;
        min-block-size: 48px;
        padding: 0;
        border: 0;
        background: transparent;
        color: inherit;
        font: inherit;
        text-align: start;
        cursor: pointer;
        border-radius: var(--ls-radius);
      }
      button.toggle:focus-visible {
        outline: 2px solid var(--ls-accent);
        outline-offset: 2px;
      }
      .title {
        flex: 1 1 auto;
        font-size: var(--ls-font-heading);
        font-weight: 600;
      }
      .sec {
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small);
      }
      .row {
        display: flex;
        flex-wrap: wrap;
        align-items: baseline;
        gap: var(--ls-space-1) var(--ls-space-3);
        padding-block: var(--ls-space-2);
        border-block-start: 1px solid var(--ls-divider);
      }
      .row .label {
        flex: 1 1 12ch;
      }
      .row .value {
        flex: 2 1 16ch;
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small);
        overflow-wrap: anywhere;
        text-align: end;
      }
    `,
  ];

  declare overview: AdminOverview | undefined;
  declare t: Translate;
  declare lang: Lang;
  declare _open: boolean;

  constructor() {
    super();
    this.t = (key) => key;
    this.lang = "en";
    this._open = false;
  }

  private rows(o: AdminOverview): DetailRow[] {
    const { t, lang } = this;
    const rows: DetailRow[] = [];
    const supply = supplyName(o);
    rows.push({
      label: t("supply.title"),
      value:
        o.supply.evidence === ""
          ? supply === ""
            ? t("admin.power.unknown")
            : supply
          : t("admin.details.supply_value", {
              source: supply === "" ? t("admin.power.unknown") : supply,
              evidence: o.supply.evidence,
            }),
    });
    rows.push({
      label: t("admin.details.also_possible"),
      value: o.supply.candidates.length === 0 ? t("admin.details.none") : candidateNames(o, t),
    });
    const room = this.room(o);
    if (room !== undefined) rows.push(room);
    for (const [flag, key] of [
      ["over_target", "admin.source.over_target"],
      ["over_cap", "admin.source.over_cap"],
    ] as const) {
      const names = o.sources.filter((source) => source.headroom?.[flag] === true).map((source) => source.name);
      if (names.length === 0) continue;
      const cap = flag === "over_cap" ? o.active_headroom?.cap_w : null;
      const value = names.join(", ");
      rows.push({
        label: t(key),
        value: cap == null ? value : `${value} · ${t("admin.details.limit", { value: powerText(cap, lang, t) })}`,
      });
    }
    const battery = batteryLine(o.battery, lang, t);
    if (battery !== "") rows.push({ label: t("admin.details.battery"), value: battery });
    const interval = Math.max(0, ...o.sources.map((source) => source.update_interval_s ?? 0));
    if (interval > 0) {
      rows.push({
        label: t("admin.details.readings"),
        value:
          interval < 90
            ? t("admin.details.every_s", { n: numberText(Math.max(1, Math.round(interval)), lang) })
            : t("admin.details.every_min", { n: numberText(Math.round(interval / 60), lang) }),
      });
    }
    return rows;
  }

  /** "1.2 A · 280 W left before the 10 A target" for the source whose limit binds. */
  private room(o: AdminOverview): DetailRow | undefined {
    const a = o.active_headroom;
    const source = activeSource(o);
    if (a == null || source === undefined) return undefined;
    const { t, lang } = this;
    const left: string[] = [];
    if (a.room_a !== null) left.push(t("admin.source.amps", { value: numberText(Math.abs(a.room_a), lang, 1) }));
    if (a.room_w !== null) left.push(t("admin.source.watts", { value: numberText(Math.abs(a.room_w), lang) }));
    if (left.length === 0) return undefined;
    const over = (a.room_a ?? 0) < 0 || (a.room_w ?? 0) < 0;
    const target =
      a.binding === "w"
        ? a.target_w === null
          ? ""
          : t("admin.source.watts", { value: numberText(a.target_w, lang) })
        : a.target_a === null
          ? a.target_w === null
            ? ""
            : t("admin.source.watts", { value: numberText(a.target_w, lang) })
          : t("admin.source.amps", { value: numberText(a.target_a, lang, 1) });
    const room = left.join(" · ");
    return {
      label: t("admin.details.room", { name: source.name }),
      value: over
        ? t(target === "" ? "admin.details.room_over" : "admin.details.room_over_target", { room, target })
        : target === ""
          ? t("admin.details.room_left", { room })
          : t("admin.details.room_target", { room, target }),
    };
  }

  protected override render() {
    const o = this.overview;
    if (o === undefined) return nothing;
    const t = this.t;
    return html`<ls-card>
      <button
        type="button"
        class="toggle"
        aria-expanded=${this._open ? "true" : "false"}
        aria-controls="details"
        @click=${() => {
          this._open = !this._open;
        }}
      >
        <span class="title">${t("admin.details.title")}</span>
        <span class="sec">${t("admin.details.subtitle")}</span>
        ${renderIcon(this._open ? "mdi:chevron-up" : "mdi:chevron-down")}
      </button>
      <div id="details">
        ${
          this._open
            ? this.rows(o).map(
                (row) =>
                  html`<div class="row">
                    <span class="label">${row.label}</span><span class="value">${row.value}</span>
                  </div>`
              )
            : nothing
        }
      </div>
    </ls-card>`;
  }
}
define("ls-admin-details-card", LsAdminDetailsCard);
