import { LitElement, css, html, nothing } from "lit";
import { define, fire } from "../../components/events";
import type { Translate } from "../../i18n";
import { renderIcon } from "../../lib/ha-elements";
import { sharedStyles } from "../../lib/styles";

export type AdminMenuAction = "export" | "import" | "release_all" | "cancel_release" | "open_in_ha";

interface Entry {
  action: AdminMenuAction;
  label: string;
  disabled: boolean;
  /** A line under the label, said for a disabled entry. */
  reason?: string;
}

/** The ⋮ button of the admin top bar and its menu of site-wide actions. Fires `ls-menu`. */
export class LsAdminMenu extends LitElement {
  static override properties = {
    anyShed: { type: Boolean },
    dirty: { type: Boolean },
    releaseActive: { type: Boolean },
    t: { attribute: false },
    _open: { state: true },
  };
  static override styles = [
    sharedStyles,
    css`
      :host {
        position: relative;
        display: inline-block;
      }
      .trigger {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        padding: 0;
        border: 0;
        border-radius: 50%;
        background: transparent;
        color: inherit;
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
        gap: var(--ls-space-3);
        inline-size: 100%;
        box-sizing: border-box;
        text-align: start;
        border: 0;
        border-radius: 0;
        padding-block: 9px;
        padding-inline: 16px;
        background: transparent;
        color: var(--ls-text);
        font-weight: 400;
      }
      .item:focus-visible {
        outline-offset: -2px;
      }
      .item .reason {
        display: block;
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small);
      }
      .item[aria-disabled="true"] {
        opacity: 0.5;
        cursor: default;
      }
    `,
  ];

  declare anyShed: boolean;
  /** The working copy has unsaved changes: importing would replace them. */
  declare dirty: boolean;
  declare releaseActive: boolean;
  declare t: Translate;
  declare _open: boolean;

  private readonly _onOutside = (event: Event): void => {
    if (!event.composedPath().includes(this)) this._close(false);
  };

  constructor() {
    super();
    this.anyShed = false;
    this.dirty = false;
    this.releaseActive = false;
    this.t = (key) => key;
    this._open = false;
  }

  /** Focus goes to the ⋮ button, where a confirmation started from the menu returns it. */
  override focus(): void {
    this.shadowRoot?.querySelector<HTMLElement>(".trigger")?.focus();
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    document.removeEventListener("click", this._onOutside, true);
  }

  private _entries(): Entry[] {
    const { t } = this;
    return [
      { action: "export", label: t("admin.menu.export"), disabled: false },
      {
        action: "import",
        label: t("admin.menu.import"),
        disabled: this.dirty,
        ...(this.dirty ? { reason: t("admin.menu.import_dirty") } : {}),
      },
      this.releaseActive
        ? {
            action: "cancel_release",
            label: t("admin.action.cancel_release"),
            disabled: false,
          }
        : {
            action: "release_all",
            label: t("admin.menu.release_all"),
            disabled: !this.anyShed,
          },
      { action: "open_in_ha", label: t("admin.settings.open_in_ha"), disabled: false },
    ];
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

  private _onTrigger(): void {
    if (this._open) this._close(true);
    else void this._show();
  }

  private _onTriggerKey(event: KeyboardEvent): void {
    if (this._open) return;
    if (event.key === "ArrowDown" || event.key === "Enter") {
      event.preventDefault(); // stops the click Enter would also send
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
    if (entry.disabled) return;
    this._close(true);
    fire(this, "ls-menu", { action: entry.action });
  }

  protected override render() {
    return html`<button
        type="button"
        class="trigger"
        aria-label=${this.t("admin.menu.more")}
        aria-haspopup="menu"
        aria-controls="ls-menu"
        aria-expanded=${this._open ? "true" : "false"}
        @click=${() => this._onTrigger()}
        @keydown=${(e: KeyboardEvent) => this._onTriggerKey(e)}
      >
        ${renderIcon("mdi:dots-vertical")}
      </button>
      ${
        this._open
          ? html`<div
              class="menu"
              id="ls-menu"
              role="menu"
              aria-label=${this.t("admin.menu.more")}
              @keydown=${(e: KeyboardEvent) => this._onMenuKey(e)}
            >
              ${this._entries().map(
                (entry) =>
                  html`<button
                    type="button"
                    class="item"
                    role="menuitem"
                    aria-disabled=${entry.disabled ? "true" : nothing}
                    @click=${() => this._choose(entry)}
                  >
                    <span>
                      ${entry.label}${
                        entry.reason === undefined ? nothing : html`<span class="reason">${entry.reason}</span>`
                      }
                    </span>
                  </button>`
              )}
            </div>`
          : nothing
      }`;
  }
}
define("ls-admin-menu", LsAdminMenu);
