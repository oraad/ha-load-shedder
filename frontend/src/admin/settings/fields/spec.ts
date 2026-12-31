/** What the field lists read from `defaults.json`: each number exists once in TypeScript. */

import type { EntityFilter } from "../../controls/entity-search";
import type { FieldDescriptor } from "./types";

export interface JsonField {
  min?: number;
  max?: number;
  step?: number | string;
  unit?: string;
  default?: unknown;
  domains?: string[];
  device_class?: string | string[];
}

/** The limits, step, unit and default of one JSON field, ready to spread into a descriptor. */
export function numberSpec(spec: JsonField): Pick<FieldDescriptor, "min" | "max" | "step" | "unit" | "default"> {
  const out: Pick<FieldDescriptor, "min" | "max" | "step" | "unit" | "default"> = {};
  if (spec.min !== undefined) out.min = spec.min;
  if (spec.max !== undefined) out.max = spec.max;
  if (spec.step !== undefined) out.step = spec.step as number | "any";
  if (spec.unit !== undefined) out.unit = spec.unit;
  if (spec.default !== undefined) out.default = spec.default;
  return out;
}

/** The entity filter of one JSON field. */
export function filterOf(spec: JsonField): EntityFilter {
  const filter: EntityFilter = {};
  if (spec.domains !== undefined) filter.domains = spec.domains;
  if (spec.device_class !== undefined) filter.device_class = spec.device_class;
  return filter;
}

/** Label keys of a static choice list: `admin.field.choice.<name>.<value>`. */
export function choicesOf(name: string, values: string[]): { value: string; label: string }[] {
  return values.map((value) => ({ value, label: `admin.field.choice.${name}.${value}` }));
}
