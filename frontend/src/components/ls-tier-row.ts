import { LitElement, css, html, nothing } from "lit";
import type { Lang, Translate } from "../i18n";
import { timeUntil } from "../lib/format";
import { renderIcon } from "../lib/ha-elements";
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
        padding-block: var(--ls-space-3);
        border-block-end: 1px solid var(--ls-divider);
      }
      .top {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--ls-space-3);
        min-inline-size: 0;
      }
      button.head {
        display: flex;
        flex: 1 1 12rem;
        align-items: center;
        flex-wrap: wrap;
        gap: var(--ls-space-2);
        min-inline-size: 0;
        text-align: start;
        border: 0;
        padding-inline: 0;
      }
      .level {
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small);
      }
      .name {
        font-weight: 600;
        overflow-wrap: anywhere;
      }
      .note {
        margin-block-start: var(--ls-space-1);
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small);
        overflow-wrap: anywhere;
      }
      .loads {
        margin-block-start: var(--ls-space-2);
        display: grid;
        gap: var(--ls-space-2);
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
    const names = this.loads.map((l) => l.name).join(", ");
    const panelId = `loads-${tier.deviceId}`;
    return html`
      <div class="top">
        <button
          type="button"
          class="head"
          aria-expanded=${this._open ? "true" : "false"}
          aria-controls=${panelId}
          @click=${() => (this._open = !this._open)}
        >
          ${renderIcon(this._open ? "mdi:chevron-up" : "mdi:chevron-down")}
          <span class="level">${t("tiers.level", { level: tier.level })}</span>
          <span class="name">${tier.name}</span>
          ${
            state === undefined || !(state in PILLS)
              ? nothing
              : html`<ls-status-pill tone=${PILLS[state]} label=${t(`tiers.state.${state}`)}></ls-status-pill>`
          }
        </button>
        ${
          hasSwitch
            ? html`<ls-switch
                .checked=${tier.enabled}
                .disabled=${!tier.available}
                .label=${t("tiers.switch_short")}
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
      ${feedTier === undefined || feedTier.band_text === "" ? nothing : html`<div class="note band">${feedTier.band_text}</div>`}
      ${reason === "" ? nothing : html`<div class="note">${reason}</div>`}
      ${eta === "" ? nothing : html`<div class="note">${t("tiers.back", { eta })}</div>`}
      ${names === "" ? nothing : html`<div class="note">${names}</div>`}
      ${
        hasSwitch && !tier.enabled && this.refusing.length > 0
          ? html`<div class="note">${t("tiers.refuses", { names: this.refusing.join(", ") })}</div>`
          : nothing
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
