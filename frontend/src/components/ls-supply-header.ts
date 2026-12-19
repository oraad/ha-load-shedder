import { LitElement, html, nothing } from "lit";
import type { Translate } from "../i18n";
import { renderIcon } from "../lib/ha-elements";
import type { SiteView } from "../lib/hass-model";
import { sharedStyles } from "../lib/styles";
import { define } from "./events";

/** Icons for the supply words the bundles know; any other supply text gets the neutral flash icon. */
const KNOWN_ICONS: Record<string, string> = {
  battery: "mdi:battery",
  off: "mdi:power-plug-off",
  undetermined: "mdi:help-circle",
  ambiguous: "mdi:help-circle",
};

function knownLabel(value: string, t: Translate): string | undefined {
  const key = `supply.${value}`;
  const label = t(key);
  return label === key ? undefined : label;
}

/** Supply in words: the bundled label for a known word, else the text exactly as the entity reports it. */
function supplyLabel(value: string, t: Translate): string {
  if (value === "") return t("supply.unknown");
  return knownLabel(value, t) ?? value;
}

function supplyIcon(value: string, t: Translate): string {
  if (value === "") return "mdi:help-circle";
  return knownLabel(value, t) === undefined ? "mdi:flash" : (KNOWN_ICONS[value] ?? "mdi:flash");
}

/** "about 5 h left" / "about 30 min left"; under half a minute (or none) "less than a minute left". */
function runtimeText(hours: number, t: Translate): string {
  const minutes = Math.round(hours * 60);
  if (!(minutes >= 1)) return t("supply.runtime_none");
  const text = hours >= 1 ? t("duration.hour", { n: Math.round(hours) }) : t("duration.min", { n: minutes });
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
    const icon = supplyIcon(site.supplyText, t);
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
