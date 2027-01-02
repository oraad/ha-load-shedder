import { LitElement, css, html, nothing, type TemplateResult } from "lit";
import "../../components/ls-button";
import "../../components/ls-card";
import { define, fire } from "../../components/events";
import type { Translate } from "../../i18n";
import { renderIcon } from "../../lib/ha-elements";
import { sharedStyles } from "../../lib/styles";
import type { AdminSection } from "../nav/admin-route";
import type { SetupProblem, SetupState, SetupStep, SetupStepKey } from "./setup-steps";

const SECTION: Partial<Record<SetupStepKey, AdminSection>> = { sources: "sources", tiers: "tiers", loads: "loads" };

/** The "Finish setup" checklist: fires `ls-fix` `{ id }`, `ls-navigate` `{ section }` and `ls-monitor-only` `{ enabled }`. */
export class LsAdminSetupCard extends LitElement {
  static override properties = {
    setup: { attribute: false },
    t: { attribute: false },
  };
  static override styles = [
    sharedStyles,
    css`
      :host {
        display: block;
        min-inline-size: 0;
      }
      :host([hidden]) {
        display: none;
      }
      .row {
        display: flex;
        align-items: center;
        gap: var(--ls-space-3);
        min-inline-size: 0;
        padding-block: var(--ls-space-2);
        border-block-start: 1px solid var(--ls-divider);
      }
      .row:first-of-type {
        border-block-start: 0;
      }
      .grow {
        flex: 1 1 auto;
        min-inline-size: 0;
        overflow-wrap: anywhere;
      }
      .sec {
        color: var(--ls-text-secondary);
        font-size: var(--ls-font-small);
      }
      .ico {
        display: inline-flex;
        align-items: center;
        justify-content: center;
        flex: none;
        inline-size: 28px;
        block-size: 28px;
        border-radius: 50%;
        font-size: var(--ls-font-small);
        --mdc-icon-size: 18px;
      }
      .done .ico {
        background: color-mix(in srgb, var(--ls-success) 16%, transparent);
        color: var(--ls-success);
      }
      .problem .ico {
        background: color-mix(in srgb, var(--ls-error) 16%, transparent);
        color: var(--ls-error);
      }
      .open .ico,
      .muted .ico {
        background: color-mix(in srgb, var(--ls-text-secondary) 18%, transparent);
        color: var(--ls-text-secondary);
      }
      .recommended .ico {
        background: color-mix(in srgb, var(--ls-warning, var(--warning-color, #ff9800)) 18%, transparent);
        color: var(--ls-warning, var(--warning-color, #ff9800));
      }
      .tag {
        font-weight: 500;
      }
      ls-button {
        flex: none;
      }
      .muted .grow {
        color: var(--ls-text-secondary);
      }
    `,
  ];

  declare setup: SetupState | undefined;
  declare t: Translate;

  constructor() {
    super();
    this.t = (key) => key;
  }

  private label(key: SetupStepKey): string {
    return this.t(`admin.setup.step_${key}`);
  }

  private doneRow(step: SetupStep): TemplateResult {
    return html`<div class="row done" data-step=${step.key}>
      <span class="ico">${renderIcon("mdi:check")}</span>
      <span class="grow">${this.label(step.key)}</span>
      ${step.summary === undefined ? nothing : html`<span class="sec">${step.summary}</span>`}
    </div>`;
  }

  private problemRow(problem: SetupProblem): TemplateResult {
    return html`<div class="row problem" data-step="problems" data-problem=${problem.id}>
      <span class="ico">${renderIcon("mdi:alert-circle-outline")}</span>
      <span class="grow"
        ><b>${this.t("admin.setup.fix_item", { name: problem.name })}</b><br /><span class="sec"
          >${problem.message}</span
        ></span
      >
      <ls-button
        variant="filled"
        .label=${this.t("admin.setup.fix")}
        .accessibleLabel=${this.t("admin.setup.fix_item", { name: problem.name })}
        @click=${() => fire(this, "ls-fix", { id: problem.id })}
      ></ls-button>
    </div>`;
  }

  private openRow(step: SetupStep, number: number, primary: boolean): TemplateResult {
    const key = step.key;
    const monitor = key === "monitor";
    return html`<div class="row open" data-step=${key}>
      <span class="ico">${number}</span>
      <span class="grow">${this.label(key)} <span class="sec">— ${this.t(`admin.setup.about_${key}`)}</span></span>
      <ls-button
        variant=${primary ? "filled" : "text"}
        .label=${this.t(monitor ? "admin.setup.turn_off" : "admin.setup.start")}
        .accessibleLabel=${
          monitor ? this.t("admin.setup.turn_off_monitor") : this.t("admin.setup.start_step", { step: this.label(key) })
        }
        @click=${(e: Event) => {
          const section = SECTION[key];
          if (monitor) fire(this, "ls-monitor-only", { enabled: false, trigger: e.currentTarget });
          else if (section !== undefined) fire(this, "ls-navigate", { section });
        }}
      ></ls-button>
    </div>`;
  }

  private laterRow(step: SetupStep, number: number): TemplateResult {
    return html`<div class="row muted" data-step=${step.key}>
      <span class="ico">${number}</span><span class="grow">${this.label(step.key)}</span>
    </div>`;
  }

  private recommendedRow(id: string): TemplateResult {
    const t = this.t;
    return html`<div class="row recommended" data-step="recommended">
      <span class="ico">${renderIcon("mdi:star")}</span>
      <span class="grow"
        ><b class="tag">${t("admin.setup.recommended")}</b><br /><span class="sec">${t("admin.setup.recommended_about")}</span></span
      >
      <ls-button
        variant="text"
        .label=${t("admin.setup.set_it")}
        .accessibleLabel=${t("admin.setup.set_it_about")}
        @click=${() => fire(this, "ls-fix", { id, section: "sources", field: "battery.inverter_limit_w" })}
      ></ls-button>
    </div>`;
  }

  protected override render() {
    const setup = this.setup;
    if (setup === undefined || setup.complete) return nothing;
    const t = this.t;
    const hasProblem = setup.steps.some((step) => !step.done && (step.problems?.length ?? 0) > 0);
    const next = setup.steps.find((step) => !step.done && step.key !== "problems");
    const rows = setup.steps.flatMap((step, index): TemplateResult[] => {
      if (step.done) return [this.doneRow(step)];
      if (step.key === "problems") return (step.problems ?? []).map((problem) => this.problemRow(problem));
      return step === next ? [this.openRow(step, index + 1, !hasProblem)] : [this.laterRow(step, index + 1)];
    });
    if (setup.recommended !== undefined) rows.push(this.recommendedRow(setup.recommended.id));
    return html`<ls-card
      .heading=${t("admin.setup.title")}
      .headingNote=${t("admin.setup.count", { done: setup.done, total: setup.total })}
      >${rows}</ls-card
    >`;
  }
}
define("ls-admin-setup-card", LsAdminSetupCard);
