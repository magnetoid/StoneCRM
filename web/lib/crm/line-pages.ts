// What the Leads, Proposals and Manufacturing pages show: the client's Phase 1 stages that had no page
// (docs/superpowers/specs/2026-12-04-phase1-line-design.md). Sample data only, like the other pages.

import { daysBetween, money, type CrmData, type Job, type Making } from "./dashboard.ts";
import type { Figure } from "./pages.ts";
import type { Enquiry } from "./records.ts";

const inDays = (n: number) => (n === 1 ? "1 day" : `${n} days`);
const byFamily = (a: { family: string }, b: { family: string }) => a.family.localeCompare(b.family);

/** Every lead, newest first, and the appointments booked over the next 14 days, by day. */
export function leadsPage(leads: Enquiry[], today: string) {
  const rows = leads
    .map((lead) => ({ lead, days: daysBetween(lead.since, today) }))
    .sort((a, b) => a.days - b.days || byFamily(a.lead, b.lead));
  const byDay = new Map<string, Enquiry[]>();
  for (const lead of leads) {
    const date = lead.appointment?.date;
    if (!date) continue;
    const ahead = daysBetween(today, date);
    if (ahead < 0 || ahead > 13) continue;
    byDay.set(date, [...(byDay.get(date) ?? []), lead]);
  }
  const appointments = [...byDay]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([date, items]) => ({
      date,
      /** Days from today. */
      ahead: daysBetween(today, date),
      items: items.sort((a, b) => a.appointment!.time.localeCompare(b.appointment!.time) || byFamily(a, b)),
    }));
  return { leads: rows, appointments };
}

export function leadFigures(page: ReturnType<typeof leadsPage>): Figure[] {
  const waiting = page.leads.filter((r) => r.lead.standing === "new").map((r) => r.days);
  return [
    { label: "Came in this week", value: String(page.leads.filter((r) => r.days <= 6).length) },
    {
      label: "Appointments, next 7 days",
      value: String(page.appointments.filter((d) => d.ahead <= 6).reduce((s, d) => s + d.items.length, 0)),
    },
    { label: "From marketing visits", value: String(page.leads.filter((r) => r.lead.source === "Marketing visit").length) },
    { label: "Longest waiting for a call", value: waiting.length ? inDays(Math.max(...waiting)) : "None" },
  ];
}

/** Proposals sent and waiting, longest first, and the jobs signed in the last 30 days, newest first. */
export function proposalsPage(data: CrmData, leads: Enquiry[], today: string) {
  const pending = leads
    .filter((lead) => lead.standing === "proposal" && lead.proposal)
    .map((lead) => ({ lead, days: daysBetween(lead.proposal!.sent, today) }))
    .sort((a, b) => b.days - a.days || byFamily(a.lead, b.lead));
  const accepted = data.jobs
    .filter((job) => job.stage !== "cancelled")
    .map((job) => ({ job, days: daysBetween(job.contractDate, today) }))
    .filter((a) => a.days >= 0 && a.days <= 30)
    .sort((a, b) => a.days - b.days || byFamily(a.job, b.job));
  return { pending, accepted };
}

export function proposalFigures(page: ReturnType<typeof proposalsPage>): Figure[] {
  return [
    { label: "Pending", value: String(page.pending.length) },
    { label: "Pending value", value: money(page.pending.reduce((s, p) => s + (p.lead.proposal?.amountCents ?? 0), 0)) },
    {
      label: "Accepted, last 30 days",
      value: String(page.accepted.length),
      detail: money(page.accepted.reduce((s, a) => s + a.job.priceCents, 0)),
    },
    { label: "Waiting longest", value: page.pending.length ? inDays(page.pending[0].days) : "None" },
  ];
}

type At<S extends Making["status"]> = { job: Job; making: Extract<Making, { status: S }> };

/**
 * The active jobs with the factories: out to tender (longest out first), accepted (starting soonest
 * first) and being made (those needing attention first, then the soonest ready). No prices.
 */
export function manufacturingPage(data: CrmData, today: string) {
  const tenders: (At<"tender"> & { days: number })[] = [];
  const accepted: At<"accepted">[] = [];
  const working: At<"working">[] = [];
  for (const job of data.jobs.filter((j) => j.stage === "active")) {
    const making = job.making;
    if (making?.status === "tender") tenders.push({ job, making, days: daysBetween(making.since, today) });
    else if (making?.status === "accepted") accepted.push({ job, making });
    else if (making?.status === "working") working.push({ job, making });
  }
  tenders.sort((a, b) => b.days - a.days || byFamily(a.job, b.job));
  accepted.sort((a, b) => a.making.starts.localeCompare(b.making.starts) || byFamily(a.job, b.job));
  working.sort(
    (a, b) => Number(Boolean(b.making.attention)) - Number(Boolean(a.making.attention)) || a.making.readyBy.localeCompare(b.making.readyBy),
  );
  return { tenders, accepted, working };
}

export function manufacturingFigures(page: ReturnType<typeof manufacturingPage>): Figure[] {
  const attention = page.working.filter((w) => w.making.attention).length;
  return [
    { label: "Tenders out", value: String(page.tenders.length) },
    { label: "Accepted", value: String(page.accepted.length) },
    { label: "Being made", value: String(page.working.length) },
    { label: "Needs attention", value: String(attention), tone: attention ? "bad" : undefined },
  ];
}
