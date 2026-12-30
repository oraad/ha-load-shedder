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
  type SiteErrors,
} from "../ws";
import { fieldRefs } from "./fields/index";
import { discard, restore, serialise } from "./operations";
import { buildChanges, startDraft, type Draft } from "./working-copy";

export type Notice = "none" | "conflict" | "save_failed" | "not_loaded" | "not_back" | "restore" | "restore_stale";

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

const NO_CHANGES: Changes = { items: [] };

export const storageKey = (entryId: string): string => `load_shedder.admin.draft.${entryId}`;

const hasErrors = (errors: SiteErrors): boolean =>
  Object.values(errors).some((fields) => Object.keys(fields).length > 0);

export class SettingsController {
  config: SiteConfig | undefined;
  draft: Draft | undefined;
  errors: SiteErrors = {};
  earlierErrors = false;
  pending = new Set<string>();
  validating = false;
  saving = false;
  notice: Notice = "none";
  conflictNames: string[] = [];
  entryState: string | null = null;
  confirmRemovals: string[] = [];
  /** Counts every draft replacement that does not come from the admin's own edit; the panel uses it as `resetKey`. */
  generation = 0;

  private latestContext: SiteContext | undefined;
  private entryId = "";
  private baseErrors: SiteErrors = {};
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

  get canSave(): boolean {
    return this.dirty && !hasErrors(this.errors) && this.pending.size === 0 && !this.conflicted && !this.saving;
  }

  // --- opening --------------------------------------------------------------------------------------------------

  async open(entryId: string): Promise<void> {
    this.entryId = entryId;
    this.session++;
    this.stopTimers();
    this.invalidate();
    this.conflicted = false;
    this.refetching = false;
    this.offered = undefined;
    this.confirmRemovals = [];
    await this.load(this.session);
  }

  /** Stop every timer; the host calls it when the tab goes away. */
  close(): void {
    this.session++;
    this.stopTimers();
    this.invalidate();
  }

  private async load(session: number): Promise<void> {
    let config: SiteConfig;
    try {
      config = await getConfig(this.deps.hass(), this.entryId);
    } catch (error) {
      if (session !== this.session) return;
      if (errorCode(error) !== "not_found") throw error;
      this.notice = "not_loaded";
      this.host.requestUpdate();
      this.retry = this.deps.setTimeout(() => void this.load(session), RETRY_MS);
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
    this.config = config;
    this.latestContext = undefined;
    this.replaceDraft(startDraft(config));
    this.errors = {};
    this.baseErrors = {};
    this.earlierErrors = false;
    this.conflicted = false;
    this.conflictNames = [];
    this.entryState = null;
    this.notice = "none";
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
    try {
      const answer = await validateConfig(this.deps.hass(), this.entryId, NO_CHANGES);
      if (epoch !== this.epoch || session !== this.session) return;
      this.baseErrors = answer.errors;
      this.earlierErrors = hasErrors(answer.errors);
      this.latestContext = answer.context;
      this.clearNotLoaded();
      if (this.count === 0) this.errors = this.baseErrors;
    } catch (error) {
      if (epoch !== this.epoch || session !== this.session) return;
      if (errorCode(error) === "not_found") this.notice = "not_loaded";
    }
    this.host.requestUpdate();
  }

  update(draft: Draft): void {
    this.draft = draft;
    if (this.notice === "restore") {
      this.offered = undefined;
      this.notice = "none";
    }
    this.persist(draft);
    this.scheduleValidate();
    this.host.requestUpdate();
  }

  private scheduleValidate(): void {
    this.cancelDebounce();
    if (this.count === 0) {
      this.seq++;
      this.validating = false;
      this.errors = this.baseErrors;
      return;
    }
    this.debounce = this.deps.setTimeout(() => void this.runValidate(), VALIDATE_DEBOUNCE_MS);
  }

  private async runValidate(): Promise<void> {
    this.debounce = undefined;
    const draft = this.draft;
    if (draft === undefined) return;
    const changes = this.changesOf(draft);
    const seq = ++this.seq;
    const session = this.session;
    this.validating = true;
    this.host.requestUpdate();
    try {
      const answer = await validateConfig(this.deps.hass(), this.entryId, changes);
      if (seq !== this.seq || session !== this.session) return;
      this.errors = answer.errors;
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
      const item = draft.working.tiers[change.id] ?? draft.working.loads[change.id];
      const stored = draft.stored.tiers[change.id] ?? draft.stored.loads[change.id];
      const name = change.op === "remove" ? stored?.["name"] : item?.["name"];
      names.push(typeof name === "string" && name !== "" ? name : change.id);
    }
    return names;
  }

  // --- saving ---------------------------------------------------------------------------------------------------

  requestSave(): void {
    const draft = this.draft;
    if (draft === undefined) return;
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
    if (draft === undefined || config === undefined || this.saving || this.conflicted) return;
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
      this.errors = result.errors;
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

  async reload(): Promise<void> {
    this.forgetStored();
    this.draft = undefined;
    await this.open(this.entryId);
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
    this.errors = this.baseErrors;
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
