import { LitElement, css, html, nothing } from "lit";
import "../../components/ls-card";
import "../../components/ls-segmented";
import { define, fire } from "../../components/events";
import type { SegmentedChangeDetail, SegmentedOption } from "../../components/ls-segmented";
import type { Lang, Translate } from "../../i18n";
import { duration } from "../../lib/format";
import { sharedStyles } from "../../lib/styles";
import type { HomeAssistant } from "../../types/hass";
import { disclosureMarker, disclosureStyles } from "../disclosure";
import "../ls-admin-load-why";
import { clearLockoutButton, type AdminActionDetail } from "../overview/actions";
import { loadLiveParts } from "../words";
import type { AdminLoad, OverrideOption } from "../ws";

const EDGES: Record<string, string> = {
  shed: "var(--ls-warning)",
  locked_out: "var(--ls-error)",
  override: "var(--ls-accent)",
};

/**
 * A saved load's "Right now" card: what it does now and why, and the "Keep it" choice. Choosing acts at once through
 * Home Assistant and never touches the working copy. Fires `ls-admin-action`.
 */
export class LsAdminLoadNow extends LitElement {
  static override properties = {
    load: { attribute: false },
    hass: { attribute: false },
    t: { attribute: false },
    lang: { type: String },
    now: { attribute: false },
    draftAllowed: { type: Boolean },
    _busy: { state: true },
    _whyOpen: { state: true },
  };
  static override styles = [
    sharedStyles,
    disclosureStyles,
    css`
      :host {
        display: block;
        min-inline-size: 0;
      }
      ls-card {
        border-inline-start: 4px solid var(--edge, var(--ls-divider));
      }
      .state {
        margin-block: 0 var(--ls-space-3);
        overflow-wrap: anywhere;
      }
      .label {
        display: block;
        margin-block-end: var(--ls-space-1);
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small);
      }
      .help {
        margin-block: var(--ls-space-2) 0;
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small);
      }
      .keep {
        max-inline-size: 520px;
      }
      details {
        margin-block-start: var(--ls-space-3);
      }
      summary {
        display: flex;
        align-items: center;
        box-sizing: border-box;
        min-block-size: 48px;
        color: var(--ls-accent);
        font-weight: 500;
        cursor: pointer;
      }
      summary {
        gap: var(--ls-space-1);
        list-style: none;
      }
      summary::-webkit-details-marker {
        display: none;
      }
      summary:focus-visible {
        outline: 2px solid var(--ls-accent);
        outline-offset: 2px;
      }
    `,
  ];

  declare load: AdminLoad | undefined;
  declare hass: HomeAssistant | undefined;
  declare t: Translate;
  declare lang: Lang;
  declare now: Date;
  /** The working copy's "people may keep it on or off by hand"; it differs from the saved one until saved. */
  declare draftAllowed: boolean | undefined;
  declare _busy: boolean;
  declare _whyOpen: boolean;

  constructor() {
    super();
    this.t = (key) => key;
    this.lang = "en";
    this.now = new Date();
    this._busy = false;
    this._whyOpen = false;
  }

  private label(option: OverrideOption): string {
    if (option.kind === "automatic") return this.t("override.automatic");
    if (option.kind === "keep_off") return this.t("admin.now.off");
    const minutes = option.minutes;
    return minutes === null ? option.option : this.t("admin.now.on_for", { duration: duration(minutes, this.t) });
  }

  private readonly _choose = (event: CustomEvent<SegmentedChangeDetail>): void => {
    event.stopPropagation();
    const entityId = this.load?.override_entity_id ?? null;
    if (entityId === null || this._busy) return;
    this._busy = true;
    // Disabling the control drops focus to the page: hand it back when the call is over.
    const keepFocus = this.shadowRoot?.activeElement?.localName === "ls-segmented";
    fire<AdminActionDetail>(this, "ls-admin-action", {
      action: "select_override",
      entityId,
      option: event.detail.value,
      done: () => {
        this._busy = false;
        if (keepFocus) {
          void this.updateComplete.then(async () => {
            const control = this.shadowRoot?.querySelector<HTMLElement & { updateComplete: Promise<boolean> }>(
              "ls-segmented"
            );
            await control?.updateComplete;
            control?.focus();
          });
        }
      },
    });
  };

  protected override render() {
    const load = this.load;
    if (load === undefined) return nothing;
    const { t } = this;
    const live = loadLiveParts(load, this.now.getTime(), t, this.lang);
    const entityId = load.override_entity_id;
    const offered = entityId !== null;
    const state = offered ? this.hass?.states[entityId]?.state : undefined;
    const unavailable =
      load.override_options.length === 0 || state === undefined || state === "unavailable" || state === "unknown";
    const options: SegmentedOption[] = load.override_options.map((o) => ({ value: o.option, label: this.label(o) }));
    const lockedOut = load.state === "locked_out";
    return html`<ls-card
      .heading=${t("admin.now.title")}
      style=${EDGES[load.state] === undefined ? nothing : `--edge: ${EDGES[load.state]}`}
    >
      <p class="state"><b>${live.word}</b>${live.rest === "" ? nothing : html`<span>${live.rest}</span>`}</p>
      ${
        lockedOut
          ? html`${clearLockoutButton(this, load, t, {
              // Once the lockout clears the button is gone: focus goes to "Keep it", else to "Why now".
              fallback: () =>
                this.shadowRoot?.querySelector<HTMLElement>("ls-segmented") ??
                this.shadowRoot?.querySelector<HTMLElement>("summary"),
            })}
              <p class="help">${t("admin.now.locked_help")}</p>`
          : nothing
      }
      ${
        lockedOut
          ? nothing
          : offered
            ? html`<div class="keep" aria-busy=${this._busy ? "true" : "false"}>
                <span class="label" aria-hidden="true">${t("admin.now.keep")}</span>
                <ls-segmented
                  wrap
                  .options=${options}
                  .value=${state ?? ""}
                  .label=${t("admin.now.keep")}
                  ?disabled=${this._busy || unavailable}
                  @ls-segmented-change=${this._choose}
                ></ls-segmented>
                <p class="help">${t(unavailable ? "admin.now.keep_unavailable" : "admin.now.keep_help")}</p>
              </div>`
            : html`<p class="help">${t("admin.now.not_allowed")}</p>`
      }
      ${
        !lockedOut && this.draftAllowed !== undefined && this.draftAllowed !== load.override_allowed
          ? html`<p class="help">${t("admin.now.save_to_apply")}</p>`
          : nothing
      }
      <details @toggle=${(e: Event) => (this._whyOpen = (e.target as HTMLDetailsElement).open)}>
        <summary>${disclosureMarker(this._whyOpen)}${t("admin.why.title")}</summary>
        <ls-admin-load-why .checks=${load.why} .t=${t} .lang=${this.lang} .now=${this.now}></ls-admin-load-why>
      </details>
    </ls-card>`;
  }
}
define("ls-admin-load-now", LsAdminLoadNow);
