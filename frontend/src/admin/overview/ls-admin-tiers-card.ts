import { LitElement, css, html, nothing, type TemplateResult } from "lit";
import "../../components/ls-button";
import "../../components/ls-card";
import "../../components/ls-empty-state";
import "../../components/ls-status-pill";
import { define, fire } from "../../components/events";
import type { Lang, Translate } from "../../i18n";
import { overrideLabel, timeOfDay, timeUntil } from "../../lib/format";
import { renderIcon } from "../../lib/ha-elements";
import { sharedStyles } from "../../lib/styles";
import "../ls-admin-load-why";
import type { AdminLoad, AdminOverview, AdminTier } from "../ws";
import type { AdminActionDetail } from "./actions";

const TIER_TONES = { on: "ok", switched_off: "warning", overload_only: "neutral" } as const;

/** "Tiers and loads": each tier with its state, each load with what it does now and why. Fires `ls-admin-action` and `ls-navigate`. */
export class LsAdminTiersCard extends LitElement {
  static override properties = {
    overview: { attribute: false },
    now: { attribute: false },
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
      .tier {
        display: flex;
        align-items: center;
        gap: var(--ls-space-3);
        padding-block: var(--ls-space-2);
      }
      .tier {
        margin-block-start: var(--ls-space-1);
      }
      .tier:first-of-type {
        margin-block-start: 0;
      }
      [data-tier] + [data-tier] {
        border-block-start: 1px solid var(--ls-divider);
        margin-block-start: var(--ls-space-2);
        padding-block-start: var(--ls-space-1);
      }
      .lvl {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex: none;
        box-sizing: border-box;
        inline-size: 22px;
        block-size: 22px;
        border-radius: 50%;
        background: var(--ls-divider);
        color: var(--ls-text-secondary);
        font-size: 12px;
        font-weight: 600;
      }
      .grow {
        flex: 1 1 auto;
        min-inline-size: 0;
        overflow-wrap: anywhere;
      }
      .load {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--ls-space-2);
        padding-block: var(--ls-space-1);
        padding-inline-start: var(--ls-space-8, 32px);
        min-inline-size: 0;
      }
      .load .grow {
        flex: 1 1 12ch;
      }
      .sr {
        position: absolute;
        inline-size: 1px;
        block-size: 1px;
        overflow: hidden;
        clip-path: inset(50%);
        white-space: nowrap;
      }
      .sec {
        display: block;
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small);
      }
      button.why {
        display: inline-flex;
        align-items: center;
        gap: var(--ls-space-1);
        box-sizing: border-box;
        min-block-size: 48px;
        min-inline-size: 48px;
        padding-inline: var(--ls-space-2);
        border: 0;
        border-radius: var(--ls-radius);
        background: transparent;
        color: var(--ls-accent);
        font: inherit;
        font-weight: 500;
        cursor: pointer;
      }
      button.why:focus-visible {
        outline: 2px solid var(--ls-accent);
        outline-offset: 2px;
      }
      .why-box {
        margin-block: var(--ls-space-1) var(--ls-space-2);
        margin-inline: var(--ls-space-8, 32px) 0;
        padding: var(--ls-space-2) var(--ls-space-3);
        background: color-mix(in srgb, var(--ls-text-secondary) 10%, transparent);
        border-radius: 8px;
        font-size: var(--ls-font-small);
      }
    `,
  ];

  declare overview: AdminOverview | undefined;
  declare now: Date;
  declare t: Translate;
  declare lang: Lang;
  declare _open: ReadonlySet<string>;

  constructor() {
    super();
    this.now = new Date();
    this.t = (key) => key;
    this.lang = "en";
    this._open = new Set();
  }

  private toggle(id: string): void {
    const next = new Set(this._open);
    if (!next.delete(id)) next.add(id);
    this._open = next;
  }

  /** What the load does now: the state in words, the server's reason, and when it is expected back. */
  private line(load: AdminLoad): string {
    const { t, lang, now } = this;
    const reason = load.reason_text ?? "";
    if (load.state === "override") {
      if (load.override_mode === "keep_off") return t("load.state_kept_off");
      const time = load.override_until === null ? "" : timeOfDay(load.override_until, lang);
      if (time !== "") return t("load.kept_on_until", { time });
      return load.override_mode === null ? t("load.state_kept_on") : overrideLabel(`${load.override_mode}`, t);
    }
    const parts: string[] = [];
    const key = `state.${load.state}`;
    parts.push(load.state === "shed" ? t("tiers.state.switched_off") : t(key) === key ? load.state : t(key));
    if (reason !== "") parts.push(reason);
    const eta = timeUntil(load.eta ?? undefined, now, t);
    if (eta !== "") parts.push(t("admin.load.back_in", { eta }));
    return parts.join(" · ");
  }

  private load(load: AdminLoad): TemplateResult {
    const { t } = this;
    const open = this._open.has(load.id);
    const panel = `why-${load.id}`;
    const entityId = load.entity_id ?? null;
    return html`<div data-load=${load.id}>
      <div class="load">
        <span class="grow"><b>${load.name}</b><span class="sec">${this.line(load)}</span></span>
        ${
          load.state === "locked_out" && entityId !== null
            ? html`<ls-button
                .label=${t("admin.action.clear_lockout")}
                .accessibleLabel=${t("admin.action.clear_lockout_named", { name: load.name })}
                @click=${(e: Event) =>
                  fire<AdminActionDetail>(this, "ls-admin-action", {
                    action: "clear_lockout",
                    entityId,
                    trigger: e.currentTarget as HTMLElement,
                    fallback: () => this.shadowRoot?.querySelector<HTMLElement>(`[data-load="${load.id}"] button.why`),
                  })}
              ></ls-button>`
            : nothing
        }
        <button
          type="button"
          class="why"
          aria-expanded=${open ? "true" : "false"}
          aria-controls=${panel}
          aria-label=${t("admin.load.why_toggle", { name: load.name })}
          @click=${() => this.toggle(load.id)}
        >
          ${t("admin.load.why")}${renderIcon(open ? "mdi:chevron-up" : "mdi:chevron-down")}
        </button>
      </div>
      <div id=${panel}>
        ${
          open
            ? html`<div class="why-box">
                <ls-admin-load-why .checks=${load.why} .t=${t} .lang=${this.lang} .now=${this.now}></ls-admin-load-why>
              </div>`
            : nothing
        }
      </div>
    </div>`;
  }

  private tier(tier: AdminTier | undefined, loads: AdminLoad[]): TemplateResult {
    const { t } = this;
    const state = tier?.state ?? "on";
    return html`<div data-tier=${tier?.id ?? "none"}>
      <div class="tier">
        ${
          tier === undefined
            ? html`<b class="grow">${t("admin.load.tier_missing")}</b>`
            : html`<span class="lvl" aria-hidden="true">${tier.level}</span
                ><b class="grow"
                  ><span class="sr">${t("admin.tier.level", { level: tier.level })}: </span>${tier.name}</b
                >
                <ls-status-pill
                  .tone=${TIER_TONES[state] ?? "neutral"}
                  .label=${t(`tiers.state.${state}`)}
                ></ls-status-pill>`
        }
      </div>
      ${loads.map((load) => this.load(load))}
    </div>`;
  }

  protected override render() {
    const o = this.overview;
    if (o === undefined) return nothing;
    const t = this.t;
    const tiers = [...o.tiers].sort((a, b) => a.level - b.level);
    const known = new Set(tiers.map((tier) => tier.id));
    const orphans = o.loads.filter((load) => !known.has(load.tier_id));
    return html`<ls-card .heading=${t("admin.tiers.title")}>
      ${
        tiers.length === 0 && orphans.length === 0
          ? html`<ls-empty-state
              icon="mdi:layers-outline"
              .heading=${t("admin.empty.tiers")}
              .text=${t("admin.section.tiers.intro")}
              .actionLabel=${t("admin.tiers.create")}
              @ls-empty-action=${() => fire(this, "ls-navigate", { section: "tiers" })}
            ></ls-empty-state>`
          : nothing
      }
      ${tiers.map((tier) =>
        this.tier(
          tier,
          o.loads.filter((load) => load.tier_id === tier.id)
        )
      )}
      ${orphans.length === 0 ? nothing : this.tier(undefined, orphans)}
    </ls-card>`;
  }
}
define("ls-admin-tiers-card", LsAdminTiersCard);
