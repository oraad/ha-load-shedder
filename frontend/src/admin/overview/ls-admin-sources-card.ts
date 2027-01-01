import { LitElement, css, html, nothing } from "lit";
import "../../components/ls-button";
import "../../components/ls-card";
import "../../components/ls-status-pill";
import { define, fire } from "../../components/events";
import type { Lang, Translate } from "../../i18n";
import { renderIcon } from "../../lib/ha-elements";
import { sharedStyles } from "../../lib/styles";
import type { AdminGenerator, AdminOverview, AdminSource, SiteErrors } from "../ws";
import type { AdminActionDetail } from "./actions";
import { kindIcon, sourceLive } from "../words";

const STOPPABLE = new Set(["running", "starting", "start_requested"]);

/** "Sources": one row per source, with its state in words. Fires `ls-fix` `{ id, section }` and `ls-admin-action`. */
export class LsAdminSourcesCard extends LitElement {
  static override properties = {
    overview: { attribute: false },
    errors: { attribute: false },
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
      .row {
        display: flex;
        align-items: center;
        gap: var(--ls-space-2);
        min-inline-size: 0;
        border-block-start: 1px solid var(--ls-divider);
      }
      .row:first-of-type {
        border-block-start: 0;
      }
      button.open {
        display: flex;
        flex: 1 1 auto;
        align-items: center;
        gap: var(--ls-space-3);
        min-inline-size: 0;
        min-block-size: 48px;
        padding-block: var(--ls-space-2);
        padding-inline: 0;
        border: 0;
        background: transparent;
        color: inherit;
        font: inherit;
        text-align: start;
        cursor: pointer;
        border-radius: var(--ls-radius);
      }
      button.open:focus-visible {
        outline: 2px solid var(--ls-accent);
        outline-offset: 2px;
      }
      .ico {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex: none;
        inline-size: 28px;
        block-size: 28px;
        border-radius: 50%;
        background: color-mix(in srgb, var(--ls-accent) 16%, transparent);
        color: var(--ls-accent);
        --mdc-icon-size: 18px;
      }
      .ico.off {
        background: var(--ls-divider);
        color: var(--ls-text-secondary);
      }
      .text {
        flex: 1 1 auto;
        min-inline-size: 0;
        overflow-wrap: anywhere;
      }
      .sec {
        display: block;
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small);
      }
      .chev {
        flex: none;
        color: var(--ls-text-secondary);
        --mdc-icon-size: 20px;
      }
      .chev:dir(rtl) {
        transform: scaleX(-1);
      }
      .empty {
        color: var(--ls-text-secondary);
      }
    `,
  ];

  declare overview: AdminOverview | undefined;
  declare errors: SiteErrors;
  declare t: Translate;
  declare lang: Lang;

  constructor() {
    super();
    this.errors = {};
    this.t = (key) => key;
    this.lang = "en";
  }

  private generatorOf(source: AdminSource): AdminGenerator | undefined {
    return this.overview?.generators.find((generator) => generator.id === source.id);
  }

  private act(action: AdminActionDetail["action"], entityId: string, sourceId: string, event: Event): void {
    fire<AdminActionDetail>(this, "ls-admin-action", {
      action,
      entityId,
      trigger: event.currentTarget as HTMLElement,
      fallback: () => this.shadowRoot?.querySelector<HTMLElement>(`[data-source="${sourceId}"] button.open`),
    });
  }

  private button(source: AdminSource, generator: AdminGenerator | undefined) {
    if (generator === undefined || generator.entity_id === null) return nothing;
    const { t } = this;
    const entityId = generator.entity_id;
    const name = source.name;
    if (generator.state === "failed") {
      return html`<ls-button
        .label=${t("admin.action.clear_failed_start")}
        .accessibleLabel=${t("admin.action.clear_failed_start_named", { name })}
        @click=${(e: Event) => this.act("clear_failed_start", entityId, source.id, e)}
      ></ls-button>`;
    }
    const stop = STOPPABLE.has(generator.state);
    if (!stop && generator.state !== "idle") return nothing;
    return html`<ls-button
      .label=${t(stop ? "admin.generator.stop" : "admin.generator.start")}
      .accessibleLabel=${t(stop ? "admin.generator.stop_named" : "admin.generator.start_named", { name })}
      @click=${(e: Event) => this.act(stop ? "generator_stop" : "generator_start", entityId, source.id, e)}
    ></ls-button>`;
  }

  private row(source: AdminSource) {
    const t = this.t;
    const generator = this.generatorOf(source);
    const live = source.available === true;
    const problem = Object.keys(this.errors[source.id] ?? {}).length > 0;
    const open = (e: Event) => fire(this, "ls-fix", { id: source.id, section: "sources", trigger: e.currentTarget });
    return html`<div class="row" data-source=${source.id}>
      <button type="button" class="open" @click=${open}>
        <span class="ico ${live ? "" : "off"}">${renderIcon(kindIcon(source.kind))}</span>
        <span class="text"
          ><b>${source.name}</b
          ><span class="sec"
            >${this.overview === undefined ? "" : (sourceLive(this.overview, source.id, t, this.lang)?.text ?? "")}</span
          ></span
        >
        ${problem ? html`<ls-status-pill tone="error" .label=${t("admin.source.problem")}></ls-status-pill>` : nothing}
      </button>
      ${this.button(source, generator)}
      <span class="chev" aria-hidden="true" @click=${open}>${renderIcon("mdi:chevron-right")}</span>
    </div>`;
  }

  protected override render() {
    const o = this.overview;
    if (o === undefined) return nothing;
    const t = this.t;
    return html`<ls-card .heading=${t("admin.source.title")}>
      ${
        o.sources.length === 0
          ? html`<div class="empty">${t("admin.empty.sources")}</div>`
          : o.sources.map((source) => this.row(source))
      }
    </ls-card>`;
  }
}
define("ls-admin-sources-card", LsAdminSourcesCard);
