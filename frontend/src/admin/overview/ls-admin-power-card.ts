import { LitElement, css, html, nothing } from "lit";
import "../../components/ls-alert";
import "../../components/ls-card";
import "../../components/ls-meter";
import { define, fire } from "../../components/events";
import type { Lang, Translate } from "../../i18n";
import { sharedStyles } from "../../lib/styles";
import type { AdminOverview } from "../ws";
import { candidateNames, limitReading, powerLine, supplyName, supplyUnknown } from "./power";

/** "Power now": the source that supplies the house, its reading, and the load against its target. */
export class LsAdminPowerCard extends LitElement {
  static override properties = {
    overview: { attribute: false },
    recommended: { attribute: false },
    t: { attribute: false },
    lang: { type: String },
  };
  static override styles = [
    sharedStyles,
    css`
      :host {
        display: block;
        min-inline-size: 0;
      }
      ls-card {
        block-size: 100%;
      }
      .big {
        font-size: 22px;
        font-weight: 500;
        overflow-wrap: anywhere;
      }
      .sec {
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small);
        overflow-wrap: anywhere;
      }
      ls-alert {
        display: block;
        margin-block-start: var(--ls-space-3);
      }
      ls-meter {
        margin-block-start: var(--ls-space-2);
      }
    `,
  ];

  declare overview: AdminOverview | undefined;
  /** Set once setup is complete and a battery still lacks an inverter limit. */
  declare recommended?: { id: string };
  declare t: Translate;
  declare lang: Lang;

  constructor() {
    super();
    this.t = (key) => key;
    this.lang = "en";
  }

  private note() {
    const rec = this.recommended;
    if (rec === undefined) return nothing;
    return html`<ls-alert
      tone="info"
      .text=${this.t("admin.power.recommended")}
      .actionLabel=${this.t("admin.setup.set_it")}
      @ls-alert-action=${() => fire(this, "ls-fix", { id: rec.id, section: "sources", field: "battery.inverter_limit_w" })}
    ></ls-alert>`;
  }

  protected override render() {
    const o = this.overview;
    if (o === undefined) return nothing;
    const { t, lang } = this;
    const name = supplyName(o);
    const heading = t("admin.power.title");
    if (supplyUnknown(o) || name === "") {
      return html`<ls-card .heading=${heading}>
        <div class="big">${t("admin.power.unknown")}</div>
        ${o.supply.evidence === "" ? nothing : html`<div class="sec">${t("admin.supply.evidence", { text: o.supply.evidence })}</div>`}
        ${
          o.supply.candidates.length === 0
            ? nothing
            : html`<div class="sec">${t("admin.supply.candidates", { names: candidateNames(o, t) })}</div>`
        }
        ${this.note()}
      </ls-card>`;
    }
    const line = powerLine(o, lang, t);
    const limit = limitReading(o, lang, t);
    return html`<ls-card .heading=${heading}>
      <div class="big">${name}</div>
      ${line === "" ? nothing : html`<div class="sec">${line}</div>`}
      ${
        limit === undefined
          ? nothing
          : html`<ls-meter
              .value=${limit.pct}
              .warnAt=${80}
              .errorAt=${100.0001}
              .label=${limit.label}
              .name=${t("shedding.meter_name")}
            ></ls-meter>`
      }
      ${this.note()}
    </ls-card>`;
  }
}
define("ls-admin-power-card", LsAdminPowerCard);
