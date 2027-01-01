import { LitElement, css, html, nothing } from "lit";
import type { Lang, Translate } from "../i18n";
import { timeOfDay, timeUntil } from "../lib/format";
import type { LoadView, TierState, TierView } from "../lib/hass-model";
import { sharedStyles } from "../lib/styles";
import type { FeedTier } from "../panel/ws";
import { define, fire, type SwitchToggleDetail } from "./events";
import "./ls-load-row";
import "./ls-status-pill";
import "./ls-switch";
import type { LsTone } from "./ls-status-pill";

const PILLS: Record<TierState, LsTone> = { on: "ok", switched_off: "warning", overload_only: "neutral", unknown: "neutral" };

/** One tier: its level, name, state and switch; expands to the loads in it. */
export class LsTierRow extends LitElement {
  static override properties = {
    tier: { attribute: false },
    feedTier: { attribute: false },
    loads: { attribute: false },
    refusing: { attribute: false },
    t: { attribute: false },
    lang: { type: String },
    now: { attribute: false },
    _open: { state: true },
  };
  static override styles = [
    sharedStyles,
    css`
      :host {
        display: block;
        position: relative;
        container-type: inline-size;
        padding-block: var(--ls-space-2);
        border-block-start: 1px solid var(--ls-divider);
      }
      :host(:first-of-type) {
        border-block-start: 0;
      }
      .top {
        display: grid;
        grid-template-columns: 22px minmax(min-content, 1fr) minmax(0, auto) auto;
        grid-template-areas:
          "lvl name pill switch"
          ". band band band";
        align-items: center;
        column-gap: 10px;
        min-inline-size: 0;
      }
      .lvl {
        grid-area: lvl;
        box-sizing: border-box;
        inline-size: 22px;
        block-size: 22px;
        border-radius: 50%;
        background: var(--ls-divider);
        color: var(--ls-text-secondary);
        font-size: 12px;
        font-weight: 600;
        line-height: 22px;
        text-align: center;
      }
      .sr-only {
        position: absolute;
        inline-size: 1px;
        block-size: 1px;
        overflow: hidden;
        clip-path: inset(50%);
        white-space: nowrap;
      }
      .name {
        grid-area: name;
        font-weight: 600;
        overflow-wrap: break-word;
        max-inline-size: 12ch;
      }
      .band,
      .line,
      button.devices {
        font-size: 12.5px;
        line-height: 1.45;
      }
      .band {
        grid-area: band;
        margin-block: 4px 0;
        overflow-wrap: anywhere;
      }
      ls-status-pill {
        grid-area: pill;
      }
      ls-switch {
        grid-area: switch;
        justify-self: end;
      }
      .line {
        margin-block-start: 4px;
        padding-inline-start: 32px;
        color: var(--ls-text-secondary);
        overflow-wrap: anywhere;
      }
      button.devices {
        display: flex;
        align-items: flex-start;
        box-sizing: border-box;
        min-block-size: 48px;
        /* One line: 22 + 18 + 8 = 48; the text sits 4 px below the line above. */
        margin-block: -18px -6px;
        padding-block: 22px 8px;
        /* Leaves the switch's column free, so the two 48 px targets never overlap. */
        margin-inline-end: 48px;
        padding-inline: 32px 0;
        border: 0;
        background: none;
        color: var(--ls-text-secondary);
        font: inherit;
        font-size: 12.5px;
        line-height: 1.45;
        text-align: start;
        cursor: pointer;
        overflow-wrap: anywhere;
      }
      button.devices:focus-visible {
        outline: 2px solid var(--ls-accent);
        outline-offset: -2px;
      }
      .loads {
        margin-block-start: var(--ls-space-2);
        padding-inline-start: 32px;
        display: grid;
        gap: var(--ls-space-2);
      }
      @container (min-width: 520px) {
        .top {
          grid-template-columns: 22px auto minmax(0, 1fr) auto auto;
          grid-template-areas: "lvl name band pill switch";
        }
        .band {
          margin-block: 0;
          color: var(--ls-text-secondary);
        }
        .name {
          max-inline-size: none;
        }
        .band::before {
          content: "· ";
        }
      }
    `,
  ];

  declare tier: TierView | undefined;
  declare feedTier: FeedTier | undefined;
  declare loads: LoadView[];
  /** Names of the loads of this tier that refuse a manual override; the tier switch does not change that. */
  declare refusing: string[];
  declare t: Translate;
  declare lang: Lang;
  declare now: Date;
  declare _open: boolean;

  constructor() {
    super();
    this.loads = [];
    this.refusing = [];
    this.t = (key) => key;
    this.lang = "en";
    this.now = new Date();
    this._open = false;
  }

  protected override render() {
    const tier = this.tier;
    if (tier === undefined) return nothing;
    const t = this.t;
    const feedTier = this.feedTier;
    const hasSwitch = tier.switchEntityId !== "";
    const state: TierState | undefined = hasSwitch ? tier.state : (feedTier?.state as TierState | undefined);
    const eta = state === "switched_off" ? timeUntil(feedTier?.eta ?? undefined, this.now, t) : "";
    const reason = state === "switched_off" ? (feedTier?.reason_text ?? "") : "";
    const names = this.loads.map((l) => l.name).join(" · ");
    const panelId = `loads-${tier.deviceId}`;
    const since = hasSwitch && !tier.enabled && tier.disabledSince !== undefined ? timeOfDay(tier.disabledSince, this.lang) : "";
    const turnedOff =
      since === ""
        ? ""
        : tier.disabledBy === undefined
          ? t("tiers.turned_off_at", { time: since })
          : t("tiers.turned_off_by", { name: tier.disabledBy, time: since });
    const band = feedTier?.band_text ?? "";
    return html`
      <div class="top">
        <span class="lvl" aria-hidden="true">${tier.level}</span>
        <span class="sr-only">${t("tiers.level", { level: tier.level })}</span>
        <span class="name">${tier.name}</span>
        ${band === "" ? nothing : html`<span class="band">${band}</span>`}
        ${
          state === undefined || !(state in PILLS)
            ? nothing
            : html`<ls-status-pill tone=${PILLS[state]} label=${t(`tiers.state.${state}`)}></ls-status-pill>`
        }
        ${
          hasSwitch
            ? html`<ls-switch
                .checked=${tier.enabled}
                .disabled=${!tier.available}
                .label=${""}
                .accessibleLabel=${t("tiers.switch", { name: tier.name })}
                @ls-switch-change=${(e: CustomEvent<{ checked: boolean }>) =>
                  fire<SwitchToggleDetail>(this, "ls-switch-toggle", {
                    entityId: tier.switchEntityId,
                    on: e.detail.checked,
                  })}
              ></ls-switch>`
            : nothing
        }
      </div>
      ${reason === "" ? nothing : html`<div class="line">${reason}</div>`}
      ${eta === "" ? nothing : html`<div class="line">${t("tiers.back", { eta })}</div>`}
      ${turnedOff === "" ? nothing : html`<div class="line">${turnedOff}</div>`}
      ${
        hasSwitch && !tier.enabled && this.refusing.length > 0
          ? html`<div class="line">${t("tiers.refuses", { names: this.refusing.join(", ") })}</div>`
          : nothing
      }
      ${
        names === ""
          ? nothing
          : html`<button
              type="button"
              class="devices"
              aria-expanded=${this._open ? "true" : "false"}
              aria-controls=${panelId}
              aria-label=${`${t("tiers.devices", { name: tier.name })}: ${names}`}
              @click=${() => (this._open = !this._open)}
            >
              ${names}
            </button>`
      }
      ${
        this._open
          ? html`<div class="loads" id=${panelId}>
              ${this.loads.map(
                (load) => html`<ls-load-row .load=${load} .now=${this.now} .t=${t} .lang=${this.lang}></ls-load-row>`
              )}
            </div>`
          : html`<div id=${panelId} hidden></div>`
      }
    `;
  }
}
define("ls-tier-row", LsTierRow);
