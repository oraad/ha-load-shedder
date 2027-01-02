import { LitElement, css, html, nothing } from "lit";
import "../../components/ls-button";
import { define, fire } from "../../components/events";
import { renderIcon } from "../../lib/ha-elements";
import { sharedStyles } from "../../lib/styles";
import { loadLiveParts } from "../words";
import type { Item } from "../ws";
import type { EditorEnv } from "./fields/types";

const text = (value: unknown): string => (typeof value === "string" ? value : "");
/** A load with no order yet is saved last, so it sorts last. */
const orderOf = (load: Item): number => (typeof load["order"] === "number" ? load["order"] : Number.POSITIVE_INFINITY);

/**
 * "Devices in this tier": the loads of the working copy that sit in this tier, in switch-off order, each opening its
 * page, and "+ Add load" for a new one in this tier. The state words come from the overview feed, so a load that is
 * not saved yet shows none. It writes nothing itself: it fires `ls-open-item` and `ls-add-load`.
 */
export class LsAdminTierDevices extends LitElement {
  static override properties = { env: { attribute: false } };
  static override styles = [
    sharedStyles,
    css`
      :host {
        display: block;
        min-inline-size: 0;
      }
      .rows {
        display: flex;
        flex-direction: column;
      }
      .row + .row {
        border-block-start: 1px solid var(--ls-divider);
      }
      .row button {
        display: flex;
        align-items: center;
        gap: var(--ls-space-3, 12px);
        inline-size: 100%;
        box-sizing: border-box;
        min-block-size: 56px;
        padding-block: var(--ls-space-2, 8px);
        padding-inline: 0;
        color: inherit;
        font: inherit;
        text-align: start;
        background: transparent;
        border: 0;
        cursor: pointer;
      }
      .row button:focus-visible {
        outline: 2px solid var(--ls-accent);
        outline-offset: 2px;
      }
      .icon {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex: none;
        inline-size: 28px;
        block-size: 28px;
        box-sizing: border-box;
        border-radius: 50%;
        background: color-mix(in srgb, var(--ls-accent) 16%, transparent);
        color: var(--ls-accent);
        --mdc-icon-size: 18px;
      }
      .icon.off {
        background: var(--ls-divider);
        color: var(--ls-text-secondary);
      }
      .icon.err {
        background: color-mix(in srgb, var(--ls-error) 16%, transparent);
        color: var(--ls-error);
      }
      .text {
        display: flex;
        flex-direction: column;
        flex: 1 1 auto;
        min-inline-size: 0;
      }
      .name {
        overflow-wrap: anywhere;
      }
      .line {
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small, 0.875rem);
        overflow-wrap: anywhere;
      }
      .chev {
        flex: none;
        color: var(--ls-text-secondary);
      }
      .chev:dir(rtl) {
        transform: scaleX(-1);
      }
      ls-button {
        margin-block-start: var(--ls-space-2, 8px);
      }
    `,
  ];

  declare env: EditorEnv;

  protected override render() {
    if (this.env === undefined) return nothing;
    const { draft, id, t, lang, overview } = this.env;
    const now = (this.env.now ?? new Date()).getTime();
    const ids = Object.keys(draft.working.loads)
      .filter((loadId) => draft.working.loads[loadId]?.["tier_id"] === id && !draft.removed.has(loadId))
      .sort((a, b) => {
        const [x, y] = [orderOf(draft.working.loads[a] ?? {}), orderOf(draft.working.loads[b] ?? {})];
        return x === y ? 0 : x < y ? -1 : 1;
      });
    return html`<div class="rows">
        ${ids.map((loadId) => {
          const load = draft.working.loads[loadId] ?? {};
          const row = overview?.loads.find((l) => l.id === loadId);
          const live = row === undefined ? undefined : loadLiveParts(row, now, t, lang);
          // The state in words; only a kept-on load adds its time ("Kept on until 14:00"), the reasons stay on its page.
          const line = live === undefined ? "" : row?.state === "override" ? `${live.word}${live.rest}` : live.word;
          const name = text(load["name"]) || text(load["entity_id"]) || t("admin.settings.new_load");
          return html`<div class="row" data-load=${loadId}>
            <button type="button" @click=${() => fire<{ id: string }>(this, "ls-open-item", { id: loadId })}>
              <span class="icon ${live === undefined ? "off" : live.tone === "error" ? "err" : ""}"
                >${renderIcon("mdi:power-plug")}</span
              >
              <span class="text">
                <span class="name"><bdi>${name}</bdi></span>
                ${live === undefined ? nothing : html`<span class="line"><bdi>${line}</bdi></span>`}
              </span>
              <span class="chev" aria-hidden="true">${renderIcon("mdi:chevron-right")}</span>
            </button>
          </div>`;
        })}
      </div>
      <ls-button
        data-action="add-load"
        variant="outlined"
        .label=${t("admin.settings.add_load")}
        @click=${() => fire<{ tierId: string }>(this, "ls-add-load", { tierId: id })}
      ></ls-button>`;
  }
}
define("ls-admin-tier-devices", LsAdminTierDevices);
