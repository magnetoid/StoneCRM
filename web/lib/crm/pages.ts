// The rows behind each page in the menu, worked out from the jobs. The pages only draw them. The jobs
// reach here through dataFor(role, …), so for roles without money every price and payment is 0.

import {
  STAGES,
  balance,
  daysBetween,
  paid,
  type Container,
  type CrmData,
  type Job,
  type Row,
  type Stage,
  type Tone,
} from "./dashboard.ts";
import { DESIGN_STEPS } from "./design-steps.ts";
import { LINE, jobLineStage, type JobLineStage, type LineStage } from "./line.ts";
import type { Enquiry, StockItem } from "./sample.ts";

const DATE = new Intl.DateTimeFormat("en-AU", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

/** "3 Dec 2026", or "—" when there is no date. */
export function formatDate(date?: string): string {
  return date ? DATE.format(new Date(`${date}T00:00:00Z`)) : "—";
}

/** The stage's name. Roles without money see "Installed", not that the office is chasing payment. */
export function stageLabel(stage: Stage, seesMoney: boolean): string {
  if (stage === "installed" && !seesMoney) return "Installed";
  return STAGES.find((s) => s.id === stage)?.label ?? stage;
}

/** Where the job is and its stage, as the dashboard's job panel shows it under the family's name. */
export function jobPlace(job: Job, seesMoney: boolean): string {
  return `${job.cemetery}, ${job.section}, grave ${job.grave} · ${stageLabel(job.stage, seesMoney)}`;
}

/** The stage's colour: amber while a payment is chased, green once done, grey when cancelled. */
export function stageTone(stage: Stage, seesMoney: boolean): Tone | undefined {
  if (stage === "installed") return seesMoney ? "warn" : "good";
  if (stage === "completed") return "good";
  if (stage === "cancelled") return "muted";
  return undefined;
}

const open = (job: Job) => job.stage === "active" || job.stage === "installed";
const byFamily = (a: { job: Job }, b: { job: Job }) => a.job.family.localeCompare(b.job.family);

/** Where the job is now, in a few words. */
export function jobStep(job: Job, data: CrmData, today: string): string {
  if (job.stage === "cancelled") return "Cancelled";
  if (job.stage === "completed") return "Completed";
  if (job.stage === "installed") return `Installed ${formatDate(job.installation.date)}`;
  if (job.drawings.status === "not_started") return "Drawings to make";
  if (job.drawings.status === "changes_requested") return "Drawings: changes asked";
  if (job.drawings.status === "sent") return "Drawings with the family";
  if (job.measurement.status === "to_do") {
    return job.measurement.booked ? `Site visit booked for ${formatDate(job.measurement.booked)}` : "Site visit to book";
  }
  if (job.lettering.status === "waiting") return "Waiting for the lettering";
  if (job.lettering.status === "provided" || job.lettering.status === "changes_requested") return "Lettering layout to make";
  if (job.lettering.status === "layout_sent") return "Lettering layout with the family";
  if (job.order.status === "not_ordered") {
    return job.making?.status === "tender" ? `Tenders out to ${job.making.askedOf.length} factories` : "Ready to order";
  }
  const box = data.containers.find((c) => c.number === job.container);
  if (!box) {
    const m = job.making;
    if (m?.status === "accepted") return `Accepted by ${m.factory}`;
    if (m?.status === "working") return `Being made by ${m.factory}${m.attention ? `: ${m.attention}` : ""}`;
    return "Ordered, waiting for a container";
  }
  if (box.status === "loading") return `Loading in container ${box.number}`;
  if (box.status === "shipped") return `On the water in container ${box.number}`;
  if (box.status === "customs") return `With customs in container ${box.number}`;
  if (job.permit.status !== "approved") return `Arrived, permit ${job.permit.status === "applied" ? "applied for" : "not applied"}`;
  if (job.installation.status === "scheduled") return `Installation booked ${formatDate(job.installation.date)}`;
  return daysBetween(box.since, today) > 0 ? "Ready to install" : "Arrived today";
}

/** What Jobs can be narrowed to: one of the line's six job stages, or completed, or cancelled. */
export type JobFilter = JobLineStage | "completed" | "cancelled";

const isJobStage = (id: LineStage): id is JobLineStage => !["leads", "appointments", "proposals"].includes(id);
const JOB_FILTERS: readonly { id: JobFilter; label: string }[] = [
  ...LINE.flatMap(({ id, label }) => (isJobStage(id) ? [{ id, label }] : [])),
  { id: "completed", label: "Completed" },
  { id: "cancelled", label: "Cancelled" },
];

/** Whether a value from the address (`/jobs?stage=…`) is a stage Jobs can be narrowed to. */
export function isJobFilter(value: unknown): value is JobFilter {
  return JOB_FILTERS.some((f) => f.id === value);
}

/** Every job, or one stage's, newest contract first, with how many jobs each stage holds. */
export function jobsPage(data: CrmData, today: string, filter?: JobFilter) {
  const all = data.jobs
    .map((job) => ({
      job,
      step: jobStep(job, data, today),
      stage: (jobLineStage(job, data.containers) ?? job.stage) as JobFilter,
    }))
    .sort((a, b) => b.job.contractDate.localeCompare(a.job.contractDate) || byFamily(a, b));
  const filters = JOB_FILTERS.map(({ id, label }) => ({ id, label, count: all.filter((r) => r.stage === id).length }));
  return { rows: filter ? all.filter((r) => r.stage === filter) : all, filters, total: all.length };
}

/** A made-up address for a sample contact: "rania.haddad@example.com". */
export const sampleEmail = (contact: string) => `${contact.toLowerCase().replace(/[^a-z ]/g, "").trim().split(/\s+/).join(".")}@example.com`;

export function clientsPage(data: CrmData) {
  const families = new Map<string, Job[]>();
  for (const job of data.jobs) {
    const key = `${job.family}|${job.contact}`;
    families.set(key, [...(families.get(key) ?? []), job]);
  }
  return [...families.values()]
    .map((jobs) => {
      const newest = [...jobs].sort((a, b) => b.contractDate.localeCompare(a.contractDate));
      return {
        family: newest[0].family,
        contact: newest[0].contact,
        phone: newest[0].phone,
        email: sampleEmail(newest[0].contact),
        jobs: newest,
        balanceCents: jobs.filter((j) => j.stage !== "cancelled").reduce((s, j) => s + Math.max(0, balance(j)), 0),
      };
    })
    .sort((a, b) => a.family.localeCompare(b.family) || a.contact.localeCompare(b.contact));
}

export function installationsPage(data: CrmData, today: string) {
  const arrived = new Map(data.containers.filter((c) => c.status === "arrived").map((c) => [c.number, c]));
  const box = (job: Job) => (job.container === undefined ? undefined : arrived.get(job.container));
  const active = data.jobs.filter((j) => j.stage === "active");
  const footings = (job: Job) => (job.measurement.footings ? "Footings needed" : undefined);

  const booked: Row[] = active
    .filter((j) => j.installation.status === "scheduled" && j.installation.date)
    .map((job) => ({ job, days: daysBetween(today, job.installation.date!), note: footings(job) }))
    .sort((a, b) => a.days - b.days || byFamily(a, b));
  const ready: Row[] = active
    .filter((j) => box(j) && j.permit.status === "approved" && j.installation.status === "not_scheduled")
    .map((job) => ({ job, days: daysBetween(box(job)!.since, today), note: footings(job) }))
    .sort((a, b) => b.days - a.days || byFamily(a, b));
  const waitingOnPermit: Row[] = active
    .filter((j) => box(j) && j.permit.status !== "approved")
    .map((job) => ({ job, days: daysBetween(box(job)!.since, today), note: job.permit.status === "applied" ? "Permit applied for" : "Permit not applied" }))
    .sort((a, b) => b.days - a.days || byFamily(a, b));
  const recent: Row[] = data.jobs
    .filter((j) => j.installation.status === "installed" && j.installation.date && daysBetween(j.installation.date, today) <= 90)
    .map((job) => ({ job, days: daysBetween(job.installation.date!, today), note: footings(job) }))
    .sort((a, b) => a.days - b.days || byFamily(a, b));
  return { booked, ready, waitingOnPermit, recent };
}

/** The design step an active job is at (2 to 6), with a note, and since when; null once it's with the factories. */
function designStep(job: Job): { step: number; note: string; since: string } | null {
  const d = job.drawings;
  if (d.status !== "approved") {
    const note = d.status === "not_started" ? "To draw" : d.status === "sent" ? "With the family" : "Changes asked";
    return { step: 2, note, since: d.since };
  }
  if (job.measurement.status === "to_do") return { step: 3, note: job.measurement.booked ? "Site visit booked" : "Site visit to book", since: d.since };
  const l = job.lettering;
  if (l.status === "waiting") {
    return { step: 4, note: job.measurement.footings ? "Measured, footings needed" : "Measured, no footings", since: job.measurement.since };
  }
  if (l.status === "provided") return { step: 5, note: "Layout to make", since: l.since };
  if (l.status === "changes_requested") return { step: 5, note: "Changes asked", since: l.since };
  if (l.status === "layout_sent") return { step: 6, note: "With the family", since: l.since };
  if (job.order.status === "not_ordered" && !job.making) return { step: 6, note: "Signed off, ready to order", since: l.since };
  return null;
}

export function designsPage(data: CrmData, enquiries: Enquiry[], today: string) {
  const steps = DESIGN_STEPS.map((s, i) => ({ step: i + 1, title: s.title, detail: s.detail, rows: [] as { family: string; note: string; days: number }[] }));
  for (const e of enquiries) steps[0].rows.push({ family: e.family, note: e.note, days: daysBetween(e.since, today) });
  for (const job of data.jobs.filter((j) => j.stage === "active")) {
    const at = designStep(job);
    if (at) steps[at.step - 1].rows.push({ family: job.family, note: at.note, days: daysBetween(at.since, today) });
  }
  for (const s of steps) s.rows.sort((a, b) => b.days - a.days || a.family.localeCompare(b.family));
  return steps;
}

/** Installed more than 14 days ago and still owing: what the dashboard calls overdue. */
function overdueJobs(data: CrmData, today: string): Job[] {
  return data.jobs.filter(
    (j) => j.stage !== "cancelled" && balance(j) > 0 && j.installation.status === "installed" && j.installation.date && daysBetween(j.installation.date, today) > 14,
  );
}

export type Figure = { label: string; value: string; detail?: string; tone?: Tone };

/**
 * The Designs page's figures. Site visits to book are step 3's jobs with no visit booked yet: step 4's jobs
 * are measured already.
 */
export function designFigures(steps: ReturnType<typeof designsPage>): Figure[] {
  const n = (i: number) => steps[i].rows.length;
  return [
    { label: "Leads", value: String(n(0)) },
    { label: "Drawings in progress", value: String(n(1)) },
    { label: "Site visits to book", value: String(steps[2].rows.filter((r) => r.note === "Site visit to book").length) },
    { label: "Final layout and sign-off", value: String(n(4) + n(5)) },
  ];
}

export function paymentsPage(data: CrmData, today: string) {
  const received = data.jobs
    .flatMap((job) => job.payments.map((p) => ({ job, ...p })))
    .sort((a, b) => b.date.localeCompare(a.date) || a.job.family.localeCompare(b.job.family));
  const balances = data.jobs
    .filter((j) => j.stage !== "cancelled" && balance(j) > 0)
    .map((job) => ({
      job,
      paidCents: paid(job),
      balanceCents: balance(job),
      installed: job.installation.status === "installed" ? job.installation.date : undefined,
    }))
    .sort((a, b) => (a.installed ?? "9999").localeCompare(b.installed ?? "9999") || a.job.contractDate.localeCompare(b.job.contractDate));
  const month = today.slice(0, 7);
  return {
    owedCents: balances.reduce((s, b) => s + b.balanceCents, 0),
    paidThisMonthCents: received.filter((p) => p.date.slice(0, 7) === month).reduce((s, p) => s + p.amountCents, 0),
    overdue: overdueJobs(data, today).length,
    overdueCents: overdueJobs(data, today).reduce((s, j) => s + balance(j), 0),
    received,
    balances,
  };
}

export function permitsPage(data: CrmData, today: string) {
  const active = data.jobs.filter((j) => j.stage === "active");
  const where = (job: Job) => {
    const box = data.containers.find((c) => c.number === job.container);
    if (!box) return undefined;
    if (box.status === "loading") return `Loading in container ${box.number}`;
    if (box.status === "shipped") return `On the water in container ${box.number}`;
    if (box.status === "customs") return `With customs in container ${box.number}`;
    return `Arrived in container ${box.number}`;
  };
  const group = (status: Job["permit"]["status"]): Row[] =>
    active
      .filter((j) => j.permit.status === status)
      .map((job) => ({ job, days: daysBetween(job.permit.since, today), note: where(job) }))
      .sort((a, b) => b.days - a.days || byFamily(a, b));
  return { notApplied: group("not_applied"), applied: group("applied"), approved: group("approved") };
}

/** A cemetery's id in rules/cemetery-rules.json: "Macquarie Park" is macquarie_park. */
const cemeteryId = (name: string) => name.toLowerCase().trim().replace(/\s+/g, "_");

export function cemeteriesPage(data: CrmData, ruleBooks: readonly { id: string; name: string }[]) {
  const names = [...new Set(data.jobs.map((j) => j.cemetery))];
  return names
    .map((name) => {
      const jobs = data.jobs.filter((j) => j.cemetery === name);
      const sections = [...new Set(jobs.map((j) => j.section))]
        .map((section) => ({ name: section, jobs: jobs.filter((j) => j.section === section).length }))
        .sort((a, b) => b.jobs - a.jobs || a.name.localeCompare(b.name));
      return {
        name,
        ruleBook: ruleBooks.find((r) => r.id === cemeteryId(name))?.name,
        sections,
        openJobs: jobs.filter(open).length,
        totalJobs: jobs.length,
        permitsWaiting: jobs.filter((j) => j.stage === "active" && j.permit.status === "applied").length,
      };
    })
    .sort((a, b) => b.totalJobs - a.totalJobs || a.name.localeCompare(b.name));
}

/**
 * Every container, newest first, with its jobs. An arrived container is in the warehouse only while it
 * holds a job not yet installed; once every job from it is out, it is emptied.
 */
export function containersPage(
  data: CrmData,
  today: string,
): (Container & { jobs: Job[]; days: number; permitsMissing: number; inWarehouse: boolean })[] {
  return [...data.containers]
    .sort((a, b) => b.number - a.number)
    .map((c) => {
      const jobs = data.jobs.filter((j) => j.container === c.number).sort((a, b) => a.family.localeCompare(b.family));
      return {
        ...c,
        jobs,
        days: daysBetween(c.since, today),
        permitsMissing: jobs.filter((j) => j.stage === "active" && j.permit.status === "not_applied").length,
        inWarehouse: c.status === "arrived" && jobs.some((j) => j.stage === "active"),
      };
    });
}

export function containerFigures(page: ReturnType<typeof containersPage>): Figure[] {
  const count = (status: Container["status"]) => String(page.filter((c) => c.status === status).length);
  return [
    { label: "Loading", value: count("loading") },
    { label: "On the water", value: count("shipped") },
    { label: "With customs", value: count("customs") },
    { label: "In warehouse", value: String(page.filter((c) => c.inWarehouse).length) },
  ];
}

export function stockPage(stock: StockItem[], data: CrmData) {
  const family = new Map(data.jobs.map((j) => [j.id, j.family]));
  return stock.map((item) => ({
    ...item,
    setAsideFamilies: item.setAsideFor.map((id) => family.get(id)).filter((f): f is string => f !== undefined),
  }));
}

const SLABS_AND_BLANKS = ["Granite slab", "Headstone blank"];

/** The Stock page's figures. Bases and kerbs have sizes too, but they aren't slabs or blanks. */
export function stockFigures(items: ReturnType<typeof stockPage>): Figure[] {
  return [
    { label: "Items", value: String(items.length) },
    { label: "Slabs and blanks on hand", value: String(items.filter((i) => SLABS_AND_BLANKS.includes(i.kind)).reduce((s, i) => s + i.onHand, 0)) },
    { label: "Items on order", value: String(items.filter((i) => i.onOrder > 0).length) },
    { label: "Set aside for jobs", value: String(items.filter((i) => i.setAsideFamilies.length).length) },
  ];
}

export function reportsPage(data: CrmData, today: string) {
  const live = data.jobs.filter((j) => j.stage !== "cancelled");
  const [year, month] = today.split("-").map(Number);
  const months = Array.from({ length: 12 }, (_, i) => {
    const d = new Date(Date.UTC(year, month - 12 + i, 1));
    const key = d.toISOString().slice(0, 7);
    const signed = live.filter((j) => j.contractDate.slice(0, 7) === key);
    return { month: key, contracts: signed.length, valueCents: signed.reduce((s, j) => s + j.priceCents, 0) };
  });
  const cemeteries = [...new Set(live.map((j) => j.cemetery))]
    .map((name) => {
      const jobs = live.filter((j) => j.cemetery === name);
      return { name, jobs: jobs.length, valueCents: jobs.reduce((s, j) => s + j.priceCents, 0) };
    })
    .sort((a, b) => b.valueCents - a.valueCents);
  const done = live.filter((j) => j.installation.status === "installed" && j.installation.date && j.order.status === "ordered");
  const average = (days: number[]) => Math.round(days.reduce((s, d) => s + d, 0) / Math.max(1, days.length));
  const owed = live.filter((j) => balance(j) > 0);
  const overdue = overdueJobs(data, today);
  return {
    months,
    cemeteries,
    stages: STAGES.map(({ id, label }) => ({ stage: id, label, count: data.jobs.filter((j) => j.stage === id).length })),
    averages: [
      { label: "Contract to order", days: average(done.map((j) => daysBetween(j.contractDate, j.order.since))) },
      { label: "Order to installation", days: average(done.map((j) => daysBetween(j.order.since, j.installation.date!))) },
      { label: "Contract to installation", days: average(done.map((j) => daysBetween(j.contractDate, j.installation.date!))) },
    ],
    owedCents: owed.reduce((s, j) => s + balance(j), 0),
    overdue: overdue.length,
    overdueCents: overdue.reduce((s, j) => s + balance(j), 0),
  };
}
