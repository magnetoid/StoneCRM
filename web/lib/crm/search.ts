// The menu's jump-to box: pages, jobs, families and containers by a few typed letters, and only
// what the role may open (docs/superpowers/specs/2026-12-06-find-and-fit-design.md). No money.

import { can } from "../auth/roles.ts";
import { menuFor } from "../menu.ts";
import type { CrmData, Role } from "./dashboard.ts";
import { clientSlug } from "./job-page.ts";
import { matches } from "./match.ts";

export { cleanQuery, fold, matches } from "./match.ts";

export type Found = { kind: "page" | "job" | "family" | "container"; label: string; detail?: string; href: string };

const MOST = 8;
const CONTAINER_STATUS: Record<string, string> = { loading: "loading", shipped: "at sea", customs: "with customs", arrived: "arrived" };

export function jumpTo(data: CrmData, role: Role, query: string): Found[] {
  const q = query.trim();
  const pages: Found[] = menuFor(role)
    .filter((m) => matches(q, [m.label, m.group]))
    .map((m) => ({ kind: "page", label: m.label, detail: m.group, href: m.href }));
  if (q.length < 2) return pages;

  const jobs: Found[] = can(role, "jobs")
    ? data.jobs
        .filter((j) => matches(q, [j.family, j.contact, j.order.code, j.cemetery, j.section, `grave ${j.grave}`]))
        .sort((a, b) => b.contractDate.localeCompare(a.contractDate))
        .slice(0, MOST)
        .map((j) => ({
          kind: "job",
          label: j.family,
          detail: [j.order.code, `${j.cemetery}, ${j.section}, grave ${j.grave}`].filter(Boolean).join(" · "),
          href: `/jobs/${j.id}`,
        }))
    : [];

  const families: Found[] = [];
  if (can(role, "clients")) {
    const seen = new Set<string>();
    for (const j of data.jobs) {
      if (seen.has(j.family) || !matches(q, [j.family, j.contact, j.phone])) continue;
      seen.add(j.family);
      families.push({ kind: "family", label: j.family, detail: `${j.contact} · ${j.phone}`, href: `/clients/${clientSlug(j.family)}` });
    }
    families.sort((a, b) => a.label.localeCompare(b.label));
  }

  const containers: Found[] = can(role, "containers")
    ? data.containers
        .filter((c) => matches(q, [`container ${c.number}`, `no. ${c.number}`]))
        .sort((a, b) => b.number - a.number)
        .slice(0, MOST)
        .map((c) => ({
          kind: "container",
          label: `Container ${c.number}`,
          detail: CONTAINER_STATUS[c.status] ?? c.status,
          href: `/containers?container=${c.number}#container`,
        }))
    : [];

  // Pages first: "cont" should open Containers before a family called Conti.
  return [...pages.slice(0, MOST), ...jobs, ...families.slice(0, MOST), ...containers];
}
