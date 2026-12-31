/**
 * What `infer_source` answers reaches `config/save` unchanged: each answer below is what the server returned for a
 * real request (generated from the Python test site builders), staged with `addSource` and diffed with the real
 * field refs.
 */

import { describe, expect, it } from "vitest";
import type { InferSourceAnswer, Item, ItemChange } from "../ws";
import { ctx, siteConfig } from "./config.test-util";
import { fieldRefs } from "./fields/index";
import { addSource } from "./operations";
import { buildChanges, startDraft, type Draft } from "./working-copy";

type Staged = Pick<InferSourceAnswer, "data" | "items">;

const ANSWERS: Record<string, Staged> = {
  generator: {
    data: {
      kind: "generator",
      name: "Genset",
      flow: {
        entity_id: "sensor.generator_power",
        role: "flow",
        threshold: 50,
        sign: 1,
        max_age_s: 120,
      },
      evidence: [
        {
          entity_id: "select.gen_state",
          role: "status",
          state_map: {
            Running: "running",
            Weird: "off",
          },
        },
      ],
      cap: {
        max_current_a: 25.0,
        target_pct: 90,
        profile: "strict",
        inverter_enforced: false,
      },
      generator: {
        output_entity: "switch.gen_start",
        output_mode: "hold",
        household_may_start: true,
      },
    },
    items: [],
  },
  grid: {
    data: {
      kind: "grid",
      name: "Grid 2",
      flow: {
        entity_id: "sensor.grid_power",
        role: "flow",
        threshold: 50,
        sign: -1,
        max_age_s: 120,
      },
      evidence: [
        {
          entity_id: "binary_sensor.mains",
          role: "line_live",
          max_age_s: 120,
          on_states: ["on"],
        },
      ],
      cap: {
        max_current_a: 40.0,
        target_pct: 90,
        profile: "strict",
        inverter_enforced: false,
      },
    },
    items: [],
  },
  battery: {
    data: {
      kind: "battery",
      name: "Battery",
      battery: {
        power_sign: 1,
        soc_entity: "sensor.soc",
        power_entity: "sensor.batt_power",
        capacity_kwh: 10.0,
      },
    },
    items: [],
  },
  solar: {
    data: {
      kind: "solar",
      name: "Solar",
      solar_entities: ["sensor.pv1", "sensor.pv2"],
    },
    items: [],
  },
  shared: {
    data: {
      kind: "generator",
      name: "Generator",
      flow: {
        entity_id: "sensor.ac_in_w",
        role: "flow",
        sign: 1,
        max_age_s: 120,
      },
      voltage: {
        voltage_entity: "sensor.ac_in_v",
        nominal_v: 230.0,
        min_v: 195.5,
        pf_estimate: 0.85,
      },
      generator: {
        household_may_start: false,
      },
    },
    items: [
      {
        op: "add",
        type: "input_group",
        id: "G1",
        data: {
          name: "Grid / Generator",
          members: ["grid1", "S1"],
          mode: "manual",
          input_present: {
            entity_id: "sensor.ac_in_v",
            role: "line_live",
            max_age_s: 120,
            threshold: 115.0,
          },
        },
      },
      {
        op: "update",
        id: "grid1",
        set: {
          flow: {
            entity_id: "sensor.ac_in_w",
            role: "flow",
            sign: 1,
            max_age_s: 120,
          },
        },
        unset: ["evidence"],
      },
    ],
  },
};

const GRID1: Item = {
  name: "Grid",
  kind: "grid",
  flow: {
    entity_id: "sensor.ac_in_w",
    role: "flow",
    threshold: 50,
    sign: 1,
    max_age_s: 120,
  },
  evidence: [
    {
      entity_id: "sensor.ac_in_v",
      role: "line_live",
      threshold: 115,
      max_age_s: 120,
    },
  ],
  voltage: {
    voltage_entity: "sensor.ac_in_v",
    nominal_v: 230,
    min_v: 195.5,
    pf_estimate: 0.9,
  },
};

const answerOf = (staged: Staged): InferSourceAnswer => ({
  ...structuredClone(staged),
  roles: [],
  unmatched_states: [],
  notes: [],
  warnings: [],
  asks: [],
  shared_candidate: null,
  position: null,
});

const changes = (draft: Draft) =>
  buildChanges(
    draft,
    (type, item) => fieldRefs(type, item, ctx()),
    (entityId) => entityId
  ).items;

describe("an infer_source answer staged and diffed", () => {
  it.each(["generator", "grid", "battery", "solar"])("sends a new %s source exactly as answered", (kind) => {
    const config = siteConfig();
    delete config.sources["battery"];
    const staged = ANSWERS[kind] as Staged;
    const items = changes(addSource(startDraft(config), "S1", answerOf(staged)));
    expect(items).toEqual([{ op: "add", type: "source", id: "S1", data: staged.data }]);
  });

  it("sends a shared source, its new group and the other source's change exactly as answered", () => {
    const config = siteConfig({ sources: { grid1: GRID1 }, input_groups: {}, tiers: {}, loads: {} });
    const staged = ANSWERS["shared"] as Staged;
    const items = changes(addSource(startDraft(config), "S1", answerOf(staged)));
    const expected: ItemChange[] = [{ op: "add", type: "source", id: "S1", data: staged.data }, ...staged.items];
    expect(items).toEqual(expected);
  });
});
