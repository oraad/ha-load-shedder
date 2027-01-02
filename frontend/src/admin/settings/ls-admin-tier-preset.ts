import { LitElement, css, html, nothing } from "lit";
import { define, fire } from "../../components/events";
import { adminStyles } from "../admin-styles";
import type { EditorEnv } from "./fields/types";
import { getPath } from "./working-copy";

export interface PieceUpdateDetail {
  key: string;
  value: unknown;
}

/**
 * The preset of a tier's battery band: a choice that sets `shed_below` and `restore_above` to the preset's pair from
 * the context. It shows "custom" when the stored pair matches none, as the server's `preset_of` does. It holds no
 * rule (the flow's `allowed_with_preset` stays on the server).
 */
export class LsAdminTierPreset extends LitElement {
  static override properties = { env: { attribute: false } };
  static override styles = [
    ...adminStyles,
    css`
      :host {
        display: block;
      }
      .ls-field {
        display: flex;
        flex-direction: column;
        gap: 4px;
        padding-block: 4px;
      }
      .ls-field-label {
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small, 0.875rem);
        font-weight: 500;
      }
      .ls-help {
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small, 0.875rem);
        overflow-wrap: anywhere;
      }
      select {
        box-sizing: border-box;
        min-block-size: 48px;
        padding-inline: 8px;
        font: inherit;
        color: var(--ls-text);
        background: var(--ls-surface);
        border: 1px solid var(--ls-divider);
        border-radius: var(--ls-radius);
      }
      select:focus-visible {
        outline: 2px solid var(--ls-accent);
        outline-offset: 2px;
      }
    `,
  ];

  declare env: EditorEnv;

  private get presets(): Record<string, number[]> {
    return this.env.ctx.presets;
  }

  /** The preset the working pair matches: `none` without a band, `custom` when the pair matches no preset. */
  private current(): string {
    const shed = getPath(this.env.item, "shed_below");
    const restore = getPath(this.env.item, "restore_above");
    if ((shed === undefined || shed === null) && (restore === undefined || restore === null)) return "none";
    for (const [name, pair] of Object.entries(this.presets)) {
      if (pair[0] === shed && pair[1] === restore) return name;
    }
    return "custom";
  }

  private emitUpdate(key: string, value: unknown): void {
    fire<PieceUpdateDetail>(this, "ls-piece-update", { key, value });
  }

  private onChange(event: Event): void {
    const name = (event.target as HTMLSelectElement).value;
    if (name === "custom") return;
    const pair = this.presets[name];
    this.emitUpdate("shed_below", pair?.[0] ?? null);
    this.emitUpdate("restore_above", pair?.[1] ?? null);
  }

  /** "Conservative (25 / 40), Balanced (35 / 50), Aggressive (45 / 60), or your own values." */
  private presetHelp(): string {
    const { t, lang } = this.env;
    const names = Object.keys(this.presets).map((name) => t(`admin.field.choice.tier_preset.${name}`));
    return t("admin.help.tier.preset", {
      list: new Intl.ListFormat(lang, { style: "short", type: "unit" }).format(names),
    });
  }

  /** The options exist only after the render, so the shown preset is set on the select afterwards. */
  protected override updated(): void {
    const select = this.shadowRoot?.querySelector("select");
    if (select && this.env !== undefined) select.value = this.current();
  }

  protected override render() {
    if (this.env === undefined) return nothing;
    const { t } = this.env;
    const current = this.current();
    const names = [...Object.keys(this.presets), ...(current === "custom" ? ["custom"] : [])];
    return html`<div class="ls-field">
      <label class="ls-field-label" for="preset">${t("admin.field.tier.preset")}</label>
      <select id="preset" aria-describedby="preset-help" @change=${this.onChange}>
        ${["none", ...names].map(
          (name) => html`<option value=${name}>${t(`admin.field.choice.tier_preset.${name}`)}</option>`
        )}
      </select>
      <div class="ls-help" id="preset-help">${this.presetHelp()}</div>
    </div>`;
  }
}
define("ls-admin-tier-preset", LsAdminTierPreset);
