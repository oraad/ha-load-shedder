import { LitElement, css, html, nothing } from "lit";
import type { Lang, Translate } from "../i18n";
import { duration, minutesAfter, timeOfDay } from "../lib/format";
import { renderIcon } from "../lib/ha-elements";
import type { SelectView, SiteView } from "../lib/hass-model";
import { sharedStyles } from "../lib/styles";
import type { FeedSite } from "../panel/ws";
import { define, fire, type SelectOptionDetail } from "./events";
import "./ls-alert";
import "./ls-card";
import "./ls-generator-controls";
import "./ls-meter";
import "./ls-segmented";
import "./ls-switch";

/** "about 5 h left" / "about 30 min left"; under half a minute "less than a minute left"; nothing when unknown. */
function runtimeText(hours: number, t: Translate): string | undefined {
  if (!Number.isFinite(hours)) return undefined;
  const minutes = Math.round(hours * 60);
  if (!(minutes >= 1)) return t("supply.runtime_none");
  // From 59.5 minutes up it is an hour: "about 60 min" never shows.
  const text = minutes >= 60 ? t("duration.hour", { n: Math.round(hours) }) : t("duration.min", { n: minutes });
  return t("supply.runtime", { hours: text });
}

/** The pause options as segments: On first, the timed pauses as the entity lists them, the open-ended one last. */
function segments(pause: SelectView, t: Translate): { value: string; label: string }[] {
  const rank = (o: string): number => (o === "automatic" ? 0 : o === "pause_until_resumed" ? 2 : 1);
  return [...pause.options]
    .sort((a, b) => rank(a) - rank(b))
    .map((value) => {
      if (value === "automatic") return { value, label: t("shedding.on") };
      if (value === "pause_until_resumed") return { value, label: t("shedding.off") };
      const minutes = minutesAfter(value, "pause_");
      return { value, label: minutes === undefined ? value : t("shedding.off_for", { duration: duration(minutes, t) }) };
    });
}

/** The global control of the household: the on/off switch, the supply status and load, and the generators. */
export class LsSheddingCard extends LitElement {
  static override properties = {
    site: { attribute: false },
    feed: { attribute: false },
    t: { attribute: false },
    lang: { type: String },
    now: { attribute: false },
    error: { type: String },
    showPause: { type: Boolean },
    showGenerators: { type: Boolean },
  };
  static override styles = [
    sharedStyles,
    css`
      .head {
        display: flex;
        align-items: center;
        gap: var(--ls-space-3);
        min-inline-size: 0;
      }
      .head .titles {
        flex: 1 1 auto;
        min-inline-size: 0;
      }
      h2 {
        margin-block: 0;
        margin-inline: 0;
        font-size: 16px;
        font-weight: 700;
        overflow-wrap: anywhere;
      }
      .status {
        margin-block-start: 4px;
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small);
        overflow-wrap: anywhere;
      }
      .stack {
        margin-block-start: var(--ls-space-3);
        display: grid;
        gap: var(--ls-space-3);
        min-inline-size: 0;
      }
      .line {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--ls-space-2);
        color: var(--ls-text-secondary);
        overflow-wrap: anywhere;
      }
      .line.limit-missing {
        font-size: var(--ls-font-small);
      }
      .line.strong {
        color: var(--ls-text);
        font-weight: 600;
      }
    `,
  ];

  declare site: SiteView | undefined;
  declare feed: FeedSite | undefined;
  declare t: Translate;
  declare lang: Lang;
  declare now: Date;
  declare error: string | undefined;
  declare showPause: boolean;
  declare showGenerators: boolean;

  constructor() {
    super();
    this.t = (key) => key;
    this.lang = "en";
    this.now = new Date();
    this.showPause = true;
    this.showGenerators = true;
  }

  private _choose(pause: SelectView, option: string): void {
    fire<SelectOptionDetail>(this, "ls-select-option", { entityId: pause.entityId, option });
  }

  private _status(site: SiteView) {
    const t = this.t;
    const parts = [site.supplyText === "" ? t("shedding.supply_unknown") : t("shedding.status_supply", { supply: site.supplyText })];
    const off = site.tiers.filter((tier) => tier.state === "switched_off").length;
    if (off > 0) parts.push(t("shedding.tiers_off", { n: off }));
    return html`<div class="status">${parts.join(" · ")}</div>`;
  }

  private _meter() {
    const feed = this.feed;
    if (feed === undefined) return nothing;
    if (feed.limit_missing === "battery")
      return html`<div class="line limit-missing"><span>${this.t("shedding.limit_missing_battery")}</span></div>`;
    const pct = feed.limit_pct;
    const mark = pct === null ? null : feed.limit_mark_pct;
    return html`<ls-meter
      .value=${pct}
      .markAt=${mark}
      .warnAt=${mark ?? 80}
      .errorAt=${100.0001}
      .label=${pct === null ? this.t("shedding.limit_unknown") : this.t("shedding.limit_pct", { pct })}
      .name=${this.t("shedding.meter_name")}
    ></ls-meter>`;
  }

  private _pausedLine(pause: SelectView) {
    if (pause.current === "automatic") return nothing;
    const t = this.t;
    const until = this.feed?.paused_until;
    const clock = until === null || until === undefined ? "" : timeOfDay(until, this.lang);
    const text =
      clock !== ""
        ? t("shedding.paused_until", { time: clock })
        : pause.current === "pause_until_resumed" || this.feed?.pause_open_ended === true
          ? t("shedding.paused_open")
          : t("shedding.paused");
    return html`<div class="line strong">${renderIcon("mdi:pause")}<span>${text}</span></div>`;
  }

  protected override render() {
    const site = this.site;
    if (site === undefined) return nothing;
    const t = this.t;
    const pause = site.pause !== undefined && site.pause.available && site.pause.options.length > 0 ? site.pause : undefined;
    const control = this.showPause ? pause : undefined;
    const pauseMissing = this.showPause && site.pause !== undefined && pause === undefined;
    const runtime = site.batteryRuntimeH === undefined ? undefined : runtimeText(site.batteryRuntimeH, t);
    const generators = this.showGenerators ? site.generators.filter((g) => g.mayStart) : [];
    return html`<ls-card>
      <div class="head">
        <div class="titles"><h2>${t("shedding.title")}</h2>${this._status(site)}</div>
        ${
          control === undefined
            ? nothing
            : html`<ls-switch
                .checked=${control.current === "automatic"}
                .label=${""}
                .accessibleLabel=${t("shedding.title")}
                @ls-switch-change=${(e: CustomEvent<{ checked: boolean }>) =>
                  this._choose(control, e.detail.checked ? "automatic" : "pause_until_resumed")}
              ></ls-switch>`
        }
      </div>
      <div class="stack">
        ${site.monitorOnly ? html`<div class="line" role="status">${renderIcon("mdi:information-outline")}<span>${t("supply.monitor_only")}</span></div>` : nothing}
        ${this._meter()}
        ${
          runtime === undefined
            ? nothing
            : html`<div class="line">${renderIcon("mdi:battery")}<span>${runtime}</span></div>`
        }
        ${
          control === undefined
            ? nothing
            : html`<ls-segmented
                  .options=${segments(control, t)}
                  .value=${control.current}
                  .label=${t("shedding.mode")}
                  @ls-segmented-change=${(e: CustomEvent<{ value: string }>) => this._choose(control, e.detail.value)}
                ></ls-segmented>
                ${this._pausedLine(control)}`
        }
        ${
          pauseMissing
            ? html`<div class="line pause-unavailable">${renderIcon("mdi:pause-circle-outline")}<span>${t("shedding.pause_unavailable")}</span></div>`
            : nothing
        }
        ${this.error === undefined ? nothing : html`<ls-alert tone="error" text=${this.error === "" ? t("common.error_generic") : t("common.error", { message: this.error })}></ls-alert>`}
        ${generators.map((g) => html`<ls-generator-controls .generator=${g} .t=${t}></ls-generator-controls>`)}
      </div>
    </ls-card>`;
  }
}
define("ls-shedding-card", LsSheddingCard);
