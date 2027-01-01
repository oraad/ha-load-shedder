import { LitElement, css, html, nothing } from "lit";
import { define, fire } from "../../components/events";
import "../../components/ls-status-pill";
import type { LsTone } from "../../components/ls-status-pill";
import type { Translate } from "../../i18n";
import { renderIcon } from "../../lib/ha-elements";
import { sharedStyles } from "../../lib/styles";

export type ItemMenuAction = "revert" | "open_in_ha" | "remove";
export type ItemKind = "source" | "tier" | "load" | "input_group";

export interface ItemMenuDetail {
  action: ItemMenuAction;
  trigger: HTMLElement;
}

interface Entry {
  action: ItemMenuAction;
  label: string;
  danger: boolean;
}

/**
 * The header of an item's own page: "← icon name [live pill] ⋮". A tier shows its level badge instead of an icon.
 * `variant="bar"` is the phone's top bar, with the pill under it. Fires `ls-back` and `ls-item-menu`.
 */
export class LsAdminItemHeader extends LitElement {
  static override properties = {
    icon: { type: String },
    level: { attribute: false },
    name: { type: String },
    kind: { type: String },
    pill: { attribute: false },
    menu: { attribute: false },
    variant: { type: String, reflect: true },
    t: { attribute: false },
    _open: { state: true },
  };
  static override styles = [
    sharedStyles,
    css`
      :host {
        display: block;
      }
      .bar {
        display: flex;
        align-items: center;
        gap: var(--ls-space-2);
        min-block-size: 56px;
      }
      :host([variant="bar"]) .bar {
        padding-inline: 8px;
        background: var(--app-header-background-color, var(--ls-surface));
        color: var(--app-header-text-color, var(--ls-text));
        border-block-end: 1px solid var(--ls-divider);
      }
      .icon-button {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex: none;
        min-block-size: 48px;
        min-inline-size: 48px;
        padding: 0;
        border: 0;
        border-radius: 50%;
        background: transparent;
        color: inherit;
      }
      :host(:dir(rtl)) .back .ls-icon {
        transform: scaleX(-1);
      }
      .ico,
      .lvl {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex: none;
        inline-size: 32px;
        block-size: 32px;
        box-sizing: border-box;
        border-radius: 50%;
        background: color-mix(in srgb, var(--ls-accent) 16%, transparent);
        color: var(--ls-accent);
        --mdc-icon-size: 20px;
      }
      .lvl {
        inline-size: 24px;
        block-size: 24px;
        background: var(--ls-divider);
        color: var(--ls-text-secondary);
        font-size: 12px;
        font-weight: 600;
      }
      .name {
        flex: 1 1 auto;
        min-inline-size: 0;
        margin: 0;
        font-size: 20px;
        font-weight: 500;
        overflow-wrap: anywhere;
      }
      :host([variant="bar"]) .name {
        font-size: 18px;
      }
      .pill-row {
        padding-block: 8px 0;
        padding-inline: 16px;
      }
      .menu-wrap {
        position: relative;
        flex: none;
      }
      .menu {
        position: absolute;
        inset-inline-end: 0;
        inset-block-start: 100%;
        z-index: 5;
        inline-size: max-content;
        min-inline-size: 220px;
        max-inline-size: min(320px, 90vw);
        padding-block: 6px;
        background: var(--ls-surface);
        color: var(--ls-text);
        border: 1px solid var(--ls-divider);
        border-radius: 8px;
        box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
      }
      .item {
        display: flex;
        align-items: center;
        inline-size: 100%;
        box-sizing: border-box;
        min-block-size: 48px;
        text-align: start;
        border: 0;
        border-radius: 0;
        padding-block: 9px;
        padding-inline: 16px;
        background: transparent;
        color: var(--ls-text);
        font-weight: 400;
      }
      .item.danger {
        color: var(--ls-error);
      }
      .name:focus {
        outline: none;
      }
      .item:focus-visible {
        outline-offset: -2px;
      }
    `,
  ];

  declare icon: string | undefined;
  declare level: number | undefined;
  declare name: string;
  declare kind: ItemKind;
  declare pill: { text: string; tone: LsTone } | undefined;
  declare menu: { revert: boolean; openInHa: boolean; remove: boolean };
  declare variant: "page" | "bar";
  declare t: Translate;
  declare _open: boolean;

  private readonly _onOutside = (event: Event): void => {
    if (!event.composedPath().includes(this)) this._close(false);
  };

  constructor() {
    super();
    this.name = "";
    this.kind = "source";
    this.menu = { revert: true, openInHa: true, remove: true };
    this.variant = "page";
    this.t = (key) => key;
    this._open = false;
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    document.removeEventListener("click", this._onOutside, true);
  }

  /** Focus goes to the ⋮ button, where a prompt that was cancelled returns it. */
  override focus(): void {
    this.shadowRoot?.querySelector<HTMLElement>(".trigger")?.focus();
  }

  /** Focus goes to the item's name: where opening an item page by a tap, the address or Back starts. */
  focusTitle(): void {
    this.shadowRoot?.querySelector<HTMLElement>("h2.name")?.focus();
  }

  private _entries(): Entry[] {
    const { t, menu } = this;
    const entries: Entry[] = [];
    if (menu.revert) entries.push({ action: "revert", label: t(`admin.item.revert.${this.kind}`), danger: false });
    if (menu.openInHa) entries.push({ action: "open_in_ha", label: t("admin.settings.open_in_ha"), danger: false });
    if (menu.remove) entries.push({ action: "remove", label: t("admin.settings.remove"), danger: true });
    return entries;
  }

  private _items(): HTMLElement[] {
    return [...(this.shadowRoot?.querySelectorAll<HTMLElement>("[role=menuitem]") ?? [])];
  }

  private async _show(last = false): Promise<void> {
    this._open = true;
    document.addEventListener("click", this._onOutside, true);
    await this.updateComplete;
    const items = this._items();
    (last ? items[items.length - 1] : items[0])?.focus();
  }

  private _close(returnFocus: boolean): void {
    if (!this._open) return;
    this._open = false;
    document.removeEventListener("click", this._onOutside, true);
    if (returnFocus) void this.updateComplete.then(() => this.focus());
  }

  private _onTriggerKey(event: KeyboardEvent): void {
    if (this._open) return;
    if (event.key === "ArrowDown" || event.key === "Enter") {
      event.preventDefault();
      void this._show();
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      void this._show(true);
    }
  }

  private _onMenuKey(event: KeyboardEvent): void {
    const items = this._items();
    const at = items.indexOf(event.target as HTMLElement);
    const move = (to: number): void => {
      event.preventDefault();
      items[(to + items.length) % items.length]?.focus();
    };
    switch (event.key) {
      case "ArrowDown":
        move(at + 1);
        break;
      case "ArrowUp":
        move(at - 1);
        break;
      case "Home":
        move(0);
        break;
      case "End":
        move(items.length - 1);
        break;
      case "Escape":
        event.preventDefault();
        event.stopPropagation();
        this._close(true);
        break;
      case "Tab":
        this._close(false);
        break;
    }
  }

  private _choose(entry: Entry): void {
    const trigger = this.shadowRoot?.querySelector<HTMLElement>(".trigger");
    this._close(true);
    if (trigger !== null && trigger !== undefined)
      fire<ItemMenuDetail>(this, "ls-item-menu", { action: entry.action, trigger });
  }

  protected override render() {
    const { t } = this;
    const entries = this._entries();
    const label = t("admin.item.menu_label", { name: this.name });
    return html`<div class="bar">
        <button
          type="button"
          class="icon-button back"
          aria-label=${t("admin.nav.back")}
          @click=${() => fire(this, "ls-back", undefined)}
        >
          ${renderIcon("mdi:arrow-left")}
        </button>
        ${
          this.level !== undefined
            ? html`<span class="lvl" data-level>${this.level}</span>`
            : this.icon === undefined
              ? nothing
              : html`<span class="ico">${renderIcon(this.icon)}</span>`
        }
        <h2 class="name" tabindex="-1"><bdi>${this.name}</bdi></h2>
        ${
          this.variant === "page" && this.pill !== undefined
            ? html`<ls-status-pill .tone=${this.pill.tone} .label=${this.pill.text}></ls-status-pill>`
            : nothing
        }
        ${
          entries.length === 0
            ? nothing
            : html`<div class="menu-wrap">
                <button
                  type="button"
                  class="icon-button trigger"
                  aria-label=${label}
                  aria-haspopup="menu"
                  aria-controls="ls-item-menu"
                  aria-expanded=${this._open ? "true" : "false"}
                  @click=${() => (this._open ? this._close(true) : void this._show())}
                  @keydown=${(e: KeyboardEvent) => this._onTriggerKey(e)}
                >
                  ${renderIcon("mdi:dots-vertical")}
                </button>
                ${
                  this._open
                    ? html`<div
                        class="menu"
                        id="ls-item-menu"
                        role="menu"
                        aria-label=${label}
                        @keydown=${(e: KeyboardEvent) => this._onMenuKey(e)}
                      >
                        ${entries.map(
                          (entry) =>
                            html`<button
                              type="button"
                              class="item ${entry.danger ? "danger" : ""}"
                              role="menuitem"
                              data-action=${entry.action}
                              @click=${() => this._choose(entry)}
                            >
                              ${entry.label}
                            </button>`
                        )}
                      </div>`
                    : nothing
                }
              </div>`
        }
      </div>
      ${
        this.variant === "bar" && this.pill !== undefined
          ? html`<div class="pill-row">
              <ls-status-pill .tone=${this.pill.tone} .label=${this.pill.text}></ls-status-pill>
            </div>`
          : nothing
      }`;
  }
}
define("ls-admin-item-header", LsAdminItemHeader);
