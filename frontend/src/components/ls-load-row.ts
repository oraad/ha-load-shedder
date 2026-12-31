import { LitElement, html, nothing } from "lit";
import type { Lang, Translate } from "../i18n";
import { duration, formatEta, minutesAfter, overrideLabel, timeOfDay } from "../lib/format";
import { renderIcon } from "../lib/ha-elements";
import type { LoadState, LoadView } from "../lib/hass-model";
import { sharedStyles } from "../lib/styles";
import { define, fire, type SelectOptionDetail } from "./events";
import "./ls-status-pill";
import type { LsTone } from "./ls-status-pill";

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

const STATE_TONES: Record<LoadState, LsTone> = {
  on: "ok",
  shed: "warning",
  restoring: "neutral",
  override: "ok",
  locked_out: "error",
  unmanaged: "neutral",
  undetermined: "neutral",
  unavailable: "neutral",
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

  /** The valid keep-on options of a shed load that may be turned on now, shortest first; empty otherwise. */
  private turnOnOptions(load: LoadView, options: string[]): string[] {
    if (load.state !== "shed") return [];
    return options
      .filter((option) => minutesAfter(option, "keep_on_") !== undefined)
      .sort((a, b) => (minutesAfter(a, "keep_on_") ?? 0) - (minutesAfter(b, "keep_on_") ?? 0));
  }

  private select(load: LoadView, option: string): void {
    fire<SelectOptionDetail>(this, "ls-select-option", { entityId: load.override?.entityId ?? "", option });
  }

  private pressable(load: LoadView, option: string) {
    return html`<button
      type="button"
      aria-pressed=${load.override?.current === option ? "true" : "false"}
      @click=${() => this.select(load, option)}
    >
      ${overrideLabel(option, this.t)}
    </button>`;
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
    const turnOn = this.turnOnOptions(load, options);
    const shortest = turnOn[0];
    const rest = options.filter((option) => !option.startsWith("keep_on_") || shortest === undefined);
    const standing = load.turnOnRequested || load.state === "restoring";
    return html`
      <div class="ls-row">
        <span class="ls-grow"><strong>${load.name}</strong></span>
        <ls-status-pill
          tone=${STATE_TONES[load.state] ?? "neutral"}
          icon=${STATE_ICONS[load.state] ?? "mdi:help-circle"}
          label=${t(`state.${load.state}`)}
        ></ls-status-pill>
      </div>
      ${load.reasonText === "" ? nothing : html`<div class="ls-text ls-secondary">${load.reasonText}</div>`}
      ${eta === "" ? nothing : html`<div class="ls-text ls-secondary">${t("load.back", { eta })}</div>`}
      ${
        turnOn.length > 0 || load.turnOnRequested
          ? html`<div class="ls-text ls-state" aria-live="polite">
              ${
                load.turnOnRequested
                  ? html`${renderIcon("mdi:timer-sand")}<span>${t("load.requested")}</span>`
                  : nothing
              }
            </div>`
          : nothing
      }
      ${standing ? html`<div class="ls-text ls-secondary">${t("load.may_shed_again")}</div>` : nothing}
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
        shortest === undefined
          ? nothing
          : html`<div class="ls-row">
              <button
                type="button"
                class="ls-primary"
                aria-label=${t("load.turn_on_now_named", { name: load.name, duration: duration(minutesAfter(shortest, "keep_on_") ?? 0, t) })}
                aria-disabled=${load.turnOnRequested ? "true" : nothing}
                @click=${() => {
                  if (!load.turnOnRequested) this.select(load, shortest);
                }}
              >
                ${t("load.turn_on_now")} · ${duration(minutesAfter(shortest, "keep_on_") ?? 0, t)}
              </button>
            </div>`
      }
      ${
        turnOn.length < 2
          ? nothing
          : html`<div class="ls-row" role="group" aria-label=${`${load.name}: ${t("load.keep_on_longer")}`}>
              ${turnOn.slice(1).map((option) => this.pressable(load, option))}
            </div>`
      }
      ${
        rest.length === 0
          ? nothing
          : html`<div class="ls-row" role="group" aria-label=${`${load.name}: ${t("load.override")}`}>
              ${rest.map((option) => this.pressable(load, option))}
            </div>`
      }
    `;
  }
}
define("ls-load-row", LsLoadRow);
