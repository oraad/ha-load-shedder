/**
 * The Settings tab's controller: it owns the working copy of one site and everything that talks to the server about
 * it — validate as the admin types, save all at once, conflicts, the refetch after a save and the draft kept in
 * `sessionStorage`. No Lit: the host only needs `requestUpdate()`, and timers and storage are injected for tests.
 */

import type { HomeAssistant } from "../../types/hass";
import { friendlyName } from "../controls/entity-search";
import {
  entryState,
  errorCode,
  getConfig,
  saveConfig,
  validateConfig,
  type Changes,
  type SiteConfig,
  type SiteContext,
  type ErrorLimits,
  type SiteErrors,
} from "../ws";
import { fieldRefs } from "./fields/index";
import { discard, restore, serialise } from "./operations";
import { buildChanges, EDITED_KINDS, kindOf, startDraft, type Draft } from "./working-copy";

export type Notice =
  "none" | "conflict" | "save_failed" | "not_loaded" | "load_failed" | "not_back" | "restore" | "restore_stale";

export interface ControllerDeps {
  hass: () => HomeAssistant;
  storage: Storage;
  setTimeout: (callback: () => void, ms: number) => unknown;
  clearTimeout: (handle: unknown) => void;
}

/** Debounce of a validate after an edit, and the polling of a site that is not back yet (P5). */
export const VALIDATE_DEBOUNCE_MS = 500;
export const RETRY_MS = 1000;
export const RETRY_WINDOW_MS = 10_000;
export const SLOW_RETRY_MS = 5000;
/** The pause before asking again after an error other than "not loaded". */
export const FAILED_RETRY_MS = 5000;

const NO_CHANGES: Changes = { items: [] };

export const storageKey = (entryId: string): string => `load_shedder.admin.draft.${entryId}`;

const hasErrors = (errors: SiteErrors): boolean =>
  Object.values(errors).some((fields) => Object.keys(fields).length > 0);

export class SettingsController {
  config: SiteConfig | undefined;
  draft: Draft | undefined;
  errors: SiteErrors = {};
  /** The limits of the range errors in `errors`; always replaced together with them. */
  errorLimits: ErrorLimits = {};
  earlierErrors = false;
  /** The stored site was checked (the empty validate answered): only then are "no problems" and the counts true. */
  storedChecked = false;
  pending = new Set<string>();
  validating = false;
  saving = false;
  notice: Notice = "none";
  conflictNames: string[] = [];
  entryState: string | null = null;
  confirmRemovals: string[] = [];
  /** Counts every draft replacement that does not come from the admin's own edit; the panel uses it as `resetKey`. */
  generation = 0;

  /** The errors of the stored site, as the empty validate after `get` answered them. */
  get storedErrors(): SiteErrors {
    return this.baseErrors;
  }

  private latestContext: SiteContext | undefined;
  private entryId = "";
  private baseErrors: SiteErrors = {};
  private baseLimits: ErrorLimits = {};
  private conflicted = false;
  private refetching = false;
  private silentFetching = false;
  private offered: Draft | undefined;
  private seq = 0;
  private epoch = 0;
  private debounce: unknown;
  private retry: unknown;
  private session = 0;

  constructor(
    private readonly host: { requestUpdate(): void },
    private readonly deps: ControllerDeps
  ) {}

  // --- derived state --------------------------------------------------------------------------------------------

  /** The latest validate context, else the config's. */
  get ctx(): SiteContext | undefined {
    return this.latestContext ?? this.config?.context;
  }

  get count(): number {
    const draft = this.draft;
    if (draft === undefined) return 0;
    const changes = this.changesOf(draft);
    return changes.items.length + (changes.options === undefined ? 0 : 1);
  }

  get dirty(): boolean {
    return this.count > 0;
  }

  /** A save or the refetch after it is running: edits are not accepted, and the page makes its body `inert`. */
  get busy(): boolean {
    return this.saving || this.refetching;
  }

  /** The save went through and the site is being fetched again, so the working copy is gone for a moment. */
  get reloading(): boolean {
    return this.refetching;
  }

  /** A conflict is latched: Save stays refused until `reload()`, even after the notice was closed. */
  get inConflict(): boolean {
    return this.conflicted;
  }

  get canSave(): boolean {
    return this.dirty && !hasErrors(this.errors) && this.pending.size === 0 && !this.conflicted && !this.busy;
  }

  // --- opening --------------------------------------------------------------------------------------------------

  /**
   * Fetch the site and start a clean draft on it. The first direct call rethrows an error other than `not_found`;
   * the retries and `reload()` never throw, they show `load_failed` and ask again.
   */
  async open(entryId: string): Promise<void> {
    await this.start(entryId, true);
  }

  private async start(entryId: string, first: boolean): Promise<void> {
    if (entryId !== this.entryId) {
      // Another site: nothing of the previous one may stay on screen or be saved under this one.
      this.config = undefined;
      this.draft = undefined;
      this.latestContext = undefined;
      this.setErrors({});
      this.setBase({});
      this.earlierErrors = false;
      this.storedChecked = false;
      this.pending = new Set();
      this.entryState = null;
    }
    this.entryId = entryId;
    this.session++;
    this.stopTimers();
    this.invalidate();
    this.conflicted = false;
    this.saving = false;
    this.refetching = false;
    this.offered = undefined;
    this.confirmRemovals = [];
    this.notice = "none";
    await this.load(this.session, first);
  }

  /** Stop every timer; the host calls it when the tab goes away. */
  close(): void {
    this.session++;
    this.stopTimers();
    this.invalidate();
    this.saving = false;
    this.refetching = false;
  }

  private async load(session: number, first: boolean): Promise<void> {
    let config: SiteConfig;
    try {
      config = await getConfig(this.deps.hass(), this.entryId);
    } catch (error) {
      if (session !== this.session) return;
      const gone = errorCode(error) === "not_found";
      if (!gone && first) throw error;
      this.notice = gone ? "not_loaded" : "load_failed";
      this.host.requestUpdate();
      this.retry = this.deps.setTimeout(() => void this.load(session, false), gone ? RETRY_MS : FAILED_RETRY_MS);
      return;
    }
    if (session !== this.session) return;
    this.adopt(config);
    this.offerRestore(config);
    this.host.requestUpdate();
    await this.validateEarlier();
  }

  private offerRestore(config: SiteConfig): void {
    const key = storageKey(this.entryId);
    let raw: string | null = null;
    try {
      raw = this.deps.storage.getItem(key);
    } catch {
      return;
    }
    const result = restore(config, raw);
    if (result === null) {
      if (raw !== null) this.forgetStored();
    } else if ("draft" in result) {
      this.offered = result.draft;
      this.notice = "restore";
    } else {
      this.forgetStored();
      this.notice = "restore_stale";
    }
  }

  /** Take a fetched config as the stored one and start a clean draft on it. */
  private adopt(config: SiteConfig): void {
    // A refetch that finds the same revision keeps what the admin is looking at.
    const same = this.config?.revision === config.revision;
    const keep = same && (this.notice === "restore" || this.notice === "save_failed") ? this.notice : "none";
    if (keep !== "restore") this.offered = undefined;
    this.config = config;
    this.latestContext = undefined;
    this.replaceDraft(startDraft(config));
    this.setErrors({});
    this.setBase({});
    this.earlierErrors = false;
    this.storedChecked = false;
    this.conflicted = false;
    this.conflictNames = [];
    this.entryState = null;
    this.notice = keep;
  }

  /** Errors and their limits are one answer: every site that replaces the one replaces the other. */
  private setErrors(errors: SiteErrors, limits: ErrorLimits = {}): void {
    this.errors = errors;
    this.errorLimits = limits;
  }

  private setBase(errors: SiteErrors, limits: ErrorLimits = {}): void {
    this.baseErrors = errors;
    this.baseLimits = limits;
  }

  /** Show the stored site's own errors again. */
  private useBase(): void {
    this.setErrors(this.baseErrors, this.baseLimits);
  }

  private replaceDraft(draft: Draft): void {
    this.draft = draft;
    this.generation++;
    this.pending.clear();
  }

  // --- validate -------------------------------------------------------------------------------------------------

  /** The empty validate after a `get`: it shows what is wrong with the stored site, before any edit. */
  private async validateEarlier(): Promise<void> {
    const epoch = this.epoch;
    const session = this.session;
    const config = this.config;
    try {
      const answer = await validateConfig(this.deps.hass(), this.entryId, NO_CHANGES);
      if (session !== this.session) return;
      if (epoch !== this.epoch) {
        // An edit-side reset (discard) dropped the answer; the stored site is still unchecked, so ask again.
        if (config === this.config && !this.busy) await this.validateEarlier();
        return;
      }
      this.storedChecked = true;
      this.setBase(answer.errors, answer.error_limits);
      this.earlierErrors = hasErrors(answer.errors);
      this.latestContext = answer.context;
      this.clearNotLoaded();
      if (this.count === 0) this.useBase();
    } catch (error) {
      if (epoch !== this.epoch || session !== this.session) return;
      if (errorCode(error) === "not_found") this.notice = "not_loaded";
    }
    this.host.requestUpdate();
  }

  /**
   * The admin edited. Ignored while `busy`. An edit while the restore offer is showing withdraws the offer and
   * replaces the stored draft: the banner is on screen, and editing is the admin's choice.
   */
  update(draft: Draft): void {
    if (this.busy) return;
    this.draft = draft;
    if (this.notice === "restore") {
      this.offered = undefined;
      this.notice = "none";
    }
    this.persist(draft);
    this.scheduleValidate();
    this.host.requestUpdate();
    // Every edit undone: the conflict has nothing left to protect, so start again from the stored site.
    if (this.conflicted && this.count === 0) void this.reload();
  }

  private scheduleValidate(): void {
    this.cancelDebounce();
    if (this.count === 0) {
      this.seq++;
      this.validating = false;
      this.useBase();
      return;
    }
    this.debounce = this.deps.setTimeout(() => void this.runValidate(), VALIDATE_DEBOUNCE_MS);
  }

  private async runValidate(): Promise<void> {
    this.debounce = undefined;
    const draft = this.draft;
    if (draft === undefined) return;
    const changes = this.changesOf(draft);
    if (changes.items.length === 0 && changes.options === undefined) {
      this.validating = false;
      this.useBase();
      this.host.requestUpdate();
      return;
    }
    const seq = ++this.seq;
    const session = this.session;
    this.validating = true;
    this.host.requestUpdate();
    try {
      const answer = await validateConfig(this.deps.hass(), this.entryId, changes);
      if (seq !== this.seq || session !== this.session) return;
      this.setErrors(answer.errors, answer.error_limits);
      this.latestContext = answer.context;
      this.clearNotLoaded();
    } catch (error) {
      if (seq !== this.seq || session !== this.session) return;
      if (errorCode(error) === "not_found") this.notice = "not_loaded";
    }
    this.validating = false;
    this.host.requestUpdate();
  }

  private clearNotLoaded(): void {
    if (this.notice === "not_loaded") this.notice = "none";
  }

  /** Drop every validate answer still on its way, and the one waiting for its debounce. */
  private invalidate(): void {
    this.seq++;
    this.epoch++;
    this.validating = false;
    this.cancelDebounce();
  }

  private cancelDebounce(): void {
    if (this.debounce !== undefined) this.deps.clearTimeout(this.debounce);
    this.debounce = undefined;
  }

  private stopTimers(): void {
    if (this.retry !== undefined) this.deps.clearTimeout(this.retry);
    this.retry = undefined;
  }

  setPending(fieldId: string, pending: boolean): void {
    if (pending) this.pending.add(fieldId);
    else this.pending.delete(fieldId);
    this.host.requestUpdate();
  }

  // --- changes and storage --------------------------------------------------------------------------------------

  private changesOf(draft: Draft): Changes {
    const ctx = this.ctx;
    const fieldsOf = (type: Parameters<typeof fieldRefs>[0], item: Parameters<typeof fieldRefs>[1]) =>
      fieldRefs(type, item, ctx ?? draft.stored.context);
    return buildChanges(draft, fieldsOf, (entityId) => friendlyName(this.deps.hass(), entityId));
  }

  private persist(draft: Draft): void {
    try {
      if (this.count > 0) this.deps.storage.setItem(storageKey(this.entryId), serialise(draft));
      else this.deps.storage.removeItem(storageKey(this.entryId));
    } catch {
      // Storage may be full or blocked: the draft then lives only in memory.
    }
  }

  private forgetStored(): void {
    try {
      this.deps.storage.removeItem(storageKey(this.entryId));
    } catch {
      // Nothing to forget.
    }
  }

  /** The names of the added, changed and removed items, for the conflict notice. */
  private namesOf(draft: Draft, changes: Changes): string[] {
    const names: string[] = [];
    for (const change of changes.items) {
      if (change.op === "add") {
        names.push(String(change.data["name"] ?? change.id));
        continue;
      }
      const kind = kindOf(draft, change.id) ?? EDITED_KINDS.find(([, k]) => change.id in draft.stored[k])?.[1];
      const item = kind === undefined ? undefined : draft.working[kind][change.id];
      const stored = kind === undefined ? undefined : draft.stored[kind][change.id];
      const name = change.op === "remove" ? stored?.["name"] : item?.["name"];
      names.push(typeof name === "string" && name !== "" ? name : change.id);
    }
    return names;
  }

  // --- saving ---------------------------------------------------------------------------------------------------

  requestSave(): void {
    const draft = this.draft;
    if (draft === undefined || !this.canSave) return;
    const changes = this.changesOf(draft);
    const removing = changes.items.filter((change) => change.op === "remove");
    if (removing.length === 0) {
      void this.save();
      return;
    }
    this.confirmRemovals = this.namesOf(draft, { items: removing });
    this.host.requestUpdate();
  }

  cancelRemovals(): void {
    this.confirmRemovals = [];
    this.host.requestUpdate();
  }

  async save(): Promise<void> {
    const draft = this.draft;
    const config = this.config;
    if (draft === undefined || config === undefined || !this.canSave) return;
    this.confirmRemovals = [];
    const changes = this.changesOf(draft);
    this.invalidate();
    this.saving = true;
    this.host.requestUpdate();
    const session = this.session;
    try {
      const result = await saveConfig(this.deps.hass(), this.entryId, changes, config.revision);
      if (session !== this.session) return;
      this.saving = false;
      if (result.saved) {
        this.forgetStored();
        this.draft = undefined;
        this.generation++;
        this.pending.clear();
        this.notice = "none";
        this.refetching = true;
        this.host.requestUpdate();
        await this.refetch(session, 0);
        return;
      }
      this.setErrors(result.errors, result.error_limits);
    } catch (error) {
      if (session !== this.session) return;
      this.saving = false;
      const code = errorCode(error);
      if (code === "conflict") {
        this.conflicted = true;
        this.conflictNames = this.namesOf(draft, changes);
        this.notice = "conflict";
      } else if (code === "not_found") {
        this.notice = "not_loaded";
      } else {
        this.notice = "save_failed";
      }
    }
    this.host.requestUpdate();
  }

  /** Ask for the site again after a save, which reloads it: it is gone for a moment, then back. */
  private async refetch(session: number, waited: number): Promise<void> {
    try {
      const config = await getConfig(this.deps.hass(), this.entryId);
      if (session !== this.session) return;
      this.refetching = false;
      this.adopt(config);
      this.host.requestUpdate();
      await this.validateEarlier();
      return;
    } catch {
      if (session !== this.session) return;
    }
    if (waited < RETRY_WINDOW_MS) {
      this.retry = this.deps.setTimeout(() => void this.refetch(session, waited + RETRY_MS), RETRY_MS);
      return;
    }
    if (this.notice !== "not_back") {
      this.notice = "not_back";
      this.host.requestUpdate();
      const state = await entryState(this.deps.hass(), this.entryId);
      if (session !== this.session) return;
      this.entryState = state;
      this.host.requestUpdate();
    }
    this.retry = this.deps.setTimeout(() => void this.refetch(session, waited), SLOW_RETRY_MS);
  }

  // --- conflicts, discarding and restoring ----------------------------------------------------------------------

  /** Close the conflict notice; Save stays refused until `reload()`. */
  keepEditing(): void {
    if (this.notice === "conflict") this.notice = "none";
    this.host.requestUpdate();
  }

  /** Discard the draft and fetch the site again. Never throws: a failure shows `load_failed` and is retried. */
  async reload(): Promise<void> {
    this.forgetStored();
    this.draft = undefined;
    await this.start(this.entryId, false);
  }

  discardAll(): void {
    if (this.draft === undefined) return;
    if (this.conflicted) {
      void this.reload();
      return;
    }
    this.invalidate();
    this.forgetStored();
    this.offered = undefined;
    this.confirmRemovals = [];
    this.replaceDraft(discard(this.draft));
    this.useBase();
    if (this.notice !== "not_back") this.notice = "none";
    this.host.requestUpdate();
  }

  /** The overview carries the stored revision: a different one means the site was changed from elsewhere. */
  onOverviewRevision(revision: string): void {
    const config = this.config;
    if (config === undefined || revision === config.revision || this.saving || this.refetching) return;
    if (this.dirty) {
      if (this.conflicted) return;
      this.conflicted = true;
      this.conflictNames = this.draft === undefined ? [] : this.namesOf(this.draft, this.changesOf(this.draft));
      this.notice = "conflict";
      this.host.requestUpdate();
      return;
    }
    if (this.silentFetching) return;
    this.silentFetching = true;
    const session = this.session;
    void getConfig(this.deps.hass(), this.entryId)
      .then((fresh) => {
        if (session !== this.session || this.saving || this.refetching) return;
        if (this.dirty) {
          this.onOverviewRevision(fresh.revision);
          return;
        }
        this.invalidate();
        this.adopt(fresh);
        this.host.requestUpdate();
        return this.validateEarlier();
      })
      .catch(() => undefined)
      .finally(() => {
        this.silentFetching = false;
      });
  }

  acceptRestore(): void {
    const offered = this.offered;
    if (offered === undefined) return;
    this.offered = undefined;
    this.notice = "none";
    this.replaceDraft(offered);
    this.scheduleValidate();
    this.host.requestUpdate();
  }

  declineRestore(): void {
    this.offered = undefined;
    this.forgetStored();
    if (this.notice === "restore" || this.notice === "restore_stale") this.notice = "none";
    this.host.requestUpdate();
  }
}
