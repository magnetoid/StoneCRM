// The client's Phase 1 line: nine stages from a lead to an installation
// (docs/superpowers/specs/2026-12-04-phase1-line-design.md). A job's or lead's stage is worked out
// from what it already tracks, never stored, so it can't disagree with the tracks.

import type { Container, CrmData, Job } from "./dashboard.ts";
import type { Enquiry } from "./sample.ts";

export type JobLineStage = "design" | "manufacturer" | "container" | "customs" | "warehouse" | "installs";
export type LineStage = "leads" | "appointments" | "proposals" | JobLineStage;

/** The nine stages in order, each with the page that shows it. */
export const LINE: readonly { id: LineStage; label: string; href: string }[] = [
  { id: "leads", label: "Leads", href: "/leads" },
  { id: "appointments", label: "Appointments", href: "/leads#appointments" },
  { id: "proposals", label: "Proposals", href: "/proposals" },
  { id: "design", label: "In design", href: "/designs" },
  { id: "manufacturer", label: "With manufacturer", href: "/manufacturing" },
  { id: "container", label: "In a container", href: "/containers" },
  { id: "customs", label: "With customs", href: "/containers" },
  { id: "warehouse", label: "In warehouse", href: "/containers" },
  { id: "installs", label: "Installs", href: "/installations" },
];

/** Drawings and lettering approved and the site measured: ready to go to the factories. */
export function designDone(job: Job): boolean {
  return job.drawings.status === "approved" && job.lettering.status === "approved" && job.measurement.status === "done";
}

/** Where an open job is on the line; completed and cancelled jobs are off it. First match wins. */
export function jobLineStage(job: Job, containers: Container[]): JobLineStage | null {
  if (job.stage === "completed" || job.stage === "cancelled") return null;
  if (job.installation.status !== "not_scheduled") return "installs";
  const box = job.container === undefined ? undefined : containers.find((c) => c.number === job.container);
  if (box?.status === "arrived") return "warehouse";
  if (box?.status === "customs") return "customs";
  if (box) return "container";
  if (job.order.status === "ordered" || designDone(job)) return "manufacturer";
  return "design";
}

/** Where a lead is: each family once, at the furthest point it has reached. */
export function leadLineStage(lead: Enquiry): "leads" | "appointments" | "proposals" {
  if (lead.standing === "appointment") return "appointments";
  if (lead.standing === "proposal") return "proposals";
  return "leads";
}

export type LineCount = { stage: LineStage; label: string; href: string; count: number };

/** How many leads and open jobs are at each of the nine stages, in order. */
export function lineCounts(data: CrmData, leads: Enquiry[]): LineCount[] {
  const at = new Map<LineStage, number>();
  const add = (stage: LineStage | null) => stage && at.set(stage, (at.get(stage) ?? 0) + 1);
  for (const lead of leads) add(leadLineStage(lead));
  for (const job of data.jobs) add(jobLineStage(job, data.containers));
  return LINE.map(({ id, label, href }) => ({ stage: id, label, href, count: at.get(id) ?? 0 }));
}
