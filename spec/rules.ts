// Checks a placed spec against the cemetery rules in rules/cemetery-rules.json.
// Each broken rule is one plain sentence with the measured and the allowed value.

import rulesData from "../rules/cemetery-rules.json" with { type: "json" };
import { extent, type Box, type Size, type Spec } from "./layout.ts";

type Dim = "w" | "d" | "h";

export type Rule =
  | { id: string; check: "min_size"; kinds: string[]; dimension: Dim; min: number; label: string }
  | { id: string; check: "exact_size"; kinds: string[]; graves: "single" | "double"; size: Size; label: string }
  | { id: string; check: "max_height"; from: "ground" | "beam"; max: number }
  | { id: string; check: "plot"; w: number; d: number };

export type Section = {
  id: string;
  name: string;
  aliases?: string[];
  style: "beam_lawn" | "full_monumental";
  page: number;
  covers?: string[];
  rules: Rule[];
};

export type Cemetery = { id: string; name: string; source: string; sections: Section[] };

export type RulesFile = {
  rules_version: string;
  units: "mm";
  note?: string;
  general: { source: string; rules: Rule[] };
  cemeteries: Cemetery[];
};

export type RuleIssue = {
  code: string;
  rule: string;
  path: string;
  message: string;
  measured?: number;
  allowed?: number;
};

export const cemeteryRules = rulesData as RulesFile;

const EPS = 1e-6;
const fmt = (n: number) => String(Math.round(n * 100) / 100);
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const DIM_WORDS: Record<Dim, string> = { w: "side to side", d: "back to front", h: "high" };

export type Located = { cemetery: Cemetery; section: Section };

/** Finds a section by id or alias. Returns a sentence explaining the problem when it cannot. */
export function findSection(
  cemeteryId: string,
  sectionId: string,
  rules: RulesFile = cemeteryRules,
): Located | { error: string } {
  const cemetery = rules.cemeteries.find((c) => c.id === cemeteryId);
  if (!cemetery) {
    const known = rules.cemeteries.map((c) => c.id).join(", ");
    return { error: `There are no rules for cemetery "${cemeteryId}". Known cemeteries: ${known}.` };
  }
  const section = cemetery.sections.find((s) => s.id === sectionId || s.aliases?.includes(sectionId));
  if (!section) {
    const known = cemetery.sections.map((s) => [s.id, ...(s.aliases ?? [])].join(", ")).join("; ");
    return { error: `There are no rules for section "${sectionId}" at ${cemetery.name}. Known sections: ${known}.` };
  }
  return { cemetery, section };
}

/**
 * Applies the general rules, plus the section's rules when a section is given.
 * boxes is the placed layout of a spec that already passed the geometry checks.
 */
export function checkRules(spec: Spec, boxes: Map<string, Box>, where?: Located): RuleIssue[] {
  const issues: RuleIssue[] = [];
  for (const rule of cemeteryRules.general.rules) {
    issues.push(...applyRule(rule, spec, boxes, { ruleKey: `general/${rule.id}`, whoRequires: "all cemeteries require" }));
  }
  if (where) {
    const name = `${where.cemetery.name}, ${where.section.name}`;
    for (const rule of where.section.rules) {
      issues.push(
        ...applyRule(rule, spec, boxes, {
          ruleKey: `${where.cemetery.id}/${where.section.id}/${rule.id}`,
          whoRequires: `${name} requires`,
          name,
        }),
      );
    }
  }
  return issues;
}

type Ctx = { ruleKey: string; whoRequires: string; name?: string };

function applyRule(rule: Rule, spec: Spec, boxes: Map<string, Box>, ctx: Ctx): RuleIssue[] {
  const issues: RuleIssue[] = [];
  const base = { code: "cemetery_rule", rule: ctx.ruleKey };

  switch (rule.check) {
    case "min_size": {
      spec.parts.forEach((p, i) => {
        if (!rule.kinds.includes(p.kind)) return;
        const measured = p.size[rule.dimension];
        if (measured < rule.min - EPS) {
          issues.push({
            ...base,
            path: `/parts/${i}/size/${rule.dimension}`,
            message: `${cap(rule.label)} of "${p.id}" is ${fmt(measured)} mm; ${ctx.whoRequires} at least ${fmt(rule.min)} mm (${fmt(rule.min - measured)} mm short).`,
            measured,
            allowed: rule.min,
          });
        }
      });
      break;
    }

    case "exact_size": {
      if (spec.job.graves !== rule.graves) break;
      const { w, d, h } = rule.size;
      const matches = spec.parts.map((p, i) => ({ p, i })).filter(({ p }) => rule.kinds.includes(p.kind));
      if (matches.length === 0) {
        issues.push({
          ...base,
          path: "/parts",
          message: `${cap(ctx.whoRequires)} a ${rule.label} of ${fmt(w)} x ${fmt(d)} x ${fmt(h)} mm for a ${rule.graves} grave, but the spec has no part of kind ${rule.kinds.join(" or ")}.`,
        });
        break;
      }
      for (const { p, i } of matches) {
        for (const dim of ["w", "d", "h"] as const) {
          const measured = p.size[dim];
          const allowed = rule.size[dim];
          if (Math.abs(measured - allowed) <= EPS) continue;
          const diff = measured - allowed;
          issues.push({
            ...base,
            path: `/parts/${i}/size/${dim}`,
            message: `${cap(rule.label)} "${p.id}" is ${fmt(measured)} mm ${DIM_WORDS[dim]}; ${ctx.whoRequires} ${fmt(allowed)} mm for a ${rule.graves} grave (${fmt(Math.abs(diff))} mm ${diff > 0 ? "over" : "short"}).`,
            measured,
            allowed,
          });
        }
      }
      break;
    }

    case "max_height": {
      // Measured to the apex, cross included, as both rule books require.
      const measured = extent(boxes.values()).z1;
      if (measured > rule.max + EPS) {
        issues.push({
          ...base,
          path: "/envelope/h",
          message: `Height from the ${rule.from} to the apex is ${fmt(measured)} mm; ${ctx.name} allows at most ${fmt(rule.max)} mm (${fmt(measured - rule.max)} mm over).`,
          measured,
          allowed: rule.max,
        });
      }
      break;
    }

    case "plot": {
      const ext = extent(boxes.values());
      const spans = [
        { dim: "w" as const, measured: ext.x1 - ext.x0, allowed: rule.w },
        { dim: "d" as const, measured: ext.y1 - ext.y0, allowed: rule.d },
      ];
      for (const s of spans) {
        if (s.measured <= s.allowed + EPS) continue;
        issues.push({
          ...base,
          path: `/envelope/${s.dim}`,
          message: `The monument is ${fmt(s.measured)} mm ${DIM_WORDS[s.dim]}; the ${ctx.name} plot is ${fmt(s.allowed)} mm (${fmt(s.measured - s.allowed)} mm over).`,
          measured: s.measured,
          allowed: s.allowed,
        });
      }
      break;
    }
  }
  return issues;
}
