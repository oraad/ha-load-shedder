/** The words the admin panel uses for a source, a load, a tier and a group: one home, so every page says the same. */

import type { Lang, Translate } from "../i18n";
import { overrideLabel, timeOfDay, timeUntil } from "../lib/format";
import { batteryLine, numberText, powerText } from "./overview/power";
import { itemTitle } from "./settings/rows";
import { sourceSensors } from "./settings/summaries";
import type { Draft } from "./settings/working-copy";
import type { AdminLoad, AdminOverview, Item, SiteContext } from "./ws";

export const KIND_ICONS: Record<string, string> = {
  grid: "mdi:transmission-tower",
  solar: "mdi:white-balance-sunny",
  battery: "mdi:battery",
  generator: "mdi:generator-stationary",
};

export const kindIcon = (kind: string): string => KIND_ICONS[kind] ?? "mdi:flash";

export interface Live {
  text: string;
  tone: "ok" | "neutral" | "warning" | "error";
}

/** The state of a source in words: what the household would say, never an id. */
export function sourceLive(
  o: AdminOverview,
  id: string,
  t: Translate,
  lang: Lang
): { text: string; tone: "ok" | "neutral" } | undefined {
  const source = o.sources.find((s) => s.id === id);
  if (source === undefined) return undefined;
  const generator = o.generators.find((g) => g.id === id);
  const flow = source.flow_w === null || source.flow_w === undefined ? "" : powerText(source.flow_w, lang, t);
  if (generator !== undefined) {
    const key = `generator.state.${generator.state}`;
    const word = t(key) === key ? generator.state : t(key);
    const running = generator.state === "running";
    return { text: running && flow !== "" ? `${word} · ${flow}` : word, tone: running ? "ok" : "neutral" };
  }
  if (source.available === null) return { text: t("admin.source.cant_tell"), tone: "neutral" };
  if (source.starting) return { text: t("admin.source.starting"), tone: "neutral" };
  if (!source.available) return { text: t("admin.source.not_live"), tone: "neutral" };
  if (source.kind === "battery") {
    const battery = batteryLine(o.battery, lang, t);
    if (battery !== "") return { text: battery, tone: "ok" };
  }
  return { text: flow === "" ? t("admin.source.live") : flow, tone: "ok" };
}

const LOAD_TONES: Record<string, Live["tone"]> = { on: "ok", shed: "warning", locked_out: "error" };

/** What the load does now: the state in words, the server's reason, and when it is expected back. */
export function loadLive(o: AdminOverview, id: string, now: number, t: Translate, lang: Lang): Live | undefined {
  const load = o.loads.find((l) => l.id === id);
  return load === undefined ? undefined : loadLiveOf(load, now, t, lang);
}

/** A load page's header pill: the state word alone (the Right now card holds the reason and the time). */
export function loadHeaderLive(o: AdminOverview, id: string, now: number, t: Translate, lang: Lang): Live | undefined {
  const load = o.loads.find((l) => l.id === id);
  if (load === undefined) return undefined;
  const live = loadLiveOf(load, now, t, lang);
  return load.state === "override" ? live : { text: loadLiveParts(load, now, t, lang).word, tone: live.tone };
}

/** `loadLive` for a load row in hand. */
export function loadLiveOf(load: AdminLoad, now: number, t: Translate, lang: Lang): Live {
  if (load.state === "override") {
    if (load.override_mode === "keep_off") return { text: t("load.state_kept_off"), tone: "neutral" };
    const time = load.override_until === null ? "" : timeOfDay(load.override_until, lang);
    if (time !== "") return { text: t("load.kept_on_until", { time }), tone: "neutral" };
    return {
      text: load.override_mode === null ? t("load.state_kept_on") : overrideLabel(`${load.override_mode}`, t),
      tone: "neutral",
    };
  }
  const parts: string[] = [];
  const key = `state.${load.state}`;
  parts.push(load.state === "shed" ? t("tiers.state.switched_off") : t(key) === key ? load.state : t(key));
  const reason = load.reason_text ?? "";
  if (reason !== "") parts.push(reason);
  const eta = timeUntil(load.eta ?? undefined, new Date(now), t);
  if (eta !== "") parts.push(t("admin.load.back_in", { eta }));
  return { text: parts.join(" · "), tone: LOAD_TONES[load.state] ?? "neutral" };
}

/** A load's live line in parts: the state word (shown bold), then the rest ("· reason · back in …", "until 14:00"). */
export function loadLiveParts(
  load: AdminLoad,
  now: number,
  t: Translate,
  lang: Lang
): { word: string; rest: string; tone: Live["tone"] } {
  if (load.state === "override") {
    if (load.override_mode === "keep_off") return { word: t("load.state_kept_off"), rest: "", tone: "neutral" };
    const time = load.override_until === null ? "" : timeOfDay(load.override_until, lang);
    if (time !== "")
      return { word: t("load.state_kept_on"), rest: ` ${t("admin.now.until", { time })}`, tone: "neutral" };
    if (load.override_mode === null) return { word: t("load.state_kept_on"), rest: "", tone: "neutral" };
    return { word: overrideLabel(`${load.override_mode}`, t), rest: "", tone: "neutral" };
  }
  const key = `state.${load.state}`;
  const word = load.state === "shed" ? t("tiers.state.switched_off") : t(key) === key ? load.state : t(key);
  const parts: string[] = [];
  const reason = load.reason_text ?? "";
  if (reason !== "") parts.push(reason);
  const eta = timeUntil(load.eta ?? undefined, new Date(now), t);
  if (eta !== "") parts.push(t("admin.load.back_in", { eta }));
  return { word, rest: parts.map((part) => ` · ${part}`).join(""), tone: LOAD_TONES[load.state] ?? "neutral" };
}

/** "1 sensor" / "3 sensors". */
export const sensorCount = (source: Item, t: Translate): string =>
  t("admin.row.sensors", { count: sourceSensors(source).length });

const sourceName = (draft: Draft, id: string): string => {
  const working = draft.working.sources[id]?.["name"];
  const stored = draft.stored.sources[id]?.["name"];
  return typeof working === "string" && working !== "" ? working : typeof stored === "string" ? stored : id;
};

/** A source's name as the working copy has it, else the site's, else what a row of it would be called: never its id. */
function sourceLabel(draft: Draft, ctx: SiteContext, id: string, t: Translate): string {
  const working = draft.working.sources[id];
  const named = working?.["name"];
  if (typeof named === "string" && named !== "") return named;
  const site = ctx.tier_sources.find((s) => s.id === id)?.name;
  if (typeof site === "string" && site !== "") return site;
  return itemTitle("source", working ?? {}, t);
}

/** "Off below 40 % battery, back on above 60 %", or nothing while the tier has no band or the site no battery. */
export function bandWords(tier: Item, ctx: SiteContext, t: Translate, lang: Lang): string {
  const shed = tier["shed_below"];
  const restore = tier["restore_above"];
  if (!ctx.has_battery || typeof shed !== "number" || typeof restore !== "number") return "";
  return t("admin.row.band", {
    shed: numberText(shed, lang, 1),
    restore: numberText(restore, lang, 1),
    unit: ctx.band_unit ?? "%",
  });
}

/** "Off below 40 % battery, back on above 60 % · runs on Grid, Generator · 3 devices". */
export function tierLine(tier: Item, draft: Draft, ctx: SiteContext, t: Translate, lang: Lang): string {
  const parts: string[] = [];
  const band = bandWords(tier, ctx, t, lang);
  if (band !== "") parts.push(band);
  if (Array.isArray(tier["allowed_sources"]) && tier["allowed_sources"].length > 0) {
    const names = tier["allowed_sources"].map((id) => sourceLabel(draft, ctx, String(id), t));
    const list = new Intl.ListFormat(lang, { style: "short", type: "unit" }).format(names);
    parts.push(t("admin.row.runs_on", { names: list }));
  }
  const id =
    typeof tier["id"] === "string"
      ? tier["id"]
      : Object.entries(draft.working.tiers).find(([, value]) => value === tier)?.[0];
  const devices = Object.entries(draft.working.loads).filter(
    ([loadId, load]) => load["tier_id"] === id && !draft.removed.has(loadId)
  ).length;
  parts.push(t("admin.row.devices", { count: devices }));
  return parts.join(" · ");
}

/** The member sources of an input group by name joined " · ", else "No sources yet". */
export function groupLine(group: Item, draft: Draft, t: Translate): string {
  const members = Array.isArray(group["members"]) ? group["members"].map(String) : [];
  if (members.length === 0) return t("admin.row.no_sources");
  return members.map((id) => sourceName(draft, id)).join(" · ");
}
