import { LitElement, css, html, nothing, type TemplateResult } from "lit";
import { define, fire } from "../../components/events";
import { adminStyles } from "../admin-styles";
import type { FieldChangeDetail } from "../controls/ls-admin-field";
import "../controls/ls-admin-field";
import type { LoadSuggestion } from "../ws";
import type { EditorEnv } from "./fields/types";
import type { ItemPendingDetail } from "./ls-admin-item-editor";
import type { PieceUpdateDetail } from "./ls-admin-tier-preset";

interface Action {
  kind?: string;
  value?: unknown;
}

/**
 * The shed action of a load: a kind select (when the target offers more than one) and the value that kind needs.
 * The kinds and the value's options come from the server's `suggest_load`; a number has no range here, because the
 * server answers `out_of_range`. It fires the whole `{kind, value?}` mapping, and a kind change drops the value.
 */
export class LsAdminLoadAction extends LitElement {
  static override properties = {
    env: { attribute: false },
    suggestion: { attribute: false },
  };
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
        overflow-wrap: anywhere;
      }
      .ls-help {
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small, 0.875rem);
        overflow-wrap: anywhere;
      }
      select,
      input.ls-value {
        box-sizing: border-box;
        min-block-size: 48px;
        inline-size: 100%;
        padding-inline: 8px;
        font: inherit;
        color: var(--ls-text);
        background: var(--ls-surface);
        border: 1px solid var(--ls-divider);
        border-radius: var(--ls-radius);
      }
      select:focus-visible,
      input:focus-visible {
        outline: 2px solid var(--ls-accent);
        outline-offset: 2px;
      }
    `,
  ];

  declare env: EditorEnv;
  declare suggestion: LoadSuggestion | undefined;

  private get action(): Action {
    const raw = this.env.item["action"];
    return typeof raw === "object" && raw !== null ? (raw as Action) : {};
  }

  private get kinds(): string[] {
    const stored = this.action.kind;
    return this.suggestion?.kinds ?? (stored === undefined ? [] : [stored]);
  }

  private emit(action: Action): void {
    fire<PieceUpdateDetail>(this, "ls-piece-update", { key: "action", value: action });
  }

  private onKind(event: Event): void {
    const kind = (event.target as HTMLSelectElement).value;
    if (kind !== "") this.emit({ kind });
  }

  private onValue(kind: string, value: unknown): void {
    this.emit({ kind, value });
  }

  private renderValue(kind: string): TemplateResult | typeof nothing {
    const { t, lang } = this.env;
    const spec = (this.suggestion?.values[kind] ?? {}) as { options?: string[]; step?: number | string };
    const valueKey = `admin.field.load.action_value.${kind}`;
    const label = t(valueKey) === valueKey ? t("admin.settings.action_value") : t(valueKey);
    const value = this.action.kind === kind ? this.action.value : undefined;
    // The suggestion's shape decides the control; before it arrives (or if it fails), the stored value's type does.
    const textual =
      Array.isArray(spec.options) || (this.suggestion?.values[kind] === undefined && typeof value === "string");
    if (textual) {
      const options = spec.options ?? [];
      return html`<div class="ls-field">
        <label class="ls-field-label" for="value">${label}</label>
        <input
          id="value"
          class="ls-value"
          type="text"
          list=${options.length > 0 ? "options" : nothing}
          dir="ltr"
          .value=${typeof value === "string" ? value : ""}
          @input=${(e: Event) => {
            const text = (e.target as HTMLInputElement).value;
            if (text === "") this.emit({ kind });
            else this.onValue(kind, text);
          }}
        />
        ${options.length > 0 ? html`<datalist id="options">${options.map((o) => html`<option value=${o}></option>`)}</datalist>` : nothing}
      </div>`;
    }
    return html`<ls-admin-field
      control="number"
      .label=${label}
      .unit=${kind === "set_temperature" || kind === "set_water_temperature" ? (this.env.hass.config?.unit_system?.temperature ?? "°C") : ""}
      .value=${typeof value === "number" ? value : null}
      .step=${spec.step === undefined ? "" : String(spec.step)}
      .t=${t}
      .lang=${lang}
      .resetKey=${this.env.resetKey}
      @ls-field-pending=${(e: Event) => {
        e.stopPropagation();
        fire<ItemPendingDetail>(this, "ls-item-pending", {
          id: this.env.id,
          key: "action",
          pending: (e as CustomEvent<{ pending: boolean }>).detail.pending,
        });
      }}
      @ls-field-change=${(e: Event) => {
        e.stopPropagation();
        const next = (e as CustomEvent<FieldChangeDetail>).detail.value;
        if (next === null || next === undefined) this.emit({ kind });
        else this.onValue(kind, next);
      }}
    ></ls-admin-field>`;
  }

  protected override render() {
    if (this.env === undefined) return nothing;
    const kinds = this.kinds;
    if (kinds.length === 1 && kinds[0] === "turn_off") return nothing;
    const { t } = this.env;
    const kind = this.action.kind;
    const needsValue = kind !== undefined && kind !== "turn_off";
    return html`${
      kinds.length > 1
        ? html`<div class="ls-field">
            <label class="ls-field-label" for="kind">${t("admin.field.load.action")}</label>
            <select id="kind" class="ls-kind" .value=${kind ?? ""} @change=${this.onKind}>
              ${kind === undefined ? html`<option value="" selected>${t("admin.field.none")}</option>` : nothing}
              ${kinds.map(
                (k) =>
                  html`<option value=${k} ?selected=${k === kind}>${t(`admin.field.choice.shed_action.${k}`)}</option>`
              )}
            </select>
            <div class="ls-help">${t("admin.help.load.action")}</div>
          </div>`
        : nothing
    }${needsValue ? this.renderValue(kind) : nothing}`;
  }
}
define("ls-admin-load-action", LsAdminLoadAction);
