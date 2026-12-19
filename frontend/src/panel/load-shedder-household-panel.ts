/** The sidebar panel of the household: the card's content plus tier grouping, recent actions and live feed status. */

import { LitElement, css, html, nothing, type TemplateResult } from "lit";
import "../components/ls-banner";
import "../components/ls-generator-controls";
import "../components/ls-load-row";
import "../components/ls-pause-control";
import "../components/ls-supply-header";
import { define, fire, type GeneratorRequestDetail, type SelectOptionDetail } from "../components/events";
import { createTranslator, type Translator } from "../i18n";
import { renderIcon } from "../lib/ha-elements";
import { discoverSites, type LoadView, type SiteView } from "../lib/hass-model";
import { HouseholdController } from "../lib/household-controller";
import { sharedStyles } from "../lib/styles";
import type { HassEntity, HomeAssistant } from "../types/hass";
import { fetchVersion, subscribeStatus, type FeedSite, type StatusPayload } from "./ws";

const RETRY_BASE_MS = 1000;
const RETRY_CAP_MS = 30_000;

interface TierGroup {
  level: number;
  name: string;
  loads: LoadView[];
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

/** A feed site with its lists present: a malformed one must not break the render. */
function normaliseSite(site: Record<string, unknown>): FeedSite {
  const list = (value: unknown): unknown[] => (Array.isArray(value) ? value.filter(isObject) : []);
  return { ...site, loads: list(site["loads"]), recent: list(site["recent"]) } as unknown as FeedSite;
}

function timeText(iso: string, lang: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  try {
    return new Intl.DateTimeFormat(lang, { timeStyle: "short" }).format(date);
  } catch {
    return new Intl.DateTimeFormat("en", { timeStyle: "short" }).format(date);
  }
}

export class LoadShedderHouseholdPanel extends LitElement {
  static override properties = {
    narrow: { type: Boolean },
    route: { attribute: false },
    panel: { attribute: false },
    _sites: { state: true },
    _selected: { state: true },
    _feed: { state: true },
    _build: { state: true },
    _lost: { state: true },
  };
  static override styles = [
    sharedStyles,
    css`
      :host {
        display: block;
        min-block-size: 100%;
        background: var(--primary-background-color, transparent);
      }
      .ls-header {
        display: flex;
        align-items: center;
        gap: var(--ls-gap);
        min-block-size: 56px;
        padding-inline: 8px;
        background: var(--app-header-background-color, var(--ls-surface));
        color: var(--app-header-text-color, var(--ls-text));
        border-block-end: 1px solid var(--ls-divider);
      }
      .ls-header-title {
        flex: 1 1 auto;
        min-inline-size: 0;
        font-size: 1.2em;
        font-weight: 600;
        overflow-wrap: anywhere;
      }
      select {
        box-sizing: border-box;
        min-block-size: 48px;
        padding-inline: 12px;
        font: inherit;
        color: var(--ls-text);
        background: var(--ls-surface);
        border: 1px solid var(--ls-divider);
        border-radius: var(--ls-radius);
      }
      .ls-body {
        display: grid;
        gap: var(--ls-gap);
        max-inline-size: 960px;
        margin-inline: auto;
        padding-block: 16px;
        padding-inline: 16px;
      }
      h2,
      h3 {
        margin: 0;
        padding-block-start: 8px;
        font-size: 1.05em;
      }
      h2 {
        font-size: 1.2em;
      }
      ul {
        margin: 0;
        padding: 0;
        list-style: none;
        display: grid;
        gap: 4px;
      }
      li {
        display: flex;
        flex-wrap: wrap;
        gap: var(--ls-gap);
        min-block-size: 48px;
        align-items: center;
        overflow-wrap: anywhere;
      }
      .ls-time {
        color: var(--ls-text-secondary);
        font-variant-numeric: tabular-nums;
      }
    `,
  ];

  declare narrow: boolean;
  declare route: unknown;
  declare panel: unknown;
  declare _sites: SiteView[];
  declare _selected: string | undefined;
  declare _feed: StatusPayload | undefined;
  /** The build id of the integration's bundled frontend; empty while unknown or when there is none. */
  declare _build: string;
  declare _lost: boolean;

  /** Reloads the page; replaceable so tests do not navigate. */
  reload: () => void = () => location.reload();

  private _hass: HomeAssistant | undefined;
  private _translator: Translator = createTranslator("en");
  private _watch: Array<[string, HassEntity | undefined]> = [];
  private readonly _actions = new HouseholdController(this, () => this._hass);
  /** Bumped on every start and stop: a subscription that resolves under an older value ends itself. */
  private _generation = 0;
  private _running = false;
  private _unsubscribe: (() => void) | undefined;
  private _retry: ReturnType<typeof setTimeout> | undefined;
  private _attempt = 0;
  private _feedVersion: string | undefined;
  /** Set by each (re)subscribe: the first event after it re-reads the build id. */
  private _firstEvent = false;

  constructor() {
    super();
    this.narrow = false;
    this._sites = [];
    this._selected = undefined;
    this._feed = undefined;
    this._build = "";
    this._lost = false;
  }

  set hass(hass: HomeAssistant) {
    const previous = this._hass;
    this._hass = hass;
    this._start();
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

  override connectedCallback(): void {
    super.connectedCallback();
    this._start();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this._stop();
  }

  /** Subscribe to the feed (once per connection) and read the build id. */
  private _start(): void {
    const hass = this._hass;
    if (this._running || hass === undefined || !this.isConnected) return;
    this._running = true;
    this._connect(hass, ++this._generation);
    this._readBuild(hass, this._generation);
  }

  private _stop(): void {
    this._running = false;
    this._generation += 1;
    if (this._retry !== undefined) clearTimeout(this._retry);
    this._retry = undefined;
    this._unsubscribe?.();
    this._unsubscribe = undefined;
    this._attempt = 0;
    this._feedVersion = undefined;
    this._firstEvent = false;
  }

  private _connect(hass: HomeAssistant, generation: number): void {
    this._firstEvent = true;
    subscribeStatus(hass, undefined, (payload) => {
      if (generation === this._generation) this._onFeed(payload, hass);
    }).then(
      (unsubscribe) => {
        if (generation !== this._generation) {
          // The panel went away while the subscription was being set up.
          unsubscribe();
          return;
        }
        this._unsubscribe = unsubscribe;
        this._attempt = 0;
        this._lost = false;
      },
      () => {
        if (generation !== this._generation) return;
        this._lost = true;
        const delay = Math.min(RETRY_BASE_MS * 2 ** this._attempt, RETRY_CAP_MS);
        this._attempt += 1;
        this._retry = setTimeout(() => {
          this._retry = undefined;
          if (generation === this._generation) this._connect(this._hass ?? hass, generation);
        }, delay);
      }
    );
  }

  private _readBuild(hass: HomeAssistant, generation: number): void {
    fetchVersion(hass).then(
      (info) => {
        if (generation === this._generation && typeof info?.build === "string") this._build = info.build;
      },
      () => undefined // Without the build id the banner cannot show; the panel still works.
    );
  }

  private _onFeed(payload: StatusPayload, hass: HomeAssistant): void {
    if (payload === null || typeof payload !== "object" || !Array.isArray(payload.sites)) return;
    this._lost = false;
    this._feed = { ...payload, sites: (payload.sites as unknown[]).filter(isObject).map(normaliseSite) };
    // A new bundle may come with an update or a restart: ask for its build id again after each (re)subscribe
    // and whenever the integration version changes.
    if (this._firstEvent || (this._feedVersion !== undefined && this._feedVersion !== payload.version)) {
      this._readBuild(this._hass ?? hass, this._generation);
    }
    this._firstEvent = false;
    this._feedVersion = payload.version;
  }

  private _site(): SiteView | undefined {
    return this._sites.find((s) => s.deviceId === this._selected) ?? this._sites[0];
  }

  /**
   * The feed's picture of a site, matched by config entry id. Only when the device has no such identifier is the
   * name used (or the only feed site when there is one site on each side): names collide and users rename devices.
   */
  private _feedSite(site: SiteView): FeedSite | undefined {
    const sites = this._feed?.sites ?? [];
    if (site.entryId !== undefined) return sites.find((s) => s.entry_id === site.entryId);
    return (
      sites.find((s) => s.name === site.name) ?? (sites.length === 1 && this._sites.length === 1 ? sites[0] : undefined)
    );
  }

  /** Group the loads by tier: the feed names the tier of a load, the entity attributes are the fallback. */
  private _groups(site: SiteView, feed: FeedSite | undefined): TierGroup[] {
    const groups = new Map<number, TierGroup>();
    for (const load of site.loads) {
      // By subentry id; the name only for a load device without that identifier (it can be renamed or repeated).
      const known =
        load.subentryId !== undefined
          ? feed?.loads.find((item) => item.id === load.subentryId)
          : feed?.loads.find((item) => item.name === load.name);
      const level = known?.tier_level ?? load.tierLevel;
      const name = known?.tier ?? load.tierName;
      const group = groups.get(level) ?? { level, name: "", loads: [] };
      if (group.name === "") group.name = name;
      group.loads.push(load);
      groups.set(level, group);
    }
    return [...groups.values()].sort((a, b) => a.level - b.level);
  }

  protected override willUpdate(): void {
    this.setAttribute("dir", this._translator.dir);
  }

  private _header(site: SiteView | undefined): TemplateResult {
    const { t } = this._translator;
    return html`<div class="ls-header">
      ${
        this.narrow
          ? html`<button
              type="button"
              aria-label=${t("panel.menu")}
              @click=${() => fire(this, "hass-toggle-menu", undefined)}
            >
              ${renderIcon("mdi:menu")}
            </button>`
          : nothing
      }
      <div class="ls-header-title">${site?.name ?? "Load Shedder"}</div>
      ${
        this._sites.length > 1
          ? html`<select
              aria-label=${t("panel.site")}
              @change=${(e: Event) => (this._selected = (e.target as HTMLSelectElement).value)}
            >
              ${this._sites.map(
                (s) => html`<option value=${s.deviceId} ?selected=${s.deviceId === site?.deviceId}>${s.name}</option>`
              )}
            </select>`
          : nothing
      }
    </div>`;
  }

  private _banners(): TemplateResult {
    const { t } = this._translator;
    const mismatch = this._build !== "" && this._build !== __BUILD_ID__;
    return html`
      ${
        mismatch
          ? html`<div class="ls-banner" role="status">
              ${renderIcon("mdi:alert-circle-outline")}<span class="ls-grow">${t("banner.reload_needed")}</span>
              <button type="button" @click=${() => this.reload()}>${t("banner.reload")}</button>
            </div>`
          : nothing
      }
      ${this._lost ? html`<ls-banner kind="warning" .text=${t("banner.connection_lost")}></ls-banner>` : nothing}
      ${
        this._actions.error === undefined
          ? nothing
          : html`<ls-banner
              kind="warning"
              .text=${this._actions.error === "" ? t("common.error_generic") : t("common.error", { message: this._actions.error })}
            ></ls-banner>`
      }
      ${
        this._feed === undefined && !this._lost
          ? html`<ls-banner kind="info" .text=${t("panel.connecting")}></ls-banner>`
          : nothing
      }
    `;
  }

  protected override render() {
    if (this._hass === undefined) return nothing;
    const { t, lang } = this._translator;
    const site = this._site();
    if (site === undefined) {
      return html`${this._header(undefined)}
        <div class="ls-body"><ls-banner kind="info" .text=${t("common.not_set_up")}></ls-banner></div>`;
    }
    const feed = this._feedSite(site);
    const groups = this._groups(site, feed);
    const recent = feed?.recent ?? [];
    return html`
      ${this._header(site)}
      <div
        class="ls-body ls-container"
        @ls-select-option=${(e: CustomEvent<SelectOptionDetail>) => this._actions.onSelect(e)}
        @ls-generator-request=${(e: CustomEvent<GeneratorRequestDetail>) => this._actions.onGenerator(e)}
      >
        ${this._banners()}
        <ls-supply-header .site=${site} .t=${t}></ls-supply-header>
        ${site.pause === undefined ? nothing : html`<ls-pause-control .pause=${site.pause} .t=${t}></ls-pause-control>`}
        ${
          site.generators.length === 0
            ? nothing
            : html`<div class="ls-grid">
                ${site.generators.map(
                  (generator) => html`<ls-generator-controls .generator=${generator} .t=${t}></ls-generator-controls>`
                )}
              </div>`
        }
        <h2>${t("loads.title")}</h2>
        ${site.loads.length === 0 ? html`<div class="ls-secondary">${t("loads.empty")}</div>` : nothing}
        ${groups.map(
          (group) =>
            html`<h3>${group.name === "" ? t("tier.none") : t("tier.heading", { name: group.name })}</h3>
              <div class="ls-grid">
                ${group.loads.map(
                  (load) =>
                    html`<ls-load-row .load=${load} .now=${this._actions.now} .t=${t} .lang=${lang}></ls-load-row>`
                )}
              </div>`
        )}
        <h2>${t("recent.title")}</h2>
        ${
          recent.length === 0
            ? html`<div class="ls-secondary">${t("recent.empty")}</div>`
            : html`<ul>
                ${recent.map(
                  (item) =>
                    html`<li><span class="ls-time">${timeText(item.time, lang)}</span><span>${item.text}</span></li>`
                )}
              </ul>`
        }
      </div>
    `;
  }
}
define("load-shedder-household-panel", LoadShedderHouseholdPanel);
