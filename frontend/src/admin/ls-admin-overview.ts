import { LitElement, css, html, nothing, type TemplateResult } from "lit";
import { define, fire } from "../components/events";
import type { Lang, Translate } from "../i18n";
import { formatEta, overrideLabel } from "../lib/format";
import { renderIcon } from "../lib/ha-elements";
import { adminStyles } from "./admin-styles";
import "./ls-admin-load-why";
import "./overview/ls-admin-power-card";
import "./overview/ls-admin-setup-card";
import "./overview/ls-admin-shedding-card";
import { setupSteps } from "./overview/setup-steps";
import type { AdminGenerator, AdminLoad, AdminOverview, AdminSource, AdminTier, SiteConfig, SiteErrors } from "./ws";

export interface AdminActionDetail {
  action: "clear_lockout" | "clear_failed_start";
  entityId: string;
}

const STATE_ICONS: Record<string, string> = {
  on: "mdi:power-plug",
  shed: "mdi:power-plug-off",
  restoring: "mdi:clock-outline",
  override: "mdi:check-circle",
  locked_out: "mdi:lock",
  unmanaged: "mdi:information-outline",
  undetermined: "mdi:help-circle",
  unavailable: "mdi:alert-circle-outline",
};

/** Supply, sources, battery, generators, tiers and their loads of one site, with a "why now" panel per load. */
export class LsAdminOverview extends LitElement {
  static override properties = {
    overview: { attribute: false },
    now: { attribute: false },
    t: { attribute: false },
    lang: { type: String },
    stored: { attribute: false },
    storedErrors: { attribute: false },
    expanded: { state: true },
  };
  static override styles = [
    ...adminStyles,
    css`
      .ls-cards {
        display: grid;
        grid-template-columns: repeat(auto-fill, minmax(210px, 1fr));
        gap: var(--ls-gap);
        margin-block-end: var(--ls-gap);
      }
      ls-admin-setup-card {
        grid-column: 1 / -1;
      }
    `,
  ];

  declare overview: AdminOverview | undefined;
  declare now: Date;
  declare t: Translate;
  declare lang: Lang;
  /** The site's stored configuration; the setup checklist waits for it. */
  declare stored: SiteConfig | undefined;
  declare storedErrors: SiteErrors;
  declare expanded: ReadonlySet<string>;

  constructor() {
    super();
    this.now = new Date();
    this.t = (key) => key;
    this.lang = "en";
    this.storedErrors = {};
    this.expanded = new Set();
  }

  private toggle(id: string): void {
    const next = new Set(this.expanded);
    if (!next.delete(id)) next.add(id);
    this.expanded = next;
  }

  private action(action: AdminActionDetail["action"], entityId: string): void {
    fire<AdminActionDetail>(this, "ls-admin-action", { action, entityId });
  }

  /** A yes/no/unknown fact as text and icon. */
  private fact(label: string, value: boolean | null): TemplateResult {
    const t = this.t;
    const [icon, word] =
      value === true
        ? ["mdi:check-circle", t("admin.source.yes")]
        : value === false
          ? ["mdi:close-circle", t("admin.source.no")]
          : ["mdi:help-circle", t("admin.source.unknown")];
    return html`<span class="ls-state">${renderIcon(icon)}<span>${label}: ${word}</span></span>`;
  }

  /** The bound quantity (`w` power, `a` current) in words; an unknown value is shown as received. */
  private binding(binding: string): string {
    const key = `admin.source.binding_${binding}`;
    const label = this.t(key);
    return label === key ? binding : label;
  }

  private source(source: AdminSource, capW: number | null): TemplateResult {
    const t = this.t;
    const headroom = source.headroom;
    const parts: string[] = [];
    if (headroom !== null && headroom !== undefined) {
      if (headroom.watts !== null) parts.push(t("admin.source.watts", { value: headroom.watts }));
      if (headroom.amps !== null) parts.push(t("admin.source.amps", { value: headroom.amps }));
    }
    return html`<li class="ls-item" data-source=${source.id}>
      <div class="ls-row">
        <strong class="ls-grow">${source.name}</strong>
        ${this.fact(t("admin.source.available"), source.available)}
        ${this.fact(t("admin.source.connected"), source.connected)}
        ${
          source.starting
            ? html`<span class="ls-state"
                >${renderIcon("mdi:clock-outline")}<span>${t("admin.source.starting")}</span></span
              >`
            : nothing
        }
      </div>
      <div class="ls-row ls-secondary">
        ${
          source.flow_w === null || source.flow_w === undefined
            ? nothing
            : html`<span>${t("admin.source.flow")}: ${t("admin.source.watts", { value: source.flow_w })}</span>`
        }
        ${parts.length === 0 ? nothing : html`<span>${t("admin.source.headroom")}: ${parts.join(" / ")}</span>`}
        ${headroom?.binding ? html`<span>${this.binding(headroom.binding)}</span>` : nothing}
        ${capW === null ? nothing : html`<span>${t("admin.source.cap", { value: capW })}</span>`}
        ${
          source.update_interval_s === null || source.update_interval_s === undefined
            ? nothing
            : html`<span
                >${t("admin.source.update_interval")}:
                ${t("admin.source.interval_value", { n: source.update_interval_s })}</span
              >`
        }
      </div>
      ${
        headroom?.over_target
          ? html`<div class="ls-state">
              ${renderIcon("mdi:alert-circle-outline")}<span>${t("admin.source.over_target")}</span>
            </div>`
          : nothing
      }
      ${
        headroom?.over_cap
          ? html`<div class="ls-state">
              ${renderIcon("mdi:alert-circle-outline")}<span>${t("admin.source.over_cap")}</span>
            </div>`
          : nothing
      }
    </li>`;
  }

  private generator(generator: AdminGenerator): TemplateResult {
    const t = this.t;
    const key = `generator.state.${generator.state}`;
    const label = t(key) === key ? generator.state : t(key);
    const failed = generator.state === "failed";
    return html`<li class="ls-item" data-generator=${generator.id}>
      <div class="ls-row">
        <strong class="ls-grow">${generator.name}</strong>
        <span class="ls-state"
          >${renderIcon(failed ? "mdi:alert-circle-outline" : "mdi:generator-stationary")}<span>${label}</span></span
        >
        ${
          failed && generator.entity_id !== null
            ? html`<button type="button" @click=${() => this.action("clear_failed_start", generator.entity_id ?? "")}>
                ${t("admin.action.clear_failed_start")}
              </button>`
            : nothing
        }
      </div>
    </li>`;
  }

  private load(load: AdminLoad): TemplateResult {
    const t = this.t;
    const open = this.expanded.has(load.id);
    const panel = `why-${load.id}`;
    const eta = formatEta(load.eta ?? undefined, this.now, this.lang, t);
    const stateKey = `state.${load.state}`;
    return html`<li class="ls-item" data-load=${load.id}>
      <div class="ls-row">
        <strong class="ls-grow">${load.name}</strong>
        <span class="ls-state ls-state-${load.state}"
          >${renderIcon(STATE_ICONS[load.state] ?? "mdi:help-circle")}<span
            >${t(stateKey) === stateKey ? load.state : t(stateKey)}</span
          ></span
        >
        ${
          load.state === "locked_out" && load.entity_id !== null && load.entity_id !== undefined
            ? html`<button type="button" @click=${() => this.action("clear_lockout", load.entity_id ?? "")}>
                ${t("admin.action.clear_lockout")}
              </button>`
            : nothing
        }
      </div>
      ${load.reason_text ? html`<div class="ls-text ls-secondary">${load.reason_text}</div>` : nothing}
      ${eta === "" ? nothing : html`<div class="ls-text ls-secondary">${t("load.back", { eta })}</div>`}
      ${
        load.override_mode
          ? html`<div class="ls-text ls-secondary">${t("load.override")}: ${overrideLabel(load.override_mode, t)}</div>`
          : nothing
      }
      <button
        type="button"
        aria-expanded=${open ? "true" : "false"}
        aria-controls=${panel}
        @click=${() => this.toggle(load.id)}
      >
        ${t("admin.load.why_toggle", { name: load.name })}
      </button>
      <div id=${panel}>
        ${
          open
            ? html`<ls-admin-load-why
                .checks=${load.why}
                .t=${t}
                .lang=${this.lang}
                .now=${this.now}
              ></ls-admin-load-why>`
            : nothing
        }
      </div>
    </li>`;
  }

  private tierBlock(tier: AdminTier | undefined, loads: AdminLoad[]): TemplateResult {
    const t = this.t;
    const allowed = tier?.allowed === true;
    return html`<section class="ls-section" data-tier=${tier?.id ?? "none"}>
      <div class="ls-row">
        <h4 class="ls-grow">
          ${tier === undefined ? t("admin.load.tier_missing") : `${tier.name} · ${t("admin.tier.level", { level: tier.level })}`}
        </h4>
        ${
          tier === undefined
            ? nothing
            : html`<span class="ls-state"
                >${renderIcon(allowed ? "mdi:check-circle" : "mdi:power-plug-off")}<span
                  >${allowed ? t("admin.tier.allowed") : t("admin.tier.shed")}</span
                ></span
              >`
        }
      </div>
      ${tier?.reason_text ? html`<div class="ls-text ls-secondary">${tier.reason_text}</div>` : nothing}
      <ul>
        ${loads.map((load) => this.load(load))}
      </ul>
    </section>`;
  }

  protected override render() {
    const o = this.overview;
    if (o === undefined) return nothing;
    const t = this.t;
    const tiers = [...o.tiers].sort((a, b) => a.level - b.level);
    const known = new Set(tiers.map((tier) => tier.id));
    const orphans = o.loads.filter((load) => !known.has(load.tier_id));
    const capFor = (id: string): number | null =>
      o.active_headroom != null && o.active_headroom.source_id === id ? o.active_headroom.cap_w : null;
    const setup = this.stored === undefined ? undefined : setupSteps(this.stored, this.storedErrors, o.monitor_only, t);
    return html`
      <div class="ls-cards">
        ${
          setup === undefined || setup.complete
            ? nothing
            : html`<ls-admin-setup-card .setup=${setup} .t=${t}></ls-admin-setup-card>`
        }
        <ls-admin-power-card .overview=${o} .t=${t} .lang=${this.lang}></ls-admin-power-card>
        <ls-admin-shedding-card .overview=${o} .t=${t} .lang=${this.lang}></ls-admin-shedding-card>
      </div>
      <section class="ls-section">
        <h3>${t("supply.title")}</h3>
        <div class="ls-text"><strong>${o.supply.source === "" ? o.supply.state : o.supply.source}</strong></div>
        ${
          o.supply.evidence === ""
            ? nothing
            : html`<div class="ls-text ls-secondary">${t("admin.supply.evidence", { text: o.supply.evidence })}</div>`
        }
        ${
          o.supply.candidates.length === 0
            ? nothing
            : html`<div class="ls-text ls-secondary">
                ${t("admin.supply.candidates", { names: o.supply.candidates.join(", ") })}
              </div>`
        }
        ${
          o.battery === null || o.battery === undefined
            ? nothing
            : html`<div class="ls-row" data-battery>
                ${renderIcon("mdi:battery")}
                ${o.battery.soc === null ? nothing : html`<span>${t("admin.battery.line", { soc: o.battery.soc })}</span>`}
                ${
                  o.battery.runtime_h === null
                    ? nothing
                    : html`<span class="ls-secondary"
                        >${t("admin.battery.runtime", { hours: o.battery.runtime_h })}</span
                      >`
                }
              </div>`
        }
      </section>
      <section class="ls-section">
        <h3>${t("admin.source.title")}</h3>
        ${
          o.sources.length === 0
            ? html`<div class="ls-text ls-secondary">${t("admin.empty.sources")}</div>`
            : html`<ul>
                ${o.sources.map((source) => this.source(source, capFor(source.id)))}
              </ul>`
        }
      </section>
      ${
        o.generators.length === 0
          ? nothing
          : html`<section class="ls-section">
              <h3>${t("generator.title")}</h3>
              <ul>
                ${o.generators.map((generator) => this.generator(generator))}
              </ul>
            </section>`
      }
      ${
        tiers.length === 0 && orphans.length === 0
          ? html`<div class="ls-text ls-secondary">${t("admin.empty.tiers")}</div>`
          : nothing
      }
      ${tiers.map((tier) =>
        this.tierBlock(
          tier,
          o.loads.filter((load) => load.tier_id === tier.id)
        )
      )}
      ${orphans.length === 0 ? nothing : this.tierBlock(undefined, orphans)}
      ${o.loads.length === 0 ? html`<div class="ls-text ls-secondary">${t("admin.empty.loads")}</div>` : nothing}
    `;
  }
}
define("ls-admin-overview", LsAdminOverview);
