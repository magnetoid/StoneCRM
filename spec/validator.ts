// Validates a monument spec: JSON Schema first, then the geometry checks
// the schema cannot express. Each issue is one plain sentence.

import _Ajv2020 from "ajv/dist/2020.js";
import type { ErrorObject } from "ajv";
import schema from "./monument.schema.json" with { type: "json" };
import { computeLayout, extent, GROUND, type Box, type Part, type Spec } from "./layout.ts";
import { checkRules, findSection, type Located } from "./rules.ts";

export type Issue = {
  code: string;
  /** JSON pointer to the value the issue is about ("" for the whole spec). */
  path: string;
  message: string;
  measured?: number;
  allowed?: number;
  /** For cemetery rules: "general/<rule>" or "<cemetery>/<section>/<rule>". */
  rule?: string;
};

export type ValidateOptions = {
  /** Cemetery and section ids from rules/cemetery-rules.json. Default to the spec's job.cemetery and job.section. */
  cemetery?: string | null;
  section?: string | null;
};

export type Result = {
  ok: boolean;
  issues: Issue[];
  spec?: Spec;
  /** The section whose rules were applied, e.g. "Woronora Memorial Park, Olive Grove". */
  checkedAgainst?: string;
};

// Specs are exact millimetre figures; this only absorbs floating point noise.
const EPS = 1e-6;

const Ajv2020 = _Ajv2020 as unknown as typeof _Ajv2020.default;
const ajv = new Ajv2020({ allErrors: true, strict: true, strictTypes: false, verbose: true });
const checkSchema = ajv.compile(schema);

const fmt = (n: number) => String(Math.round(n * 100) / 100);
const differs = (a: number, b: number) => Math.abs(a - b) > EPS;

function schemaIssue(e: ErrorObject): Issue {
  const where = e.instancePath || "The spec";
  let message = `${where} ${e.message}`;
  if (e.keyword === "enum") {
    const allowed = (e.params as { allowedValues: unknown[] }).allowedValues;
    message += `: ${allowed.map((v) => JSON.stringify(v)).join(", ")}`;
  } else if (e.keyword === "additionalProperties") {
    message += `: "${(e.params as { additionalProperty: string }).additionalProperty}"`;
  } else if (e.keyword === "const") {
    message += `: ${JSON.stringify((e.params as { allowedValue: unknown }).allowedValue)}`;
  } else if (e.keyword === "contains") {
    const kind = (e.schema as { properties?: { kind?: { const?: string } } }).properties?.kind?.const;
    message = `${where} needs a part of kind "${kind}" for this monument type`;
  }
  return { code: "schema", path: e.instancePath, message: `${message}.` };
}

export function validateSpec(input: unknown, opts: ValidateOptions = {}): Result {
  if (!checkSchema(input)) {
    const issues = (checkSchema.errors ?? [])
      .filter((e) => e.keyword !== "if")
      .map(schemaIssue);
    return { ok: false, issues };
  }
  const spec = input as unknown as Spec;
  const issues: Issue[] = [];

  // Ids are unique and "ground" is reserved.
  const seen = new Set<string>();
  spec.parts.forEach((p, i) => {
    if (p.id === GROUND) {
      issues.push({ code: "reserved_id", path: `/parts/${i}/id`, message: `Part ${i} uses the reserved id "ground".` });
    } else if (seen.has(p.id)) {
      issues.push({ code: "duplicate_id", path: `/parts/${i}/id`, message: `Part id "${p.id}" is used more than once.` });
    }
    seen.add(p.id);
  });
  if (issues.length) return { ok: false, issues, spec };

  const layout = computeLayout(spec);
  for (const pr of layout.problems) {
    issues.push({
      code: "unknown_support",
      path: `/parts/${pr.index}/place/on`,
      message: `Part "${pr.id}" stands on "${pr.on}", which is neither "ground" nor an earlier part.`,
    });
  }
  if (issues.length) return { ok: false, issues, spec };

  issues.push(...checkEnvelope(spec, layout.boxes));
  issues.push(...checkParts(spec, layout.boxes));

  const where = resolveSection(spec, opts, issues);
  issues.push(...checkRules(spec, layout.boxes, where));
  const checkedAgainst = where && `${where.cemetery.name}, ${where.section.name}`;
  return { ok: issues.length === 0, issues, spec, checkedAgainst };
}

/** Works out which section's rules apply. Pushes an issue when the cemetery or section is missing or unknown. */
function resolveSection(spec: Spec, opts: ValidateOptions, issues: Issue[]): Located | undefined {
  const cemetery = opts.cemetery ?? spec.job.cemetery;
  const section = opts.section ?? spec.job.section;
  if (!cemetery && !section) return undefined;
  if (!cemetery || !section) {
    issues.push({
      code: "section_incomplete",
      path: cemetery ? "/job/section" : "/job/cemetery",
      message: `A cemetery and a section are both needed to check section rules; only the ${cemetery ? `cemetery "${cemetery}"` : `section "${section}"`} was given.`,
    });
    return undefined;
  }
  const found = findSection(cemetery, section);
  if ("error" in found) {
    issues.push({ code: "unknown_section", path: "/job", message: found.error });
    return undefined;
  }
  return found;
}

function checkEnvelope(spec: Spec, boxes: Map<string, Box>): Issue[] {
  const issues: Issue[] = [];
  const env = spec.envelope;
  const ext = extent(boxes.values());

  if (differs(ext.z1, env.h)) {
    const diff = ext.z1 - env.h;
    issues.push({
      code: "envelope_height",
      path: "/envelope/h",
      message: `The stacked parts reach ${fmt(ext.z1)} mm but envelope.h is ${fmt(env.h)} mm (${fmt(Math.abs(diff))} mm ${diff > 0 ? "over" : "short"}).`,
      measured: ext.z1,
      allowed: env.h,
    });
  }
  if (differs(ext.z0, 0)) {
    issues.push({
      code: "below_ground",
      path: "/parts",
      message: `The lowest part starts at ${fmt(ext.z0)} mm instead of on the ground at 0 mm.`,
      measured: ext.z0,
      allowed: 0,
    });
  }
  const axes = [
    { key: "w", lo: ext.x0, hi: ext.x1, label: "Side to side" },
    { key: "d", lo: ext.y0, hi: ext.y1, label: "Back to front" },
  ] as const;
  for (const a of axes) {
    const size = env[a.key];
    if (differs(a.lo, 0) || differs(a.hi, size)) {
      issues.push({
        code: `envelope_${a.key === "w" ? "width" : "depth"}`,
        path: `/envelope/${a.key}`,
        message: `${a.label} the parts run from ${fmt(a.lo)} to ${fmt(a.hi)} mm, but envelope.${a.key} is ${fmt(size)} mm.`,
        measured: a.hi - a.lo,
        allowed: size,
      });
    }
  }
  return issues;
}

function checkParts(spec: Spec, boxes: Map<string, Box>): Issue[] {
  const issues: Issue[] = [];
  const headstones = spec.parts.filter((p) => p.kind === "headstone");

  spec.parts.forEach((p: Part, i) => {
    const box = boxes.get(p.id)!;
    const opts = p.options ?? {};

    if (p.kind === "headstone" && typeof opts.wave_rise === "number" && opts.wave_rise >= p.size.h) {
      issues.push({
        code: "wave_rise",
        path: `/parts/${i}/options/wave_rise`,
        message: `Headstone "${p.id}" has a wave rise of ${fmt(opts.wave_rise)} mm, which is not less than its height of ${fmt(p.size.h)} mm.`,
        measured: opts.wave_rise,
        allowed: p.size.h,
      });
    }

    if (p.kind === "ledger" && typeof opts.side_margin === "number" && p.place.on !== GROUND) {
      const support = spec.parts.find((s) => s.id === p.place.on)!;
      const needed = p.size.w + 2 * opts.side_margin;
      if (differs(needed, support.size.w)) {
        issues.push({
          code: "ledger_margin",
          path: `/parts/${i}/options/side_margin`,
          message: `Ledger "${p.id}" is ${fmt(p.size.w)} mm wide with a ${fmt(opts.side_margin)} mm margin each side, which needs a ${fmt(needed)} mm wide support, but "${support.id}" is ${fmt(support.size.w)} mm wide.`,
          measured: needed,
          allowed: support.size.w,
        });
      }
    }

    if (p.kind === "cross" && typeof opts.rise_above_headstone === "number") {
      if (headstones.length !== 1) {
        issues.push({
          code: "cross_rise",
          path: `/parts/${i}/options/rise_above_headstone`,
          message: `Cross "${p.id}" gives a rise above the headstone, but the spec has ${headstones.length} headstones.`,
        });
      } else {
        const rise = box.z1 - boxes.get(headstones[0].id)!.z1;
        if (differs(rise, opts.rise_above_headstone)) {
          issues.push({
            code: "cross_rise",
            path: `/parts/${i}/options/rise_above_headstone`,
            message: `Cross "${p.id}" rises ${fmt(rise)} mm above the headstone, but rise_above_headstone says ${fmt(opts.rise_above_headstone)} mm.`,
            measured: rise,
            allowed: opts.rise_above_headstone,
          });
        }
      }
    }
  });
  return issues;
}
