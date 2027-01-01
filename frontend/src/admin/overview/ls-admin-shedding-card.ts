import { LitElement, css, html, nothing } from "lit";
import "../../components/ls-button";
import "../../components/ls-card";
import "../../components/ls-status-pill";
import "../../components/ls-switch";
import { define, fire } from "../../components/events";
import type { Lang, Translate } from "../../i18n";
import { sharedStyles } from "../../lib/styles";
import type { AdminOverview } from "../ws";
import { shedCount, sheddingPill } from "./shedding-state";

/** "Shedding": what is switched off, the monitor-only switch and the release. Fires `ls-monitor-only`, `ls-release-all`, `ls-cancel-release`. */
export class LsAdminSheddingCard extends LitElement {
  static override properties = {
    overview: { attribute: false },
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
        gap: var(--ls-space-3);
        margin-block-start: var(--ls-space-2);
      }
      .grow {
        flex: 1 1 auto;
        min-inline-size: 0;
        overflow-wrap: anywhere;
      }
      ls-card {
        block-size: 100%;
      }
      ls-button.danger {
        --ls-accent: var(--ls-error);
        margin-inline-start: calc(-1 * var(--ls-space-4));
      }
    `,
  ];

  declare overview: AdminOverview | undefined;
  declare t: Translate;
  declare lang: Lang;

  constructor() {
    super();
    this.t = (key) => key;
    this.lang = "en";
  }

  protected override render() {
    const o = this.overview;
    if (o === undefined) return nothing;
    const { t, lang } = this;
    const pill = sheddingPill(o, t, lang);
    const label = t("admin.shedding.monitor_only");
    return html`<ls-card .heading=${t("admin.shedding.title")}>
      <ls-status-pill .tone=${pill.tone} .label=${pill.label}></ls-status-pill>
      <div class="row">
        <span class="grow">${label}</span>
        <ls-switch
          .checked=${o.monitor_only}
          .accessibleLabel=${label}
          @ls-switch-change=${(e: CustomEvent<{ checked: boolean }>) => {
            e.stopPropagation();
            fire(this, "ls-monitor-only", { enabled: e.detail.checked, trigger: e.currentTarget });
          }}
        ></ls-switch>
      </div>
      ${
        o.release_active
          ? html`<ls-button
              class="danger"
              variant="text"
              .label=${t("admin.action.cancel_release")}
              @click=${(e: Event) => fire(this, "ls-cancel-release", { trigger: e.currentTarget })}
            ></ls-button>`
          : shedCount(o) > 0
            ? html`<ls-button
                class="danger"
                variant="text"
                .label=${t("admin.action.release_all")}
                @click=${(e: Event) => fire(this, "ls-release-all", { trigger: e.currentTarget })}
              ></ls-button>`
            : nothing
      }
    </ls-card>`;
  }
}
define("ls-admin-shedding-card", LsAdminSheddingCard);
