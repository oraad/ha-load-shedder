import { LitElement, css, html, nothing, type PropertyValues, type TemplateResult } from "lit";
import "../../components/ls-alert";
import "../../components/ls-button";
import "../../components/ls-segmented";
import type { SegmentedChangeDetail } from "../../components/ls-segmented";
import { define, fire } from "../../components/events";
import { adminStyles } from "../admin-styles";
import "../controls/ls-admin-entity-picker";
import "../controls/ls-admin-field";
import { suggestInverter, type InverterCandidate, type InverterSuggestions } from "../ws";
import defaults from "./defaults.json";
import type { EditorEnv } from "./fields/types";
import { filterOf, type JsonField } from "./fields/spec";
import { errorText } from "./errors";
import { isolate } from "./isolate";
import { getPath, isBlank } from "./working-copy";

const LIMIT_W = "battery.inverter_limit_w";
const LIMIT_ENTITY = "battery.inverter_limit_entity";
const OUTPUT = "battery.inverter_output_entity";
const SENSOR_KEYS = ["soc_entity", "voltage_entity", "power_entity", "capacity_entity"];
/** The wait before the battery's sensors are asked about again after an edit. */
export const ASK_DEBOUNCE_MS = 400;
const MARK = "￼";

const spec = defaults.source as unknown as Record<string, JsonField>;
type Mode = "number" | "sensor";
type Which = "max_output" | "output_power";

/**
 * The battery's Inverter card: the limit the inverter can supply (a number in kW, stored in watts, or a power
 * sensor), the optional output power sensor, and what Home Assistant already has that fits. The suggestions come from
 * the server (`suggestInverter`) and only ever fill an empty field; nothing is inferred here.
 */
export class LsAdminInverter extends LitElement {
  static override properties = {
    env: { attribute: false },
    chosen: { state: true },
    suggestions: { state: true },
  };
  static override styles = [
    ...adminStyles,
    css`
      :host {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .ls-caption {
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small, 0.875rem);
        font-weight: 500;
      }
      .ls-other-error {
        display: flex;
        gap: 6px;
        align-items: center;
        color: var(--ls-error);
        font-weight: 600;
        overflow-wrap: anywhere;
      }
      .ls-suggestion {
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 10px 12px;
        background: rgba(var(--rgb-primary-color, 3, 169, 244), 0.1);
        border-radius: var(--ls-radius);
      }
      .ls-suggestion .ls-text {
        flex: 1 1 auto;
        min-inline-size: 0;
        overflow-wrap: anywhere;
      }
      .ls-suggestion ls-button {
        flex: none;
      }
    `,
  ];

  declare env: EditorEnv;
  /** The mode the admin picked in this page view; the stored keys decide it until then. */
  declare chosen: Mode | null;
  declare suggestions: InverterSuggestions | null;
  private seq = 0;
  private asked: string | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private lastReset: unknown;

  constructor() {
    super();
    this.chosen = null;
    this.suggestions = null;
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    clearTimeout(this.timer);
    this.timer = undefined;
    this.seq++;
    this.asked = null;
  }

  protected override willUpdate(changed: PropertyValues): void {
    if (!changed.has("env") || this.env === undefined) return;
    if (this.lastReset !== this.env.resetKey) {
      this.lastReset = this.env.resetKey;
      this.chosen = null;
    }
    this.schedule();
  }

  /** The battery's sensors of the working item, in the order the page lists them. */
  private sensors(): string[] {
    return SENSOR_KEYS.map((key) => getPath(this.env.item, `battery.${key}`)).filter(
      (id): id is string => typeof id === "string" && id !== ""
    );
  }

  /** Ask when the page opens and again, after a pause, when the battery's sensors change. */
  private schedule(): void {
    const ids = this.sensors();
    const key = JSON.stringify(ids);
    if (key === this.asked) return;
    const first = this.asked === null;
    this.asked = key;
    clearTimeout(this.timer);
    const mine = ++this.seq;
    const run = (): void => void this.ask(ids, mine);
    if (first) run();
    else this.timer = setTimeout(run, ASK_DEBOUNCE_MS);
  }

  private async ask(ids: string[], mine: number): Promise<void> {
    const { env } = this;
    if (env.entryId === undefined) return;
    try {
      const answer = await suggestInverter(env.hass, env.entryId, ids);
      if (mine === this.seq) this.suggestions = answer;
    } catch {
      if (mine === this.seq) this.suggestions = null;
    }
  }

  private get mode(): Mode {
    return this.chosen ?? (isBlank(getPath(this.env.item, LIMIT_ENTITY)) ? "number" : "sensor");
  }

  private emit(key: string, value: unknown): void {
    fire(this, "ls-piece-update", { key, value });
  }

  private onMode(event: CustomEvent<SegmentedChangeDetail>): void {
    event.stopPropagation();
    const next = event.detail.value === "sensor" ? "sensor" : "number";
    if (next === this.mode) return;
    this.chosen = next;
    const other = next === "sensor" ? LIMIT_W : LIMIT_ENTITY;
    if (!isBlank(getPath(this.env.item, other))) this.emit(other, null);
  }

  private valueText(watts: number): string {
    const { lang } = this.env;
    const format = (n: number): string => new Intl.NumberFormat(lang, { maximumFractionDigits: 1 }).format(n);
    return watts >= 1000 ? `${format(watts / 1000)} kW` : `${format(watts)} W`;
  }

  /** The line under a field while it is empty and the server found a candidate for it. */
  private suggestion(
    which: Which,
    empty: boolean,
    use: (c: InverterCandidate) => void
  ): TemplateResult | typeof nothing {
    const candidate = this.suggestions?.[which];
    if (!empty || candidate === null || candidate === undefined) return nothing;
    const { env } = this;
    const parts = env.t("admin.inverter.found", { name: MARK, value: this.valueText(candidate.value_w) }).split(MARK);
    return html`<div class="ls-suggestion" data-suggestion=${which}>
      <span aria-hidden="true">💡</span>
      <span class="ls-text">${parts[0]}<strong>${isolate(candidate.name)}</strong>${parts.slice(1).join(MARK)}</span>
      <ls-button
        variant="outlined"
        .label=${env.t("admin.inverter.use_it")}
        .accessibleLabel=${env.t("admin.inverter.use_it_named", { name: isolate(candidate.name) })}
        @click=${() => use(candidate)}
      ></ls-button>
    </div>`;
  }

  /** The control a key of this card lives in: the number, or the picker in sensor mode. */
  async focusTarget(key: string): Promise<HTMLElement | null> {
    await this.updateComplete;
    if (key !== LIMIT_W && key !== LIMIT_ENTITY)
      return key === OUTPUT ? this.shadowRoot!.querySelector<HTMLElement>("[data-output]") : null;
    return this.shadowRoot!.querySelector<HTMLElement>("[data-limit]");
  }

  /** The error of the key the other mode holds: its control is not drawn, but the server still refuses the value. */
  private otherError(mode: Mode, errorOf: (key: string) => string): TemplateResult | typeof nothing {
    const text = errorOf(mode === "number" ? LIMIT_ENTITY : LIMIT_W);
    return text === ""
      ? nothing
      : html`<div class="ls-other-error" role="alert"><span aria-hidden="true">⚠</span><span>${text}</span></div>`;
  }

  protected override render() {
    const { env } = this;
    if (env === undefined) return nothing;
    const { t, lang } = env;
    const mode = this.mode;
    const limitW = getPath(env.item, LIMIT_W);
    const limitEntity = getPath(env.item, LIMIT_ENTITY);
    const output = getPath(env.item, OUTPUT);
    const errorOf = (key: string): string => {
      const code = env.errors?.[key];
      // The number box shows kW of a stored W: the limits read the same way.
      const shown = key === LIMIT_W ? { scale: 1000, unit: "kW" } : {};
      return code === undefined ? "" : errorText(t, code, env.errorLimits?.[key], { ...shown, lang });
    };
    const noLimit = isBlank(limitW) && isBlank(limitEntity);
    const onLimit = (e: Event, key: string): void => {
      e.stopPropagation();
      const value = (e as CustomEvent<{ value: unknown }>).detail.value;
      this.emit(key, isBlank(value) ? null : value);
    };
    return html`${
        noLimit ? html`<ls-alert tone="warning" quiet .text=${t("admin.inverter.no_limit")}></ls-alert>` : nothing
      }
      <div class="ls-caption">${t("admin.field.source.battery.inverter_max_output")}</div>
      <ls-segmented
        .label=${t("admin.field.source.battery.inverter_max_output")}
        .value=${mode}
        .options=${[
          { value: "number", label: t("admin.inverter.mode_number") },
          { value: "sensor", label: t("admin.inverter.mode_sensor") },
        ]}
        @ls-segmented-change=${this.onMode}
      ></ls-segmented>
      ${this.otherError(mode, errorOf)}
      ${
        mode === "number"
          ? html`<ls-admin-field
              data-limit
              data-field=${LIMIT_W}
              control="number"
              .labelHidden=${true}
              .label=${t("admin.field.source.battery.inverter_max_output")}
              .value=${limitW === undefined ? null : limitW}
              .unit=${"kW"}
              .scale=${1000}
              .step=${"0.1"}
              .help=${t("admin.help.source.battery.inverter_limit")}
              .error=${errorOf(LIMIT_W)}
              ?data-invalid=${errorOf(LIMIT_W) !== ""}
              .t=${t}
              .lang=${lang}
              .resetKey=${env.resetKey}
              @ls-field-change=${(e: Event) => onLimit(e, LIMIT_W)}
            ></ls-admin-field>`
          : html`<ls-admin-entity-picker
              data-limit
              data-field=${LIMIT_ENTITY}
              .labelHidden=${true}
              .hass=${env.hass}
              .filter=${filterOf(spec[LIMIT_ENTITY] ?? {})}
              .usedBy=${{}}
              .value=${isBlank(limitEntity) ? null : limitEntity}
              .label=${t("admin.field.source.battery.inverter_max_output")}
              .help=${t("admin.help.source.battery.inverter_limit")}
              .error=${errorOf(LIMIT_ENTITY)}
              ?data-invalid=${errorOf(LIMIT_ENTITY) !== ""}
              .t=${t}
              .lang=${lang}
              @ls-field-change=${(e: Event) => onLimit(e, LIMIT_ENTITY)}
            ></ls-admin-entity-picker>`
      }
      ${this.suggestion("max_output", mode === "number" ? isBlank(limitW) : isBlank(limitEntity), (c) =>
        mode === "number" ? this.emit(LIMIT_W, Math.round(c.value_w / 100) * 100) : this.emit(LIMIT_ENTITY, c.entity_id)
      )}
      <ls-admin-entity-picker
        data-output
        data-field=${OUTPUT}
        .hass=${env.hass}
        .filter=${filterOf(spec[OUTPUT] ?? {})}
        .usedBy=${{}}
        .value=${isBlank(output) ? null : output}
        .label=${t("admin.field.source.battery.inverter_output_entity")}
        .help=${t("admin.help.source.battery.inverter_output")}
        .error=${errorOf(OUTPUT)}
        ?data-invalid=${errorOf(OUTPUT) !== ""}
        .t=${t}
        .lang=${lang}
        @ls-field-change=${(e: Event) => onLimit(e, OUTPUT)}
      ></ls-admin-entity-picker>
      ${this.suggestion("output_power", isBlank(output), (c) => this.emit(OUTPUT, c.entity_id))}`;
  }
}
define("ls-admin-inverter", LsAdminInverter);
