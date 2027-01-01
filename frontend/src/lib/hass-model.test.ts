import { describe, expect, it } from "vitest";
import type { HassEntity, HomeAssistant } from "../types/hass";
import type { FeedSite, FeedTier } from "../panel/ws";
import { discoverSites, refusingLoadNames, tierLoads, type LoadView, type TierView } from "./hass-model";

interface Fixture {
  hass: HomeAssistant;
  device(id: string, name: string, via?: string | null, extra?: object): void;
  entity(
    id: string,
    deviceId: string | undefined,
    key: string,
    state: string,
    attributes?: Record<string, unknown>,
    platform?: string
  ): void;
}

function fixture(): Fixture {
  const hass = {
    states: {} as Record<string, HassEntity>,
    entities: {} as HomeAssistant["entities"],
    devices: {} as HomeAssistant["devices"],
    language: "en",
    callService: async () => undefined,
    callWS: async () => undefined,
    connection: { subscribeMessage: async () => () => undefined },
  } as unknown as HomeAssistant;
  return {
    hass,
    device(id, name, via = null, extra = {}) {
      hass.devices[id] = { id, name, via_device_id: via, ...extra };
    },
    entity(id, deviceId, key, state, attributes = {}, platform = "load_shedder") {
      hass.entities[id] = {
        entity_id: id,
        device_id: deviceId,
        platform,
        translation_key: key,
      };
      hass.states[id] = { entity_id: id, state, attributes };
    },
  };
}

function house(f: Fixture): void {
  f.device("site1", "Home");
  f.entity("sensor.home_supply", "site1", "supply_source", "Mains", { monitor_only: false });
  f.entity("sensor.home_runtime", "site1", "battery_runtime", "5.5");
  f.entity("select.home_pause", "site1", "pause", "automatic", {
    options: ["automatic", "pause_60", "pause_120"],
  });
  f.device("boiler", "Boiler", "site1");
  f.entity("sensor.boiler_status", "boiler", "status", "shed", {
    reason_text: "battery is low",
    eta: "2026-12-19T12:12:00+00:00",
    override_until: null,
    tier: "Comfort",
    tier_level: 2,
  });
  f.entity("select.boiler_override", "boiler", "override", "automatic", {
    options: ["automatic", "keep_on_60", "keep_off"],
  });
  f.device("ac", "AC", "site1");
  f.entity("sensor.ac_status", "ac", "status", "on", { tier: "Luxury", tier_level: 1 });
  f.device("gen", "Generator", "site1");
  f.entity("sensor.gen_state", "gen", "generator_state", "idle", {
    household_may_start: true,
  });
}

describe("discoverSites", () => {
  it("returns nothing when no Load Shedder entity exists", () => {
    const f = fixture();
    f.device("d", "Other");
    f.entity("sensor.x", "d", "supply_source", "on", {}, "other");
    expect(discoverSites(f.hass)).toEqual([]);
  });

  it("builds a site with sorted loads, generator and controls", () => {
    const f = fixture();
    house(f);
    const [site, ...rest] = discoverSites(f.hass);
    expect(rest).toEqual([]);
    expect(site).toMatchObject({
      deviceId: "site1",
      name: "Home",
      supplyEntityId: "sensor.home_supply",
      supplyText: "Mains",
      monitorOnly: false,
      batteryRuntimeH: 5.5,
      pause: {
        entityId: "select.home_pause",
        options: ["automatic", "pause_60", "pause_120"],
        current: "automatic",
        available: true,
      },
    });
    expect(site?.loads.map((l) => l.deviceId)).toEqual(["ac", "boiler"]);
    expect(site?.loads[1]).toMatchObject({
      name: "Boiler",
      statusEntityId: "sensor.boiler_status",
      state: "shed",
      available: true,
      reasonText: "battery is low",
      etaIso: "2026-12-19T12:12:00+00:00",
      tierName: "Comfort",
      tierLevel: 2,
      override: {
        entityId: "select.boiler_override",
        options: ["automatic", "keep_on_60", "keep_off"],
        current: "automatic",
      },
    });
    expect(site?.loads[1]?.overrideUntilIso).toBeUndefined();
    expect(site?.loads[0]?.override).toBeUndefined();
    expect(site?.generators).toEqual([
      {
        deviceId: "gen",
        name: "Generator",
        stateEntityId: "sensor.gen_state",
        state: "idle",
        mayStart: true,
      },
    ]);
  });

  it("marks an unavailable status entity as unavailable", () => {
    const f = fixture();
    house(f);
    f.hass.states["sensor.boiler_status"] = {
      entity_id: "sensor.boiler_status",
      state: "unavailable",
      attributes: {},
    };
    const boiler = discoverSites(f.hass)[0]?.loads.find((l) => l.deviceId === "boiler");
    expect(boiler).toMatchObject({ state: "unavailable", available: false, reasonText: "" });
  });

  it("treats a missing state object as unavailable and unknown states as undetermined", () => {
    const f = fixture();
    house(f);
    delete f.hass.states["sensor.boiler_status"];
    f.hass.states["sensor.ac_status"] = {
      entity_id: "sensor.ac_status",
      state: "weird",
      attributes: {},
    };
    const loads = discoverSites(f.hass)[0]?.loads ?? [];
    expect(loads.find((l) => l.deviceId === "boiler")).toMatchObject({
      state: "unavailable",
      available: false,
    });
    expect(loads.find((l) => l.deviceId === "ac")).toMatchObject({
      state: "undetermined",
      available: true,
    });
  });

  it("treats a missing or null tier level as 0 and sorts by level then name", () => {
    const f = fixture();
    house(f);
    f.device("zeta", "Zeta", "site1");
    f.entity("sensor.zeta_status", "zeta", "status", "on", { tier: null, tier_level: null });
    f.device("alpha", "Alpha", "site1");
    f.entity("sensor.alpha_status", "alpha", "status", "on", {});
    f.device("beta", "Beta", "site1");
    f.entity("sensor.beta_status", "beta", "status", "on", { tier_level: "abc" });
    const loads = discoverSites(f.hass)[0]?.loads ?? [];
    expect(loads.map((l) => [l.name, l.tierLevel])).toEqual([
      ["Alpha", 0],
      ["Beta", 0],
      ["Zeta", 0],
      ["AC", 1],
      ["Boiler", 2],
    ]);
    expect(loads[0]?.tierName).toBe("");
  });

  it("sorts a load whose status is unavailable after the others", () => {
    const f = fixture();
    house(f);
    f.device("aaa", "Aaa", "site1");
    f.entity("sensor.aaa_status", "aaa", "status", "unavailable", {});
    f.device("zzz", "Zzz", "site1");
    f.entity("sensor.zzz_status", "zzz", "status", "unavailable", {});
    const loads = discoverSites(f.hass)[0]?.loads ?? [];
    expect(loads.map((l) => l.name)).toEqual(["AC", "Boiler", "Aaa", "Zzz"]);
    expect(loads.slice(2).every((l) => !l.available)).toBe(true);
  });

  it("ignores a load whose device was removed", () => {
    const f = fixture();
    house(f);
    delete f.hass.devices["boiler"];
    expect(discoverSites(f.hass)[0]?.loads.map((l) => l.deviceId)).toEqual(["ac"]);
  });

  it("ignores a site whose device was removed", () => {
    const f = fixture();
    house(f);
    delete f.hass.devices["site1"];
    expect(discoverSites(f.hass)).toEqual([]);
  });

  it("uses the user-chosen device name", () => {
    const f = fixture();
    house(f);
    f.hass.devices["ac"] = { id: "ac", name: "AC", name_by_user: "Bedroom AC", via_device_id: "site1" };
    expect(discoverSites(f.hass)[0]?.loads[0]?.name).toBe("Bedroom AC");
  });

  it("returns one view per site and keeps loads with their own site", () => {
    const f = fixture();
    house(f);
    f.device("site2", "Cabin");
    f.entity("sensor.cabin_supply", "site2", "supply_source", "Battery", { monitor_only: true });
    f.device("heater", "Heater", "site2");
    f.entity("sensor.heater_status", "heater", "status", "on", { tier_level: 1 });
    const sites = discoverSites(f.hass);
    expect(sites.map((s) => s.name)).toEqual(["Cabin", "Home"]);
    expect(sites[0]?.monitorOnly).toBe(true);
    expect(sites[0]?.loads.map((l) => l.deviceId)).toEqual(["heater"]);
    expect(sites[1]?.loads.map((l) => l.deviceId)).toEqual(["ac", "boiler"]);
  });

  it("ignores a load that is not attached to any site", () => {
    const f = fixture();
    house(f);
    f.device("orphan", "Orphan", null);
    f.entity("sensor.orphan_status", "orphan", "status", "on");
    expect(discoverSites(f.hass)[0]?.loads.map((l) => l.deviceId)).not.toContain("orphan");
  });

  it("reads odd values without throwing", () => {
    const f = fixture();
    house(f);
    f.hass.states["sensor.home_runtime"] = {
      entity_id: "sensor.home_runtime",
      state: "unavailable",
      attributes: {},
    };
    f.hass.states["sensor.home_supply"] = {
      entity_id: "sensor.home_supply",
      state: "unavailable",
      attributes: { monitor_only: "yes" },
    };
    f.hass.states["select.home_pause"] = {
      entity_id: "select.home_pause",
      state: "unavailable",
      attributes: { options: "nope" },
    };
    f.hass.states["sensor.boiler_status"] = {
      entity_id: "sensor.boiler_status",
      state: "shed",
      attributes: { eta: "not a date", override_until: 5, reason_text: 7, tier: 3 },
    };
    f.hass.states["sensor.gen_state"] = {
      entity_id: "sensor.gen_state",
      state: "unavailable",
      attributes: { household_may_start: "true" },
    };
    const site = discoverSites(f.hass)[0];
    expect(site).toMatchObject({ supplyText: "", monitorOnly: false });
    expect(site?.batteryRuntimeH).toBeUndefined();
    expect(site?.pause).toMatchObject({ options: [], current: "", available: false });
    const boiler = site?.loads.find((l) => l.deviceId === "boiler");
    expect(boiler).toMatchObject({ reasonText: "", tierName: "" });
    expect(boiler?.etaIso).toBeUndefined();
    expect(boiler?.overrideUntilIso).toBeUndefined();
    expect(site?.generators[0]).toMatchObject({ state: "unavailable", mayStart: false });
  });

  it("reports an override end time", () => {
    const f = fixture();
    house(f);
    f.hass.states["sensor.ac_status"] = {
      entity_id: "sensor.ac_status",
      state: "override",
      attributes: { override_until: "2026-12-19T13:00:00+00:00", tier_level: 1 },
    };
    expect(discoverSites(f.hass)[0]?.loads[0]?.overrideUntilIso).toBe("2026-12-19T13:00:00+00:00");
  });

  it("omits optional entities that do not exist", () => {
    const f = fixture();
    f.device("site1", "Home");
    f.entity("sensor.home_supply", "site1", "supply_source", "Mains");
    const site = discoverSites(f.hass)[0];
    expect(site?.pause).toBeUndefined();
    expect(site?.batteryRuntimeH).toBeUndefined();
    expect(site?.loads).toEqual([]);
    expect(site?.generators).toEqual([]);
  });
});

describe("device identifiers", () => {
  it("exposes the load_shedder id of the site and of a load", () => {
    const f = fixture();
    house(f);
    f.hass.devices["site1"]!.identifiers = [["load_shedder", "entry-1"]];
    f.hass.devices["boiler"]!.identifiers = [
      ["other", "x"],
      ["load_shedder", "sub-1"],
    ];
    const site = discoverSites(f.hass)[0]!;
    expect(site.entryId).toBe("entry-1");
    expect(site.loads.find((l) => l.deviceId === "boiler")!.subentryId).toBe("sub-1");
  });

  it.each([
    ["junk"],
    [null],
    [42],
    [[]],
    [["load_shedder"]],
    [[[1, 2]]],
    [[["load_shedder", 5]]],
    [[[["load_shedder", "a"]]]],
  ])("ignores malformed identifiers %j without throwing", (identifiers) => {
    const f = fixture();
    house(f);
    f.hass.devices["site1"]!.identifiers = identifiers;
    f.hass.devices["boiler"]!.identifiers = identifiers;
    const site = discoverSites(f.hass)[0]!;
    expect(site.entryId).toBeUndefined();
    expect(site.loads.every((l) => l.subentryId === undefined)).toBe(true);
  });

  describe("turn_on_requested", () => {
    const read = (value: unknown, present = true): boolean => {
      const f = fixture();
      f.device("site1", "Home");
      f.entity("sensor.home_supply", "site1", "supply_source", "Mains");
      f.device("boiler", "Boiler", "site1");
      f.entity("sensor.boiler_status", "boiler", "status", "shed", present ? { turn_on_requested: value } : {});
      return discoverSites(f.hass)[0]!.loads[0]!.turnOnRequested;
    };
    it("is true only for the boolean true", () => expect(read(true)).toBe(true));
    it.each([[false], [null], ["true"], [1], ["yes"], [{}]])("is false for %j", (value) =>
      expect(read(value)).toBe(false)
    );
    it("is false when the attribute is missing", () => expect(read(undefined, false)).toBe(false));
    it("is false for an unavailable status", () => {
      const f = fixture();
      f.device("site1", "Home");
      f.entity("sensor.home_supply", "site1", "supply_source", "Mains");
      f.device("boiler", "Boiler", "site1");
      f.entity("sensor.boiler_status", "boiler", "status", "unavailable", { turn_on_requested: true });
      expect(discoverSites(f.hass)[0]!.loads[0]!.turnOnRequested).toBe(false);
    });
  });
});

describe("discoverSites tiers", () => {
  function tiers(f: Fixture): void {
    f.device("site1", "Home");
    f.entity("sensor.home_supply", "site1", "supply_source", "Mains");
    f.device("t2", "Comfort", "site1", { identifiers: [["load_shedder", "sub_t2"]] });
    f.entity("switch.comfort", "t2", "tier_shedding", "off", { tier_state: "switched_off", tier_level: 2 });
    f.device("t1", "Essential", "site1", { identifiers: [["load_shedder", "sub_t1"]] });
    f.entity("switch.essential", "t1", "tier_shedding", "on", { tier_state: "on", tier_level: 1 });
  }
  it("returns tier switches sorted by level", () => {
    const f = fixture();
    tiers(f);
    const site = discoverSites(f.hass)[0];
    expect(site?.loads).toEqual([]);
    expect(site?.tiers).toEqual([
      {
        deviceId: "t1",
        subentryId: "sub_t1",
        name: "Essential",
        level: 1,
        switchEntityId: "switch.essential",
        enabled: true,
        available: true,
        state: "on",
      },
      {
        deviceId: "t2",
        subentryId: "sub_t2",
        name: "Comfort",
        level: 2,
        switchEntityId: "switch.comfort",
        enabled: false,
        available: true,
        state: "switched_off",
      },
    ]);
  });
  it("reads who turned a tier off and since when, absent without the attributes", () => {
    const f = fixture();
    tiers(f);
    f.hass.states["switch.comfort"] = {
      entity_id: "switch.comfort",
      state: "off",
      attributes: { tier_state: "overload_only", tier_level: 2, disabled_by: "Omar", disabled_since: "2026-12-19T12:40:00+00:00" },
    };
    const found = discoverSites(f.hass)[0]?.tiers ?? [];
    expect(found.find((x) => x.level === 2)).toMatchObject({ disabledBy: "Omar", disabledSince: "2026-12-19T12:40:00+00:00" });
    const other = found.find((x) => x.level === 1)!;
    expect(other).not.toHaveProperty("disabledBy");
    expect(other).not.toHaveProperty("disabledSince");
  });
  it("maps an unknown tier_state to unknown and flags an unavailable switch", () => {
    const f = fixture();
    tiers(f);
    f.hass.states["switch.essential"] = {
      entity_id: "switch.essential",
      state: "on",
      attributes: { tier_state: "weird", tier_level: 1 },
    };
    f.hass.states["switch.comfort"] = {
      entity_id: "switch.comfort",
      state: "unavailable",
      attributes: {},
    };
    const [first, second] = discoverSites(f.hass)[0]?.tiers ?? [];
    expect(first).toMatchObject({ state: "unknown", enabled: true, available: true });
    expect(second).toMatchObject({ state: "unknown", enabled: false, available: false, level: 0 });
  });
  it("synthesises a tier without a switch for loads whose tier switch entity is missing", () => {
    const f = fixture();
    tiers(f);
    f.device("pump", "Pump", "site1");
    f.entity("sensor.pump_status", "pump", "status", "on", { tier: "Extras", tier_level: 3 });
    f.device("fan", "Fan", "site1");
    f.entity("sensor.fan_status", "fan", "status", "on", { tier: "Comfort", tier_level: 2 });
    f.device("gone", "Gone", "site1");
    f.entity("sensor.gone_status", "gone", "status", "unavailable");
    const site = discoverSites(f.hass)[0]!;
    expect(site.tiers.map((t) => [t.level, t.name, t.switchEntityId])).toEqual([
      [1, "Essential", "switch.essential"],
      [2, "Comfort", "switch.comfort"],
      [3, "Extras", ""],
    ]);
    expect(site.tiers[2]).toMatchObject({ enabled: false, available: false, state: "unknown" });
    expect(site.tiers[2]!.subentryId).toBeUndefined();
  });
  it("has no tiers when the site has none", () => {
    const f = fixture();
    f.device("site1", "Home");
    f.entity("sensor.home_supply", "site1", "supply_source", "Mains");
    expect(discoverSites(f.hass)[0]?.tiers).toEqual([]);
  });
});

describe("tierLoads", () => {
  const mkLoad = (subentryId: string, tierLevel: number, tierName: string): LoadView =>
    ({ deviceId: subentryId, subentryId, name: subentryId, tierLevel, tierName }) as LoadView;
  const tier = { level: 1, name: "Comfort" } as TierView;
  const loads = [mkLoad("a", 1, "Comfort"), mkLoad("b", 2, "Extras"), mkLoad("c", 1, "Comfort"), mkLoad("d", 1, "Other")];
  it("follows the feed tier's load ids, in feed order", () => {
    const feedTier = { load_ids: ["c", "a", "zzz"] } as FeedTier;
    expect(tierLoads(loads, tier, feedTier).map((l) => l.subentryId)).toEqual(["c", "a"]);
  });
  it("matches the level without a feed, whatever the tier device is called", () => {
    expect(tierLoads(loads, tier, undefined).map((l) => l.subentryId)).toEqual(["a", "c", "d"]);
    const renamed = { level: 1, name: "My own name" } as TierView;
    expect(tierLoads(loads, renamed, undefined).map((l) => l.subentryId)).toEqual(["a", "c", "d"]);
  });
});

describe("refusingLoadNames", () => {
  const mkLoad = (subentryId: string, name: string): LoadView => ({ deviceId: subentryId, subentryId, name }) as LoadView;
  const loads = [mkLoad("a", "Heater entity"), mkLoad("b", "Pump"), mkLoad("c", "Fan")];
  const feed = {
    loads: [
      { id: "a", name: "Feed heater", override_allowed: false },
      { id: "b", name: "Pump", override_allowed: true },
      { id: "c", name: "Fan", override_allowed: false },
      { id: "x", name: "Gone", override_allowed: false },
    ],
  } as unknown as FeedSite;
  it("names the refusing loads of the tier by their device names, in feed order", () => {
    expect(refusingLoadNames(loads, feed, { load_ids: ["c", "a", "b", "x"] } as FeedTier)).toEqual(["Fan", "Heater entity"]);
  });
  it("is empty without a feed or a feed tier", () => {
    expect(refusingLoadNames(loads, undefined, { load_ids: ["a"] } as FeedTier)).toEqual([]);
    expect(refusingLoadNames(loads, feed, undefined)).toEqual([]);
  });
});
