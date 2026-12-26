// The charts on each role's dashboard, worked out from the same records as the rest of the page. Each is
// one series: months as columns, parts of a whole as bars. Only the owner and the office get money;
// drafter, site and production get counts.

import { money, type Container, type CrmData, type More, type Role } from "./dashboard.ts";
import { DESIGN_STEPS } from "./design-steps.ts";
import { manufacturingPage } from "./line-pages.ts";
import { jobLineStage } from "./line.ts";
import { designsPage } from "./pages.ts";
import type { LeadSource } from "./records.ts";

/**
 * One mark. `display` is the full value, `short` the label a column carries on top (counts as they are,
 * money in thousands), `detail` an extra line for the column's tooltip.
 */
export type ChartPoint = { label: string; value: number; display: string; short?: string; detail?: string };
export type DashboardChart = { id: string; kind: "columns" | "bars"; title: string; description: string; points: ChartPoint[] };

const SOURCES: readonly LeadSource[] = ["Marketing visit", "Referral", "Website", "Walk-in", "Funeral director"];
const MONTH = new Intl.DateTimeFormat("en-AU", { month: "short", timeZone: "UTC" });
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** "$372k" for $371,200; "$0" for nothing; plain dollars under a thousand. */
function shortMoney(cents: number): string {
  const dollars = Math.round(cents / 100);
  return dollars < 1000 ? `$${dollars}` : `$${Math.round(dollars / 1000)}k`;
}

/** The six months up to and including today's, oldest first, as "2026-07". */
function lastSixMonths(today: string): string[] {
  const [year, month] = today.split("-").map(Number);
  return Array.from({ length: 6 }, (_, i) => new Date(Date.UTC(year, month - 6 + i, 1)).toISOString().slice(0, 7));
}

/** One column per month: how many of the dates fall in it, and the sum of their weights (1 each by default). */
function byMonth(today: string, dates: (string | undefined)[], weights?: number[]) {
  return lastSixMonths(today).map((month) => {
    let count = 0;
    let value = 0;
    dates.forEach((date, i) => {
      if (date?.startsWith(month)) {
        count += 1;
        value += weights ? weights[i] : 1;
      }
    });
    return { label: MONTH.format(new Date(`${month}-01T00:00:00Z`)), count, value };
  });
}

/** Bars for a tally, most first, ties in name order. */
function bars(tally: Map<string, number>): ChartPoint[] {
  return [...tally]
    .sort(([a, x], [b, y]) => y - x || a.localeCompare(b))
    .map(([label, value]) => ({ label, value, display: String(value) }));
}

function contractsByMonth(data: CrmData, today: string): DashboardChart {
  const signed = data.jobs.filter((j) => j.stage !== "cancelled");
  const months = byMonth(today, signed.map((j) => j.contractDate), signed.map((j) => j.priceCents));
  return {
    id: "contracts-by-month",
    kind: "columns",
    title: "Contracts signed",
    description: "Value signed each month, the last six months, this month so far.",
    points: months.map((m) => ({
      label: m.label,
      value: m.value,
      display: money(m.value),
      short: shortMoney(m.value),
      detail: plural(m.count, "contract", "contracts"),
    })),
  };
}

function leadsBySource(more: More): DashboardChart | null {
  if (!more.enquiries?.length) return null;
  const tally = new Map<string, number>(SOURCES.map((s) => [s, 0]));
  for (const lead of more.enquiries) tally.set(lead.source, (tally.get(lead.source) ?? 0) + 1);
  return {
    id: "leads-by-source",
    kind: "bars",
    title: "Where leads come from",
    description: "Every lead not yet signed, by how it reached us.",
    points: bars(tally),
  };
}

function designSteps(data: CrmData, today: string): DashboardChart {
  const steps = designsPage(data, [], today).slice(1);
  return {
    id: "design-steps",
    kind: "bars",
    title: "Design work by step",
    description: "Jobs at each step, from the first drawing to the family's sign-off.",
    points: steps.map((s, i) => ({ label: DESIGN_STEPS[i + 1].title, value: s.rows.length, display: String(s.rows.length) })),
  };
}

function drawingsByMonth(data: CrmData, today: string): DashboardChart {
  const approved = data.jobs.filter((j) => j.stage !== "cancelled" && j.drawings.status === "approved");
  return {
    id: "drawings-by-month",
    kind: "columns",
    title: "Drawings approved",
    description: "Drawings families approved each month, the last six months.",
    points: byMonth(today, approved.map((j) => j.drawings.since)).map((m) => ({
      label: m.label,
      value: m.count,
      display: plural(m.count, "drawing", "drawings"),
      short: String(m.count),
    })),
  };
}

function installsByMonth(data: CrmData, today: string): DashboardChart {
  const booked = data.jobs.filter((j) => j.stage !== "cancelled" && j.installation.status !== "not_scheduled");
  return {
    id: "installs-by-month",
    kind: "columns",
    title: "Installations",
    description: "Done or booked each month, the last six months, this month in full.",
    points: byMonth(today, booked.map((j) => j.installation.date)).map((m) => ({
      label: m.label,
      value: m.count,
      display: plural(m.count, "installation", "installations"),
      short: String(m.count),
    })),
  };
}

function openJobsByCemetery(data: CrmData): DashboardChart {
  const tally = new Map<string, number>();
  for (const j of data.jobs.filter((j) => j.stage === "active")) tally.set(j.cemetery, (tally.get(j.cemetery) ?? 0) + 1);
  return {
    id: "open-jobs-by-cemetery",
    kind: "bars",
    title: "Open jobs by cemetery",
    description: "Every job not yet installed, by the cemetery it goes to.",
    points: bars(tally),
  };
}

function factoryWork(data: CrmData, today: string): DashboardChart {
  const page = manufacturingPage(data, today);
  const at = (stage: "container" | "customs") => data.jobs.filter((j) => jobLineStage(j, data.containers) === stage).length;
  const point = (label: string, value: number): ChartPoint => ({ label, value, display: String(value) });
  return {
    id: "factory-work",
    kind: "bars",
    title: "With the factories and on the way",
    description: "Jobs out to tender, at the factories, and shipping to us.",
    points: [
      point("Tenders out", page.tenders.length),
      point("Accepted", page.accepted.length),
      point("Being made", page.working.length),
      point("In a container", at("container")),
      point("With customs", at("customs")),
    ],
  };
}

const WHERE: Record<Container["status"], string> = { loading: "Loading", shipped: "On the water", customs: "With customs", arrived: "Arrived" };

function jobsPerContainer(data: CrmData): DashboardChart | null {
  const last = [...data.containers].sort((a, b) => a.number - b.number).slice(-6);
  if (!last.length) return null;
  return {
    id: "jobs-per-container",
    kind: "columns",
    title: "Jobs per container",
    description: "How many jobs each of the last six containers carries, oldest first.",
    points: last.map((box) => {
      const jobs = data.jobs.filter((j) => j.container === box.number).length;
      return { label: `No. ${box.number}`, value: jobs, display: plural(jobs, "job", "jobs"), short: String(jobs), detail: WHERE[box.status] };
    }),
  };
}

/** Each role's charts, in the order its dashboard shows them. A chart whose data the page didn't send is left out. */
export function chartsFor(role: Role, data: CrmData, today: string, more: More = {}): DashboardChart[] {
  const charts: (DashboardChart | null)[] =
    role === "owner"
      ? [contractsByMonth(data, today), leadsBySource(more)]
      : role === "office"
        ? [leadsBySource(more), contractsByMonth(data, today)]
        : role === "drafter"
          ? [designSteps(data, today), drawingsByMonth(data, today)]
          : role === "site"
            ? [installsByMonth(data, today), openJobsByCemetery(data)]
            : [factoryWork(data, today), jobsPerContainer(data)];
  return charts.filter((c): c is DashboardChart => c !== null);
}
