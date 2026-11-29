// Turns a spec's relative placements into absolute boxes in millimetres.
// The SketchUp builder and the web preview must place parts the same way.

export type Size = { w: number; d: number; h: number };

export type Place = {
  on: string;
  x: { from: "center" | "left" | "right"; offset?: number };
  y: { from: "center" | "back" | "front"; offset?: number };
  z_offset?: number;
};

export type Part = {
  id: string;
  kind: string;
  size: Size;
  material: string;
  place: Place;
  options?: Record<string, unknown>;
};

export type Spec = {
  schema_version: string;
  units: "mm";
  job: {
    name: string;
    materials: string[];
    cemetery: string | null;
    section: string | null;
    graves: "single" | "double";
    drawings?: string[];
  };
  type: "full_monument" | "headstone_on_base";
  envelope: Size;
  parts: Part[];
  to_confirm?: { path?: string; note: string }[];
  given?: Given[];
  assumed?: Assumed[];
};

/** A number the brief states; quote is the brief's own words. */
export type Given = { path: string; quote: string };

/** A number the brief does not give: from a reference job's same field, or computed from other numbers. */
export type Assumed = {
  path: string;
  value: number;
  source: { job: string; path: string } | { computed_from: string[]; note: string };
};

/** Axis-aligned box: x side to side, y back to front, z up. */
export type Box = { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number };

export const GROUND = "ground";

export type LayoutProblem = { index: number; id: string; on: string };

export type Layout = {
  boxes: Map<string, Box>;
  /** Parts whose place.on is not "ground" or an earlier part. Parts above them are left unplaced but not listed. */
  problems: LayoutProblem[];
};

function along(from: string, lo: number, hi: number, size: number, offset: number): number {
  if (from === "center") return (lo + hi) / 2 - size / 2 + offset;
  if (from === "left" || from === "back") return lo + offset;
  return hi - offset - size; // right or front
}

export function placeBox(part: Part, support: Box): Box {
  const { w, d, h } = part.size;
  const x0 = along(part.place.x.from, support.x0, support.x1, w, part.place.x.offset ?? 0);
  const y0 = along(part.place.y.from, support.y0, support.y1, d, part.place.y.offset ?? 0);
  const z0 = support.z1 + (part.place.z_offset ?? 0);
  return { x0, x1: x0 + w, y0, y1: y0 + d, z0, z1: z0 + h };
}

export function groundBox(spec: Spec): Box {
  return { x0: 0, x1: spec.envelope.w, y0: 0, y1: spec.envelope.d, z0: 0, z1: 0 };
}

/** Places parts in spec order. A part may only stand on the ground or on an earlier part. */
export function computeLayout(spec: Spec): Layout {
  const boxes = new Map<string, Box>();
  const problems: LayoutProblem[] = [];
  const ground = groundBox(spec);
  const earlier = new Set<string>();
  spec.parts.forEach((part, index) => {
    const support = part.place.on === GROUND ? ground : boxes.get(part.place.on);
    if (support) {
      boxes.set(part.id, placeBox(part, support));
    } else if (!earlier.has(part.place.on)) {
      problems.push({ index, id: part.id, on: part.place.on });
    }
    earlier.add(part.id);
  });
  return { boxes, problems };
}

export function extent(boxes: Iterable<Box>): Box {
  const all = [...boxes];
  return {
    x0: Math.min(...all.map((b) => b.x0)),
    x1: Math.max(...all.map((b) => b.x1)),
    y0: Math.min(...all.map((b) => b.y0)),
    y1: Math.max(...all.map((b) => b.y1)),
    z0: Math.min(...all.map((b) => b.z0)),
    z1: Math.max(...all.map((b) => b.z1)),
  };
}
