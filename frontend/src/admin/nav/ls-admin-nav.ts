import { LitElement, css, html, nothing } from "lit";
import "../../components/ls-status-pill";
import type { LsTone } from "../../components/ls-status-pill";
import { define, fire } from "../../components/events";
import type { Translate } from "../../i18n";
import { renderIcon } from "../../lib/ha-elements";
import { sharedStyles } from "../../lib/styles";
import { ADMIN_SECTIONS, SECTION_TITLE_KEYS, type AdminSection } from "./admin-route";

export interface NavBadge {
  tone: Extract<LsTone, "error" | "warning">;
  label: string;
  /** What a screen reader says for the pill; the label when absent. */
  accessible?: string;
}

const ICONS: Record<AdminSection, string> = {
  overview: "mdi:view-dashboard-outline",
  sources: "mdi:flash",
  tiers: "mdi:format-list-numbered",
  loads: "mdi:power-plug",
  activity: "mdi:timer-outline",
  options: "mdi:cog",
};

/** The admin sections: a side card on a wide screen, a list of rows with chevrons on a phone. Fires `ls-navigate`. */
export class LsAdminNav extends LitElement {
  static override properties = {
    current: { attribute: false },
    badges: { attribute: false },
    variant: { type: String },
    t: { attribute: false },
  };
  static override styles = [
    sharedStyles,
    css`
      :host {
        display: block;
      }
      nav {
        display: flex;
        flex-direction: column;
      }
      button {
        display: flex;
        align-items: center;
        gap: var(--ls-space-3);
        inline-size: 100%;
        min-block-size: 48px;
        text-align: start;
        border: 0;
        background: transparent;
        color: var(--ls-text);
        font: inherit;
      }
      .side {
        gap: 2px;
        padding: 6px;
        background: var(--ls-surface);
        border: 1px solid var(--ls-divider);
        border-radius: var(--ls-radius);
      }
      .side button {
        gap: var(--ls-space-2);
        padding-block: 10px;
        padding-inline: 8px;
        border-radius: 10px;
      }
      .side button[aria-current="page"] {
        background: rgba(var(--rgb-primary-color, 3, 169, 244), 0.12);
        color: var(--ls-accent);
        font-weight: 500;
      }
      .list {
        padding-block: 4px;
        padding-inline: 10px;
        background: var(--ls-surface);
        border: 1px solid var(--ls-divider);
        border-radius: var(--ls-radius);
      }
      .list button {
        padding-block: 12px;
        padding-inline: 4px;
        border-radius: 0;
        border-block-start: 1px solid var(--ls-divider);
      }
      .list button:first-child {
        border-block-start: 0;
      }
      .label {
        flex: 1 1 auto;
        min-inline-size: 0;
        overflow-wrap: normal;
      }
      .sr-only {
        position: absolute;
        inline-size: 1px;
        block-size: 1px;
        overflow: hidden;
        clip-path: inset(50%);
        white-space: nowrap;
      }
      ls-status-pill {
        flex: none;
        white-space: nowrap;
      }
      .chevron {
        color: var(--ls-text-secondary);
      }
      :host(:dir(rtl)) .chevron {
        transform: scaleX(-1);
      }
    `,
  ];

  declare current: AdminSection | undefined;
  declare badges: Partial<Record<AdminSection, NavBadge>>;
  declare variant: "side" | "list";
  declare t: Translate;

  constructor() {
    super();
    this.current = undefined;
    this.badges = {};
    this.variant = "side";
    this.t = (key) => key;
  }

  protected override render() {
    return html`<nav class=${this.variant}>
      ${ADMIN_SECTIONS.map((section) => {
        const badge = this.badges[section];
        return html`<button
          type="button"
          data-section=${section}
          aria-current=${this.current === section ? "page" : nothing}
          @click=${() => fire(this, "ls-navigate", { section })}
        >
          ${renderIcon(ICONS[section])}
          <span class="label">${this.t(SECTION_TITLE_KEYS[section])}</span>
          ${
            badge === undefined
              ? nothing
              : html`<span class="sr-only">${badge.accessible ?? badge.label}</span
                  ><ls-status-pill aria-hidden="true" .tone=${badge.tone} .label=${badge.label}></ls-status-pill>`
          }
          ${this.variant === "list" ? html`<span class="chevron">${renderIcon("mdi:chevron-right")}</span>` : nothing}
        </button>`;
      })}
    </nav>`;
  }
}
define("ls-admin-nav", LsAdminNav);
