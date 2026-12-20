/** The dashboard card of the household: supply, loads with overrides, pause and generators. */

import { LitElement, css, html, nothing, type TemplateResult } from "lit";
import "../components/ls-banner";
import "../components/ls-generator-controls";
import "../components/ls-load-row";
import "../components/ls-pause-control";
import "../components/ls-supply-header";
import { define, type GeneratorRequestDetail, type SelectOptionDetail } from "../components/events";
import { createTranslator, type Translator } from "../i18n";
import { haCardAvailable } from "../lib/ha-elements";
import { discoverSites, type SiteView } from "../lib/hass-model";
import { HouseholdController, selectSite } from "../lib/household-controller";
import { sharedStyles } from "../lib/styles";
import type { HassEntity, HomeAssistant } from "../types/hass";

export interface CardConfig {
  type: string;
  site?: string;
  title?: string;
  show_generators?: boolean;
  show_pause?: boolean;
}

const LABELS: Record<string, string> = {
  site: "card.site",
  title: "card.title",
  show_generators: "card.show_generators",
  show_pause: "card.show_pause",
};

export class LoadShedderHouseholdCard extends LitElement {
  static override properties = {
    _sites: { state: true },
    _config: { state: true },
  };
  static override styles = [
    sharedStyles,
    css`
      .ls-title {
        font-size: 1.2em;
        font-weight: 600;
        padding-block-end: 8px;
      }
      .ls-section {
        display: grid;
        gap: var(--ls-gap);
        padding-block-start: var(--ls-gap);
      }
    `,
  ];

  declare _sites: SiteView[];
  declare _config: CardConfig | undefined;

  private _hass: HomeAssistant | undefined;
  private _translator: Translator = createTranslator("en");
  /** The Load Shedder state objects the last render used; a change by reference means a re-render. */
  private _watch: Array<[string, HassEntity | undefined]> = [];
  private readonly _actions = new HouseholdController(this, () => this._hass);

  constructor() {
    super();
    this._sites = [];
    this._config = undefined;
  }

  static getStubConfig(): { type: string } {
    return { type: "custom:load-shedder-household-card" };
  }

  static getConfigForm() {
    const t = createTranslator(document.documentElement.lang || "en").t;
    return {
      schema: [
        { name: "site", selector: { device: { filter: { integration: "load_shedder" } } } },
        { name: "title", selector: { text: {} } },
        { name: "show_generators", selector: { boolean: {} } },
        { name: "show_pause", selector: { boolean: {} } },
      ],
      computeLabel: (schema: { name: string }): string => t(LABELS[schema.name] ?? schema.name),
    };
  }

  setConfig(config: CardConfig): void {
    if (config === null || typeof config !== "object") throw new Error("Invalid configuration");
    this._config = { ...config };
    this._actions.error = undefined;
  }

  set hass(hass: HomeAssistant) {
    const previous = this._hass;
    this._hass = hass;
    const same =
      previous !== undefined &&
      previous.entities === hass.entities &&
      previous.devices === hass.devices &&
      previous.language === hass.language &&
      this._watch.every(([id, state]) => hass.states?.[id] === state);
    if (same) return;
    if (previous?.language !== hass.language) this._translator = createTranslator(hass.language);
    this._watch = Object.values(hass.entities ?? {})
      .filter((entry) => entry.platform === "load_shedder")
      .map((entry) => [entry.entity_id, hass.states?.[entry.entity_id]]);
    this._sites = discoverSites(hass);
  }

  getCardSize(): number {
    const site = this._site();
    if (site === undefined) return 2;
    return 2 + site.loads.length + (this._showGenerators() ? site.generators.length : 0) + (this._showPause() ? 1 : 0);
  }

  getGridOptions(): { columns: 12; min_columns: 6; rows: "auto" } {
    return { columns: 12, min_columns: 6, rows: "auto" };
  }

  private _showGenerators(): boolean {
    return this._config?.show_generators !== false;
  }

  private _showPause(): boolean {
    return this._config?.show_pause !== false;
  }

  private _site(): SiteView | undefined {
    return selectSite(this._sites, this._config?.site, this._hass?.devices);
  }

  private _frame(inner: TemplateResult): TemplateResult {
    const content = html`<div class="ls-container">${inner}</div>`;
    return haCardAvailable() ? html`<ha-card>${content}</ha-card>` : html`<div class="ls-plain-card">${content}</div>`;
  }

  protected override willUpdate(): void {
    this.setAttribute("dir", this._translator.dir);
  }

  protected override render() {
    if (this._hass === undefined || this._config === undefined) return nothing;
    const { t, lang } = this._translator;
    const site = this._site();
    if (site === undefined) {
      const key = this._sites.length === 0 || !this._config.site ? "common.not_set_up" : "common.site_missing";
      return this._frame(html`<ls-banner kind="info" .text=${t(key)}></ls-banner>`);
    }
    const hint =
      this._config.site || this._sites.length < 2
        ? nothing
        : html`<ls-banner
            kind="info"
            .text=${`${t("common.several_sites")} ${t("common.showing_site", { name: site.name })}`}
          ></ls-banner>`;
    const error =
      this._actions.error === undefined
        ? nothing
        : html`<ls-banner
            kind="warning"
            .text=${this._actions.error === "" ? t("common.error_generic") : t("common.error", { message: this._actions.error })}
          ></ls-banner>`;
    return this._frame(html`
      <div
        @ls-select-option=${(e: CustomEvent<SelectOptionDetail>) => this._actions.onSelect(e)}
        @ls-generator-request=${(e: CustomEvent<GeneratorRequestDetail>) => this._actions.onGenerator(e)}
      >
        <div class="ls-title">${this._config.title ?? site.name}</div>
        ${hint}${error}
        <ls-supply-header .site=${site} .t=${t}></ls-supply-header>
        <div class="ls-section ls-grid">
          ${site.loads.map(
            (load) => html`<ls-load-row .load=${load} .now=${this._actions.now} .t=${t} .lang=${lang}></ls-load-row>`
          )}
        </div>
        ${
          this._showPause() && site.pause !== undefined
            ? html`<div class="ls-section">
                <ls-pause-control .pause=${site.pause} .t=${t}></ls-pause-control>
              </div>`
            : nothing
        }
        ${
          this._showGenerators() && site.generators.length > 0
            ? html`<div class="ls-section ls-grid">
                ${site.generators.map(
                  (generator) => html`<ls-generator-controls .generator=${generator} .t=${t}></ls-generator-controls>`
                )}
              </div>`
            : nothing
        }
      </div>
    `);
  }
}
define("load-shedder-household-card", LoadShedderHouseholdCard);
