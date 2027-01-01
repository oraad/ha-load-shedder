import { LitElement, css, html, nothing, type PropertyValues } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { define, fire } from "../../components/events";
import type { Translate } from "../../i18n";
import { adminStyles } from "../admin-styles";
import { moveTier, reorderTiers } from "./operations";
import type { Draft } from "./working-copy";

const levelOf = (draft: Draft, id: string): number => {
  const level = draft.working.tiers[id]?.["level"];
  return typeof level === "number" ? level : Number.MAX_SAFE_INTEGER;
};

/**
 * The tiers in level order, each with a drag handle and Move up / Move down buttons. The row's own content (name,
 * badges, menu, editor) is the host's: it is slotted by tier id. Every reorder is one `reorderTiers` or `moveTier`
 * operation, fired as `ls-draft-change`.
 */
export class LsAdminTierList extends LitElement {
  static override properties = {
    draft: { attribute: false },
    t: { attribute: false },
    narrow: { type: Boolean, reflect: true },
    announcement: { state: true },
    dragOrder: { state: true },
  };
  static override styles = [
    ...adminStyles,
    css`
      li {
        position: relative;
        display: flex;
        align-items: center;
        gap: 0;
        border-block-end: 1px solid var(--ls-divider);
      }
      li:last-child {
        border-block-end: none;
      }
      li.ls-dragging {
        background: var(--ls-surface);
        outline: 2px solid var(--ls-accent);
      }
      .ls-controls {
        display: grid;
        grid-template-columns: repeat(2, 48px);
        grid-template-rows: repeat(2, 48px);
      }
      .ls-controls .ls-handle {
        grid-column: 1;
        grid-row: 1 / 3;
      }
      .ls-controls button[data-dir="up"] {
        grid-column: 2;
        grid-row: 1;
      }
      .ls-controls button[data-dir="down"] {
        grid-column: 2;
        grid-row: 2;
      }
      .ls-controls button,
      .ls-handle {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        min-block-size: 48px;
        min-inline-size: 48px;
      }
      .ls-controls button {
        border: 0;
        background: none;
        color: var(--ls-text-secondary);
        font: inherit;
        cursor: pointer;
      }
      .ls-handle {
        cursor: grab;
        touch-action: none;
        user-select: none;
        color: var(--ls-text-secondary);
      }
      .ls-body {
        flex: 1 1 0;
        min-inline-size: 0;
      }
      /*
       * Phone: handle, then the row (badge, text), with Move up / Move down stacked over the row's reserved end
       * space, before its chevron. The DOM order stays handle, Move up, Move down, row at both widths.
       */
      :host([narrow]) li {
        display: grid;
        grid-template-columns: auto minmax(0, 1fr);
        align-items: center;
      }
      :host([narrow]) .ls-controls {
        display: contents;
      }
      :host([narrow]) .ls-body {
        grid-column: 2;
        grid-row: 1 / 3;
      }
      :host([narrow]) .ls-controls button {
        justify-self: end;
        margin-inline-end: 24px;
        z-index: 1;
      }
      .ls-live {
        position: absolute;
        inline-size: 1px;
        block-size: 1px;
        overflow: hidden;
        clip-path: inset(50%);
        white-space: nowrap;
      }
    `,
  ];

  declare draft: Draft;
  declare t: Translate;
  /** The phone layout: the move buttons sit at the row's end, before its chevron. */
  declare narrow: boolean;
  declare announcement: string;
  declare dragOrder: string[] | undefined;
  private drag: { id: string; from: string[] } | undefined;
  private refocus: { id: string; dir: string } | undefined;

  constructor() {
    super();
    this.t = (key) => key;
    this.announcement = "";
    this.narrow = false;
  }

  private ids(): string[] {
    return Object.keys(this.draft.working.tiers).sort((a, b) => levelOf(this.draft, a) - levelOf(this.draft, b));
  }

  private nameOf(id: string): string {
    const name = this.draft.working.tiers[id]?.["name"];
    return typeof name === "string" && name !== "" ? name : id;
  }

  private move(id: string, delta: -1 | 1): void {
    const next = moveTier(this.draft, id, delta);
    if (next === this.draft) return;
    const position = Object.keys(next.working.tiers)
      .filter((tier) => !next.removed.has(tier))
      .sort((a, b) => levelOf(next, a) - levelOf(next, b))
      .indexOf(id);
    this.refocus = { id, dir: delta < 0 ? "up" : "down" };
    this.announcement = this.t("admin.settings.moved", { name: this.nameOf(id), position: position + 1 });
    fire<{ draft: Draft }>(this, "ls-draft-change", { draft: next });
  }

  private liveIds(): string[] {
    return this.ids().filter((id) => !this.draft.removed.has(id));
  }

  private down(id: string, event: PointerEvent): void {
    this.drag = { id, from: this.liveIds() };
    this.dragOrder = this.drag.from;
    (event.currentTarget as HTMLElement).setPointerCapture?.(event.pointerId);
  }

  /** The dragged row goes after every other row whose midpoint is above the pointer (along the block axis). */
  private moveTo(event: PointerEvent): void {
    if (this.drag === undefined) return;
    const { id, from } = this.drag;
    const rows = new Map(
      [...this.renderRoot.querySelectorAll<HTMLElement>("li[data-id]")].map((li) => [li.dataset["id"] ?? "", li])
    );
    const others = from.filter((other) => other !== id);
    const above = others.filter((other) => {
      const rect = rows.get(other)?.getBoundingClientRect();
      return rect !== undefined && rect.top + rect.height / 2 < event.clientY;
    }).length;
    this.dragOrder = [...others.slice(0, above), id, ...others.slice(above)];
  }

  private up(): void {
    if (this.drag === undefined) return;
    const { from } = this.drag;
    const order = this.dragOrder ?? from;
    this.drag = undefined;
    this.dragOrder = undefined;
    if (order.every((id, i) => id === from[i])) return;
    fire<{ draft: Draft }>(this, "ls-draft-change", { draft: reorderTiers(this.draft, order) });
  }

  private cancel(): void {
    this.drag = undefined;
    this.dragOrder = undefined;
  }

  protected override updated(changed: PropertyValues): void {
    if (this.refocus !== undefined && changed.has("draft")) {
      const { id, dir } = this.refocus;
      this.refocus = undefined;
      this.renderRoot.querySelector<HTMLElement>(`button[data-id="${id}"][data-dir="${dir}"]`)?.focus();
    }
  }

  protected override render() {
    if (this.draft === undefined) return nothing;
    const { t } = this;
    const live = this.liveIds();
    const shown = this.dragOrder ?? live;
    const order = [...shown, ...this.ids().filter((id) => this.draft.removed.has(id))];
    return html`<ul>
        ${repeat(
          order,
          (id) => id,
          (id) => {
            const name = this.nameOf(id);
            const gone = this.draft.removed.has(id);
            return html`<li data-id=${id} class=${this.drag?.id === id ? "ls-dragging" : ""}>
              ${
                gone
                  ? nothing
                  : html`<div class="ls-controls">
                      <span
                        class="ls-handle"
                        data-handle=${id}
                        role="img"
                        aria-label=${t("admin.settings.drag")}
                        @pointerdown=${(e: PointerEvent) => this.down(id, e)}
                        @pointermove=${(e: PointerEvent) => this.moveTo(e)}
                        @pointerup=${() => this.up()}
                        @pointercancel=${() => this.cancel()}
                        >⋮⋮</span
                      >
                      <button
                        type="button"
                        data-id=${id}
                        data-dir="up"
                        aria-label=${t("admin.settings.move_up", { name })}
                        aria-disabled=${live.indexOf(id) === 0 ? "true" : "false"}
                        @click=${() => this.move(id, -1)}
                      >
                        ▲
                      </button>
                      <button
                        type="button"
                        data-id=${id}
                        data-dir="down"
                        aria-label=${t("admin.settings.move_down", { name })}
                        aria-disabled=${live.indexOf(id) === live.length - 1 ? "true" : "false"}
                        @click=${() => this.move(id, 1)}
                      >
                        ▼
                      </button>
                    </div>`
              }
              <div class="ls-body"><slot name=${id}></slot></div>
            </li>`;
          }
        )}
      </ul>
      <div class="ls-live" role="status" aria-live="polite">${this.announcement}</div>`;
  }
}
define("ls-admin-tier-list", LsAdminTierList);
