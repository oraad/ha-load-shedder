import { LitElement, html, nothing } from "lit";
import type { Lang, Translate } from "../i18n";
import { formatEta, overrideLabel, timeOfDay } from "../lib/format";
import { renderIcon } from "../lib/ha-elements";
import type { LoadState, LoadView } from "../lib/hass-model";
import { sharedStyles } from "../lib/styles";
import { define, fire, type SelectOptionDetail } from "./events";

const STATE_ICONS: Record<LoadState, string> = {
  on: "mdi:power-plug",
  shed: "mdi:power-plug-off",
  restoring: "mdi:clock-outline",
  override: "mdi:check-circle",
  locked_out: "mdi:lock",
  unmanaged: "mdi:information-outline",
  undetermined: "mdi:help-circle",
  unavailable: "mdi:alert-circle-outline",
};

export class LsLoadRow extends LitElement {
  static override properties = {
    load: { attribute: false },
    now: { attribute: false },
    t: { attribute: false },
    lang: { type: String },
  };
  static override styles = sharedStyles;

  declare load: LoadView | undefined;
  declare now: Date;
  declare t: Translate;
  declare lang: Lang;

  constructor() {
    super();
    this.now = new Date();
    this.t = (key) => key;
    this.lang = "en";
  }

  /** Override options the household may press: derived from the entity; keep-on is hidden while locked out. */
  private buttons(load: LoadView): string[] {
    const override = load.override;
    if (!load.available || override === undefined || !override.available) return [];
    return override.options.filter((option) => !(load.state === "locked_out" && option.startsWith("keep_on_")));
  }

  /** The override select exists but has no value while the load itself works: say so instead of hiding it. */
  private overrideUnavailable(load: LoadView): boolean {
    return load.available && load.override !== undefined && !load.override.available;
  }

  protected override render() {
    const load = this.load;
    if (load === undefined) return nothing;
    const t = this.t;
    const eta = formatEta(load.etaIso, this.now, this.lang, t);
    const options = this.buttons(load);
    return html`
      <div class="ls-row">
        <span class="ls-grow"><strong>${load.name}</strong></span>
        <span class="ls-state ls-state-${load.state}"
          >${renderIcon(STATE_ICONS[load.state] ?? "mdi:help-circle")}<span>${t(`state.${load.state}`)}</span></span
        >
      </div>
      ${load.reasonText === "" ? nothing : html`<div class="ls-text ls-secondary">${load.reasonText}</div>`}
      ${eta === "" ? nothing : html`<div class="ls-text ls-secondary">${t("load.back", { eta })}</div>`}
      ${
        load.state === "shed" && load.override?.current?.startsWith("keep_on_")
          ? html`<div class="ls-text ls-secondary">${t("load.kept_on")}</div>`
          : nothing
      }
      ${
        load.overrideUntilIso === undefined
          ? nothing
          : html`<div class="ls-text ls-secondary">
              ${t("load.override_until", { time: timeOfDay(load.overrideUntilIso, this.lang) })}
            </div>`
      }
      ${
        this.overrideUnavailable(load)
          ? html`<div class="ls-text ls-secondary">${t("load.override_unavailable")}</div>`
          : nothing
      }
      ${
        options.length === 0
          ? nothing
          : html`<div class="ls-row" role="group" aria-label=${`${load.name}: ${t("load.override")}`}>
              ${options.map(
                (option) =>
                  html`<button
                    type="button"
                    aria-pressed=${load.override?.current === option ? "true" : "false"}
                    @click=${() =>
                      fire<SelectOptionDetail>(this, "ls-select-option", {
                        entityId: load.override?.entityId ?? "",
                        option,
                      })}
                  >
                    ${overrideLabel(option, t)}
                  </button>`
              )}
            </div>`
      }
    `;
  }
}
define("ls-load-row", LsLoadRow);
