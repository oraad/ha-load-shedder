import { LitElement, css, html, nothing } from "lit";
import type { Lang, Translate } from "../i18n";
import { duration, minutesAfter, timeOfDay } from "../lib/format";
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
  static override styles = [
    sharedStyles,
    css`
      :host {
        display: block;
      }
      .head {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        column-gap: var(--ls-space-2, 8px);
        row-gap: 4px;
        min-inline-size: 0;
      }
      .name {
        flex: 1 1 8ch;
        min-inline-size: 0;
        overflow-wrap: anywhere;
        font-size: 14px;
        font-weight: 600;
      }
      .note {
        margin-block-start: 2px;
        font-size: 12.5px;
      }
      .note.ls-state {
        display: flex;
        font-weight: 400;
        color: var(--ls-text-secondary);
      }
      .note .ls-icon {
        --mdc-icon-size: 16px;
        flex: none;
        font-size: 16px;
        margin-inline-end: 4px;
      }
      .note:empty {
        margin: 0;
      }
    `,
  ];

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

  /** The override options the household may use: none when the load or its select is unavailable. */
  private options(load: LoadView): string[] {
    const override = load.override;
    if (!load.available || override === undefined || !override.available) return [];
    return override.options;
  }

  /** The shortest valid keep-on option of a shed load that may be turned on now; undefined otherwise. */
  private turnOnOption(load: LoadView, options: string[], requested: boolean): string | undefined {
    if (load.state !== "shed" || requested || load.override?.current === "keep_off") return undefined;
    return options
      .filter((option) => minutesAfter(option, "keep_on_") !== undefined)
      .sort((a, b) => (minutesAfter(a, "keep_on_") ?? 0) - (minutesAfter(b, "keep_on_") ?? 0))[0];
  }

  private select(load: LoadView, option: string): void {
    fire<SelectOptionDetail>(this, "ls-select-option", { entityId: load.override?.entityId ?? "", option });
  }

  /** The override select exists but has no value while the load itself works: say so instead of hiding it. */
  private overrideUnavailable(load: LoadView): boolean {
    return load.available && load.override !== undefined && !load.override.available;
  }

  /** The one outlined button of a row: Turn on now for a shed load, Cancel while a request waits or a keep-on runs. */
  private action(load: LoadView, turnOn: string | undefined, cancel: boolean) {
    const t = this.t;
    if (cancel) {
      return html`<button
        type="button"
        aria-label=${t("load.cancel_named", { name: load.name })}
        @click=${() => this.select(load, "automatic")}
      >
        ${t("load.cancel")}
      </button>`;
    }
    if (turnOn === undefined) return nothing;
    const length = duration(minutesAfter(turnOn, "keep_on_") ?? 0, t);
    return html`<button
      type="button"
      aria-label=${t("load.turn_on_now_named", { name: load.name, duration: length })}
      @click=${() => this.select(load, turnOn)}
    >
      ${t("load.turn_on_now")} · ${length}
    </button>`;
  }

  /** The at most one line under the head: the polite Requested region, the end of a keep-on, or a hint. */
  private notes(load: LoadView, live: boolean, requested: boolean) {
    const t = this.t;
    if (live) {
      return html`<div class="note ls-state" aria-live="polite">
        ${requested ? html`${renderIcon("mdi:timer-sand")}<span>${t("load.requested")}</span>` : nothing}
      </div>`;
    }
    if (load.state === "override" && load.overrideUntilIso !== undefined) {
      return html`<div class="note ls-secondary">
        ${t("load.kept_on_until", { time: timeOfDay(load.overrideUntilIso, this.lang) })}
      </div>`;
    }
    if (this.overrideUnavailable(load)) return html`<div class="note ls-secondary">${t("load.override_unavailable")}</div>`;
    return nothing;
  }

  protected override render() {
    const load = this.load;
    if (load === undefined) return nothing;
    const t = this.t;
    const options = this.options(load);
    const usable = options.length > 0;
    // The backend sets keep_on_N while a request waits, so the request is told by its own flag.
    const requested = usable && load.turnOnRequested && (load.state === "shed" || load.state === "restoring");
    const turnOn = usable ? this.turnOnOption(load, options, requested) : undefined;
    const kept = usable && load.state === "override" && load.override?.current.startsWith("keep_on_") === true;
    const stateKey = load.state === "override" ? "load.state_kept_on" : `state.${load.state}`;
    return html`
      <div class="head">
        <span class="name">${load.name}</span>
        <ls-status-pill
          tone=${STATE_TONES[load.state] ?? "neutral"}
          icon=${STATE_ICONS[load.state] ?? "mdi:help-circle"}
          label=${t(stateKey)}
        ></ls-status-pill>
        ${this.action(load, turnOn, requested || kept)}
      </div>
      ${this.notes(load, requested || turnOn !== undefined, requested)}
    `;
  }
}
define("ls-load-row", LsLoadRow);
