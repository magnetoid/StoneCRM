// What the preview form may change in a spec. A person edits the envelope and
// each part's size; nothing here works out or corrects a dimension.

import type { Size, Spec } from "../../spec/layout.ts";

export const DIMS = ["w", "d", "h"] as const;
export type Dim = (typeof DIMS)[number];

const FORM_PATH = /^\/envelope\/([wdh])$|^\/parts\/(\d+)\/size\/([wdh])$/;

/** JSON pointers of every number the form shows: the envelope, then each part's size. */
export function formPaths(spec: Spec): string[] {
  return [
    ...DIMS.map((d) => `/envelope/${d}`),
    ...spec.parts.flatMap((_, i) => DIMS.map((d) => `/parts/${i}/size/${d}`)),
  ];
}

/**
 * Returns a copy of the spec with one number changed. The spec's given or
 * assumed record for that number no longer says where it came from, so it is
 * dropped.
 */
export function setNumber(spec: Spec, path: string, value: number): Spec {
  const m = FORM_PATH.exec(path);
  if (!m) throw new Error(`The form cannot change ${path}.`);
  const next = structuredClone(spec);
  let size: Size;
  if (m[1]) {
    size = next.envelope;
  } else {
    const part = next.parts[Number(m[2])];
    if (!part) throw new Error(`There is no part at ${path}.`);
    size = part.size;
  }
  size[(m[1] ?? m[3]) as Dim] = value;
  if (next.given) next.given = next.given.filter((g) => g.path !== path);
  if (next.assumed) next.assumed = next.assumed.filter((a) => a.path !== path);
  return next;
}

/** Returns a copy of the spec checked against another cemetery section, or general rules only. */
export function setSection(spec: Spec, cemetery: string | null, section: string | null): Spec {
  const next = structuredClone(spec);
  next.job.cemetery = cemetery;
  next.job.section = section;
  return next;
}

const isSize = (v: unknown): boolean =>
  !!v && typeof v === "object" && DIMS.every((d) => typeof (v as Record<string, unknown>)[d] === "number");

/**
 * Whether a loaded file has the shape the form and the view need: an envelope
 * and parts with sizes and placements. The validator judges everything else.
 */
export function looksLikeSpec(v: unknown): v is Spec {
  if (!v || typeof v !== "object") return false;
  const s = v as Record<string, unknown>;
  if (!isSize(s.envelope) || !Array.isArray(s.parts) || !s.job || typeof s.job !== "object") return false;
  return s.parts.every((p) => {
    if (!p || typeof p !== "object") return false;
    const part = p as Record<string, unknown>;
    const place = part.place as Record<string, unknown> | undefined;
    return typeof part.id === "string" && isSize(part.size) && !!place && typeof place.on === "string" && !!place.x && !!place.y;
  });
}
