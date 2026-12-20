/** The administrator panel at /load-shedder-admin: overview, decision trace and the maintenance actions of one site. */

import { LitElement, css, html, nothing, type TemplateResult } from "lit";
import "../components/ls-banner";
import { define, fire } from "../components/events";
import { createTranslator, type Translator } from "../i18n";
import { timeOfDay } from "../lib/format";
import { renderIcon } from "../lib/ha-elements";
import { errorMessage } from "../lib/household-controller";
import { fetchVersion } from "../panel/ws";
import type { HomeAssistant } from "../types/hass";
import { adminStyles } from "./admin-styles";
import "./ls-admin-confirm";
import "./ls-admin-overview";
import "./ls-admin-trace";
import type { AdminActionDetail } from "./ls-admin-overview";
import {
  exportConfig,
  listSites,
  subscribeOverview,
  subscribeTrace,
  type AdminOverview,
  type AdminSite,
  type OverviewEvent,
  type TraceEvent,
  type TraceRecord,
} from "./ws";

const RETRY_BASE_MS = 1000;
const RETRY_CAP_MS = 30_000;
const TICK_MS = 30_000;
const REVOKE_DELAY_MS = 1000;
/** The trace the panel keeps: the backend bounds its own list, this only guards a long-open page. */
const MAX_RECORDS = 1000;

type Tab = "overview" | "trace";
type Pending = { kind: "release_all" } | { kind: "monitor_only"; enabled: boolean };

/** `Home #1` → `home-1`; a name without latin letters or digits gives `site`. */
export function slugify(name: string): string {
  return (
    name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "site"
  );
}

/** The local calendar date as YYYY-MM-DD. */
export function localDate(date: Date): string {
  const pad = (n: number): string => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export class LoadShedderAdminPanel extends LitElement {
  static override properties = {
    narrow: { type: Boolean },
    route: { attribute: false },
    panel: { attribute: false },
    _sites: { state: true },
    _selected: { state: true },
    _overview: { state: true },
    _records: { state: true },
    _tab: { state: true },
    _removed: { state: true },
    _missing: { state: true },
    _lost: { state: true },
    _build: { state: true },
    _error: { state: true },
    _pending: { state: true },
  };
  static override styles = [
    ...adminStyles,
    css`
      :host {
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
      .ls-body {
        display: grid;
        gap: var(--ls-gap);
        max-inline-size: 1100px;
        margin-inline: auto;
        padding-block: 16px;
        padding-inline: 16px;
      }
      .ls-toolbar,
      .ls-tabs,
      .ls-status {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: var(--ls-gap);
      }
      .ls-toolbar button,
      .ls-tabs button,
      .ls-header button {
        min-block-size: 48px;
        min-inline-size: 48px;
      }
      .ls-tabs button[aria-selected="true"] {
        font-weight: 700;
        border-block-end: 3px solid var(--ls-accent);
      }
      .ls-state {
        display: inline-flex;
        align-items: center;
        gap: 4px;
      }
    `,
  ];

  declare narrow: boolean;
  declare route: unknown;
  declare panel: unknown;
  declare _sites: AdminSite[] | undefined;
  declare _selected: string | undefined;
  declare _overview: AdminOverview | undefined;
  declare _records: TraceRecord[];
  declare _tab: Tab;
  declare _removed: boolean;
  /** The address names a site that is not loaded; the first site is shown instead. */
  declare _missing: boolean;
  declare _lost: boolean;
  /** The build id of the integration's bundled frontend; empty while unknown. */
  declare _build: string;
  declare _error: string | undefined;
  declare _pending: Pending | undefined;

  /** Reloads the page; replaceable so tests do not navigate. */
  reload: () => void = () => location.reload();

  private _hass: HomeAssistant | undefined;
  private _translator: Translator = createTranslator("en");
  private _now = new Date();
  private _clock: ReturnType<typeof setInterval> | undefined;
  private _running = false;
  /** Bumped on every (re)open and stop: a subscription that resolves under an older value ends itself. */
  private _generation = 0;
  private _unsubs: Array<() => void> = [];
  private _retry: ReturnType<typeof setTimeout> | undefined;
  private _attempt = 0;
  private _trigger: HTMLElement | undefined;
  private _listening: HomeAssistant["connection"] | undefined;
  private readonly _onDisconnected = (): void => {
    if (this._running) this._lost = true;
  };
  private readonly _onReady = (): void => {
    const hass = this._hass;
    const entry = this._selected;
    if (!this._running || hass === undefined) return;
    this._readBuild(hass);
    if (entry !== undefined) this._open(hass, entry);
  };

  constructor() {
    super();
    this.narrow = false;
    this._sites = undefined;
    this._selected = undefined;
    this._overview = undefined;
    this._records = [];
    this._tab = "overview";
    this._removed = false;
    this._missing = false;
    this._lost = false;
    this._build = "";
    this._error = undefined;
    this._pending = undefined;
  }

  set hass(hass: HomeAssistant) {
    if (this._hass?.language !== hass.language) this._translator = createTranslator(hass.language);
    this._hass = hass;
    this._start();
    this.requestUpdate();
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this._start();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this._stop();
  }

  private _start(): void {
    const hass = this._hass;
    if (this._running || hass === undefined || !this.isConnected || hass.user?.is_admin === false) return;
    this._running = true;
    this._listening = hass.connection;
    this._listening?.addEventListener?.("disconnected", this._onDisconnected);
    this._listening?.addEventListener?.("ready", this._onReady);
    this._clock = setInterval(() => {
      this._now = new Date();
      this.requestUpdate();
    }, TICK_MS);
    this._readBuild(hass);
    const generation = this._generation;
    listSites(hass).then(
      (sites) => {
        if (generation !== this._generation || !this._running) return;
        this._sites = [...sites].sort((a, b) => a.name.localeCompare(b.name));
        const wanted = new URLSearchParams(location.search).get("config_entry");
        const named = this._sites.find((s) => s.entry_id === wanted);
        this._missing = wanted !== null && named === undefined && this._sites.length > 0;
        const first = named ?? this._sites[0];
        if (first !== undefined) this._select(first.entry_id);
      },
      (error: unknown) => {
        if (generation !== this._generation) return;
        this._sites = [];
        this._error = errorMessage(error);
      }
    );
  }

  private _stop(): void {
    this._running = false;
    this._generation += 1;
    this._listening?.removeEventListener?.("disconnected", this._onDisconnected);
    this._listening?.removeEventListener?.("ready", this._onReady);
    this._listening = undefined;
    if (this._clock !== undefined) clearInterval(this._clock);
    this._clock = undefined;
    this._closeSubscriptions();
    this._attempt = 0;
  }

  private _closeSubscriptions(): void {
    if (this._retry !== undefined) clearTimeout(this._retry);
    this._retry = undefined;
    const unsubs = this._unsubs;
    this._unsubs = [];
    for (const unsubscribe of unsubs) {
      try {
        // The socket may already be gone after a reconnect; ending is best effort.
        void Promise.resolve(unsubscribe()).catch(() => undefined);
      } catch {
        // Nothing to end.
      }
    }
  }

  private _select(entryId: string): void {
    const hass = this._hass;
    this._selected = entryId;
    this._overview = undefined;
    this._records = [];
    this._removed = false;
    this._pending = undefined;
    if (hass !== undefined) this._open(hass, entryId);
  }

  /** (Re)subscribe both feeds of a site, closing the previous ones first. */
  private _open(hass: HomeAssistant, entryId: string): void {
    this._closeSubscriptions();
    const generation = ++this._generation;
    this._attempt = 0;
    this._connect(hass, entryId, generation);
  }

  private _connect(hass: HomeAssistant, entryId: string, generation: number): void {
    const live = (): boolean => generation === this._generation;
    // Every attempt starts from the whole log again: records a failed attempt delivered would otherwise repeat.
    this._records = [];
    Promise.allSettled([
      subscribeOverview(hass, entryId, (event) => {
        if (live()) this._onOverview(event);
      }),
      subscribeTrace(hass, entryId, (event) => {
        if (live()) this._onTrace(event);
      }),
    ]).then((results) => {
      const unsubs = results.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
      if (!live()) {
        // The site changed or the panel went away while subscribing.
        for (const unsubscribe of unsubs) unsubscribe();
        return;
      }
      if (unsubs.length === results.length) {
        this._unsubs = unsubs;
        this._attempt = 0;
        this._lost = false;
        return;
      }
      for (const unsubscribe of unsubs) unsubscribe();
      this._lost = true;
      const delay = Math.min(RETRY_BASE_MS * 2 ** this._attempt, RETRY_CAP_MS);
      this._attempt += 1;
      this._retry = setTimeout(() => {
        this._retry = undefined;
        if (live()) this._connect(this._hass ?? hass, entryId, generation);
      }, delay);
    });
  }

  private _readBuild(hass: HomeAssistant): void {
    const generation = this._generation;
    fetchVersion(hass).then(
      (info) => {
        if (this._running && typeof info?.build === "string") this._build = info.build;
      },
      () => undefined // Without the build id the banner cannot show; the panel still works.
    );
  }

  private _onOverview(event: OverviewEvent): void {
    this._lost = false;
    if ("removed" in event) {
      this._removed = true;
      this._overview = undefined;
      return;
    }
    this._overview = event;
  }

  private _onTrace(event: TraceEvent): void {
    this._lost = false;
    if (event.removed === true) return;
    const records = event.reset === true ? event.records : [...this._records, ...event.records];
    this._records = records.length > MAX_RECORDS ? records.slice(-MAX_RECORDS) : records;
  }

  private _siteName(): string {
    return this._overview?.name ?? this._sites?.find((s) => s.entry_id === this._selected)?.name ?? "";
  }

  private async _service(
    service: string,
    data: Record<string, unknown>,
    target?: { entity_id: string }
  ): Promise<void> {
    try {
      await this._hass?.callService("load_shedder", service, data, target, false);
      this._error = undefined;
    } catch (error) {
      const message = errorMessage(error);
      this._error =
        message === "" ? this._translator.t("common.error_generic") : this._translator.t("common.error", { message });
    }
  }

  private _ask(pending: Pending, event: Event): void {
    this._trigger = event.currentTarget as HTMLElement;
    this._pending = pending;
  }

  private async _closeConfirm(): Promise<void> {
    const trigger = this._trigger;
    this._pending = undefined;
    this._trigger = undefined;
    await this.updateComplete;
    if (trigger?.isConnected) trigger.focus();
  }

  private async _confirmed(): Promise<void> {
    const pending = this._pending;
    const entry = this._selected;
    if (pending === undefined || entry === undefined) return;
    await this._closeConfirm();
    if (pending.kind === "release_all") await this._service("release_all", { config_entry_id: entry });
    else await this._service("set_monitor_only", { config_entry_id: entry, enabled: pending.enabled });
  }

  private _onAction(event: CustomEvent<AdminActionDetail>): void {
    const { action, entityId } = event.detail;
    void this._service(action, {}, { entity_id: entityId });
  }

  private async _export(): Promise<void> {
    const hass = this._hass;
    const entry = this._selected;
    if (hass === undefined || entry === undefined) return;
    try {
      const document_ = await exportConfig(hass, entry);
      const blob = new Blob([JSON.stringify(document_, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `load-shedder-${slugify(this._siteName())}-${localDate(new Date())}.json`;
      link.hidden = true;
      document.body.append(link);
      link.click();
      link.remove();
      // Some browsers read the URL after the click returns; revoke it only later.
      setTimeout(() => URL.revokeObjectURL(url), REVOKE_DELAY_MS);
      this._error = undefined;
    } catch (error) {
      this._error = this._translator.t("admin.export.failed", { message: errorMessage(error) });
    }
  }

  protected override willUpdate(): void {
    this.setAttribute("dir", this._translator.dir);
  }

  private _header(): TemplateResult {
    const { t } = this._translator;
    const sites = this._sites ?? [];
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
      <div class="ls-header-title">
        ${t("admin.title")}${this._siteName() === "" ? nothing : html` · ${this._siteName()}`}
      </div>
      ${
        sites.length > 1
          ? html`<select
              aria-label=${t("admin.site")}
              @change=${(e: Event) => {
                this._missing = false;
                this._select((e.target as HTMLSelectElement).value);
              }}
            >
              ${sites.map(
                (s) => html`<option value=${s.entry_id} ?selected=${s.entry_id === this._selected}>${s.name}</option>`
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
          ? html`<ls-banner
              kind="warning"
              .text=${t("banner.reload_needed")}
              .actionLabel=${t("banner.reload")}
              @ls-banner-action=${() => this.reload()}
            ></ls-banner>`
          : nothing
      }
      ${this._lost ? html`<ls-banner kind="warning" .text=${t("banner.connection_lost")}></ls-banner>` : nothing}
      ${this._error === undefined ? nothing : html`<ls-banner kind="warning" .text=${this._error}></ls-banner>`}
      ${this._removed ? html`<ls-banner kind="warning" .text=${t("admin.banner.removed")}></ls-banner>` : nothing}
      ${this._missing ? html`<ls-banner kind="warning" .text=${t("admin.banner.site_not_loaded")}></ls-banner>` : nothing}
      ${
        this._overview?.monitor_only === true
          ? html`<ls-banner kind="info" .text=${t("admin.banner.monitor_only")}></ls-banner>`
          : nothing
      }
    `;
  }

  private _statusLine(overview: AdminOverview): TemplateResult {
    const { t, lang } = this._translator;
    const chip = (icon: string, label: string): TemplateResult =>
      html`<span class="ls-state">${renderIcon(icon)}<span>${label}</span></span>`;
    return html`<div class="ls-status">
      ${
        overview.overload
          ? chip("mdi:alert-circle-outline", t("admin.status.overload"))
          : chip("mdi:check-circle", t("admin.status.no_overload"))
      }
      ${chip("mdi:stairs-down", t("admin.status.shed_level", { level: overview.shed_level }))}
      ${
        overview.paused_until === null || overview.paused_until === undefined
          ? nothing
          : chip("mdi:pause-circle", t("admin.status.paused_until", { time: timeOfDay(overview.paused_until, lang) }))
      }
      ${overview.release_active ? chip("mdi:clock-outline", t("admin.status.release_active")) : nothing}
    </div>`;
  }

  private _toolbar(overview: AdminOverview): TemplateResult {
    const { t } = this._translator;
    const anyShed = overview.loads.some((load) => load.state === "shed");
    const monitor = overview.monitor_only;
    return html`<div class="ls-toolbar">
      <button
        type="button"
        role="switch"
        aria-checked=${monitor ? "true" : "false"}
        @click=${(e: Event) => this._ask({ kind: "monitor_only", enabled: !monitor }, e)}
      >
        ${renderIcon(monitor ? "mdi:toggle-switch" : "mdi:toggle-switch-off-outline")}
        ${t("admin.toolbar.monitor_only")}: ${monitor ? t("admin.toolbar.on") : t("admin.toolbar.off")}
      </button>
      ${
        overview.release_active
          ? html`<button
              type="button"
              @click=${() => void this._service("cancel_release", { config_entry_id: overview.entry_id })}
            >
              ${renderIcon("mdi:close-circle-outline")} ${t("admin.action.cancel_release")}
            </button>`
          : html`<button
                type="button"
                ?disabled=${!anyShed}
                @click=${(e: Event) => this._ask({ kind: "release_all" }, e)}
              >
                ${renderIcon("mdi:power-plug")} ${t("admin.action.release_all")}
              </button>
              ${anyShed ? nothing : html`<span class="ls-secondary">${t("admin.release.none_shed")}</span>`}`
      }
      <button type="button" @click=${() => void this._export()}>
        ${renderIcon("mdi:download")} ${t("admin.action.export")}
      </button>
    </div>`;
  }

  private _confirm(): TemplateResult {
    const { t } = this._translator;
    const pending = this._pending;
    const body =
      pending === undefined
        ? ""
        : pending.kind === "release_all"
          ? t("admin.confirm.release_all")
          : t(pending.enabled ? "admin.confirm.monitor_only_on" : "admin.confirm.monitor_only_off");
    const title =
      pending === undefined
        ? ""
        : pending.kind === "release_all"
          ? t("admin.action.release_all")
          : t(pending.enabled ? "admin.action.monitor_only_on" : "admin.action.monitor_only_off");
    return html`<ls-admin-confirm
      .open=${pending !== undefined}
      .title=${title}
      .body=${body}
      .confirmLabel=${t("admin.action.confirm")}
      .cancelLabel=${t("admin.action.cancel")}
      @ls-confirm=${() => void this._confirmed()}
      @ls-cancel=${() => void this._closeConfirm()}
    ></ls-admin-confirm>`;
  }

  private _tabs(): TemplateResult {
    const { t } = this._translator;
    const tab = (id: Tab, label: string): TemplateResult =>
      html`<button
        type="button"
        role="tab"
        aria-selected=${this._tab === id ? "true" : "false"}
        @click=${() => (this._tab = id)}
      >
        ${label}
      </button>`;
    return html`<div class="ls-tabs" role="tablist">
      ${tab("overview", t("admin.tab.overview"))} ${tab("trace", t("admin.tab.trace"))}
    </div>`;
  }

  private _content(): TemplateResult {
    const { t, lang } = this._translator;
    const sites = this._sites;
    if (sites === undefined) return html`<ls-banner kind="info" .text=${t("admin.sites_loading")}></ls-banner>`;
    if (sites.length === 0) return html`<ls-banner kind="info" .text=${t("admin.sites_empty")}></ls-banner>`;
    const overview = this._overview;
    return html`
      ${overview === undefined ? nothing : this._statusLine(overview)}
      ${overview === undefined ? nothing : this._toolbar(overview)} ${this._confirm()} ${this._tabs()}
      ${
        this._tab === "overview"
          ? overview === undefined
            ? nothing
            : html`<ls-admin-overview
                .overview=${overview}
                .now=${this._now}
                .t=${t}
                .lang=${lang}
                @ls-admin-action=${(e: CustomEvent<AdminActionDetail>) => this._onAction(e)}
              ></ls-admin-overview>`
          : html`<ls-admin-trace .records=${this._records} .now=${this._now} .t=${t} .lang=${lang}></ls-admin-trace>`
      }
    `;
  }

  protected override render() {
    if (this._hass === undefined) return nothing;
    const { t } = this._translator;
    if (this._hass.user?.is_admin === false) {
      return html`${this._header()}
        <div class="ls-body"><ls-banner kind="warning" .text=${t("admin.not_admin")}></ls-banner></div>`;
    }
    try {
      return html`${this._header()}
        <div class="ls-body ls-container">${this._banners()} ${this._content()}</div>`;
    } catch {
      return html`${this._header()}
        <div class="ls-body">
          <ls-banner kind="warning" .text=${t("admin.banner.render_error")}></ls-banner>
        </div>`;
    }
  }
}
define("load-shedder-admin-panel", LoadShedderAdminPanel);
