import { afterEach, describe, expect, it, vi } from "vitest";
import "./load-shedder-household-card";
import type { HassEntity, HomeAssistant } from "../types/hass";

type Card = HTMLElement & {
  shadowRoot: ShadowRoot;
  updateComplete: Promise<boolean>;
  hass: HomeAssistant;
  setConfig(config: Record<string, unknown>): void;
  getCardSize(): number;
  getGridOptions(): unknown;
};
type CardCtor = {
  getStubConfig(): unknown;
  getConfigForm(): {
    schema: Array<{ name: string; selector: unknown }>;
    computeLabel?: (s: { name: string }) => string;
  };
};

interface Fx {
  hass: HomeAssistant;
  calls: Array<[string, string, unknown, unknown, unknown]>;
}

function build(language = "en", fail?: Error): Fx {
  const calls: Fx["calls"] = [];
  const hass = {
    states: {} as Record<string, HassEntity>,
    entities: {} as HomeAssistant["entities"],
    devices: {} as HomeAssistant["devices"],
    language,
    callService: async (d: string, s: string, data?: unknown, target?: unknown, notify?: unknown) => {
      calls.push([d, s, data, target, notify]);
      if (fail) throw fail;
    },
    callWS: async () => undefined,
    connection: { subscribeMessage: async () => () => undefined },
  } as unknown as HomeAssistant;
  return { hass, calls };
}
const dev = (h: HomeAssistant, id: string, name: string, via: string | null = null) => {
  h.devices[id] = { id, name, via_device_id: via };
};
const ent = (h: HomeAssistant, id: string, device: string, key: string, state: string, attributes = {}) => {
  h.entities[id] = { entity_id: id, device_id: device, platform: "load_shedder", translation_key: key };
  h.states[id] = { entity_id: id, state, attributes };
};
function site(h: HomeAssistant, id: string, name: string, extra = true) {
  dev(h, id, name);
  ent(h, `sensor.${id}_supply`, id, "supply_source", "battery");
  ent(h, `select.${id}_pause`, id, "pause", "automatic", { options: ["automatic", "pause_60"] });
  if (!extra) return;
  dev(h, `${id}_boiler`, "Boiler", id);
  ent(h, `sensor.${id}_boiler_status`, `${id}_boiler`, "status", "shed", { tier: "Comfort", tier_level: 1 });
  ent(h, `select.${id}_boiler_override`, `${id}_boiler`, "override", "automatic", {
    options: ["automatic", "keep_on_60", "keep_off"],
  });
  dev(h, `${id}_tier`, "Comfort", id);
  ent(h, `switch.${id}_tier`, `${id}_tier`, "tier_shedding", "on", { tier_level: 1, tier_state: "on" });
  dev(h, `${id}_gen`, "Genset", id);
  ent(h, `sensor.${id}_gen_state`, `${id}_gen`, "generator_state", "idle", { household_may_start: true });
}

async function mk(hass: HomeAssistant, config: Record<string, unknown> = {}): Promise<Card> {
  const el = document.createElement("load-shedder-household-card") as Card;
  el.setConfig({ type: "custom:load-shedder-household-card", ...config });
  el.hass = hass;
  document.body.append(el);
  await el.updateComplete;
  return el;
}
const root = (el: Card) => el.shadowRoot;
const text = (el: Card) => root(el).textContent!;
type Updating = Element & { updateComplete: Promise<boolean> };
/** The load rows inside the tier rows; each tier row is expanded through its disclosure button first. */
const rows = async (el: Card): Promise<HTMLElement[]> => {
  const tiers = root(el).querySelector("ls-tiers-card") as Updating | null;
  if (tiers === null) return [];
  await tiers.updateComplete;
  const tierRows = [...tiers.shadowRoot!.querySelectorAll("ls-tier-row")] as Updating[];
  for (const row of tierRows) {
    await row.updateComplete;
    const head = row.shadowRoot!.querySelector("button.devices") as HTMLButtonElement;
    if (head.getAttribute("aria-expanded") !== "true") head.click();
    await row.updateComplete;
  }
  const loadRows = tierRows.flatMap((row) => [...row.shadowRoot!.querySelectorAll("ls-load-row")] as Updating[]);
  for (const row of loadRows) await row.updateComplete;
  return loadRows as unknown as HTMLElement[];
};
const banners = (el: Card) =>
  [...root(el).querySelectorAll("ls-banner, ls-alert")].map((n) =>
    n.localName === "ls-alert"
      ? { text: n.getAttribute("text") ?? "", kind: n.getAttribute("tone") ?? "" }
      : (n as unknown as { text: string; kind: string })
  );
const click = (host: Element, label: RegExp) => {
  const button = [...host.shadowRoot!.querySelectorAll("button")].find((b) => label.test(b.textContent!.trim()));
  expect(button).toBeDefined();
  button!.click();
};
const tick = async (el: Card) => {
  for (let i = 0; i < 5; i++) await Promise.resolve();
  await el.updateComplete;
};

afterEach(() => {
  document.body.replaceChildren();
  vi.useRealTimers();
});

describe("household card", () => {
  it("renders the shedding card, the tiers card and the generator", async () => {
    const { hass } = build();
    site(hass, "s1", "Home");
    const el = await mk(hass);
    expect(root(el).querySelector("ls-shedding-card")).not.toBeNull();
    expect(root(el).querySelectorAll("ls-tiers-card")).toHaveLength(1);
    expect(await rows(el)).toHaveLength(1);
    expect(root(el).querySelector("ls-generator-controls")).not.toBeNull();
    expect(text(el)).toContain("Home");
  });

  it("uses the configured title", async () => {
    const { hass } = build();
    site(hass, "s1", "Home");
    expect(text(await mk(hass, { title: "My house" }))).toContain("My house");
  });

  it("selects the configured site", async () => {
    const { hass } = build();
    site(hass, "s1", "Alpha");
    site(hass, "s2", "Beta");
    const el = await mk(hass, { site: "s2" });
    expect(text(el)).toContain("Beta");
    expect(banners(el).filter((b) => b.text.includes("Several"))).toHaveLength(0);
  });

  it("hints which site is shown when several exist without a configured site", async () => {
    const { hass } = build();
    site(hass, "s2", "Beta");
    site(hass, "s1", "Alpha");
    const el = await mk(hass);
    const hint = banners(el).find((b) => b.text.includes("Several"));
    expect(hint).toBeDefined();
    expect(hint!.text).toContain("Alpha");
  });

  it("says not set up when there are no entities", async () => {
    const { hass } = build();
    const el = await mk(hass);
    expect(
      text(el) +
        banners(el)
          .map((b) => b.text)
          .join()
    ).toContain("Load Shedder is not set up");
    expect(await rows(el)).toHaveLength(0);
  });

  it("says the site was not found when the configured site is missing", async () => {
    const { hass } = build();
    site(hass, "s1", "Alpha");
    const el = await mk(hass, { site: "nope" });
    expect(
      text(el) +
        banners(el)
          .map((b) => b.text)
          .join()
    ).toContain("The selected site was not found");
    expect(await rows(el)).toHaveLength(0);
  });

  it("hides generators and pause on request", async () => {
    const { hass } = build();
    site(hass, "s1", "Home");
    const el = await mk(hass, { show_generators: false, show_pause: false });
    expect(root(el).querySelector("ls-generator-controls")).toBeNull();
    const shedding = root(el).querySelector("ls-shedding-card")!;
    expect(shedding.shadowRoot!.querySelector("ls-segmented")).toBeNull();
  });

  it("hides the tiers card when show_tiers is false", async () => {
    const { hass } = build();
    site(hass, "s1", "Home");
    expect(root(await mk(hass, { show_tiers: false })).querySelector("ls-tiers-card")).toBeNull();
    expect(root(await mk(hass, { show_tiers: true })).querySelector("ls-tiers-card")).not.toBeNull();
  });

  it("calls select.select_option for an override from a load row in an expanded tier row", async () => {
    const { hass, calls } = build();
    site(hass, "s1", "Home");
    const el = await mk(hass);
    const [row] = await rows(el);
    row!.dispatchEvent(
      new CustomEvent("ls-select-option", {
        detail: { entityId: "select.s1_boiler_override", option: "keep_off" },
        bubbles: true,
        composed: true,
      })
    );
    await tick(el);
    expect(calls).toEqual([
      ["select", "select_option", { option: "keep_off" }, { entity_id: "select.s1_boiler_override" }, false],
    ]);
  });

  it("calls switch.turn_on for a tier switch toggle", async () => {
    const { hass, calls } = build();
    site(hass, "s1", "Home");
    const el = await mk(hass);
    root(el)
      .querySelector("ls-tiers-card")!
      .dispatchEvent(
        new CustomEvent("ls-switch-toggle", {
          detail: { entityId: "switch.s1_t", on: true },
          bubbles: true,
          composed: true,
        })
      );
    await tick(el);
    expect(calls).toEqual([["switch", "turn_on", {}, { entity_id: "switch.s1_t" }, false]]);
  });

  it("calls select.select_option for pause", async () => {
    const { hass, calls } = build();
    site(hass, "s1", "Home");
    const el = await mk(hass);
    const seg = root(el).querySelector("ls-shedding-card")!.shadowRoot!.querySelector("ls-segmented")!;
    seg.dispatchEvent(new CustomEvent("ls-segmented-change", { detail: { value: "pause_60" } }));
    await tick(el);
    expect(calls).toEqual([
      ["select", "select_option", { option: "pause_60" }, { entity_id: "select.s1_pause" }, false],
    ]);
  });

  it.each(["start", "stop"])("calls load_shedder.generator_%s with the device target", async (kind) => {
    const { hass, calls } = build();
    site(hass, "s1", "Home");
    const el = await mk(hass);
    click(root(el).querySelector("ls-generator-controls")!, new RegExp(kind, "i"));
    await tick(el);
    expect(calls).toEqual([["load_shedder", `generator_${kind}`, {}, { device_id: "s1_gen" }, false]]);
  });

  it("shows a banner when a service call is rejected and clears it after a success", async () => {
    const fx = build("en", new Error("not allowed"));
    site(fx.hass, "s1", "Home");
    const el = await mk(fx.hass);
    click((await rows(el))[0]!, /Turn on now/);
    await tick(el);
    const err = banners(el).find((b) => b.text.includes("not allowed"));
    expect(err).toBeDefined();
    expect(err!.kind).toBe("error");
    expect(err!.text).toContain("The action failed");
    (fx.hass as unknown as { callService: () => Promise<void> }).callService = async () => undefined;
    click((await rows(el))[0]!, /Turn on now/);
    await tick(el);
    expect(banners(el).some((b) => b.text.includes("not allowed"))).toBe(false);
  });

  it("clears the error banner when the config is set again", async () => {
    const { hass } = build();
    (hass as unknown as { callService: () => Promise<void> }).callService = () => Promise.reject("boom");
    site(hass, "s1", "Home");
    const el = await mk(hass);
    click((await rows(el))[0]!, /Turn on now/);
    await tick(el);
    expect(banners(el).some((b) => b.text.includes("boom"))).toBe(true);
    el.setConfig({ type: "custom:load-shedder-household-card", title: "Again" });
    await tick(el);
    expect(banners(el).some((b) => b.text.includes("boom"))).toBe(false);
  });

  it("copes with a non-Error rejection", async () => {
    const { hass } = build();
    (hass as unknown as { callService: () => Promise<void> }).callService = () => Promise.reject("boom");
    site(hass, "s1", "Home");
    const el = await mk(hass);
    click((await rows(el))[0]!, /Turn on now/);
    await tick(el);
    expect(banners(el).some((b) => b.text.includes("boom"))).toBe(true);
  });

  it.each([
    [{ code: "service_validation_error", message: "Household may not start" }, "Household may not start"],
    ["plain text", "plain text"],
  ])("shows the message of a rejection %j", async (rejection, shown) => {
    const { hass } = build();
    (hass as unknown as { callService: () => Promise<void> }).callService = () => Promise.reject(rejection);
    site(hass, "s1", "Home");
    const el = await mk(hass);
    click((await rows(el))[0]!, /Turn on now/);
    await tick(el);
    const err = banners(el).find((b) => b.text.includes("The action failed"));
    expect(err!.text).toBe(`The action failed: ${shown}`);
  });

  it("shows the backend refusal text when turn on now is refused", async () => {
    const { hass } = build();
    (hass as unknown as { callService: () => Promise<void> }).callService = () =>
      Promise.reject({
        code: "service_validation_error",
        message: "The battery is at its floor, so this request is refused.",
      });
    site(hass, "s1", "Home");
    const el = await mk(hass);
    click((await rows(el))[0]!, /Turn on now/);
    await tick(el);
    const err = banners(el).find((b) => b.text.includes("The action failed"));
    expect(err!.text).toBe("The action failed: The battery is at its floor, so this request is refused.");
  });

  it("shows the translated generic text when the refusal has no message", async () => {
    const { hass } = build("fr");
    (hass as unknown as { callService: () => Promise<void> }).callService = () => Promise.reject({ code: "x" });
    site(hass, "s1", "Home");
    const el = await mk(hass);
    click((await rows(el))[0]!, /Allumer maintenant/);
    await tick(el);
    expect(banners(el).map((b) => b.text)).toContain("L'action a échoué");
  });

  it.each([{ code: 3 }, { message: 5 }, null, 42])(
    "shows only the generic text for the rejection %j",
    async (rejection) => {
      const { hass } = build();
      (hass as unknown as { callService: () => Promise<void> }).callService = () => Promise.reject(rejection);
      site(hass, "s1", "Home");
      const el = await mk(hass);
      click((await rows(el))[0]!, /Turn on now/);
      await tick(el);
      expect(banners(el).map((b) => b.text)).toContain("The action failed");
    }
  );

  it("follows a load or generator device id of the config to its site", async () => {
    const { hass } = build();
    site(hass, "s1", "Alpha");
    site(hass, "s2", "Beta");
    expect(text(await mk(hass, { site: "s2_boiler" }))).toContain("Beta");
    expect(text(await mk(hass, { site: "s2_gen" }))).toContain("Beta");
    const el = await mk(hass, { site: "random" });
    expect(banners(el).map((b) => b.text)).toContain("The selected site was not found");
    expect(await rows(el)).toHaveLength(0);
  });

  it("sets dir=rtl for Arabic and ltr otherwise", async () => {
    const ar = build("ar");
    site(ar.hass, "s1", "Home");
    expect((await mk(ar.hass)).getAttribute("dir")).toBe("rtl");
    const en = build("en");
    site(en.hass, "s1", "Home");
    expect((await mk(en.hass)).getAttribute("dir")).toBe("ltr");
  });

  it("passes the language to the rows", async () => {
    const { hass } = build("fr");
    site(hass, "s1", "Home");
    const el = await mk(hass);
    expect(((await rows(el))[0] as HTMLElement & { lang: string }).lang).toBe("fr");
  });

  it("uses ha-card when defined, else a styled div", async () => {
    const { hass } = build();
    site(hass, "s1", "Home");
    expect(root(await mk(hass)).querySelector("ha-card")).toBeNull();
    expect(root(await mk(hass)).querySelector(".ls-plain-card")).not.toBeNull();
    customElements.define("ha-card", class extends HTMLElement {});
    const el = await mk(hass);
    expect(root(el).querySelector("ha-card")).not.toBeNull();
    expect(root(el).querySelector(".ls-plain-card")).toBeNull();
  });

  it("has a container for the narrow one-column rule", () => {
    const ctor = customElements.get("load-shedder-household-card") as unknown as { styles: unknown };
    expect(JSON.stringify(ctor.styles)).toContain("container-type: inline-size");
  });

  describe("re-render only on relevant changes", () => {
    async function setup() {
      const { hass } = build();
      site(hass, "s1", "Home");
      const el = await mk(hass);
      const spy = vi.spyOn(el as unknown as { render(): unknown }, "render");
      const next = (patch: (h: HomeAssistant) => void): HomeAssistant => {
        const copy = { ...hass, states: { ...hass.states } } as HomeAssistant;
        patch(copy);
        return copy;
      };
      return { el, spy, hass, next };
    }
    it("ignores a change of an unrelated entity", async () => {
      const { el, spy, next } = await setup();
      el.hass = next((h) => {
        h.states["light.other"] = { entity_id: "light.other", state: "on", attributes: {} };
      });
      await el.updateComplete;
      expect(spy).not.toHaveBeenCalled();
    });
    it("re-renders when a relevant state object changes", async () => {
      const { el, spy, next } = await setup();
      el.hass = next((h) => {
        h.states["sensor.s1_boiler_status"] = {
          entity_id: "sensor.s1_boiler_status",
          state: "on",
          attributes: { tier: "Comfort", tier_level: 1 },
        };
      });
      await el.updateComplete;
      expect(spy).toHaveBeenCalledTimes(1);
      expect((await rows(el))[0]!.shadowRoot!.querySelector("ls-status-pill")!.getAttribute("label")).toBe("On");
    });
    it("re-renders when the language changes", async () => {
      const { el, spy, next } = await setup();
      el.hass = next((h) => {
        h.language = "fr";
      });
      await el.updateComplete;
      expect(spy).toHaveBeenCalledTimes(1);
    });
    it("re-renders when the entity or device registry changes", async () => {
      const { el, spy, next } = await setup();
      el.hass = next((h) => {
        h.entities = { ...h.entities };
      });
      await el.updateComplete;
      expect(spy).toHaveBeenCalledTimes(1);
      el.hass = next((h) => {
        h.devices = { ...h.devices };
      });
      await el.updateComplete;
      expect(spy).toHaveBeenCalledTimes(2);
    });
    it("uses the newest hass for service calls even when it skips the render", async () => {
      const { el, next } = await setup();
      const calls: unknown[] = [];
      const newer = next(() => undefined);
      (newer as unknown as { callService: (...a: unknown[]) => Promise<void> }).callService = async (...a) => {
        calls.push(a);
      };
      el.hass = newer;
      click((await rows(el))[0]!, /Turn on now/);
      await tick(el);
      expect(calls).toHaveLength(1);
    });
  });

  describe("the 30 s clock", () => {
    it("ticks while connected and leaves no timer after disconnect", async () => {
      vi.useFakeTimers({ now: new Date("2026-12-19T12:00:00Z") });
      const { hass } = build();
      site(hass, "s1", "Home");
      const el = await mk(hass);
      expect(vi.getTimerCount()).toBe(1);
      const first = ((await rows(el))[0] as HTMLElement & { now: Date }).now.getTime();
      await vi.advanceTimersByTimeAsync(30_000);
      await el.updateComplete;
      expect(((await rows(el))[0] as HTMLElement & { now: Date }).now.getTime()).toBeGreaterThanOrEqual(first + 30_000);
      el.remove();
      expect(vi.getTimerCount()).toBe(0);
    });
    it("does not stack timers when connected twice without a disconnect", async () => {
      vi.useFakeTimers();
      const { hass } = build();
      site(hass, "s1", "Home");
      const el = await mk(hass);
      expect(vi.getTimerCount()).toBe(1);
      const again = (el as unknown as { connectedCallback(): void }).connectedCallback.bind(el);
      again();
      again();
      expect(vi.getTimerCount()).toBe(1);
      el.remove();
      expect(vi.getTimerCount()).toBe(0);
    });
    it("starts one timer again after a disconnect and reconnect", async () => {
      vi.useFakeTimers();
      const { hass } = build();
      site(hass, "s1", "Home");
      const el = await mk(hass);
      el.remove();
      document.body.append(el);
      expect(vi.getTimerCount()).toBe(1);
    });
  });

  describe("static API", () => {
    const ctor = () => customElements.get("load-shedder-household-card") as unknown as CardCtor;
    it("has a stub config", () => {
      expect(ctor().getStubConfig()).toEqual({ type: "custom:load-shedder-household-card" });
    });
    it("has the grid options", async () => {
      const { hass } = build();
      expect((await mk(hass)).getGridOptions()).toEqual({ columns: 12, min_columns: 6, rows: "auto" });
    });
    it("sizes by rows", async () => {
      const { hass } = build();
      site(hass, "s1", "Home");
      const el = await mk(hass);
      expect(el.getCardSize()).toBe(5);
      el.setConfig({ type: "x", show_generators: false, show_pause: false });
      expect(el.getCardSize()).toBe(3);
      el.setConfig({ type: "x", show_generators: false, show_pause: false, show_tiers: false });
      expect(el.getCardSize()).toBe(2);
      const empty = await mk(build().hass);
      expect(empty.getCardSize()).toBe(2);
    });
    it("has the config form", () => {
      const form = ctor().getConfigForm();
      expect(form.schema.map((s) => s.name)).toEqual(["site", "title", "show_generators", "show_pause", "show_tiers"]);
      expect(form.schema[0]!.selector).toEqual({ device: { filter: { integration: "load_shedder" } } });
      expect(form.schema[1]!.selector).toEqual({ text: {} });
      expect(form.schema[2]!.selector).toEqual({ boolean: {} });
      expect(form.schema[4]!.selector).toEqual({ boolean: {} });
      expect(form.computeLabel!({ name: "show_pause" })).toBe("Show pause control");
      expect(form.computeLabel!({ name: "show_tiers" })).toBe("Show tiers");
    });
    it("rejects a config that is not an object", () => {
      const el = document.createElement("load-shedder-household-card") as Card;
      expect(() => el.setConfig(undefined as unknown as Record<string, unknown>)).toThrow();
    });
  });
});

describe("main-card registration", () => {
  type W = { customCards?: Array<Record<string, unknown>> };
  it("registers once on window.customCards and creates the list when missing", async () => {
    const w = window as unknown as W;
    delete w.customCards;
    vi.resetModules();
    await import("../main-card");
    vi.resetModules();
    await import("../main-card");
    expect(w.customCards).toHaveLength(1);
    expect(w.customCards![0]).toMatchObject({
      type: "load-shedder-household-card",
      preview: false,
    });
    expect(typeof w.customCards![0]!["name"]).toBe("string");
    expect(typeof w.customCards![0]!["description"]).toBe("string");
    expect(typeof w.customCards![0]!["documentationURL"]).toBe("string");
  });
});
