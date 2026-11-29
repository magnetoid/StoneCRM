// Checks a spec drafted from a brief against NN.expect.json: the brief's own
// values must come through, and the parts it asks for (or rules out) must be
// there (or not). Returns one line per mismatch.

import type { Spec } from "../../spec/layout.ts";
import { getPointer } from "../../spec/provenance.ts";

export type Expectation = {
  image?: string;
  cemetery?: string;
  section?: string;
  type: Spec["type"];
  include: string[];
  exclude: string[];
  materials_include?: string[];
  values: ({ kind: string; field: string; value: unknown } | { path: string; value: unknown })[];
};

function matches(actual: unknown, wanted: unknown): boolean {
  if (wanted !== null && typeof wanted === "object") {
    if (actual === null || typeof actual !== "object") return false;
    return Object.entries(wanted).every(([k, v]) => matches((actual as Record<string, unknown>)[k], v));
  }
  return actual === wanted;
}

export function checkExpectations(spec: Spec, expect: Expectation): string[] {
  const out: string[] = [];
  if (spec.type !== expect.type) out.push(`type is ${spec.type}, expected ${expect.type}.`);
  const kinds = new Set(spec.parts.map((p) => p.kind));
  for (const k of expect.include) if (!kinds.has(k)) out.push(`No ${k} part.`);
  for (const k of expect.exclude) if (kinds.has(k)) out.push(`Has a ${k} part, which the brief rules out.`);
  for (const m of expect.materials_include ?? []) {
    const all = [...spec.job.materials, ...spec.parts.map((p) => p.material)];
    if (!all.some((s) => s.toLowerCase().includes(m.toLowerCase()))) out.push(`No material mentions ${m}.`);
  }
  for (const v of expect.values) {
    if ("path" in v) {
      const actual = getPointer(spec, v.path);
      if (!matches(actual, v.value)) out.push(`${v.path} is ${JSON.stringify(actual)}, expected ${JSON.stringify(v.value)}.`);
      continue;
    }
    const parts = spec.parts.filter((p) => p.kind === v.kind);
    if (!parts.length) continue; // already reported by include, or not asked for
    if (!parts.some((p) => matches(getPointer(p, v.field), v.value))) {
      const seen = parts.map((p) => JSON.stringify(getPointer(p, v.field))).join(", ");
      out.push(`${v.kind}${v.field} is ${seen}, expected ${JSON.stringify(v.value)}.`);
    }
  }
  return out;
}
