import { LitElement, html, nothing } from "lit";
import type { Translate } from "../i18n";
import { renderIcon } from "../lib/ha-elements";
import type { SiteView } from "../lib/hass-model";
import { sharedStyles } from "../lib/styles";
import { define } from "./events";

const SUPPLY_ICONS: Record<string, string> = {
  battery: "mdi:battery",
  off: "mdi:power-plug-off",
  grid: "mdi:transmission-tower",
  generator: "mdi:generator-stationary",
  solar: "mdi:solar-power",
};

/** Supply in words: a bundled label when there is one, else the raw value made readable. */
function supplyLabel(value: string, t: Translate): string {
  if (value === "") return t("supply.unknown");
  const key = `supply.${value}`;
  const label = t(key);
  return label === key ? value.replace(/_/g, " ") : label;
}

/** "about 5 h" / "about 30 min": whole hours from one hour up, else minutes. */
function runtimeText(hours: number, t: Translate): string {
  const text =
    hours >= 1
      ? t("duration.hour", { n: Math.round(hours) })
      : t("duration.min", { n: Math.max(1, Math.round(hours * 60)) });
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
    const icon = SUPPLY_ICONS[site.supplyText] ?? "mdi:help-circle";
    return html`
      <div class="ls-row">
        <span class="ls-state"
          >${renderIcon(icon)}<span>${t("supply.title")}: ${supplyLabel(site.supplyText, t)}</span></span
        >
        ${
          site.batteryRuntimeH === undefined
            ? nothing
            : html`<span class="ls-secondary"
                >${renderIcon("mdi:battery")}${runtimeText(site.batteryRuntimeH, t)}</span
              >`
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
