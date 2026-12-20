import { LitElement, html, nothing } from "lit";
import { define } from "../components/events";
import type { Lang, Translate } from "../i18n";
import { formatEta } from "../lib/format";
import { renderIcon } from "../lib/ha-elements";
import { adminStyles } from "./admin-styles";
import type { CheckResult, WhyCheck } from "./ws";

const RESULT_ICONS: Record<CheckResult, string> = {
  ok: "mdi:check-circle",
  blocks: "mdi:close-circle",
  info: "mdi:information-outline",
};

/** The checks that decide a load's state right now: one line each, result as text and icon, never colour alone. */
export class LsAdminLoadWhy extends LitElement {
  static override properties = {
    checks: { attribute: false },
    now: { attribute: false },
    t: { attribute: false },
    lang: { type: String },
  };
  static override styles = adminStyles;

  declare checks: WhyCheck[] | undefined;
  declare now: Date;
  declare t: Translate;
  declare lang: Lang;

  constructor() {
    super();
    this.now = new Date();
    this.t = (key) => key;
    this.lang = "en";
  }

  private label(key: string): string {
    const translated = this.t(`admin.check.${key}`);
    return translated === `admin.check.${key}` ? key : translated;
  }

  private detail(check: WhyCheck): string {
    if (check.text !== null && check.text !== "") return check.text;
    return Object.entries(check.params)
      .map(([name, value]) => `${name}: ${String(value)}`)
      .join(", ");
  }

  private eta(check: WhyCheck): string {
    if (check.eta === null) return "";
    const eta = formatEta(check.eta, this.now, this.lang, this.t);
    return eta === "" ? "" : this.t("admin.why.eta", { time: eta });
  }

  protected override render() {
    const checks = Array.isArray(this.checks) ? this.checks : [];
    if (checks.length === 0) return html`<div class="ls-text ls-secondary">${this.t("admin.empty.checks")}</div>`;
    const t = this.t;
    return html`<ul>
      ${checks.map((check) => {
        const detail = this.detail(check);
        const eta = this.eta(check);
        return html`<li class="ls-item">
          <div class="ls-row">
            <strong>${this.label(check.key)}</strong>
            <span class="ls-state ls-result-${check.result}"
              >${renderIcon(RESULT_ICONS[check.result] ?? "mdi:help-circle")}<span
                >${t(`admin.result.${check.result}`)}</span
              ></span
            >
          </div>
          ${detail === "" ? nothing : html`<div class="ls-text ls-secondary">${detail}</div>`}
          ${eta === "" ? nothing : html`<div class="ls-text ls-secondary">${eta}</div>`}
        </li>`;
      })}
    </ul>`;
  }
}
define("ls-admin-load-why", LsAdminLoadWhy);
