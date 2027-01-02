import { LitElement, css, html, nothing } from "lit";
import "../../components/ls-alert";
import "../../components/ls-card";
import "../../components/ls-meter";
import { define, fire } from "../../components/events";
import type { Lang, Translate } from "../../i18n";
import { sharedStyles } from "../../lib/styles";
import type { AdminOverview } from "../ws";
import { batteryLine, candidateNames, limitReading, powerLine, powerText, supplyName, supplyUnknown } from "./power";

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
      .legend {
        margin-block-start: var(--ls-space-1);
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small);
        overflow-wrap: anywhere;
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

  /** The Overview's request to open a source's field: the same event for Set it and Open. */
  private fix(id: string) {
    fire(this, "ls-fix", { id, section: "sources", field: "battery.inverter_limit_w" });
  }

  private note() {
    const rec = this.recommended;
    if (rec === undefined) return nothing;
    return html`<ls-alert
      tone="info"
      .text=${this.t("admin.power.recommended")}
      .actionLabel=${this.t("admin.setup.set_it")}
      @ls-alert-action=${() => this.fix(rec.id)}
    ></ls-alert>`;
  }

  /** The line about the inverter's limit while the battery supplies the house: the entered number used, none, or unknown. */
  private batteryLimitLine(o: AdminOverview, state: string) {
    const { t, lang } = this;
    const id = o.sources.find((source) => source.kind === "battery")?.id ?? this.recommended?.id;
    const sensor = o.battery_limit?.entity_name ?? o.battery_limit?.entity_id ?? "";
    const open = id === undefined ? "" : t("admin.power.open");
    const action = () => (id === undefined ? undefined : this.fix(id));
    if (state === "number") {
      const cap = o.active_headroom?.cap_w;
      if (cap === null || cap === undefined) return nothing;
      return html`<ls-alert
        tone="warning"
        .text=${t("admin.power.limit_fallback", { sensor, size: powerText(cap, lang, t) })}
        .actionLabel=${open}
        @ls-alert-action=${action}
      ></ls-alert>`;
    }
    if (state === "none") {
      return html`<ls-alert
        tone="info"
        .text=${t("admin.power.limit_none")}
        .actionLabel=${id === undefined ? "" : t("admin.setup.set_it")}
        @ls-alert-action=${action}
      ></ls-alert>`;
    }
    return html`<ls-alert
      tone="warning"
      .text=${t("admin.power.limit_unknown", { sensor })}
      .actionLabel=${open}
      @ls-alert-action=${action}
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
    const onBattery = o.supply.state === "battery";
    const limitState = onBattery ? (o.battery_limit?.state ?? null) : null;
    const missing = limitState === "none" || limitState === "unknown";
    const line = [powerLine(o, lang, t), onBattery ? batteryLine(o.battery, lang, t) : ""].filter((part) => part !== "").join(" · ");
    const limit = missing ? undefined : limitReading(o, lang, t);
    return html`<ls-card .heading=${heading}>
      <div class="big">${name}</div>
      ${line === "" ? nothing : html`<div class="sec">${line}</div>`}
      ${
        limit === undefined
          ? nothing
          : html`<ls-meter
                .value=${limit.pct}
                .markAt=${limit.markPct}
                .warnAt=${limit.markPct}
                .errorAt=${100.0001}
                .label=${limit.label}
                .name=${t("shedding.meter_name")}
              ></ls-meter>
              <div class="legend">${limit.markLine}</div>`
      }
      ${limitState === null || limitState === "sensor" || limitState === "entered" ? nothing : this.batteryLimitLine(o, limitState)}
      ${limitState === "none" ? nothing : this.note()}
    </ls-card>`;
  }
}
define("ls-admin-power-card", LsAdminPowerCard);
