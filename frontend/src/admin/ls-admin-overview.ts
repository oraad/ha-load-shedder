import { LitElement, css, html, nothing } from "lit";
import { define } from "../components/events";
import type { Lang, Translate } from "../i18n";
import "./overview/ls-admin-details-card";
import "./overview/ls-admin-power-card";
import "./overview/ls-admin-setup-card";
import "./overview/ls-admin-shedding-card";
import "./overview/ls-admin-sources-card";
import "./overview/ls-admin-tiers-card";
import { setupSteps } from "./overview/setup-steps";
import { adminStyles } from "./admin-styles";
import type { AdminOverview, SiteConfig, SiteErrors } from "./ws";

export type { AdminActionDetail } from "./overview/actions";

/** The Overview of one site: the status cards, then the sources, the tiers with their loads, and the details. */
export class LsAdminOverview extends LitElement {
  static override properties = {
    overview: { attribute: false },
    now: { attribute: false },
    t: { attribute: false },
    lang: { type: String },
    stored: { attribute: false },
    storedErrors: { attribute: false },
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
      .ls-cards > ls-admin-setup-card,
      .ls-cards > ls-admin-sources-card,
      .ls-cards > ls-admin-tiers-card,
      .ls-cards > ls-admin-details-card {
        grid-column: 1 / -1;
      }
    `,
  ];

  declare overview: AdminOverview | undefined;
  declare now: Date;
  declare t: Translate;
  declare lang: Lang;
  /** The site's stored configuration; the setup checklist and the Problem pills wait for it. */
  declare stored: SiteConfig | undefined;
  declare storedErrors: SiteErrors;

  constructor() {
    super();
    this.now = new Date();
    this.t = (key) => key;
    this.lang = "en";
    this.storedErrors = {};
  }

  protected override render() {
    const o = this.overview;
    if (o === undefined) return nothing;
    const t = this.t;
    const setup = this.stored === undefined ? undefined : setupSteps(this.stored, this.storedErrors, o.monitor_only, t);
    // No Problem pill until the stored configuration has loaded: an empty error map then means "not known yet".
    const errors = this.stored === undefined ? {} : this.storedErrors;
    return html`
      <div class="ls-cards">
        ${
          setup === undefined || setup.complete
            ? nothing
            : html`<ls-admin-setup-card .setup=${setup} .t=${t}></ls-admin-setup-card>`
        }
        <ls-admin-power-card
          .overview=${o}
          .recommended=${setup?.complete === true ? setup.recommended : undefined}
          .t=${t} .lang=${this.lang}></ls-admin-power-card>
        <ls-admin-shedding-card .overview=${o} .t=${t} .lang=${this.lang}></ls-admin-shedding-card>
        <ls-admin-sources-card .overview=${o} .errors=${errors} .t=${t} .lang=${this.lang}></ls-admin-sources-card>
        <ls-admin-tiers-card .overview=${o} .now=${this.now} .t=${t} .lang=${this.lang}></ls-admin-tiers-card>
        <ls-admin-details-card .overview=${o} .t=${t} .lang=${this.lang}></ls-admin-details-card>
      </div>
    `;
  }
}
define("ls-admin-overview", LsAdminOverview);
