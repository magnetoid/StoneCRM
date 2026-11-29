// Checks that every dimension in a spec drafted from a brief can be traced:
// either the brief states it (given, with a quote), or it is assumed from the
// same field of a reference job, or computed from other traced numbers.

import type { Assumed, Spec } from "./layout.ts";
import type { Issue } from "./validator.ts";

/** Resolves a JSON pointer such as /parts/3/size/d. Returns undefined when it does not resolve. */
export function getPointer(doc: unknown, pointer: string): unknown {
  if (pointer === "") return doc;
  let node: unknown = doc;
  for (const raw of pointer.split("/").slice(1)) {
    const key = raw.replace(/~1/g, "/").replace(/~0/g, "~");
    if (node === null || typeof node !== "object") return undefined;
    node = (node as Record<string, unknown>)[key];
  }
  return node;
}

/** Every number under /parts that is a length: sizes, placement offsets and numeric options. */
export function dimensionPaths(spec: Spec): string[] {
  const paths: string[] = [];
  spec.parts.forEach((p, i) => {
    const base = `/parts/${i}`;
    for (const dim of ["w", "d", "h"]) paths.push(`${base}/size/${dim}`);
    if (p.place.x.offset !== undefined) paths.push(`${base}/place/x/offset`);
    if (p.place.y.offset !== undefined) paths.push(`${base}/place/y/offset`);
    if (p.place.z_offset !== undefined) paths.push(`${base}/place/z_offset`);
    for (const [key, value] of Object.entries(p.options ?? {})) {
      if (typeof value === "number") paths.push(`${base}/options/${key}`);
    }
  });
  return paths;
}

const EPS = 1e-6;
const PART_PATH = /^\/parts\/(\d+)(\/.+)$/;

/** Numbers written in a piece of text, in millimetres. Reads "1,065", "1065mm", "106.5 cm" and "1.065 m". */
export function numbersInMm(text: string): number[] {
  const cleaned = text.replace(/(\d),(?=\d{3}\b)/g, "$1");
  const out: number[] = [];
  for (const m of cleaned.matchAll(/(\d+(?:\.\d+)?)\s*(mm|cm|m)?(?![a-z])/gi)) {
    const n = Number(m[1]);
    const unit = (m[2] ?? "mm").toLowerCase();
    out.push(unit === "m" ? n * 1000 : unit === "cm" ? n * 10 : n);
  }
  return out;
}

const normalise = (s: string) => s.replace(/[×✕]/g, "x").replace(/\s+/g, " ").trim().toLowerCase();

export type ProvenanceOptions = {
  brief: string;
  /** Reference jobs by id, e.g. { karaolis, lezes }. */
  references: Record<string, Spec>;
};

export function checkProvenance(spec: Spec, opts: ProvenanceOptions): Issue[] {
  const issues: Issue[] = [];
  const given = spec.given ?? [];
  const assumed = spec.assumed ?? [];
  const brief = normalise(opts.brief);
  const traced = new Set<string>();

  given.forEach((g, i) => {
    const where = `/given/${i}`;
    const value = getPointer(spec, g.path);
    if (typeof value !== "number") {
      issues.push({ code: "provenance", path: where, message: `given ${g.path} does not point at a number in the spec.` });
      return;
    }
    if (!brief.includes(normalise(g.quote))) {
      issues.push({ code: "provenance", path: where, message: `The quote for ${g.path} ("${g.quote}") is not in the brief.` });
      return;
    }
    if (!numbersInMm(g.quote).some((n) => Math.abs(n - value) <= EPS)) {
      issues.push({
        code: "provenance",
        path: where,
        message: `${g.path} is ${value} mm, but its quote ("${g.quote}") does not contain that number.`,
      });
      return;
    }
    traced.add(g.path);
  });

  const computed: { entry: Assumed; index: number; from: string[] }[] = [];
  assumed.forEach((a, i) => {
    const where = `/assumed/${i}`;
    const value = getPointer(spec, a.path);
    if (typeof value !== "number") {
      issues.push({ code: "provenance", path: where, message: `assumed ${a.path} does not point at a number in the spec.` });
      return;
    }
    if (Math.abs(value - a.value) > EPS) {
      issues.push({
        code: "provenance",
        path: where,
        message: `assumed ${a.path} records ${a.value} mm, but the spec has ${value} mm.`,
      });
      return;
    }
    if ("job" in a.source) {
      const problem = checkReferenceSource(spec, a, opts.references);
      if (problem) {
        issues.push({ code: "provenance", path: where, message: problem });
        return;
      }
      traced.add(a.path);
    } else {
      computed.push({ entry: a, index: i, from: a.source.computed_from });
    }
  });

  // A computed number is traced once every number it was computed from is traced.
  let progress = true;
  const pending = [...computed];
  while (progress && pending.length) {
    progress = false;
    for (let k = pending.length - 1; k >= 0; k--) {
      if (pending[k].from.every((p) => traced.has(p))) {
        traced.add(pending[k].entry.path);
        pending.splice(k, 1);
        progress = true;
      }
    }
  }
  for (const c of pending) {
    const missing = c.from.filter((p) => !traced.has(p));
    issues.push({
      code: "provenance",
      path: `/assumed/${c.index}`,
      message: `${c.entry.path} is computed from ${missing.join(", ")}, which ${missing.length === 1 ? "is" : "are"} not traced to the brief or a reference job.`,
    });
  }

  for (const path of dimensionPaths(spec)) {
    if (!traced.has(path)) {
      const value = getPointer(spec, path);
      issues.push({
        code: "untraced_dimension",
        path,
        message: `${path} (${value} mm) is neither given by the brief nor listed as assumed.`,
      });
    }
  }
  return issues;
}

function checkReferenceSource(spec: Spec, a: Assumed, references: Record<string, Spec>): string | undefined {
  if (!("job" in a.source)) return undefined;
  const ref = references[a.source.job];
  if (!ref) {
    return `${a.path} is assumed from reference job "${a.source.job}", which does not exist. Known: ${Object.keys(references).join(", ")}.`;
  }
  const refValue = getPointer(ref, a.source.path);
  if (typeof refValue !== "number" || Math.abs(refValue - a.value) > EPS) {
    return `${a.path} is assumed as ${a.value} mm from ${a.source.job} ${a.source.path}, but that reference value is ${refValue === undefined ? "missing" : `${refValue}`}.`;
  }
  const target = PART_PATH.exec(a.path);
  const source = PART_PATH.exec(a.source.path);
  if (target && source) {
    const targetKind = spec.parts[Number(target[1])]?.kind;
    const sourceKind = ref.parts[Number(source[1])]?.kind;
    if (targetKind !== sourceKind || target[2] !== source[2]) {
      return `${a.path} (${targetKind}${target[2]}) is assumed from ${a.source.job} ${a.source.path} (${sourceKind}${source[2]}), which is a different field.`;
    }
  } else if (Boolean(target) !== Boolean(source)) {
    return `${a.path} is assumed from ${a.source.job} ${a.source.path}, which is a different field.`;
  }
  return undefined;
}
