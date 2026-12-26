// What the real container records will hold and the sample containers don't: each one's factory, the day
// it loads, when the factory confirmed it, every job's crates, weight and ready day as we planned them
// and as China confirmed them, and the changes between us and the factory. Invented, but worked out from
// the sample jobs and containers, so it agrees with the rest of the app on every load.
//
// The factory knows a job by its order code, never the family: every change names codes only.

import { addDays, DAYS_AT_SEA, type Container, type CrmData, type Job } from "../../web/lib/crm/dashboard.ts";
import { dayMonth, kg, type ContainerPlan, type ContainerPlans, type FactoryChange, type Load, type PlanLine } from "../../web/lib/crm/containers.ts";
import { FACTORIES, sampleStock } from "./sample.ts";
import { sampleDetail } from "./sample-detail.ts";

const [EASTERN, COASTAL] = FACTORIES;
/** Days a container spends with customs before it reaches the warehouse, in the sample. */
export const DAYS_WITH_CUSTOMS = 5;

/** What the job is, how many crates and how heavy, from the pieces the family ordered. */
function product(job: Job): Pick<PlanLine, "product"> & Pick<Load, "crates" | "weightKg"> {
  const n = Number(job.id.replace(/\D/g, "")) || 0;
  const { pieces } = sampleDetail(job, sampleStock());
  if (!pieces.includes("Kerbing")) return { product: "Headstone and base", crates: 2, weightKg: 950 + ((n * 37) % 30) * 10 };
  const double = pieces.some((p) => p.endsWith("two slabs"));
  return {
    product: double ? "Double monument with kerbing" : "Monument with kerbing and ledger",
    crates: 6 + (n % 2) + (double ? 1 : 0),
    weightKg: 3_200 + ((n * 53) % 20) * 50 + (double ? 700 : 0),
  };
}

/** The day a container loads at the factory, and the day the factory confirmed its plan. */
function dates(c: Container): { loads: string; confirmed?: string } {
  // The two still loading: one the factory confirmed, one we are still planning.
  if (c.status === "loading") {
    return c.number % 2 ? { loads: addDays(c.since, 37) } : { loads: addDays(c.since, 18), confirmed: addDays(c.since, 3) };
  }
  const shipped =
    c.status === "shipped" ? c.since : c.status === "customs" ? addDays(c.since, -(DAYS_AT_SEA - 10)) : addDays(c.since, -(DAYS_AT_SEA - 10 + DAYS_WITH_CUSTOMS));
  const loads = addDays(shipped, -1);
  return { loads, confirmed: addDays(loads, -14) };
}

/** A figure the factory changed after confirming, and how it says so. */
type Tweak = { line: number; field: keyof Load; change: (load: Load) => Load; says: (code: string, was: Load, now: Load) => string };
const TWEAKS: Record<number, Tweak> = {
  30: {
    line: 0,
    field: "weightKg",
    change: (l) => ({ ...l, weightKg: l.weightKg + 150 }),
    says: (code, was, now) => `${code} weighs ${kg(now.weightKg)} after crating, not ${kg(was.weightKg)}.`,
  },
  29: {
    line: 0,
    field: "crates",
    change: (l) => ({ ...l, crates: l.crates + 1 }),
    says: (code, was, now) => `${code} is packed in ${now.crates} crates, not ${was.crates}.`,
  },
  28: {
    line: 1,
    field: "ready",
    change: (l) => ({ ...l, ready: addDays(l.ready, 2) }),
    says: (code, was, now) => `${code} will be ready ${dayMonth(now.ready)}, not ${dayMonth(was.ready)}: the polishing line is behind.`,
  },
  27: {
    line: 2,
    field: "weightKg",
    change: (l) => ({ ...l, weightKg: l.weightKg - 100 }),
    says: (code, was, now) => `${code} weighs ${kg(now.weightKg)} after crating, not ${kg(was.weightKg)}.`,
  },
};

function plan(c: Container, jobs: Job[], today: string): ContainerPlan {
  const factory = c.number % 2 ? EASTERN : COASTAL;
  const inside = jobs.filter((j) => j.container === c.number).sort((a, b) => a.id.localeCompare(b.id));
  const { loads, confirmed: proposed } = dates(c);
  // The factory confirms a plan only once every job in it is ordered.
  const lastOrdered = inside.map((j) => j.order.since).sort().at(-1);
  const confirmed = proposed && lastOrdered ? [proposed, addDays(lastOrdered, 2)].sort()[1] : proposed;
  const lines: PlanLine[] = inside
    .map((job) => {
      const { product: what, crates, weightKg } = product(job);
      // About four weeks to make, done a few days before loading, and never before it was ordered.
      const ready = [[addDays(job.order.since, 28), addDays(loads, -4)].sort()[0], addDays(job.order.since, 3)].sort()[1];
      const planned = { crates, weightKg, ready };
      return { jobId: job.id, code: job.order.code ?? job.id, product: what, planned, confirmed: confirmed ? planned : undefined };
    });

  const changes: FactoryChange[] = [];
  if (confirmed) {
    const crates = lines.reduce((s, l) => s + l.planned.crates, 0);
    changes.push({
      date: addDays(confirmed, -2),
      from: "us",
      what: `Loading plan for ${lines.length} ${lines.length === 1 ? "job" : "jobs"}, loading ${dayMonth(loads)}`,
      standing: "accepted",
      reply: { date: confirmed, text: `Confirmed. ${crates} crates, loading ${dayMonth(loads)} at our yard.` },
    });
  }

  const tweak = TWEAKS[c.number];
  const line = tweak && lines[tweak.line];
  if (tweak && line && confirmed) {
    const now = tweak.change(line.planned);
    line.confirmed = now;
    const date = tweak.field === "ready" ? [addDays(line.planned.ready, -5), confirmed].sort()[1] : [addDays(confirmed, 4), today].sort()[0];
    changes.push({ date, from: "factory", what: tweak.says(line.code, line.planned, now), standing: "update" });
  }

  if (c.number === 30 && lines[0]) {
    changes.push({
      date: addDays(today, -1),
      from: "us",
      what: `Move loading to ${dayMonth(addDays(loads, 4))}: the permit for ${lines[0].code} is still with the cemetery.`,
      standing: "waiting",
    });
  }
  if (c.number === 29) {
    const crates = lines.reduce((s, l) => s + (l.confirmed ?? l.planned).crates, 0);
    changes.push({ date: c.since, from: "factory", what: `Loaded and sealed, ${crates} crates. Leaves Xiamen ${dayMonth(c.since)}.`, standing: "update" });
  }
  if (c.number === 28 && lines[0]) {
    changes.push({
      date: addDays(confirmed ?? loads, 1),
      from: "us",
      what: `Hold ${lines[0].code} back for the next container: the family asked to wait.`,
      standing: "declined",
      reply: { date: addDays(confirmed ?? loads, 2), text: "Already crated with the others. It ships as planned." },
    });
  }
  return { number: c.number, factory, loads, confirmed, lines, changes };
}

/** Every sample container's plan, and the jobs at the factories that are waiting for one. */
export function sampleContainerPlans(data: CrmData, today: string): ContainerPlans {
  const waiting = data.jobs.flatMap((job) => {
    const m = job.making;
    if (!m || m.status === "tender") return [];
    const { product: what, crates, weightKg } = product(job);
    const ready = m.status === "working" ? m.readyBy : addDays(m.starts, 28);
    return [{ jobId: job.id, code: job.order.code ?? job.id, product: what, factory: m.factory, planned: { crates, weightKg, ready } }];
  });
  return { plans: data.containers.map((c) => plan(c, data.jobs, today)), waiting };
}
