import { html, nothing, type TemplateResult } from "lit";
import "../../components/ls-button";
import { fire } from "../../components/events";
import type { Translate } from "../../i18n";
import type { AdminLoad } from "../ws";

/** The admin service actions a card can ask for; the panel runs them on the entity. */
export interface AdminActionDetail {
  action: "clear_lockout" | "clear_failed_start" | "generator_start" | "generator_stop" | "select_override";
  entityId: string;
  /** For `select_override`: the override select's option to choose. */
  option?: string;
  /** The control that was used; focus stays on it while it exists. */
  trigger?: HTMLElement | null;
  /** Where focus goes when the trigger is gone after the action (the row's own control). Called after the update. */
  fallback?: () => HTMLElement | null | undefined;
  /** Called once the service call has finished, whether it worked or not (a control shows busy until then). */
  done?: () => void;
}

/**
 * The "Clear lockout" button of a locked-out load, shared by the Overview and the load page; nothing when the load is
 * not locked out or has no status entity to act on. Fires `ls-admin-action` from `host`.
 */
export function clearLockoutButton(
  host: HTMLElement,
  load: AdminLoad,
  t: Translate,
  options: { fallback?: () => HTMLElement | null | undefined } = {}
): TemplateResult | typeof nothing {
  const entityId = load.entity_id ?? null;
  if (load.state !== "locked_out" || entityId === null) return nothing;
  return html`<ls-button
    .label=${t("admin.action.clear_lockout")}
    .accessibleLabel=${t("admin.action.clear_lockout_named", { name: load.name })}
    @click=${(e: Event) =>
      fire<AdminActionDetail>(host, "ls-admin-action", {
        action: "clear_lockout",
        entityId,
        trigger: e.currentTarget as HTMLElement,
        fallback: options.fallback,
      })}
  ></ls-button>`;
}
