import { LitElement, html, nothing } from "lit";
import type { Translate } from "../i18n";
import { renderIcon } from "../lib/ha-elements";
import type { SiteView } from "../lib/hass-model";
import { sharedStyles } from "../lib/styles";
import { define } from "./events";

/** "about 5 h left" / "about 30 min left"; under half a minute "less than a minute left"; nothing when unknown. */
function runtimeText(hours: number, t: Translate): string | undefined {
  if (!Number.isFinite(hours)) return undefined;
  const minutes = Math.round(hours * 60);
  if (!(minutes >= 1)) return t("supply.runtime_none");
  // From 59.5 minutes up it is an hour: "about 60 min" never shows.
  const text = minutes >= 60 ? t("duration.hour", { n: Math.round(hours) }) : t("duration.min", { n: minutes });
  return t("supply.runtime", { hours: text });
}

export class LsSupplyHeader extends LitElement {
  static override properties = {
    site: { attribute: false },
    t: { attribute: false },
  };
  static override styles = sharedStyles;

  declare site: SiteView | undefined;
  declare t: Translate;

  constructor() {
    super();
    this.t = (key) => key;
  }

  protected override render() {
    const site = this.site;
    if (site === undefined) return nothing;
    const t = this.t;
    // The supply sensor's state is already text in the language of the backend: show it as it is, with one icon.
    const available = site.supplyText !== "";
    const icon = available ? "mdi:flash" : "mdi:alert-circle-outline";
    const runtime = site.batteryRuntimeH === undefined ? undefined : runtimeText(site.batteryRuntimeH, t);
    return html`
      <div class="ls-row">
        <span class="ls-state"
          >${renderIcon(icon)}<span
            >${t("supply.title")}: ${available ? site.supplyText : t("common.unavailable")}</span
          ></span
        >
        ${
          runtime === undefined
            ? nothing
            : html`<span class="ls-secondary">${renderIcon("mdi:battery")}${runtime}</span>`
        }
      </div>
      ${
        site.monitorOnly
          ? html`<div class="ls-banner" role="status">
              ${renderIcon("mdi:information-outline")}<span class="ls-grow">${t("supply.monitor_only")}</span>
            </div>`
          : nothing
      }
    `;
  }
}
define("ls-supply-header", LsSupplyHeader);
