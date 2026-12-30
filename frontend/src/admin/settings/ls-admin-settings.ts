import { LitElement, css, html, nothing, type PropertyValues, type TemplateResult } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { define, fire } from "../../components/events";
import type { Lang, Translate } from "../../i18n";
import { renderIcon } from "../../lib/ha-elements";
import type { HomeAssistant } from "../../types/hass";
import { adminStyles } from "../admin-styles";
import "../controls/ls-admin-live-value";
import { suggestLoad, type Item, type ItemType, type LoadSuggestion, type SiteContext, type SiteErrors } from "../ws";
import { fieldRefs, fieldsOf } from "./fields/index";
import type { EditorEnv, ItemFields } from "./fields/types";
import "./ls-admin-item-editor";
import type { ItemChangeDetail, ItemPendingDetail } from "./ls-admin-item-editor";
import "./ls-admin-remove-prompt";
import type { RemovalPlan } from "./ls-admin-remove-prompt";
import "./ls-admin-tier-list";
import { addLoad, addTier, applySuggestion, removeItem, revertItem, tierDependants, undoRemoval } from "./operations";
import { rowSummary, sourceSensors } from "./summaries";
import { buildChanges, isBlank, sameValue, setPath, type Draft } from "./working-copy";

const HA_PATH = "/config/integrations/integration/load_shedder";
type Kind = "options" | "tiers" | "loads";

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
    resetKey: { attribute: false },
    t: { attribute: false },
    lang: { attribute: false },
    openRows: { state: true },
    menuFor: { state: true },
    promptTier: { state: true },
    suggestions: { state: true },
    resetNotices: { state: true },
    failedRows: { state: true },
  };
  static override styles = [
    ...adminStyles,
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
  declare resetKey: unknown;
  declare t: Translate;
  declare lang: Lang;
  declare openRows: Set<string>;
  declare menuFor: string | undefined;
  declare promptTier: string | undefined;
  declare suggestions: Record<string, LoadSuggestion>;
  declare resetNotices: Set<string>;
  declare failedRows: Set<string>;
  private pending = new Set<string>();
  private requested = new Map<string, string>();

  constructor() {
    super();
    this.errors = {};
    this.narrow = false;
    this.t = (key) => key;
    this.lang = "en";
    this.openRows = new Set();
    this.suggestions = {};
    this.resetNotices = new Set();
    this.failedRows = new Set();
  }

  // --- working copy ---------------------------------------------------------------------------------------------

  /** Apply a change at once so a second event in the same tick sees it, then tell the panel. */
  private commit(next: Draft): void {
    this.draft = next;
    fire<{ draft: Draft }>(this, "ls-draft-change", { draft: next });
  }

  private nameOf = (entityId: string): string => {
    const state = this.hass?.states[entityId];
    const friendly = state?.attributes["friendly_name"];
    if (typeof friendly === "string" && friendly !== "") return friendly;
    if (state === undefined) return entityId;
    return (entityId.split(".")[1] ?? entityId).replaceAll("_", " ");
  };

  private withValue(id: string, key: string, value: unknown): Draft | undefined {
    const { working } = this.draft;
    const kind: Kind | undefined =
      id === "options" ? "options" : id in working.tiers ? "tiers" : id in working.loads ? "loads" : undefined;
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

  /** A blank load name fills on blur, with the target's name (P16). */
  private onFocusOut(event: FocusEvent): void {
    const path = event.composedPath();
    const nameLabel = this.t("admin.field.load.name");
    const onName = path.some(
      (el) =>
        el instanceof HTMLElement && el.localName === "ls-admin-field" && (el as { label?: string }).label === nameLabel
    );
    if (!onName) return;
    const row = path.find((el) => el instanceof HTMLElement && el.dataset["row"] !== undefined) as
      HTMLElement | undefined;
    const id = row?.dataset["row"] ?? "";
    const load = this.draft.working.loads[id];
    if (load === undefined || !isBlank(load["name"]) || isBlank(load["entity_id"])) return;
    const next = this.withValue(id, "name", this.nameOf(str(load["entity_id"])));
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
    if (changed.has("resetKey") && changed.get("resetKey") !== undefined) {
      this.clearPending("all");
      this.suggestions = {};
      this.requested.clear();
      this.resetNotices = new Set();
      this.failedRows = new Set();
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
    for (const id of this.openRows) {
      const entity = str(this.draft.working.loads[id]?.["entity_id"]);
      if (entity !== "" && this.requested.get(id) !== entity) void this.fetchKinds(id, entity);
    }
  }

  // --- actions --------------------------------------------------------------------------------------------------

  private toggle(id: string): void {
    if (this.openRows.has(id)) return this.close([id]);
    if (this.draft.removed.has(id)) return;
    this.openRows = new Set(this.openRows).add(id);
  }

  private removeById(id: string, plan?: RemovalPlan): void {
    const next = removeItem(this.draft, id, plan);
    this.close([id, ...(next.removalSets[id]?.removed ?? [])]);
    this.commit(next);
  }

  private onRemove(id: string): void {
    this.menuFor = undefined;
    if (id in this.draft.working.tiers && tierDependants(this.draft, id).length > 0) {
      this.promptTier = id;
      return;
    }
    this.removeById(id);
    this.focusRow(id);
  }

  private onPlan(event: CustomEvent<{ plan: RemovalPlan }>): void {
    event.stopPropagation();
    const id = this.promptTier;
    this.promptTier = undefined;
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

  private onUndo(id: string): void {
    this.commit(undoRemoval(this.draft, id));
  }

  private add(type: "tier" | "load"): void {
    if (type === "tier") {
      const [draft, id] = addTier(this.draft, this.ctx);
      this.openRows = new Set(this.openRows).add(id);
      return this.commit(draft);
    }
    const first = this.tierIds().find((id) => !this.draft.removed.has(id));
    if (first === undefined) return;
    const [draft, id] = addLoad(this.draft, first);
    this.openRows = new Set(this.openRows).add(id);
    this.commit(draft);
  }

  private leave(event: Event): void {
    event.preventDefault();
    this.menuFor = undefined;
    fire<{ href: string }>(this, "ls-leave", { href: HA_PATH });
  }

  // --- rendering ------------------------------------------------------------------------------------------------

  private tierIds(): string[] {
    return Object.keys(this.draft.working.tiers).sort(
      (a, b) => levelOf(this.draft.working.tiers[a]) - levelOf(this.draft.working.tiers[b])
    );
  }

  private env(id: string, item: Item): EditorEnv {
    const usedBy: Record<string, string> = {};
    for (const [other, load] of Object.entries(this.draft.working.loads)) {
      if (other !== id && !this.draft.removed.has(other) && str(load["entity_id"]) !== "") {
        usedBy[str(load["entity_id"])] = str(load["name"]) || str(load["entity_id"]);
      }
    }
    const env: EditorEnv = {
      ctx: this.ctx,
      draft: this.draft,
      item,
      id,
      hass: this.hass,
      t: this.t,
      lang: this.lang,
      usedBy,
    };
    const suggestion = this.suggestions[id];
    if (suggestion !== undefined) env.suggestion = suggestion;
    return env;
  }

  private fieldsFor(type: ItemType | "options", id: string, item: Item): ItemFields {
    const fields = fieldsOf(type, item);
    if (type !== "load" || id in this.draft.stored.loads || !isBlank(item["entity_id"])) return fields;
    return {
      ...fields,
      fields: fields.fields.filter((f) => f.key === "entity_id" || f.key === "tier_id"),
      special: [],
    };
  }

  private badge(icon: string, text: string, problem = false): TemplateResult {
    return html`<span class="ls-badge ${problem ? "ls-problem" : ""}">${renderIcon(icon)}${text}</span>`;
  }

  private renderMenu(id: string, added: boolean): TemplateResult {
    const { t } = this;
    const open = this.menuFor === id;
    return html`<button
        type="button"
        class="ls-menu-trigger"
        aria-haspopup="true"
        aria-expanded=${open ? "true" : "false"}
        aria-label=${t("admin.settings.row_menu")}
        @click=${() => (open ? this.closeMenu(id) : (this.menuFor = id))}
      >
        ⋮
      </button>
      ${
        open
          ? html`<div
              class="ls-menu"
              @keydown=${(e: KeyboardEvent) => {
                if (e.key !== "Escape") return;
                e.stopPropagation();
                this.closeMenu(id);
              }}
            >
              <button type="button" data-action="remove" @click=${() => this.onRemove(id)}>
                ${t("admin.settings.remove")}
              </button>
              <button type="button" data-action="revert" @click=${() => this.onRevert(id)}>
                ${t("admin.settings.revert")}
              </button>
              ${added ? nothing : this.renderHaLink()}
            </div>`
          : nothing
      }`;
  }

  private renderHaLink(): TemplateResult {
    return html`<a data-action="open-in-ha" href=${HA_PATH} @click=${this.leave}
      >${this.t("admin.settings.open_in_ha")}</a
    >`;
  }

  /** One editable row: title, state words, menu and, when open, the item editor. */
  private renderRow(type: ItemType | "options", id: string, item: Item, changed: Set<string>): TemplateResult {
    const { t, draft } = this;
    const added = id in draft.added;
    const removed = draft.removed.has(id);
    const open = this.openRows.has(id) && !removed;
    const problems = Object.keys(this.errors[id] ?? {}).length;
    const title =
      str(item["name"]) ||
      (type === "options" ? t("admin.settings.section.options") : str(item["entity_id"])) ||
      t(type === "tier" ? "admin.settings.new_tier" : "admin.settings.new_load");
    return html`<div class="ls-item ${removed ? "ls-removed" : ""}" data-row=${id}>
      <div class="ls-row">
        <button
          type="button"
          class="ls-row-toggle"
          aria-expanded=${open ? "true" : "false"}
          @click=${() => this.toggle(id)}
        >
          <strong><bdi>${title}</bdi></strong>
          <span class="ls-secondary"><bdi>${rowSummary(type, item, this.ctx, t, this.lang)}</bdi></span>
        </button>
        ${changed.has(id) && !removed ? this.badge("mdi:pencil", t("admin.settings.changed")) : nothing}
        ${
          problems === 0
            ? nothing
            : this.badge(
                "mdi:alert-circle-outline",
                t(problems === 1 ? "admin.settings.problem" : "admin.settings.problems", { count: problems }),
                true
              )
        }
        ${removed ? this.badge("mdi:close-circle", t("admin.settings.will_be_removed")) : nothing}
        ${
          removed && id in draft.removalSets
            ? html`<button type="button" data-action="undo" @click=${() => this.onUndo(id)}>
                ${t("admin.settings.undo")}
              </button>`
            : nothing
        }
        ${type === "options" || removed ? nothing : this.renderMenu(id, added)}
      </div>
      ${this.resetNotices.has(id) ? html`<div class="ls-notice" role="status">${t("admin.settings.action_reset")}</div>` : nothing}
      ${this.failedRows.has(id) ? html`<div class="ls-notice" role="status">${t("admin.settings.suggest_failed")}</div>` : nothing}
      ${
        open
          ? html`<ls-admin-item-editor
              .fields=${this.fieldsFor(type, id, item)}
              .env=${this.env(id, item)}
              .errors=${this.errors[id] ?? {}}
              .resetKey=${this.resetKey}
            ></ls-admin-item-editor>`
          : nothing
      }
    </div>`;
  }

  /** A read-only row: Sources and input groups are edited in Home Assistant for now. */
  private renderReadOnly(type: "source" | "input_group", id: string, item: Item): TemplateResult {
    const { t } = this;
    const sensors =
      type === "source"
        ? sourceSensors(item)
        : [{ entity_id: str(item["input_present"]), role: "input" }].filter((s) => s.entity_id !== "");
    const problems = Object.keys(this.errors[id] ?? {}).length;
    return html`<div class="ls-item" data-row=${id}>
      <div class="ls-row">
        <div class="ls-grow">
          <strong><bdi>${str(item["name"]) || id}</bdi></strong>
          <div class="ls-secondary"><bdi>${rowSummary(type, item, this.ctx, t, this.lang)}</bdi></div>
        </div>
        ${
          problems === 0
            ? nothing
            : this.badge(
                "mdi:alert-circle-outline",
                t(problems === 1 ? "admin.settings.problem" : "admin.settings.problems", { count: problems }),
                true
              )
        }
        ${this.renderHaLink()}
      </div>
      <ls-admin-live-value .hass=${this.hass} .entities=${sensors} .t=${t}></ls-admin-live-value>
    </div>`;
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
          : this.renderRow("load", entry.id, loads[entry.id] as Item, changed)
    )}`;
  }

  protected override render() {
    if (this.draft === undefined || this.ctx === undefined) return nothing;
    const { t, draft } = this;
    const changes = buildChanges(draft, (type, item) => fieldRefs(type, item, this.ctx), this.nameOf);
    const changed = new Set(changes.items.map((c) => c.id));
    if (changes.options !== undefined) changed.add("options");
    const columns = `ls-rows ${this.narrow ? "ls-narrow" : ""}`;
    const prompt = this.promptTier;
    const promptName = prompt === undefined ? "" : str(draft.working.tiers[prompt]?.["name"]) || prompt;
    return html`<div
      @ls-item-change=${this.onItemChange}
      @ls-item-pending=${this.onItemPending}
      @ls-remove-plan=${this.onPlan}
      @ls-cancel=${(e: Event) => {
        e.stopPropagation();
        const id = this.promptTier;
        this.promptTier = undefined;
        if (id !== undefined) this.focusRow(id);
      }}
      @ls-draft-change=${(e: CustomEvent<{ draft: Draft }>) => (this.draft = e.detail.draft)}
      @focusout=${this.onFocusOut}
    >
      <section class="ls-section" data-section="options">
        <h3>${t("admin.settings.section.options")}</h3>
        ${this.renderRow("options", "options", draft.working.options, changed)}
      </section>
      <section class="ls-section" data-section="sources">
        <h3>${t("admin.settings.section.sources")}</h3>
        <p class="ls-secondary">${t("admin.settings.read_only_note")}</p>
        <div class=${columns}>
          ${repeat(
            Object.entries(draft.stored.sources),
            ([id]) => id,
            ([id, item]) => this.renderReadOnly("source", id, item)
          )}
        </div>
      </section>
      <section class="ls-section" data-section="input_groups">
        <h3>${t("admin.settings.section.input_groups")}</h3>
        <div class=${columns}>
          ${repeat(
            Object.entries(draft.stored.input_groups),
            ([id]) => id,
            ([id, item]) => this.renderReadOnly("input_group", id, item)
          )}
        </div>
      </section>
      <section class="ls-section" data-section="tiers">
        <h3>${t("admin.settings.section.tiers")}</h3>
        ${
          prompt === undefined
            ? nothing
            : html`<ls-admin-remove-prompt
                open
                .tierName=${promptName}
                .loadNames=${tierDependants(draft, prompt).map((id) => str(draft.working.loads[id]?.["name"]) || id)}
                .targets=${this.tierIds()
                  .filter((id) => id !== prompt && !draft.removed.has(id))
                  .map((id) => ({ id, label: str(draft.working.tiers[id]?.["name"]) || id }))}
                .t=${t}
              ></ls-admin-remove-prompt>`
        }
        <ls-admin-tier-list .draft=${draft} .t=${t}>
          ${repeat(
            this.tierIds(),
            (id) => id,
            (id) => html`<div slot=${id}>${this.renderRow("tier", id, draft.working.tiers[id] as Item, changed)}</div>`
          )}
        </ls-admin-tier-list>
        <button type="button" data-action="add-tier" @click=${() => this.add("tier")}>
          ${t("admin.settings.add_tier")}
        </button>
      </section>
      <section class="ls-section" data-section="loads">
        <h3>${t("admin.settings.section.loads")}</h3>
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
    </div>`;
  }
}
define("ls-admin-settings", LsAdminSettings);
