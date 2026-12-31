import { vi } from "vitest";
import { en } from "../../components/helpers.test-util";
import type { HomeAssistant } from "../../types/hass";
import type { InferGroupAnswer, Item, SiteConfig } from "../ws";
import { ctx, siteConfig } from "./config.test-util";
import type { EditorEnv } from "./fields/types";
import { startDraft, type Draft } from "./working-copy";

export type Msg = { type: string } & Record<string, unknown>;

export function groupSetup(handler: (msg: Msg) => unknown) {
  const callWS = vi.fn(async (msg: Msg) => handler(msg));
  const live = async (msg: Msg): Promise<unknown> => (msg.type.endsWith("live_values") ? { values: [] } : callWS(msg));
  const hass = { states: {}, entities: {}, devices: {}, callWS: live } as unknown as HomeAssistant;
  return { hass, callWS };
}

export function envOf(
  hass: HomeAssistant,
  draft: Draft,
  id: string,
  item: Item,
  over: Partial<EditorEnv> = {}
): EditorEnv {
  return { ctx: ctx(), draft, item, id, hass, t: en.t, lang: "en", entryId: "e1", resetKey: 0, ...over };
}

export const draftOf = (over: Partial<SiteConfig> = {}): Draft => startDraft(siteConfig(over));

export const answer = (over: Partial<InferGroupAnswer> = {}): InferGroupAnswer => ({
  input_present: null,
  position: null,
  ...over,
});

export const deferred = <T>() => {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
};

export const flush = async (el: HTMLElement & { updateComplete: Promise<boolean> }): Promise<void> => {
  for (let i = 0; i < 3; i++) {
    await new Promise((resolve) => setTimeout(resolve, 0));
    await el.updateComplete;
  }
};

export async function pickEntity(
  el: HTMLElement & { updateComplete: Promise<boolean> },
  picker: Element,
  value: unknown
): Promise<void> {
  picker.dispatchEvent(new CustomEvent("ls-field-change", { detail: { value }, bubbles: true }));
  await flush(el);
}
