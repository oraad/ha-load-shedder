import { LitElement, css, html, nothing } from "lit";
import { define, fire } from "../../components/events";
import type { Lang, Translate } from "../../i18n";
import type { HomeAssistant } from "../../types/hass";
import { adminStyles } from "../admin-styles";
import type { SensorRole } from "../ws";
import { friendlyName } from "../controls/entity-search";

export interface ReverseDetail {
  entity_id: string;
  sign: 1 | -1;
}

/**
 * The sensors of a source with the job the server gave each and its reading right now. A flow or battery power sensor
 * can be reversed; the element only says which way the user wants it (`ls-reverse {entity_id, sign}`) and the host
 * asks the server again. It works out no role itself.
 */
export class LsAdminRoles extends LitElement {
  static override properties = {
    roles: { attribute: false },
    reversible: { attribute: false },
    hass: { attribute: false },
    t: { attribute: false },
    lang: { type: String },
  };
  static override styles = [
    ...adminStyles,
    css`
      :host {
        display: block;
      }
      ul {
        margin: 0;
        padding: 0;
        list-style: none;
      }
      li {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 4px 12px;
        min-block-size: 48px;
        padding-block: 4px;
        border-block-end: 1px solid var(--ls-divider);
      }
      li:last-child {
        border-block-end: none;
      }
      .ls-sensor {
        flex: 1 1 14em;
        min-inline-size: 0;
        overflow-wrap: anywhere;
      }
      .ls-role {
        display: block;
        color: var(--ls-secondary-text, var(--ls-text));
      }
      .ls-reading {
        overflow-wrap: anywhere;
      }
      button {
        box-sizing: border-box;
        min-block-size: 48px;
        min-inline-size: 48px;
        padding-inline: 12px;
        font: inherit;
        color: var(--ls-text);
        background: var(--ls-surface);
        border: 1px solid var(--ls-divider);
        border-radius: var(--ls-radius);
        cursor: pointer;
      }
      button[aria-pressed="true"] {
        border-color: var(--ls-accent);
        border-width: 2px;
        font-weight: 600;
      }
      button:focus-visible {
        outline: 2px solid var(--ls-accent);
        outline-offset: 2px;
      }
    `,
  ];

  declare roles: SensorRole[];
  declare reversible: string[];
  declare hass: HomeAssistant;
  declare t: Translate;
  declare lang: Lang;

  constructor() {
    super();
    this.roles = [];
    this.reversible = [];
    this.t = (key) => key;
    this.lang = "en";
  }

  private roleText(slug: string): string {
    const key = `admin.settings.role.${slug}`;
    const text = this.t(key);
    return text === key ? slug : text;
  }

  protected override render() {
    if (this.roles.length === 0) return nothing;
    return html`<ul>
      ${this.roles.map((role) => {
        const reversed = role.sign === -1;
        const known = this.hass?.states[role.entity_id] !== undefined;
        const name = known ? friendlyName(this.hass, role.entity_id) : role.entity_id;
        return html`<li>
          <span class="ls-sensor">
            <bdi>${name}</bdi>
            <span class="ls-role">${this.roleText(role.role)}</span>
            ${known ? html`<bdi class="ls-role ls-id">${role.entity_id}</bdi>` : nothing}
          </span>
          ${role.text === "" ? nothing : html`<span class="ls-reading"><bdi>${role.text}</bdi></span>`}
          ${
            this.reversible.includes(role.entity_id)
              ? html`<button
                  type="button"
                  data-action="reverse"
                  data-entity=${role.entity_id}
                  aria-label=${`${this.t("admin.settings.reverse_direction")}: ${name}`}
                  aria-pressed=${reversed ? "true" : "false"}
                  @click=${() =>
                    fire<ReverseDetail>(this, "ls-reverse", { entity_id: role.entity_id, sign: reversed ? 1 : -1 })}
                >
                  ${this.t("admin.settings.reverse_direction")}
                </button>`
              : nothing
          }
        </li>`;
      })}
    </ul>`;
  }
}
define("ls-admin-roles", LsAdminRoles);
