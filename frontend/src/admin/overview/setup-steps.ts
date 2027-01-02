/** The "Finish setup" checklist of a site, worked out from its stored configuration. */

import type { Translate } from "../../i18n";
import { errorText } from "../settings/errors";
import type { SiteConfig, SiteErrors } from "../ws";

export type SetupStepKey = "sources" | "problems" | "tiers" | "loads" | "monitor";

export interface SetupProblem {
  id: string;
  name: string;
  message: string;
}

export interface SetupStep {
  key: SetupStepKey;
  done: boolean;
  summary?: string;
  problems?: SetupProblem[];
}

export interface SetupState {
  done: number;
  total: 5;
  complete: boolean;
  steps: SetupStep[];
  /** The first battery with no inverter limit: advice beyond the five steps, never counted and never keeps the card. */
  recommended?: { id: string };
}

/** The problems of the stored site, in page order; an item the stored site does not have is not listed. */
function problemsOf(stored: SiteConfig, errors: SiteErrors, t: Translate): SetupProblem[] {
  const names: Record<string, string> = {};
  for (const group of [stored.sources, stored.input_groups, stored.tiers, stored.loads]) {
    for (const [id, item] of Object.entries(group)) names[id] = String((item as { name?: unknown }).name ?? "");
  }
  names["options"] = t("admin.settings.section.options");
  const problems: SetupProblem[] = [];
  for (const id of [...Object.keys(names).filter((key) => key !== "options"), "options"]) {
    const code = Object.values(errors[id] ?? {})[0];
    const name = names[id];
    if (code === undefined || name === undefined) continue;
    problems.push({ id, name, message: errorText(t, code) });
  }
  return problems;
}

/** The first stored battery that has neither an inverter limit number nor a limit sensor. */
function recommendedOf(stored: SiteConfig): { id: string } | undefined {
  for (const [id, source] of Object.entries(stored.sources)) {
    if ((source as { kind?: unknown }).kind !== "battery") continue;
    const battery = ((source as { battery?: Record<string, unknown> }).battery ?? {}) as Record<string, unknown>;
    const blank = (value: unknown) => value === undefined || value === null || value === "";
    if (blank(battery["inverter_limit_w"]) && blank(battery["inverter_limit_entity"])) return { id };
  }
  return undefined;
}

export function setupSteps(
  stored: SiteConfig,
  storedErrors: SiteErrors,
  monitorOnly: boolean,
  t: Translate
): SetupState {
  const sources = Object.keys(stored.sources).length;
  const problems = problemsOf(stored, storedErrors, t);
  const steps: SetupStep[] = [
    {
      key: "sources",
      done: sources > 0,
      ...(sources > 0 ? { summary: t("admin.setup.sources_count", { n: sources }) } : {}),
    },
    { key: "problems", done: problems.length === 0, ...(problems.length > 0 ? { problems } : {}) },
    { key: "tiers", done: Object.keys(stored.tiers).length > 0 },
    { key: "loads", done: Object.keys(stored.loads).length > 0 },
    { key: "monitor", done: !monitorOnly },
  ];
  const done = steps.filter((step) => step.done).length;
  const recommended = recommendedOf(stored);
  return { done, total: 5, complete: done === 5, steps, ...(recommended === undefined ? {} : { recommended }) };
}
