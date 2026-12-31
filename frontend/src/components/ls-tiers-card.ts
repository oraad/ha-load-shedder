import { LitElement, html, nothing } from "lit";
import type { Lang, Translate } from "../i18n";
import { tierLoads, type SiteView } from "../lib/hass-model";
import { sharedStyles } from "../lib/styles";
import type { FeedSite } from "../panel/ws";
import { define, fire } from "./events";
import "./ls-card";
import "./ls-empty-state";
import "./ls-tier-row";

/** The tiers of the site, one row each; an empty state when none is set up. */
export class LsTiersCard extends LitElement {
  static override properties = {
    site: { attribute: false },
    feed: { attribute: false },
    t: { attribute: false },
    lang: { type: String },
    now: { attribute: false },
    isAdmin: { type: Boolean },
  };
  static override styles = sharedStyles;

  declare site: SiteView | undefined;
  declare feed: FeedSite | undefined;
  declare t: Translate;
  declare lang: Lang;
  declare now: Date;
  declare isAdmin: boolean;

  constructor() {
    super();
    this.t = (key) => key;
    this.lang = "en";
    this.now = new Date();
    this.isAdmin = false;
  }

  protected override render() {
    const site = this.site;
    if (site === undefined) return nothing;
    const t = this.t;
    if (site.tiers.length === 0) {
      return html`<ls-card heading=${t("tiers.title")}>
        <ls-empty-state
          variant="nothing-yet"
          icon="mdi:layers-outline"
          heading=${t("tiers.empty_heading")}
          text=${this.isAdmin ? t("tiers.empty_text_admin") : t("tiers.empty_text")}
          actionLabel=${this.isAdmin ? t("tiers.open_admin") : ""}
          @ls-empty-action=${() => fire(this, "ls-open-admin", {})}
        ></ls-empty-state>
      </ls-card>`;
    }
    return html`<ls-card heading=${t("tiers.title")}>
      ${site.tiers.map((tier) => {
        const feedTier = this.feed?.tiers.find((f) => f.id === tier.subentryId);
        const refusing =
          feedTier === undefined
            ? []
            : (this.feed?.loads ?? []).filter((l) => feedTier.load_ids.includes(l.id) && !l.override_allowed).map((l) => l.name);
        return html`<ls-tier-row
          .tier=${tier}
          .feedTier=${feedTier}
          .loads=${tierLoads(site.loads, tier, feedTier)}
          .refusing=${refusing}
          .t=${t}
          .lang=${this.lang}
          .now=${this.now}
        ></ls-tier-row>`;
      })}
    </ls-card>`;
  }
}
define("ls-tiers-card", LsTiersCard);
