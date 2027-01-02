/** The administrator panel at /load-shedder-admin: the sections of one site, reached through the navigation. */

import { LitElement, css, html, nothing, type TemplateResult } from "lit";
import { keyed } from "lit/directives/keyed.js";
import "../components/ls-banner";
import { define, fire } from "../components/events";
import { createTranslator, type Translator } from "../i18n";
import { navigate, renderIcon } from "../lib/ha-elements";
import { errorMessage } from "../lib/household-controller";
import { fetchVersion } from "../panel/ws";
import type { HomeAssistant } from "../types/hass";
import { adminStyles } from "./admin-styles";
import "./import/ls-admin-import";
import "./ls-admin-confirm";
import "./ls-admin-overview";
import "./nav/ls-admin-menu";
import "./nav/ls-admin-nav";
import "./ls-admin-trace";
import "./overview/ls-admin-status-card";
import type { AdminActionDetail } from "./ls-admin-overview";
import type { AdminMenuAction } from "./nav/ls-admin-menu";
import type { NavBadge } from "./nav/ls-admin-nav";
import {
  SECTION_TITLE_KEYS,
  isEditorSection,
  readRoute,
  routeSearch,
  sectionOf,
  type AdminRoute,
  type AdminSection,
} from "./nav/admin-route";
import "./settings/ls-admin-change-bar";
import "./settings/ls-admin-item-header";
import "./settings/ls-admin-settings";
import type { ItemKind, ItemMenuDetail, LsAdminItemHeader } from "./settings/ls-admin-item-header";
import type { EditorSection, LsAdminSettings, OpenItemDetail } from "./settings/ls-admin-settings";
import { HA_PATH, itemTitle } from "./settings/rows";
import type { LsTone } from "../components/ls-status-pill";
import { kindIcon, loadHeaderLive, sourceLive } from "./words";
import { SettingsController } from "./settings/settings-controller";
import type { Draft } from "./settings/working-copy";
import {
  exportConfig,
  listSites,
  subscribeOverview,
  subscribeTrace,
  type AdminOverview,
  type AdminSite,
  type Item,
  type OverviewEvent,
  type TraceEvent,
  type TraceRecord,
} from "./ws";

const RETRY_BASE_MS = 1000;
const RETRY_CAP_MS = 30_000;
const TICK_MS = 30_000;
/** How long the panel waits for the feed to remove the control an action was started from. */
const REFOCUS_MS = 5000;
const REVOKE_DELAY_MS = 1000;
/** The pause before the first read of a site is tried again. */
const OPEN_RETRY_MS = 5000;
/** The trace the panel keeps: the backend bounds its own list, this only guards a long-open page. */
const MAX_RECORDS = 1000;

type Pending =
  | { kind: "release_all" }
  | { kind: "monitor_only"; enabled: boolean }
  | { kind: "switch"; entry: string }
  | { kind: "discard" }
  | { kind: "leave"; href: string }
  | { kind: "remove" };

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

/** What the header of an item's own page shows. */
interface ItemPage {
  id: string;
  section: EditorSection;
  kind: ItemKind;
  name: string;
  icon?: string;
  level?: number;
  pill?: { text: string; tone: LsTone };
  menu: { revert: boolean; openInHa: boolean; remove: boolean };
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
    _route: { state: true },
    _removed: { state: true },
    _missing: { state: true },
    _lost: { state: true },
    _build: { state: true },
    _error: { state: true },
    _pending: { state: true },
    _settingsFailed: { state: true },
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
      .ls-header.ls-wide {
        background: transparent;
        color: var(--ls-text);
        border-block-end: 0;
      }
      .ls-header-title {
        flex: 1 1 auto;
        min-inline-size: 0;
        font-size: 18px;
        font-weight: 500;
        overflow-wrap: anywhere;
      }
      .ls-body {
        display: grid;
        gap: var(--ls-gap);
        padding-block: 16px;
        padding-inline: 16px;
      }
      .ls-header button {
        min-block-size: 48px;
        min-inline-size: 48px;
      }
      .ls-header .ls-icon-button {
        padding: 0;
        border: 0;
        border-radius: 50%;
        background: transparent;
        color: inherit;
      }
      :host(:dir(rtl)) .ls-back .ls-icon {
        transform: scaleX(-1);
      }
      .ls-layout {
        display: grid;
        grid-template-columns: 190px minmax(0, 1fr);
        gap: var(--ls-gap);
        align-items: start;
      }
      .ls-status-slot:empty {
        display: none;
      }
      .ls-page-title {
        margin: 0;
        font-size: 16px;
        font-weight: 500;
      }
      .ls-page-intro {
        color: var(--ls-text-secondary);
        font-size: var(--ha-font-size-s, 12.5px);
      }
      .ls-page {
        display: grid;
        gap: var(--ls-gap);
        min-inline-size: 0;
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
  declare _route: AdminRoute;
  declare _removed: boolean;
  /** The address names a site that is not loaded; the first site is shown instead. */
  declare _missing: boolean;
  declare _lost: boolean;
  /** The build id of the integration's bundled frontend; empty while unknown. */
  declare _build: string;
  declare _error: string | undefined;
  declare _pending: Pending | undefined;
  /** The first read of the site's configuration failed; it is tried again every few seconds. */
  declare _settingsFailed: boolean;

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
  private _refocus: { trigger: HTMLElement; fallback: () => HTMLElement | null | undefined } | undefined;
  private _refocusTimer: ReturnType<typeof setTimeout> | undefined;
  private _listening: HomeAssistant["connection"] | undefined;
  private readonly _settings = new SettingsController(this, {
    hass: () => this._hass as HomeAssistant,
    storage: window.sessionStorage,
    setTimeout: (callback, ms) => setTimeout(callback, ms),
    clearTimeout: (handle) => clearTimeout(handle as ReturnType<typeof setTimeout>),
  });
  /** The site the controller is open on; one `open` per site, kept across section switches. */
  private _settingsFor: string | undefined;
  private _settingsRetry: ReturnType<typeof setTimeout> | undefined;
  private _guarded = false;
  /** The address whose item row was already opened. */
  private _openedItem: string | undefined;
  /** The next item page opened puts focus on a field (Fix, Show, a new item); otherwise on the page's title. */
  private _fieldFocus = false;
  /** The field a Fix named (`ls-fix` `field`); focus goes there instead of the first problem. */
  private _fieldKey: string | undefined;
  private readonly _onBeforeUnload = (event: BeforeUnloadEvent): void => {
    if (!this._settings.dirty) return;
    event.preventDefault();
    event.returnValue = "";
  };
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
    this._route = readRoute(location.search);
    this._removed = false;
    this._missing = false;
    this._lost = false;
    this._build = "";
    this._error = undefined;
    this._pending = undefined;
    this._settingsFailed = false;
  }

  set hass(hass: HomeAssistant) {
    if (this._hass?.language !== hass.language) this._translator = createTranslator(hass.language);
    this._hass = hass;
    this._start();
    this.requestUpdate();
  }

  override connectedCallback(): void {
    super.connectedCallback();
    window.addEventListener("popstate", this._onPopState);
    this._start();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    window.removeEventListener("popstate", this._onPopState);
    this._stop();
  }

  /** Back and forward: the address is the truth. */
  private readonly _onPopState = (): void => {
    this._fieldFocus = false;
    this._fieldKey = undefined;
    this._route = readRoute(location.search);
    this._correctRoute();
    const wanted = new URLSearchParams(location.search).get("config_entry");
    const known = this._sites?.some((site) => site.entry_id === wanted) ?? false;
    if (wanted === null || wanted === this._selected || !known) return;
    // Another site than the one on screen: the picker's path, which asks first about unsaved changes. The address
    // keeps naming the site on screen until the switch is confirmed.
    if (this._settings.dirty) {
      this._setEntryParam(this._selected);
      this._ask({ kind: "switch", entry: wanted });
      return;
    }
    this._missing = false;
    this._select(wanted, true);
  };

  /** Write the site into the address without a new history entry. */
  private _setEntryParam(entryId: string | undefined): void {
    if (entryId === undefined) return;
    const params = new URLSearchParams(location.search);
    if (params.get("config_entry") === entryId) return;
    params.set("config_entry", entryId);
    history.replaceState(null, "", `${location.pathname}?${params.toString()}${location.hash}`);
  }

  /** The section shown: a phone without a `section` shows the list (none), a wide screen shows Overview. */
  private _section(): AdminSection | undefined {
    return this._route.section ?? (this.narrow ? undefined : "overview");
  }

  /** Go to a section with a new history entry; `undefined` is the phone's list. */
  private _go(section: AdminSection | undefined): void {
    this._goTo({ section, item: undefined });
  }

  /** Go to a route with a new history entry, unless the address already names it. */
  private _goTo(route: AdminRoute): void {
    if (
      route.section === this._route.section &&
      route.item === this._route.item &&
      route.add === this._route.add &&
      route.page === this._route.page
    )
      return;
    history.pushState(null, "", `${location.pathname}${routeSearch(location.search, route)}${location.hash}`);
    this._route = route;
    this._correctRoute();
  }

  /**
   * Correct what the address names but the panel cannot show, without a new entry: an unknown section is dropped, an
   * item that is gone is dropped, an item of another section moves the route to its section. Items are judged by the
   * site's working copy, so nothing is corrected before it has loaded.
   */
  private _correctRoute(): void {
    const params = new URLSearchParams(location.search);
    if (this._route.page === "import") {
      // The Import page belongs to no section and no item.
      const { section: onSection, item: onItem, add: onAdd } = this._route;
      if (!["section", "item", "add"].some((key) => params.has(key)) && !onSection && !onItem && !onAdd) return;
      const clean: AdminRoute = { section: undefined, item: undefined, add: undefined, page: "import" };
      history.replaceState(null, "", `${location.pathname}${routeSearch(location.search, clean)}${location.hash}`);
      this._route = clean;
      return;
    }
    const { section, item } = this._route;
    const draft = this._settings.draft;
    const sectionGone = (params.has("section") && section === undefined) || params.has("page");
    const itemStale = params.has("item") && section === undefined;
    // The new power source page belongs to Sources alone and to no item.
    const add = section === "sources" && item === undefined ? this._route.add : undefined;
    let next: AdminRoute = { section, item: section === undefined ? undefined : item, add };
    if (next.item !== undefined && draft !== undefined) {
      const actual = sectionOf(draft, next.item);
      next =
        actual === undefined || draft.removed.has(next.item)
          ? { section, item: undefined }
          : { section: actual, item: next.item };
    }
    if (
      !sectionGone &&
      !itemStale &&
      next.section === section &&
      next.item === item &&
      next.add === this._route.add &&
      params.has("add") === (next.add !== undefined)
    )
      return;
    history.replaceState(null, "", `${location.pathname}${routeSearch(location.search, next)}${location.hash}`);
    this._route = next;
  }

  /** An `item` names a row of one site; leaving the site leaves it behind. */
  private _dropItem(): void {
    const params = new URLSearchParams(location.search);
    if (this._route.item === undefined && this._route.add === undefined && !params.has("item") && !params.has("add"))
      return;
    const route: AdminRoute = { section: this._route.section, item: undefined, add: undefined };
    history.replaceState(null, "", `${location.pathname}${routeSearch(location.search, route)}${location.hash}`);
    this._route = route;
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
        this._correctRoute();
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
    this._closeSettings();
    this._syncGuard();
  }

  private _closeSettings(): void {
    if (this._settingsRetry !== undefined) clearTimeout(this._settingsRetry);
    this._settingsRetry = undefined;
    this._settingsFor = undefined;
    this._settingsFailed = false;
    this._settings.close();
  }

  /** Open the controller on a site once; the working copy then survives tab switches. */
  private _openSettings(entryId: string): void {
    if (this._settingsFor === entryId || this._hass === undefined) return;
    this._settingsFor = entryId;
    this._settings.open(entryId).then(
      () => {
        if (this._settingsFor !== entryId) return;
        this._settingsFailed = false;
        this._correctRoute();
      },
      () => {
        if (this._settingsFor !== entryId) return;
        this._settingsFor = undefined;
        this._settingsFailed = true;
        this._settingsRetry = setTimeout(() => {
          this._settingsRetry = undefined;
          if (this._running && this._selected === entryId) this._openSettings(entryId);
        }, OPEN_RETRY_MS);
      }
    );
  }

  /** `beforeunload` is listened to only while there is something to lose. */
  private _syncGuard(): void {
    const wanted = this._running && this._settings.dirty;
    if (wanted === this._guarded) return;
    this._guarded = wanted;
    if (wanted) window.addEventListener("beforeunload", this._onBeforeUnload);
    else window.removeEventListener("beforeunload", this._onBeforeUnload);
  }

  protected override updated(): void {
    if (this._refocus !== undefined) void this._restoreFocus();
    this._syncGuard();
    this._openItem();
  }

  /** The row the address names is opened once per address, as soon as its page is there. */
  private _openItem(): void {
    const { section, item } = this._route;
    const key = item === undefined ? undefined : `${this._selected}:${section}:${item}`;
    if (key === undefined) {
      this._openedItem = undefined;
      return;
    }
    const page = this.renderRoot.querySelector<LsAdminSettings>("ls-admin-settings");
    if (page === null || this._openedItem === key) return;
    this._openedItem = key;
    const field = this._fieldFocus;
    const fieldKey = this._fieldKey;
    this._fieldFocus = false;
    this._fieldKey = undefined;
    void page
      .openRow(item as string, field ? (fieldKey === undefined ? "field" : { key: fieldKey }) : "none")
      .then((opened) => {
        if (!opened || field) return;
        const header = this.renderRoot.querySelector<LsAdminItemHeader>("ls-admin-item-header");
        if (header === null) return;
        void header.updateComplete.then(() => header.focusTitle());
      });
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

  private _select(entryId: string, keepItem = false): void {
    const hass = this._hass;
    const switched = this._selected !== undefined && this._selected !== entryId;
    this._selected = entryId;
    this._overview = undefined;
    this._records = [];
    this._removed = false;
    this._pending = undefined;
    if (switched) {
      if (!keepItem) this._dropItem();
      this._setEntryParam(entryId);
    }
    this._closeSettings();
    this._openSettings(entryId);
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
    this._correctRoute();
    const entry = this._selected;
    if (typeof event.revision === "string" && entry !== undefined && this._settingsFor === entry) {
      this._settings.onOverviewRevision(event.revision);
    }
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
    await this._callService("load_shedder", service, data, target);
  }

  /** One service call whose refusal becomes the error banner, never a throw. */
  private async _callService(
    domain: string,
    service: string,
    data: Record<string, unknown>,
    target?: { entity_id: string }
  ): Promise<void> {
    try {
      await this._hass?.callService(domain, service, data, target, false);
      this._error = undefined;
    } catch (error) {
      const message = errorMessage(error);
      this._error =
        message === "" ? this._translator.t("common.error_generic") : this._translator.t("common.error", { message });
    }
  }

  private _ask(pending: Pending, event?: Event): void {
    // A card names the control the admin used; the menu's own element is focusable itself.
    const named = (event as CustomEvent<{ trigger?: HTMLElement } | undefined> | undefined)?.detail?.trigger;
    this._trigger = named ?? (event?.currentTarget as HTMLElement | undefined);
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
    const trigger = this._trigger;
    if (pending === undefined) {
      if (this._settings.confirmRemovals.length === 0) return;
      await this._closeConfirm();
      await this._settings.save();
      return;
    }
    if (entry === undefined) return;
    await this._closeConfirm();
    switch (pending.kind) {
      case "release_all":
        await this._service("release_all", { config_entry_id: entry });
        this._keepFocus(trigger, this._sheddingControl);
        return;
      case "monitor_only":
        await this._service("set_monitor_only", { config_entry_id: entry, enabled: pending.enabled });
        this._keepFocus(trigger, this._monitorSwitch);
        return;
      case "switch":
        this._settings.discardAll();
        this._missing = false;
        this._select(pending.entry);
        return;
      case "discard":
        this._settings.discardAll();
        return;
      case "leave":
        navigate(pending.href);
        return;
      case "remove":
        return;
    }
  }

  private async _cancelled(): Promise<void> {
    if (this._pending === undefined) this._settings.cancelRemovals();
    await this._closeConfirm();
  }

  /** Go to a Home Assistant page; unsaved edits stay in this tab, so the admin is asked first. */
  private _leave(href: string, event?: Event): void {
    if (event !== undefined) {
      event.preventDefault();
      this._trigger = event.currentTarget as HTMLElement;
    }
    if (this._settings.dirty) this._pending = { kind: "leave", href };
    else navigate(href);
  }

  private _onAction(event: CustomEvent<AdminActionDetail>): void {
    const { action, entityId, option, trigger, fallback, done } = event.detail;
    const call =
      action === "select_override"
        ? this._callService("select", "select_option", { option: option ?? "" }, { entity_id: entityId })
        : this._service(action, {}, { entity_id: entityId });
    void call.then(() => {
      done?.();
      if (trigger === undefined || trigger === null || fallback === undefined) return;
      this._keepFocus(trigger, fallback);
    });
  }

  /** Focus that the control just used may lose when the feed changes the card: hand it to `fallback` then. */
  private _keepFocus(trigger: HTMLElement | undefined, fallback: () => HTMLElement | null | undefined): void {
    if (trigger === undefined) return;
    // The overview feed answers later: wait for it, but not for ever.
    clearTimeout(this._refocusTimer);
    this._refocus = { trigger, fallback };
    this._refocusTimer = setTimeout(() => (this._refocus = undefined), REFOCUS_MS);
    void this._restoreFocus();
  }

  /** The Shedding card's Monitor only switch: where the checklist's "Turn off" hands focus when it goes away. */
  private readonly _monitorSwitch = (): HTMLElement | null | undefined =>
    this.shadowRoot
      ?.querySelector("ls-admin-overview")
      ?.shadowRoot?.querySelector("ls-admin-shedding-card")
      ?.shadowRoot?.querySelector<HTMLElement>("ls-switch");

  /** The Shedding card's own control in its current state: Cancel release, Release all, else Monitor only. */
  private readonly _sheddingControl = (): HTMLElement | null | undefined => {
    const overview = this.shadowRoot?.querySelector("ls-admin-overview");
    const card = overview?.shadowRoot?.querySelector("ls-admin-shedding-card");
    return (
      card?.shadowRoot?.querySelector<HTMLElement>("ls-button") ??
      card?.shadowRoot?.querySelector<HTMLElement>("ls-switch")
    );
  };

  /** After an action the control that was used may be gone (Clear lockout once cleared): focus the row's own one. */
  private async _restoreFocus(): Promise<void> {
    const wanted = this._refocus;
    const overview = this.shadowRoot?.querySelector("ls-admin-overview") as
      (HTMLElement & { updateComplete: Promise<boolean> }) | null | undefined;
    if (wanted === undefined || !overview) return;
    await overview.updateComplete;
    const cards = [...(overview.shadowRoot?.querySelectorAll(".ls-cards > *") ?? [])] as Array<
      HTMLElement & { updateComplete?: Promise<boolean> }
    >;
    await Promise.all(cards.map((card) => card.updateComplete));
    if (this._refocus !== wanted || wanted.trigger.isConnected) return;
    this._refocus = undefined;
    clearTimeout(this._refocusTimer);
    // Focus the admin moved elsewhere in the meantime is left alone.
    if (document.activeElement !== null && document.activeElement !== document.body) return;
    wanted.fallback()?.focus();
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
    // An item the working copy lost (Discard, a removed new item) leaves the address with it.
    this._correctRoute();
  }

  /** The item whose own page the address names, when the working copy has it and the section fits. */
  private _itemPage(): ItemPage | undefined {
    const { section, item } = this._route;
    const draft = this._settings.draft;
    if (this._route.add === "source" && section === "sources") {
      return {
        id: "new-source",
        section: "sources",
        kind: "source",
        name: this._translator.t("admin.settings.new_source"),
        icon: "mdi:plus",
        menu: { revert: false, openInHa: false, remove: false },
      };
    }
    if (item === undefined || draft === undefined || !isEditorSection(section) || section === "options")
      return undefined;
    if (draft.removed.has(item) || sectionOf(draft, item) !== section) return undefined;
    const { t, lang } = this._translator;
    const { working } = draft;
    const added = item in draft.added;
    const overview = this._overview;
    const menu = { revert: !added, openInHa: !added, remove: true };
    const live = (found: { text: string; tone: LsTone } | undefined) => (found === undefined ? {} : { pill: found });
    if (item in working.sources) {
      const source = working.sources[item] as Item;
      const kind = typeof source["kind"] === "string" ? source["kind"] : "";
      return {
        id: item,
        section: "sources",
        kind: "source",
        name: itemTitle("source", source, t),
        icon: kindIcon(kind),
        menu,
        ...(added || overview === undefined ? {} : live(sourceLive(overview, item, t, lang))),
      };
    }
    if (item in working.input_groups) {
      const group = working.input_groups[item] as Item;
      return {
        id: item,
        section: "sources",
        kind: "input_group",
        name: itemTitle("input_group", group, t),
        icon: "mdi:swap-horizontal",
        menu,
      };
    }
    if (item in working.tiers) {
      const tier = working.tiers[item] as Item;
      const level = typeof tier["level"] === "number" ? tier["level"] : undefined;
      return {
        id: item,
        section: "tiers",
        kind: "tier",
        name: itemTitle("tier", tier, t),
        menu,
        ...(level === undefined ? {} : { level }),
      };
    }
    const load = working.loads[item] as Item;
    return {
      id: item,
      section: "loads",
      kind: "load",
      name: itemTitle("load", load, t),
      icon: "mdi:power-plug",
      menu,
      ...(added || overview === undefined ? {} : live(loadHeaderLive(overview, item, this._now.getTime(), t, lang))),
    };
  }

  /** The header of an item page: in the page on a wide screen, the top bar on a phone (R7). */
  private _itemHeader(page: ItemPage, variant: "page" | "bar"): TemplateResult {
    return html`<ls-admin-item-header
      data-item=${page.id}
      .icon=${page.icon}
      .level=${page.level}
      .name=${page.name}
      .kind=${page.kind}
      .pill=${page.pill}
      .menu=${page.menu}
      .variant=${variant}
      .t=${this._translator.t}
      @ls-back=${() => this._goTo({ section: page.section, item: undefined })}
      @ls-item-menu=${(e: CustomEvent<ItemMenuDetail>) => this._onItemMenu(page.id, e)}
    ></ls-admin-item-header>`;
  }

  private _onItemMenu(id: string, event: CustomEvent<ItemMenuDetail>): void {
    const settings = this.renderRoot.querySelector<LsAdminSettings>("ls-admin-settings");
    this._trigger = event.detail.trigger;
    switch (event.detail.action) {
      case "revert":
        settings?.revertItem(id);
        return;
      case "remove":
        settings?.removeItem(id);
        return;
      case "open_in_ha":
        this._leave(HA_PATH);
        return;
    }
  }

  /** The item is gone: back to its section without a new history entry (R4). */
  private _onItemGone(id: string): void {
    if (this._route.item !== id) return;
    const route: AdminRoute = { section: this._route.section, item: undefined };
    history.replaceState(null, "", `${location.pathname}${routeSearch(location.search, route)}${location.hash}`);
    this._route = route;
  }

  /** A prompt from the item menu was cancelled: focus goes back to the ⋮ button. */
  private _focusItemMenu(): void {
    void this.updateComplete.then(() => this.renderRoot.querySelector<HTMLElement>("ls-admin-item-header")?.focus());
  }

  private _header(): TemplateResult {
    const { t } = this._translator;
    const itemPage = this.narrow ? this._itemPage() : undefined;
    if (itemPage !== undefined) return this._itemHeader(itemPage, "bar");
    const sites = this._sites ?? [];
    const section = this._section();
    const importing = this._route.page === "import";
    const onSectionPage = this.narrow && (section !== undefined || importing);
    const site = this._siteName();
    const title = importing && this.narrow
      ? t("admin.import.title")
      : onSectionPage
        ? t(SECTION_TITLE_KEYS[section as AdminSection])
        : site === ""
        ? t("admin.title")
        : t("panel.title_site", { site });
    const anyShed = this._overview?.loads.some((load) => load.state === "shed") ?? false;
    return html`<div class="ls-header ${this.narrow ? "" : "ls-wide"}">
      ${
        onSectionPage
          ? html`<button
              type="button"
              class="ls-icon-button ls-back"
              aria-label=${t("admin.nav.back")}
              @click=${() => (importing ? this._go("overview") : this._go(undefined))}
            >
              ${renderIcon("mdi:arrow-left")}
            </button>`
          : this.narrow
            ? html`<button
                type="button"
                class="ls-icon-button"
                aria-label=${t("panel.menu")}
                @click=${() => fire(this, "hass-toggle-menu", undefined)}
              >
                ${renderIcon("mdi:menu")}
              </button>`
            : nothing
      }
      <div class="ls-header-title">${title}</div>
      ${
        sites.length > 1 && !onSectionPage
          ? html`<select
              aria-label=${t("admin.site")}
              @change=${(e: Event) => {
                const select = e.target as HTMLSelectElement;
                if (this._settings.dirty && select.value !== this._selected) {
                  const entry = select.value;
                  select.value = this._selected ?? entry;
                  this._ask({ kind: "switch", entry }, e);
                  return;
                }
                this._missing = false;
                this._select(select.value);
              }}
            >
              ${sites.map(
                (s) => html`<option value=${s.entry_id} ?selected=${s.entry_id === this._selected}>${s.name}</option>`
              )}
            </select>`
          : nothing
      }
      ${
        sites.length > 0 && this._hass?.user?.is_admin !== false
          ? html`<ls-admin-menu
              .anyShed=${anyShed}
              .dirty=${this._unsaved}
              .releaseActive=${this._overview?.release_active === true}
              .t=${t}
              @ls-menu=${(e: CustomEvent<{ action: AdminMenuAction }>) => this._onMenu(e)}
            ></ls-admin-menu>`
          : nothing
      }
    </div>`;
  }

  /** Unsaved edits, or a restore offer for edits a reload left in the tab: importing would wipe either. */
  private get _unsaved(): boolean {
    return this._settings.dirty || this._settings.notice === "restore";
  }

  private _onMenu(event: CustomEvent<{ action: AdminMenuAction }>): void {
    switch (event.detail.action) {
      case "export":
        void this._export();
        return;
      case "import":
        if (!this._unsaved) this._goTo({ section: undefined, item: undefined, page: "import" });
        return;
      case "release_all":
        this._ask({ kind: "release_all" }, event);
        return;
      case "cancel_release":
        void this._cancelRelease();
        return;
      case "open_in_ha":
        this._leave(HA_PATH, event);
        return;
    }
  }

  private async _cancelRelease(trigger?: HTMLElement): Promise<void> {
    const entry = this._selected;
    if (entry === undefined) return;
    await this._service("cancel_release", { config_entry_id: entry });
    this._keepFocus(trigger, this._sheddingControl);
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
    `;
  }

  private _confirm(): TemplateResult {
    const { t } = this._translator;
    const removals = this._settings.confirmRemovals;
    const pending = this._pending ?? (removals.length > 0 ? ({ kind: "remove" } as const) : undefined);
    let title = "";
    let body = "";
    switch (pending?.kind) {
      case undefined:
        break;
      case "release_all":
        title = t("admin.action.release_all");
        body = t("admin.confirm.release_all");
        break;
      case "monitor_only":
        title = t(pending.enabled ? "admin.action.monitor_only_on" : "admin.action.monitor_only_off");
        body = t(pending.enabled ? "admin.confirm.monitor_only_on" : "admin.confirm.monitor_only_off");
        break;
      case "switch":
      case "discard":
        title = t("admin.settings.discard");
        body = t("admin.settings.discard_confirm");
        break;
      case "leave":
        title = t("admin.settings.open_in_ha");
        body = t("admin.settings.leave_confirm");
        break;
      case "remove":
        title = t("admin.settings.remove");
        body = `${t("admin.settings.remove_warning")} ${removals.join(", ")}`;
        break;
    }
    return html`<ls-admin-confirm
      .open=${pending !== undefined}
      .title=${title}
      .body=${body}
      .confirmLabel=${t("admin.action.confirm")}
      .cancelLabel=${t("admin.action.cancel")}
      @ls-confirm=${() => void this._confirmed()}
      @ls-cancel=${() => void this._cancelled()}
    ></ls-admin-confirm>`;
  }

  private _settingsBanners(): TemplateResult {
    const { t } = this._translator;
    const c = this._settings;
    const warn = (text: string): TemplateResult => html`<ls-banner kind="warning" .text=${text}></ls-banner>`;
    const state = c.entryState === null ? "?" : c.entryState;
    const stateKey = `admin.settings.entry_state.${state}`;
    const stateText = t(stateKey) === stateKey ? state : t(stateKey);
    return html`
      ${c.notice === "not_loaded" ? warn(t("admin.settings.not_loaded")) : nothing}
      ${c.notice === "load_failed" || this._settingsFailed ? warn(t("admin.settings.load_failed")) : nothing}
      ${c.earlierErrors ? warn(t("admin.settings.earlier_problems")) : nothing}
      ${c.notice === "restore_stale" ? warn(t("admin.settings.restore_stale")) : nothing}
      ${c.notice === "save_failed" ? warn(t("admin.settings.save_failed")) : nothing}
      ${
        c.notice === "restore"
          ? html`<div class="ls-banner" role="status">
              ${renderIcon("mdi:information-outline")}<span class="ls-grow">${t("admin.settings.restore")}</span>
              <button type="button" ?disabled=${c.busy} @click=${() => c.acceptRestore()}>
                ${t("admin.settings.restore_action")}
              </button>
              <button type="button" ?disabled=${c.busy} @click=${() => c.declineRestore()}>
                ${t("admin.settings.discard")}
              </button>
            </div>`
          : nothing
      }
      ${
        c.notice === "not_back"
          ? html`${warn(t("admin.settings.not_back", { state: stateText }))}
              <a href=${HA_PATH} @click=${(e: Event) => this._leave(HA_PATH, e)}>${t("admin.settings.open_in_ha")}</a>`
          : nothing
      }
    `;
  }

  private _settingsView(): TemplateResult {
    const { t, lang } = this._translator;
    const c = this._settings;
    const entry = this._selected;
    const draft = c.draft;
    const ctx = c.ctx;
    return html`
      ${this._settingsBanners()}
      ${
        draft === undefined && entry !== undefined && c.notice === "none" && !this._settingsFailed
          ? html`<ls-banner
              kind="info"
              .text=${t(c.reloading ? "admin.settings.reloading" : "admin.settings.loading")}
            ></ls-banner>`
          : nothing
      }
      ${
        draft === undefined || ctx === undefined || entry === undefined || this._hass === undefined
          ? nothing
          : html`<ls-admin-settings
              ?inert=${c.busy}
              .hass=${this._hass}
              .entryId=${entry}
              .draft=${draft}
              .ctx=${ctx}
              .errors=${c.errors}
              .errorLimits=${c.errorLimits}
              .narrow=${this.narrow}
              .section=${this._section() as EditorSection}
              .item=${this._route.item}
              .adding=${this._route.add === "source" && this._section() === "sources"}
              .overview=${this._overview}
              .now=${this._now.getTime()}
              .t=${t}
              .lang=${lang}
              .resetKey=${c.generation}
              @ls-draft-change=${(e: CustomEvent<{ draft: Draft }>) => c.update(e.detail.draft)}
              @ls-admin-action=${(e: CustomEvent<AdminActionDetail>) => this._onAction(e)}
              @ls-item-pending=${(e: CustomEvent<{ id: string; key: string; pending: boolean }>) =>
                c.setPending(`${e.detail.id}:${e.detail.key}`, e.detail.pending)}
              @ls-open-item=${(e: CustomEvent<OpenItemDetail>) => this._openNewItem(e.detail.id, e.detail.created === true)}
              @ls-add-source=${() => this._goTo({ section: "sources", item: undefined, add: "source" })}
              @ls-add-cancel=${() => this._goTo({ section: "sources", item: undefined })}
              @ls-item-gone=${(e: CustomEvent<{ id: string }>) => this._onItemGone(e.detail.id)}
              @ls-item-prompt-cancel=${() => this._focusItemMenu()}
            ></ls-admin-settings>`
      }
    `;
  }

  /** The first item with a problem: this page's first if it has one, else in page order of the sections. */
  private _firstProblem(): string | undefined {
    const draft = this._settings.draft;
    if (draft === undefined) return undefined;
    const bad = new Set(
      Object.keys(this._settings.errors).filter((id) => Object.keys(this._settings.errors[id] ?? {}).length > 0)
    );
    const { working } = draft;
    const order: Record<EditorSection, string[]> = {
      sources: [...Object.keys(working.sources), ...Object.keys(working.input_groups)],
      tiers: Object.keys(working.tiers),
      loads: Object.keys(working.loads),
      options: ["options"],
    };
    const here = this._section();
    const sections = (["sources", "tiers", "loads", "options"] as EditorSection[]).sort(
      (x, y) => Number(y === here) - Number(x === here)
    );
    for (const section of sections) {
      const found = order[section].find((id) => bad.has(id));
      if (found !== undefined) return found;
    }
    return [...bad][0];
  }

  /** A tier, load, group or staged source was just added: its own page opens (R3). */
  private _openNewItem(id: string, created: boolean): void {
    if (created) this._fieldFocus = true;
    const draft = this._settings.draft;
    const section = draft === undefined ? undefined : sectionOf(draft, id);
    if (section === undefined) return;
    if (this._route.add !== undefined) {
      // The page for a new power source is not a place to come back to: the new item's page takes its address.
      const route: AdminRoute = { section, item: id };
      history.replaceState(null, "", `${location.pathname}${routeSearch(location.search, route)}${location.hash}`);
      this._route = route;
      return;
    }
    this._goTo({ section, item: id });
  }

  /** "Show": go to the section of the first problem and open its row. */
  private async _showProblem(): Promise<void> {
    const id = this._firstProblem();
    if (id !== undefined) await this._showItem(id);
  }

  /** Go to the section of an item and open its row. */
  private async _showItem(id: string, hint?: EditorSection, field?: string): Promise<void> {
    const draft = this._settings.draft;
    // Before the site's configuration has loaded the row cannot be judged: the card that knows its section says it.
    const section = draft === undefined ? hint : sectionOf(draft, id);
    if (section === undefined) return;
    this._openedItem = undefined;
    this._fieldFocus = true;
    this._fieldKey = field;
    this._goTo({ section, item: id });
    await this.updateComplete;
    this._openItem();
  }

  /** The change bar stays at the bottom of every page while there are changes. */
  private _changeBar(): TemplateResult | typeof nothing {
    const { t } = this._translator;
    const c = this._settings;
    const draft = c.draft;
    const problems = Object.values(c.errors).reduce((n, fields) => n + Object.keys(fields).length, 0);
    return html`
      ${
        draft !== undefined && (c.dirty || c.inConflict)
          ? html`<ls-admin-change-bar
              .count=${c.count}
              .problems=${problems}
              .canSave=${c.canSave}
              .saving=${c.saving}
              .busy=${c.busy}
              .notice=${c.notice}
              .conflict=${c.inConflict}
              .conflictNames=${c.conflictNames}
              .narrow=${this.narrow}
              .t=${t}
              @ls-show-problems=${() => void this._showProblem()}
              @ls-discard=${(e: Event) => (c.dirty ? this._ask({ kind: "discard" }, e) : c.discardAll())}
              @ls-save=${() => c.requestSave()}
              @ls-reload=${() => void c.reload()}
              @ls-keep-editing=${() => c.keepEditing()}
            ></ls-admin-change-bar>`
          : nothing
      }
    `;
  }

  /** The configuration was replaced from a file: read it again as after a save, show the Overview and say so. */
  private _imported(): void {
    void this._settings.reload();
    this._go("overview");
    fire(this, "hass-notification", { message: this._translator.t("admin.import.done") });
  }

  /** The Import settings page; it starts over for another site and keeps no file across a reload (R3). */
  private _importPage(): TemplateResult | typeof nothing {
    const entry = this._selected;
    if (entry === undefined) return nothing;
    return html`${keyed(
      entry,
      html`<ls-admin-import
        .hass=${this._hass}
        .entryId=${entry}
        .siteName=${this._siteName()}
        .dirty=${this._unsaved}
        .narrow=${this.narrow}
        .t=${this._translator.t}
        .lang=${this._translator.lang}
        @ls-back=${() => this._go("overview")}
        @ls-imported=${() => this._imported()}
        @ls-menu=${(e: CustomEvent<{ action: AdminMenuAction }>) => this._onMenu(e)}
      ></ls-admin-import>`
    )}`;
  }

  /** The page of a section. Overview and Activity show the live feeds; the others the whole editor for now. */
  private _page(section: AdminSection): TemplateResult | typeof nothing {
    const { t, lang } = this._translator;
    const overview = this._overview;
    if (isEditorSection(section)) {
      const itemPage = this._itemPage();
      if (itemPage !== undefined) {
        return html`${this.narrow ? nothing : this._itemHeader(itemPage, "page")} ${this._settingsView()}`;
      }
      return html`<div>
          <h2 class="ls-page-title">${t(SECTION_TITLE_KEYS[section])}</h2>
          <div class="ls-page-intro">${t(`admin.section.${section}.intro`)}</div>
        </div>
        ${this._settingsView()}`;
    }
    if (section === "activity") {
      return html`<div>
          <h2 class="ls-page-title">${t(SECTION_TITLE_KEYS[section])}</h2>
          <div class="ls-page-intro">${t("admin.section.activity.intro")}</div>
        </div>
        ${keyed(
          this._selected,
          html`<ls-admin-trace .records=${this._records} .now=${this._now} .t=${t} .lang=${lang}></ls-admin-trace>`
        )}`;
    }
    return overview === undefined
      ? nothing
      : html`<ls-admin-overview
          .overview=${overview}
          .now=${this._now}
          .t=${t}
          .lang=${lang}
          .stored=${this._settings.storedChecked ? this._settings.draft?.stored : undefined}
          .storedErrors=${this._settings.storedErrors}
          @ls-admin-action=${(e: CustomEvent<AdminActionDetail>) => this._onAction(e)}
          @ls-fix=${(e: CustomEvent<{ id: string; section?: EditorSection; field?: string }>) =>
            void this._showItem(e.detail.id, e.detail.section, e.detail.field)}
          @ls-navigate=${(e: CustomEvent<{ section: AdminSection }>) => this._go(e.detail.section)}
          @ls-monitor-only=${(e: CustomEvent<{ enabled: boolean }>) =>
            this._ask({ kind: "monitor_only", enabled: e.detail.enabled }, e)}
          @ls-release-all=${(e: Event) => this._ask({ kind: "release_all" }, e)}
          @ls-cancel-release=${(e: CustomEvent<{ trigger?: HTMLElement } | undefined>) =>
            void this._cancelRelease(e.detail?.trigger)}
        ></ls-admin-overview>`;
  }

  /** Problem counts per section and "Set up" for an empty Tiers or Loads; none until the site config has loaded. */
  private _badges(): Partial<Record<AdminSection, NavBadge>> {
    const draft = this._settings.draft;
    // Counts and "Set up" are true only once the stored site was checked: before that "no errors" means "not known".
    if (draft === undefined || !this._settings.storedChecked) return {};
    const badges: Partial<Record<AdminSection, NavBadge>> = {};
    const counts: Partial<Record<EditorSection, number>> = {};
    for (const [id, fields] of Object.entries(this._settings.errors)) {
      if (Object.keys(fields).length === 0) continue;
      const section = sectionOf(draft, id);
      if (section !== undefined) counts[section] = (counts[section] ?? 0) + 1;
    }
    for (const section of ["sources", "tiers", "loads", "options"] as const) {
      const count = counts[section] ?? 0;
      if (count > 0)
        badges[section] = {
          tone: "error",
          label: String(count),
          accessible: this._translator.t(
            count === 1 ? "admin.settings.problem_count_one" : "admin.settings.problem_count",
            {
              count,
            }
          ),
        };
    }
    const { stored } = draft;
    for (const section of ["tiers", "loads"] as const) {
      if (badges[section] === undefined && Object.keys(stored[section]).length === 0) {
        badges[section] = { tone: "warning", label: this._translator.t("admin.nav.set_up") };
      }
    }
    return badges;
  }

  private _nav(variant: "side" | "list"): TemplateResult {
    return html`<ls-admin-nav
      .current=${this._route.page === "import" ? undefined : this._section()}
      .badges=${this._badges()}
      .variant=${variant}
      .t=${this._translator.t}
      @ls-navigate=${(e: CustomEvent<{ section: AdminSection }>) => this._go(e.detail.section)}
    ></ls-admin-nav>`;
  }

  private _content(): TemplateResult {
    const { t } = this._translator;
    const sites = this._sites;
    if (sites === undefined) return html`<ls-banner kind="info" .text=${t("admin.sites_loading")}></ls-banner>`;
    if (sites.length === 0) return html`<ls-banner kind="info" .text=${t("admin.sites_empty")}></ls-banner>`;
    const section = this._section();
    const importing = this._route.page === "import";
    const layout = importing
      ? this.narrow
        ? html`<div class="ls-page">${this._importPage()}</div>`
        : html`<div class="ls-layout">
            ${this._nav("side")}
            <div class="ls-page">${this._importPage()}</div>
          </div>`
      : section === undefined
        ? html`<div class="ls-page">
            <div class="ls-status-slot">
              ${
                this._overview === undefined
                  ? nothing
                  : html`<ls-admin-status-card
                      .overview=${this._overview}
                      .t=${this._translator.t}
                      .lang=${this._translator.lang}
                    ></ls-admin-status-card>`
              }
            </div>
            ${this._nav("list")}
          </div>`
        : this.narrow
          ? html`<div class="ls-page">${this._page(section)}</div>`
          : html`<div class="ls-layout">
              ${this._nav("side")}
              <div class="ls-page">${this._page(section)}</div>
            </div>`;
    return html`${this._confirm()} ${layout} ${this._changeBar()}`;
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
