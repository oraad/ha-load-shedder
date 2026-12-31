import { LitElement, html, nothing } from "lit";
import type { Translate } from "../i18n";
import type { GeneratorView } from "../lib/hass-model";
import { sharedStyles } from "../lib/styles";
import { define, fire, type GeneratorRequestDetail } from "./events";
import "./ls-status-pill";
import type { LsTone } from "./ls-status-pill";

const STATE_TONES: Record<string, LsTone> = { running: "ok", failed: "error", unavailable: "neutral" };

const STATE_ICONS: Record<string, string> = {
  idle: "mdi:generator-stationary",
  start_requested: "mdi:clock-outline",
  starting: "mdi:clock-outline",
  running: "mdi:play",
  cooldown: "mdi:pause",
  failed: "mdi:close-circle",
  unavailable: "mdi:alert-circle-outline",
};

export class LsGeneratorControls extends LitElement {
  static override properties = {
    generator: { attribute: false },
    t: { attribute: false },
  };
  static override styles = sharedStyles;

  declare generator: GeneratorView | undefined;
  declare t: Translate;

  constructor() {
    super();
    this.t = (key) => key;
  }

  private request(kind: "start" | "stop"): void {
    if (this.generator === undefined) return;
    fire<GeneratorRequestDetail>(this, "ls-generator-request", { deviceId: this.generator.deviceId, kind });
  }

  protected override render() {
    const generator = this.generator;
    if (generator === undefined) return nothing;
    const t = this.t;
    const key = `generator.state.${generator.state}`;
    const label = t(key) === key ? generator.state : t(key);
    return html`
      <div class="ls-row">
        <span class="ls-grow">${generator.name}</span>
        <ls-status-pill
          tone=${STATE_TONES[generator.state] ?? "neutral"}
          icon=${STATE_ICONS[generator.state] ?? "mdi:help-circle"}
          label=${label}
        ></ls-status-pill>
      </div>
      ${
        generator.mayStart
          ? html`<div class="ls-row">
              <button
                type="button"
                aria-label=${`${t("generator.start")}: ${generator.name}`}
                @click=${() => this.request("start")}
              >
                ${t("generator.start")}
              </button>
              <button
                type="button"
                aria-label=${`${t("generator.stop")}: ${generator.name}`}
                @click=${() => this.request("stop")}
              >
                ${t("generator.stop")}
              </button>
            </div>`
          : nothing
      }
    `;
  }
}
define("ls-generator-controls", LsGeneratorControls);
