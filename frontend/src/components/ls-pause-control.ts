import { LitElement, html, nothing } from "lit";
import type { Translate } from "../i18n";
import { pauseLabel } from "../lib/format";
import { renderIcon } from "../lib/ha-elements";
import type { SelectView } from "../lib/hass-model";
import { sharedStyles } from "../lib/styles";
import { define, fire, type SelectOptionDetail } from "./events";

export class LsPauseControl extends LitElement {
  static override properties = {
    pause: { attribute: false },
    t: { attribute: false },
  };
  static override styles = sharedStyles;

  declare pause: SelectView | undefined;
  declare t: Translate;

  constructor() {
    super();
    this.t = (key) => key;
  }

  protected override render() {
    const pause = this.pause;
    if (pause === undefined) return nothing;
    const t = this.t;
    if (!pause.available || pause.options.length === 0) {
      return html`<div class="ls-row ls-secondary">
        ${renderIcon("mdi:alert-circle-outline")}<span>${t("pause.title")}: ${t("common.unavailable")}</span>
      </div>`;
    }
    const paused = pause.current !== "automatic";
    // "automatic" (resume) first, then the pause durations in the order the entity lists them.
    const options = [...pause.options].sort((a, b) => Number(b === "automatic") - Number(a === "automatic"));
    return html`
      <div class="ls-row"><span class="ls-grow">${t("pause.title")}</span></div>
      ${paused ? html`<div class="ls-row ls-state ls-state-shed">${renderIcon("mdi:pause")}<span>${t("pause.active")}</span></div>` : nothing}
      <div class="ls-row" role="group" aria-label=${t("pause.title")}>
        ${options.map(
          (option) =>
            html`<button
              type="button"
              aria-pressed=${pause.current === option ? "true" : "false"}
              @click=${() => fire<SelectOptionDetail>(this, "ls-select-option", { entityId: pause.entityId, option })}
            >
              ${pauseLabel(option, t)}
            </button>`
        )}
      </div>
    `;
  }
}
define("ls-pause-control", LsPauseControl);
