/** What the Shedding card and the phone status card say about what is switched off. */

import type { LsTone } from "../../components/ls-status-pill";
import type { Translate } from "../../i18n";
import { timeOfDay } from "../../lib/format";
import type { AdminOverview } from "../ws";

/** The loads that are switched off now; a locked-out load is its own state and is not counted. */
export function shedCount(o: AdminOverview): number {
  return o.loads.filter((load) => load.state === "shed").length;
}

export function sheddingPill(o: AdminOverview, t: Translate, lang: string): { tone: LsTone; label: string } {
  if (o.paused_open_ended) return { tone: "neutral", label: t("shedding.paused_open") };
  const clock = o.paused_until === null ? "" : timeOfDay(o.paused_until, lang);
  if (clock !== "") return { tone: "neutral", label: t("shedding.paused_until", { time: clock }) };
  const n = shedCount(o);
  return n > 0
    ? { tone: "warning", label: t("admin.shedding.switched_off", { n }) }
    : { tone: "ok", label: t("admin.shedding.none") };
}
