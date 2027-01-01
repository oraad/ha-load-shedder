import { LitElement, css, html, nothing } from "lit";
import "../../components/ls-card";
import "../../components/ls-status-pill";
import { define } from "../../components/events";
import type { Lang, Translate } from "../../i18n";
import { sharedStyles } from "../../lib/styles";
import type { AdminOverview } from "../ws";
import { powerLine, supplyName } from "./power";
import { sheddingPill } from "./shedding-state";

/** The phone list's status card: what is switched off, then the source, its power and monitor only. */
export class LsAdminStatusCard extends LitElement {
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
      }
      .sec {
        margin-block-start: var(--ls-space-2);
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small);
        overflow-wrap: anywhere;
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
    const name = supplyName(o);
    const parts = [name === "" ? t("admin.power.unknown") : name, powerLine(o, lang, t, false)];
    if (o.monitor_only) parts.push(t("admin.status.monitor_only"));
    return html`<ls-card>
      <ls-status-pill .tone=${pill.tone} .label=${pill.label}></ls-status-pill>
      <div class="sec">
        ${parts.filter((part) => part !== "").map((part, index) => html`${index === 0 ? nothing : " · "}<bdi>${part}</bdi>`)}
      </div>
    </ls-card>`;
  }
}
define("ls-admin-status-card", LsAdminStatusCard);
