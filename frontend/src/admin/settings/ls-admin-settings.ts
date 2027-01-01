import { LitElement, css, html, nothing, type PropertyValues, type TemplateResult } from "lit";
import { repeat } from "lit/directives/repeat.js";
import "../../components/ls-alert";
import "../../components/ls-button";
import "../../components/ls-empty-state";
import { define, fire } from "../../components/events";
import type { Lang, Translate } from "../../i18n";
import type { HomeAssistant } from "../../types/hass";
import { adminStyles } from "../admin-styles";
import { groupLine, kindIcon, sensorCount, sourceLive } from "../words";
import { friendlyName } from "../controls/entity-search";
import {
  suggestLoad,
  type AdminOverview,
  type Item,
  type LoadSuggestion,
  type SiteContext,
  type SiteErrors,
} from "../ws";
import { errorText } from "./errors";
import { fieldRefs } from "./fields/index";
import "./ls-admin-item-editor";
import type { ItemChangeDetail, ItemPendingDetail, LsAdminItemEditor } from "./ls-admin-item-editor";
import type { DraftEditDetail } from "./ls-admin-shared-input";
import "./ls-admin-remove-prompt";
import "./ls-admin-source-add";
import "./ls-admin-source-remove-prompt";
import type { SourceStagedDetail } from "./ls-admin-source-add";
import type { RemovalPlan } from "./ls-admin-remove-prompt";
import type { RemoveItemPlan } from "./operations";
import type { ItemType } from "../ws";
import "./ls-admin-tier-list";
import {
  addGroup,
  addLoad,
  addSource,
  addTier,
  applySuggestion,
  removeItem,
  revertItem,
  sourceDependants,
  stagingConflict,
  tierDependants,
  undoRemoval,
} from "./operations";
import { HA_PATH, fieldsFor, itemTitle, renderRow, rowEnv, type RowHost } from "./rows";
import { listRowStyles, renderListRow, type ListRow } from "./section-rows";
import { buildChanges, isBlank, newId, sameValue, setPath, type Draft } from "./working-copy";

export type EditorSection = "sources" | "tiers" | "loads" | "options";

type Kind = "options" | "tiers" | "loads" | "sources" | "input_groups";

const levelOf = (item: Item | undefined): number => (typeof item?.["level"] === "number" ? item["level"] : 0);
const orderOf = (item: Item | undefined): number => (typeof item?.["order"] === "number" ? item["order"] : 0);
const str = (value: unknown): string => (typeof value === "string" ? value : "");

/** The Settings tab body. The panel owns the draft: every change is a pure operation fired as `ls-draft-change`. */
export class LsAdminSettings extends LitElement {
  static override properties = {
    hass: { attribute: false },
    entryId: { attribute: false },
    draft: { attribute: false },
    ctx: { attribute: false },
    errors: { attribute: false },
    narrow: { type: Boolean },
    section: { type: String },
    item: { type: String },
    overview: { attribute: false },
    now: { attribute: false },
    resetKey: { attribute: false },
    t: { attribute: false },
    lang: { attribute: false },
    openRows: { state: true },
    menuFor: { state: true },
    promptTier: { state: true },
    promptSource: { state: true },
    suggestions: { state: true },
    resetNotices: { state: true },
    failedRows: { state: true },
    addingSource: { state: true },
  };
  static override styles = [
    ...adminStyles,
    listRowStyles,
    css`
      .ls-rows {
        display: grid;
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: var(--ls-gap);
      }
      .ls-rows.ls-narrow {
        grid-template-columns: minmax(0, 1fr);
      }
      .ls-item {
        position: relative;
      }
      .ls-row-toggle {
        flex: 1 1 12ch;
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        text-align: start;
        border: none;
        background: none;
        color: inherit;
        font: inherit;
        min-block-size: 48px;
        cursor: pointer;
      }
      .ls-badge {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding-inline: 8px;
        border: 1px solid var(--ls-divider);
        border-radius: var(--ls-radius);
        font-size: 0.875rem;
      }
      .ls-badge.ls-problem {
        color: var(--ls-error);
        border-color: var(--ls-error);
        font-weight: 600;
      }
      .ls-removed .ls-row-toggle {
        text-decoration: line-through;
      }
      .ls-menu {
        position: absolute;
        inset-inline-end: 0;
        z-index: 2;
        padding: 4px;
        background: var(--ls-surface);
        border: 1px solid var(--ls-divider);
        border-radius: var(--ls-radius);
      }
      .ls-menu button,
      .ls-menu a {
        display: flex;
        align-items: center;
        inline-size: 100%;
        min-block-size: 48px;
        padding-inline: 8px;
        box-sizing: border-box;
        color: inherit;
        text-decoration: none;
      }
      .ls-menu-trigger {
        min-inline-size: 48px;
      }
      .ls-notice {
        margin-block: 4px;
        color: var(--ls-warning);
        font-weight: 600;
      }
    `,
  ];

  declare hass: HomeAssistant;
  declare entryId: string;
  declare draft: Draft;
  declare ctx: SiteContext;
  declare errors: SiteErrors;
  declare narrow: boolean;
  /** The one section this page shows; `undefined` shows every block. */
  declare section: EditorSection | undefined;
  /** The item whose own page this is; `undefined` shows the section's list. */
  declare item: string | undefined;
  declare overview: AdminOverview | undefined;
  declare now: number;
  declare resetKey: unknown;
  declare t: Translate;
  declare lang: Lang;
  declare openRows: Set<string>;
  declare menuFor: string | undefined;
  declare promptTier: string | undefined;
  declare promptSource: string | undefined;
  declare suggestions: Record<string, LoadSuggestion>;
  declare resetNotices: Set<string>;
  declare failedRows: Set<string>;
  declare addingSource: boolean;
  private pending = new Set<string>();
  private requested = new Map<string, string>();
  /** The next removal was asked for by the item page: once done, `ls-item-gone` says so. */
  private announceGone = false;

  constructor() {
    super();
    this.errors = {};
    this.narrow = false;
    this.section = undefined;
    this.item = undefined;
    this.overview = undefined;
    this.now = 0;
    this.t = (key) => key;
    this.lang = "en";
    this.openRows = new Set();
    this.suggestions = {};
    this.resetNotices = new Set();
    this.failedRows = new Set();
    this.addingSource = false;
  }

  // --- working copy ---------------------------------------------------------------------------------------------

  /** Apply a change at once so a second event in the same tick sees it, then tell the panel. */
  private commit(next: Draft): void {
    this.draft = next;
    fire<{ draft: Draft }>(this, "ls-draft-change", { draft: next });
  }

  private nameOf = (entityId: string): string =>
    this.hass === undefined ? entityId : friendlyName(this.hass, entityId);

  private withValue(id: string, key: string, value: unknown): Draft | undefined {
    const { working } = this.draft;
    const kind: Kind | undefined =
      id === "options"
        ? "options"
        : id in working.tiers
          ? "tiers"
          : id in working.loads
            ? "loads"
            : id in working.sources
              ? "sources"
              : id in working.input_groups
                ? "input_groups"
                : undefined;
    if (kind === undefined) return undefined;
    if (kind === "options")
      return { ...this.draft, working: { ...working, options: setPath(working.options, key, value) } };
    const items = working[kind];
    return {
      ...this.draft,
      working: { ...working, [kind]: { ...items, [id]: setPath(items[id] as Item, key, value) } },
    };
  }

  private onItemChange(event: CustomEvent<ItemChangeDetail>): void {
    event.stopPropagation();
    const { id, key, value } = event.detail;
    const next = this.withValue(id, key, value);
    if (next === undefined) return;
    this.commit(next);
    if (key !== "entity_id" || !(id in next.working.loads)) return;
    this.setFailed(id, false);
    if (typeof value === "string" && value !== "") void this.pickTarget(id, value);
    else this.requested.delete(id);
  }

  /** A blank load name fills on blur with the target's name (P16); a blank group name with its members' names. */
  private onFocusOut(event: FocusEvent): void {
    const path = event.composedPath();
    const labelOf = (el: EventTarget): string | undefined =>
      el instanceof HTMLElement && el.localName === "ls-admin-field" ? (el as { label?: string }).label : undefined;
    const labels = path.map(labelOf);
    const onLoadName = labels.includes(this.t("admin.field.load.name"));
    const onGroupName = labels.includes(this.t("admin.field.input_group.name"));
    if (!onLoadName && !onGroupName) return;
    const row = path.find((el) => el instanceof HTMLElement && el.dataset["row"] !== undefined) as
      HTMLElement | undefined;
    const id = row?.dataset["row"] ?? "";
    const load = this.draft.working.loads[id];
    if (load !== undefined && onLoadName) {
      if (!isBlank(load["name"]) || isBlank(load["entity_id"])) return;
      const next = this.withValue(id, "name", this.nameOf(str(load["entity_id"])));
      if (next !== undefined) this.commit(next);
      return;
    }
    const group = this.draft.working.input_groups[id];
    if (group === undefined || !onGroupName || !isBlank(group["name"]) || !Array.isArray(group["members"])) return;
    if (group["members"].length === 0) return;
    const names = group["members"]
      .map((member) => str(this.draft.working.sources[String(member)]?.["name"]))
      .filter((name) => name !== "");
    if (names.length === 0) return;
    const next = this.withValue(id, "name", names.join(" / "));
    if (next !== undefined) this.commit(next);
  }

  // --- suggest_load ---------------------------------------------------------------------------------------------

  private stagedEntities(except: string): string[] {
    const { working, stored, added, removed } = this.draft;
    return Object.entries(working.loads)
      .filter(([id, load]) => id !== except && !removed.has(id) && (id in added || !sameValue(load, stored.loads[id])))
      .map(([, load]) => str(load["entity_id"]))
      .filter((entity) => entity !== "");
  }

  private async ask(id: string, entity: string): Promise<LoadSuggestion | undefined> {
    const load = this.draft.working.loads[id];
    const args: Parameters<typeof suggestLoad>[2] = { entity_id: entity, staged_entities: this.stagedEntities(id) };
    if (typeof load?.["tier_id"] === "string") args.tier_id = load["tier_id"];
    if (!(id in this.draft.added)) args.load_id = id;
    this.requested.set(id, entity);
    try {
      const answer = await suggestLoad(this.hass, this.entryId, args);
      const still = this.draft.working.loads[id]?.["entity_id"] === entity && this.requested.get(id) === entity;
      return still ? answer : undefined;
    } catch {
      // Not retried until the target changes: `requested` keeps the entity.
      if (this.requested.get(id) === entity) this.setFailed(id, true);
      return undefined;
    }
  }

  private setFailed(id: string, failed: boolean): void {
    if (this.failedRows.has(id) === failed) return;
    const next = new Set(this.failedRows);
    if (failed) next.add(id);
    else next.delete(id);
    this.failedRows = next;
  }

  /** The kinds and value choices of a stored load's target, asked once; nothing in the draft changes. */
  private async fetchKinds(id: string, entity: string): Promise<void> {
    const answer = await this.ask(id, entity);
    if (answer !== undefined) this.suggestions = { ...this.suggestions, [id]: answer };
  }

  private async pickTarget(id: string, entity: string): Promise<void> {
    const answer = await this.ask(id, entity);
    if (answer === undefined || !(id in this.draft.working.loads)) return;
    const { draft, actionReset } = applySuggestion(this.draft, id, answer, { isNew: id in this.draft.added });
    this.suggestions = { ...this.suggestions, [id]: answer };
    const notices = new Set(this.resetNotices);
    if (actionReset) notices.add(id);
    else notices.delete(id);
    this.resetNotices = notices;
    this.commit(draft);
  }

  // --- pending fields -------------------------------------------------------------------------------------------

  private onItemPending(event: CustomEvent<ItemPendingDetail>): void {
    event.stopPropagation();
    const { id, key, pending } = event.detail;
    if (pending) this.pending.add(`${id}:${key}`);
    else this.pending.delete(`${id}:${key}`);
    fire<ItemPendingDetail>(this, "ls-item-pending", { id, key, pending });
  }

  /** A field that is gone cannot say it is no longer pending, so the pairs of these ids are cleared here. */
  private clearPending(ids: string[] | "all"): void {
    for (const pair of [...this.pending]) {
      const at = pair.indexOf(":");
      const id = pair.slice(0, at);
      if (ids !== "all" && !ids.includes(id)) continue;
      this.pending.delete(pair);
      fire<ItemPendingDetail>(this, "ls-item-pending", { id, key: pair.slice(at + 1), pending: false });
    }
  }

  private close(ids: string[]): void {
    this.clearPending(ids);
    const open = new Set(this.openRows);
    for (const id of ids) open.delete(id);
    this.openRows = open;
  }

  protected override willUpdate(changed: PropertyValues): void {
    // The site options page is that one editor, shown open.
    if (changed.has("section") && this.section === "options" && !this.openRows.has("options")) {
      this.openRows = new Set(this.openRows).add("options");
    }
    if (changed.has("item") && typeof changed.get("item") === "string")
      this.clearPending([changed.get("item") as string]);
    if (changed.has("resetKey") && changed.get("resetKey") !== undefined) {
      this.clearPending("all");
      this.suggestions = {};
      this.requested.clear();
      this.resetNotices = new Set();
      this.failedRows = new Set();
      this.addingSource = false;
    }
  }

  /** Put focus back on the row's control: Undo once it is removed, else its menu button. */
  private focusRow(id: string): void {
    void this.updateComplete.then(() =>
      this.renderRoot
        .querySelector<HTMLElement>(`[data-row="${id}"] [data-action="undo"], [data-row="${id}"] .ls-menu-trigger`)
        ?.focus()
    );
  }

  private closeMenu(id: string): void {
    this.menuFor = undefined;
    this.focusRow(id);
  }

  protected override updated(changed: PropertyValues): void {
    if (changed.has("menuFor") && this.menuFor !== undefined) {
      this.renderRoot.querySelector<HTMLElement>(".ls-menu button")?.focus();
    }
    const shown = this.shownItem();
    for (const id of shown === undefined ? this.openRows : [shown]) {
      const entity = str(this.draft.working.loads[id]?.["entity_id"]);
      if (entity !== "" && this.requested.get(id) !== entity) void this.fetchKinds(id, entity);
    }
  }

  // --- the item page --------------------------------------------------------------------------------------------

  /** The item whose page is shown: the named one when it is on the current section and not removed. */
  private shownItem(): string | undefined {
    const id = this.item;
    if (id === undefined || this.draft === undefined || this.draft.removed.has(id)) return undefined;
    const { working } = this.draft;
    const inSection =
      this.section === "sources"
        ? id in working.sources || id in working.input_groups
        : this.section === "tiers"
          ? id in working.tiers
          : this.section === "loads"
            ? id in working.loads
            : false;
    return inSection ? id : undefined;
  }

  private typeOf(id: string): ItemType {
    const { working } = this.draft;
    if (id in working.tiers) return "tier";
    if (id in working.loads) return "load";
    if (id in working.input_groups) return "input_group";
    return "source";
  }

  /** Remove an item as its menu does: asks first where today's prompts say so, then `ls-item-gone`. */
  removeItem(id: string): void {
    this.announceGone = true;
    this.onRemove(id);
  }

  /** Put an item back to what is stored (or drop it, when it is new). */
  revertItem(id: string): void {
    this.onRevert(id);
  }

  // --- actions --------------------------------------------------------------------------------------------------

  private toggle(id: string): void {
    if (this.openRows.has(id)) return this.close([id]);
    if (this.draft.removed.has(id)) return;
    this.openRows = new Set(this.openRows).add(id);
  }

  private removeById(id: string, plan?: RemoveItemPlan): void {
    const next = removeItem(this.draft, id, plan);
    this.close([id, ...(next.removalSets[id]?.removed ?? [])]);
    this.commit(next);
    if (!this.announceGone) return;
    this.announceGone = false;
    fire<{ id: string }>(this, "ls-item-gone", { id });
  }

  private onRemove(id: string): void {
    this.menuFor = undefined;
    if (id in this.draft.working.tiers && tierDependants(this.draft, id).length > 0) {
      this.promptTier = id;
      return;
    }
    if (id in this.draft.working.sources && !(id in this.draft.added)) {
      const { tiers, groups } = sourceDependants(this.draft, id);
      if (tiers.length + groups.length > 0) {
        this.promptSource = id;
        return;
      }
    }
    this.removeById(id);
    this.focusRow(id);
  }

  private onPlan(event: CustomEvent<{ plan: RemovalPlan | { removeGroups: string[] } }>): void {
    event.stopPropagation();
    const id = this.promptTier ?? this.promptSource;
    this.promptTier = undefined;
    this.promptSource = undefined;
    if (id === undefined) return;
    this.removeById(id, event.detail.plan);
    this.focusRow(id);
  }

  private onRevert(id: string): void {
    this.menuFor = undefined;
    this.close([id]);
    this.commit(revertItem(this.draft, id));
    this.focusRow(id);
  }

  private closeAdd(): void {
    this.addingSource = false;
    void this.updateComplete.then(() =>
      this.renderRoot.querySelector<HTMLElement>("[data-action=add-source]")?.focus()
    );
  }

  private onSourceStaged(event: CustomEvent<SourceStagedDetail>): void {
    event.stopPropagation();
    const { id, answer } = event.detail;
    if (stagingConflict(this.draft, answer) !== undefined) return;
    this.addingSource = false;
    this.openRows = new Set(this.openRows).add(id);
    this.commit(addSource(this.draft, id, answer));
    fire<{ id: string }>(this, "ls-open-item", { id });
    void this.updateComplete.then(() =>
      this.renderRoot.querySelector<HTMLElement>(`[data-row="${id}"] .ls-row-toggle`)?.focus()
    );
  }

  private onDraftEdit(event: CustomEvent<DraftEditDetail>): void {
    event.stopPropagation();
    this.commit(event.detail.draft);
  }

  private addGroupRow(): void {
    const id = newId();
    this.openRows = new Set(this.openRows).add(id);
    this.commit(addGroup(this.draft, id, { name: "", members: [] }));
    fire<{ id: string }>(this, "ls-open-item", { id });
    void this.updateComplete.then(() =>
      this.renderRoot.querySelector<HTMLElement>(`[data-row="${id}"] .ls-row-toggle`)?.focus()
    );
  }

  private rowHost(): RowHost {
    return {
      hass: this.hass,
      entryId: this.entryId,
      draft: this.draft,
      ctx: this.ctx,
      errors: this.errors,
      resetKey: this.resetKey,
      t: this.t,
      lang: this.lang,
      openRows: this.openRows,
      menuFor: this.menuFor,
      resetNotices: this.resetNotices,
      failedRows: this.failedRows,
      suggestions: this.suggestions,
      toggle: (id) => this.toggle(id),
      openMenu: (id) => (this.menuFor = id),
      closeMenu: (id) => this.closeMenu(id),
      onRemove: (id) => this.onRemove(id),
      onRevert: (id) => this.onRevert(id),
      onUndo: (id) => this.onUndo(id),
      leave: (e) => this.leave(e),
    };
  }

  private onUndo(id: string): void {
    this.commit(undoRemoval(this.draft, id));
  }

  private add(type: "tier" | "load"): void {
    if (type === "tier") {
      const [draft, id] = addTier(this.draft, this.ctx);
      this.openRows = new Set(this.openRows).add(id);
      this.commit(draft);
      fire<{ id: string }>(this, "ls-open-item", { id });
      return;
    }
    const first = this.tierIds().find((id) => !this.draft.removed.has(id));
    if (first === undefined) return;
    const [draft, id] = addLoad(this.draft, first);
    this.openRows = new Set(this.openRows).add(id);
    this.commit(draft);
    fire<{ id: string }>(this, "ls-open-item", { id });
  }

  private async reveal(id: string): Promise<void> {
    if (!this.openRows.has(id) && !this.draft.removed.has(id)) this.openRows = new Set(this.openRows).add(id);
    await this.updateComplete;
    const target = this.renderRoot.querySelector<HTMLElement>(`[data-row="${id}"] .ls-row-toggle`);
    target?.scrollIntoView?.({ block: "center" });
    target?.focus();
  }

  /** Open the first row (in page order) that has a problem and put focus on it. */
  async showFirstProblem(): Promise<void> {
    const rows = [...this.renderRoot.querySelectorAll<HTMLElement>("[data-row]")];
    const row = rows.find((el) => Object.keys(this.errors[el.dataset["row"] ?? ""] ?? {}).length > 0);
    const id = row?.dataset["row"];
    if (id !== undefined) await this.reveal(id);
  }

  /** Open and focus an item's row; `false` when the item is not on this page. */
  async openRow(id: string): Promise<boolean> {
    await this.updateComplete;
    const shown = this.shownItem();
    if (shown !== undefined) {
      if (shown !== id) return false;
      await this.renderRoot.querySelector<LsAdminItemEditor>("ls-admin-item-editor")?.focusFirst();
      return true;
    }
    const present = [...this.renderRoot.querySelectorAll<HTMLElement>("[data-row]")].some(
      (el) => el.dataset["row"] === id
    );
    if (!present) return false;
    await this.reveal(id);
    return true;
  }

  private leave(event: Event): void {
    event.preventDefault();
    this.menuFor = undefined;
    fire<{ href: string }>(this, "ls-leave", { href: HA_PATH });
  }

  // --- rendering ------------------------------------------------------------------------------------------------

  private addedIds(kind: "sources" | "input_groups"): string[] {
    return Object.keys(this.draft.working[kind]).filter((id) => id in this.draft.added);
  }

  private tierIds(): string[] {
    return Object.keys(this.draft.working.tiers).sort(
      (a, b) => levelOf(this.draft.working.tiers[a]) - levelOf(this.draft.working.tiers[b])
    );
  }

  /** Headings and rows in one keyed list, so a load that changes tier keeps its DOM node (and its editor). */
  private renderLoads(changed: Set<string>): TemplateResult {
    const { loads, tiers } = this.draft.working;
    const byTier = new Map<string, string[]>();
    for (const id of Object.keys(loads)) {
      const tier = str(loads[id]?.["tier_id"]);
      byTier.set(tier, [...(byTier.get(tier) ?? []), id]);
    }
    const groups = [
      ...this.tierIds().filter((id) => byTier.has(id)),
      ...[...byTier.keys()].filter((id) => !(id in tiers)),
    ];
    const entries: { key: string; heading?: string; id?: string }[] = [];
    for (const tier of groups) {
      const heading =
        tier in tiers
          ? `${levelOf(tiers[tier])} · ${str(tiers[tier]?.["name"]) || tier}`
          : this.t("admin.load.tier_missing");
      entries.push({ key: `h:${tier}`, heading });
      const ids = (byTier.get(tier) ?? []).sort((a, b) => orderOf(loads[a]) - orderOf(loads[b]));
      for (const id of ids) entries.push({ key: `r:${id}`, id });
    }
    return html`${repeat(
      entries,
      (entry) => entry.key,
      (entry) =>
        entry.id === undefined
          ? html`<h4>${entry.heading}</h4>`
          : renderRow(this.rowHost(), "load", entry.id, loads[entry.id] as Item, changed)
    )}`;
  }

  private renderTierPrompt(): TemplateResult | typeof nothing {
    const prompt = this.promptTier;
    if (prompt === undefined) return nothing;
    const { draft, t } = this;
    return html`<ls-admin-remove-prompt
      open
      .tierName=${str(draft.working.tiers[prompt]?.["name"]) || prompt}
      .loadNames=${tierDependants(draft, prompt).map((id) => str(draft.working.loads[id]?.["name"]) || id)}
      .targets=${this.tierIds()
        .filter((id) => id !== prompt && !draft.removed.has(id))
        .map((id) => ({ id, label: str(draft.working.tiers[id]?.["name"]) || id }))}
      .t=${t}
    ></ls-admin-remove-prompt>`;
  }

  /** An item's own page: its notices, the prompts that concern it and its editor, open. */
  private renderItemPage(id: string): TemplateResult {
    const { t } = this;
    const type = this.typeOf(id);
    const host = this.rowHost();
    const item = this.draft.working[
      type === "source" ? "sources" : type === "input_group" ? "input_groups" : type === "tier" ? "tiers" : "loads"
    ][id] as Item;
    return html`<div class="ls-item-page" data-row=${id}>
      ${this.resetNotices.has(id) ? html`<div class="ls-notice" role="status">${t("admin.settings.action_reset")}</div>` : nothing}
      ${this.failedRows.has(id) ? html`<div class="ls-notice" role="status">${t("admin.settings.suggest_failed")}</div>` : nothing}
      ${this.promptSource === id ? this.renderSourcePrompt() : nothing}
      ${this.promptTier === id ? this.renderTierPrompt() : nothing}
      <ls-admin-item-editor
        .fields=${fieldsFor(host, type, id, item)}
        .env=${rowEnv(host, id, item)}
        .errors=${this.errors[id] ?? {}}
        .resetKey=${this.resetKey}
      ></ls-admin-item-editor>
    </div>`;
  }

  private renderSourcePrompt(): TemplateResult | typeof nothing {
    const id = this.promptSource;
    if (id === undefined) return nothing;
    const { draft } = this;
    const nameOf = (kind: "tiers" | "input_groups", other: string): string =>
      str(draft.working[kind][other]?.["name"]) || other;
    const { tiers, groups, dissolving } = sourceDependants(draft, id);
    return html`<ls-admin-source-remove-prompt
      open
      .sourceName=${str(draft.working.sources[id]?.["name"]) || id}
      .tierNames=${tiers.map((other) => nameOf("tiers", other))}
      .groupNames=${groups.map((other) => nameOf("input_groups", other))}
      .dissolving=${dissolving.map((other) => ({ id: other, name: nameOf("input_groups", other) }))}
      .t=${this.t}
    ></ls-admin-source-remove-prompt>`;
  }

  protected override render() {
    if (this.draft === undefined || this.ctx === undefined) return nothing;
    const { t, draft } = this;
    const changes = buildChanges(draft, (type, item) => fieldRefs(type, item, this.ctx), this.nameOf);
    const changed = new Set(changes.items.map((c) => c.id));
    if (changes.options !== undefined) changed.add("options");
    const shown = this.shownItem();
    return html`<div
      @ls-item-change=${this.onItemChange}
      @ls-item-pending=${this.onItemPending}
      @ls-draft-edit=${this.onDraftEdit}
      @ls-remove-plan=${this.onPlan}
      @ls-cancel=${(e: Event) => {
        e.stopPropagation();
        const id = this.promptTier ?? this.promptSource;
        this.promptTier = undefined;
        this.promptSource = undefined;
        this.announceGone = false;
        if (id === undefined) return;
        if (this.shownItem() === id) fire<{ id: string }>(this, "ls-item-prompt-cancel", { id });
        else this.focusRow(id);
      }}
      @ls-draft-change=${(e: CustomEvent<{ draft: Draft }>) => (this.draft = e.detail.draft)}
      @focusout=${this.onFocusOut}
    >
      ${
        shown !== undefined
          ? this.renderItemPage(shown)
          : this.section === "sources"
            ? this.renderSourcesPage(changed)
            : this.renderSections(changed)
      }
    </div>`;
  }

  // --- the Sources page -----------------------------------------------------------------------------------------

  /** Saved sources in the Overview's order, saved ones it does not list next, unsaved ones last. */
  private sourceIds(): string[] {
    const ids = Object.keys(this.draft.working.sources);
    const order = (this.overview?.sources ?? []).map((s) => s.id).filter((id) => ids.includes(id));
    const rest = ids.filter((id) => !order.includes(id));
    return [
      ...order,
      ...rest.filter((id) => !(id in this.draft.added)),
      ...rest.filter((id) => id in this.draft.added),
    ];
  }

  private sourceRow(id: string): ListRow {
    const { t, lang, overview, draft } = this;
    const source = draft.working.sources[id] as Item;
    const live = overview === undefined || id in draft.added ? undefined : sourceLive(overview, id, t, lang);
    const row: ListRow = {
      id,
      type: "source",
      icon: kindIcon(str(source["kind"])),
      iconOff: live?.tone !== "ok",
      name: itemTitle("source", source, t),
      line: live === undefined ? sensorCount(source, t) : `${sensorCount(source, t)} · ${live.text}`,
    };
    if (live !== undefined) row.live = live;
    return row;
  }

  private groupRow(id: string): ListRow {
    const group = this.draft.working.input_groups[id] as Item;
    return {
      id,
      type: "input_group",
      icon: "mdi:swap-horizontal",
      name: itemTitle("input_group", group, this.t),
      line: groupLine(group, this.draft, this.t),
    };
  }

  private listHost() {
    return {
      t: this.t,
      lang: this.lang,
      draft: this.draft,
      errors: this.errors,
      onUndo: (id: string) => this.onUndo(id),
    };
  }

  private renderSourceAdd(): TemplateResult | typeof nothing {
    if (!this.addingSource) return nothing;
    return html`<ls-admin-source-add
      .hass=${this.hass}
      .entryId=${this.entryId}
      .draft=${this.draft}
      .ctx=${this.ctx}
      .t=${this.t}
      .lang=${this.lang}
      @ls-source-staged=${this.onSourceStaged}
      @ls-cancel=${(e: Event) => {
        e.stopPropagation();
        this.closeAdd();
      }}
    ></ls-admin-source-add>`;
  }

  private renderSourcesPage(changed: Set<string>): TemplateResult {
    const { t, draft } = this;
    const ids = this.sourceIds();
    const host = this.listHost();
    const alerts = ids
      .filter((id) => !draft.removed.has(id) && Object.keys(this.errors[id] ?? {}).length > 0)
      .map((id) => {
        const code = Object.values(this.errors[id] ?? {})[0] ?? "";
        const name = itemTitle("source", draft.working.sources[id] as Item, t);
        return html`<ls-alert
          tone="error"
          .heading=${t("admin.sources.problem", { name })}
          .text=${errorText(t, code)}
        ></ls-alert>`;
      });
    const addButton = (variant: "filled" | "outlined", action: string, label: string, click: () => void) =>
      html`<ls-button variant=${variant} data-action=${action} .label=${label} @click=${click}></ls-button>`;
    const addSource = addButton(
      "filled",
      "add-source",
      t("admin.settings.add_source"),
      () => (this.addingSource = true)
    );
    if (ids.length === 0 && !this.addingSource) {
      return html`<section class="ls-card" data-section="sources">
        <ls-empty-state
          icon="mdi:flash"
          actionVariant="filled"
          .heading=${t("admin.sources.empty.title")}
          .text=${t("admin.sources.empty.text")}
          .actionLabel=${t("admin.settings.add_source")}
          @ls-empty-action=${() => (this.addingSource = true)}
        ></ls-empty-state>
      </section>`;
    }
    return html`
      <div class="ls-card-stack">${alerts}</div>
      <section class="ls-card" data-section="sources">
        <h3>${t("admin.sources.title")}</h3>
        ${this.renderSourceAdd()}
        <div class="ls-lrows">
          ${repeat(
            ids,
            (id) => id,
            (id) => renderListRow(host, this.sourceRow(id), changed)
          )}
        </div>
        ${this.narrow ? nothing : addSource}
      </section>
      ${this.narrow ? html`<div class="ls-card-after">${addSource}</div>` : nothing}
      <section class="ls-card" data-section="input_groups">
        <h3>${t("admin.settings.section.input_groups")}</h3>
        <p class="ls-card-line">${t("admin.sources.groups_line")}</p>
        <div class="ls-lrows">
          ${repeat(
            Object.keys(draft.working.input_groups),
            (id) => id,
            (id) => renderListRow(host, this.groupRow(id), changed)
          )}
        </div>
        ${addButton("outlined", "add-group", t("admin.settings.add_group"), () => this.addGroupRow())}
      </section>
    `;
  }

  private renderSections(changed: Set<string>): TemplateResult {
    const { t, draft } = this;
    const show = (section: EditorSection): boolean => this.section === undefined || this.section === section;
    const columns = `ls-rows ${this.narrow ? "ls-narrow" : ""}`;
    return html`
      ${
        show("options")
          ? html`
              <section class="ls-section" data-section="options">
                ${this.section === "options" ? nothing : html`<h3>${t("admin.settings.section.options")}</h3>`}
                ${renderRow(this.rowHost(), "options", "options", draft.working.options, changed)}
              </section>
            `
          : nothing
      }
      ${
        show("sources")
          ? html`
              <section class="ls-section" data-section="sources">
                ${this.section === "sources" ? nothing : html`<h3>${t("admin.settings.section.sources")}</h3>`}
                ${
                  this.addingSource
                    ? html`<ls-admin-source-add
                        .hass=${this.hass}
                        .entryId=${this.entryId}
                        .draft=${draft}
                        .ctx=${this.ctx}
                        .t=${t}
                        .lang=${this.lang}
                        @ls-source-staged=${this.onSourceStaged}
                        @ls-cancel=${(e: Event) => {
                          e.stopPropagation();
                          this.closeAdd();
                        }}
                      ></ls-admin-source-add>`
                    : nothing
                }
                ${this.renderSourcePrompt()}
                <div class=${columns}>
                  ${repeat(
                    Object.keys(draft.working.sources),
                    (id) => id,
                    (id) => renderRow(this.rowHost(), "source", id, draft.working.sources[id] as Item, changed)
                  )}
                </div>
                <button type="button" data-action="add-source" @click=${() => (this.addingSource = true)}>
                  ${t("admin.settings.add_source")}
                </button>
              </section>
            `
          : nothing
      }
      ${
        show("sources")
          ? html`
              <section class="ls-section" data-section="input_groups">
                <h3>${t("admin.settings.section.input_groups")}</h3>
                <div class=${columns}>
                  ${repeat(
                    Object.keys(draft.working.input_groups),
                    (id) => id,
                    (id) =>
                      renderRow(this.rowHost(), "input_group", id, draft.working.input_groups[id] as Item, changed)
                  )}
                </div>
                <button type="button" data-action="add-group" @click=${() => this.addGroupRow()}>
                  ${t("admin.settings.add_group")}
                </button>
              </section>
            `
          : nothing
      }
      ${
        show("tiers")
          ? html`
              <section class="ls-section" data-section="tiers">
                ${this.section === "tiers" ? nothing : html`<h3>${t("admin.settings.section.tiers")}</h3>`}
                ${this.renderTierPrompt()}
                <ls-admin-tier-list .draft=${draft} .t=${t}>
                  ${repeat(
                    this.tierIds(),
                    (id) => id,
                    (id) =>
                      html`<div slot=${id}>
                        ${renderRow(this.rowHost(), "tier", id, draft.working.tiers[id] as Item, changed)}
                      </div>`
                  )}
                </ls-admin-tier-list>
                <button type="button" data-action="add-tier" @click=${() => this.add("tier")}>
                  ${t("admin.settings.add_tier")}
                </button>
              </section>
            `
          : nothing
      }
      ${
        show("loads")
          ? html`
              <section class="ls-section" data-section="loads">
                ${this.section === "loads" ? nothing : html`<h3>${t("admin.settings.section.loads")}</h3>`}
                ${this.renderLoads(changed)}
                <button
                  type="button"
                  data-action="add-load"
                  ?disabled=${this.tierIds().every((id) => draft.removed.has(id))}
                  @click=${() => this.add("load")}
                >
                  ${t("admin.settings.add_load")}
                </button>
              </section>
            `
          : nothing
      }
    `;
  }
}
define("ls-admin-settings", LsAdminSettings);
