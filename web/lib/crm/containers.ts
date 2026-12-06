// Container management, from the client's mockup: a board of containers by stage, and a page per
// container with its load against the weight limit, what China confirmed against what we planned, the
// jobs that could still join it, and the changes with the factory. Read-only: the requests and replies are
// written into the sample (sample-containers.ts); nothing here sends or saves.

import { DAYS_AT_SEA, addDays, daysBetween, type Container, type CrmData, type Job, type Tone } from "./dashboard.ts";
import { containersPage } from "./pages.ts";

/** A container's number as an address writes it: no sign, no leading zero, no more than six digits. */
export const CONTAINER_NUMBER = /^[1-9]\d{0,5}$/;

/** What a 20 ft container may carry, in kilograms (the client's mockup). */
export const WEIGHT_LIMIT_KG = 24_000;

/** One job's load: how many crates, how heavy, and the day the factory has it ready. */
export type Load = { crates: number; weightKg: number; ready: string };

/**
 * A job in a container's plan, by its order code (the factory's name for it). `planned` is what we
 * planned; `confirmed`, once there is one, is what the factory confirmed.
 */
export type PlanLine = { jobId: string; code: string; product: string; planned: Load; confirmed?: Load };

/**
 * One entry between us and the factory: our request and its standing (waiting, accepted, declined) with
 * the factory's reply, or an update the factory sent on its own.
 */
export type FactoryChange = {
  date: string;
  from: "us" | "factory";
  what: string;
  standing: "waiting" | "accepted" | "declined" | "update";
  reply?: { date: string; text: string };
};

/** A container's plan: its factory, the day it loads, the day the factory confirmed it (if it has). */
export type ContainerPlan = { number: number; factory: string; loads: string; confirmed?: string; lines: PlanLine[]; changes: FactoryChange[] };

/** Every container's plan, and the jobs at the factories waiting for a container. */
export type ContainerPlans = { plans: ContainerPlan[]; waiting: (PlanLine & { factory: string })[] };

export type Column = "planning" | "confirmed" | "at_sea" | "customs" | "warehouse";

export const COLUMNS: readonly { id: Column; title: string }[] = [
  { id: "planning", title: "Planning" },
  { id: "confirmed", title: "Confirmed with factory" },
  { id: "at_sea", title: "At sea" },
  { id: "customs", title: "With customs" },
  { id: "warehouse", title: "In warehouse" },
];

export type BoardCard = {
  number: number;
  factory?: string;
  /** "Loads 9 Jan", "Due 12 Dec", "Since 2 Dec", "Arrived 26 Nov". */
  when: string;
  jobs: number;
  weightKg: number;
  /** Per cent of the weight limit, whole. */
  full: number;
  badge?: { text: string; tone: Tone };
};

export type Waiting = PlanLine & { factory: string };

/** A job on its container's page. `differs`: which figures the factory changed from our plan. */
export type JobLoad = PlanLine & {
  job?: Job;
  status: "Planned" | "Confirmed" | "On board" | "In warehouse" | "Installed";
  shown: Load;
  differs: ("crates" | "weightKg" | "ready")[];
};

/** A job waiting at a factory, and why it can't join this container (none when it can). */
export type Candidate = Waiting & { why?: string };

export type ContainerView = {
  container: Container;
  factory?: string;
  /** Null once every job from it is installed: it is emptied and off the board. */
  column: Column | null;
  figures: { stage: string; loads?: string; confirmed?: string; daysToLoading?: number; jobs: number; crates: number; weightKg: number; full: number };
  lines: JobLoad[];
  candidates: Candidate[];
  /** Newest first. */
  changes: FactoryChange[];
  /** When it reaches Sydney, for a container at sea. */
  due?: string;
  /** What its card on the board says needs attention, if anything. */
  badge?: BoardCard["badge"];
};

const DAY_MONTH = new Intl.DateTimeFormat("en-AU", { day: "numeric", month: "short", timeZone: "UTC" });
/** "9 Jan". */
export const dayMonth = (date: string) => DAY_MONTH.format(new Date(`${date}T00:00:00Z`));
const DAY_MONTH_YEAR = new Intl.DateTimeFormat("en-AU", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
/** "16 Oct" this year, "16 Oct 2025" any other. */
export const shortDay = (date: string, today: string) =>
  date.slice(0, 4) === today.slice(0, 4) ? dayMonth(date) : DAY_MONTH_YEAR.format(new Date(`${date}T00:00:00Z`));
/** "4,000 kg". */
export const kg = (n: number) => `${n.toLocaleString("en-AU")} kg`;

const shownLoad = (line: PlanLine) => line.confirmed ?? line.planned;
const total = (lines: PlanLine[], field: "crates" | "weightKg") => lines.reduce((s, l) => s + shownLoad(l)[field], 0);
const fullness = (weightKg: number) => Math.round((weightKg / WEIGHT_LIMIT_KG) * 100);

function columnOf(c: Container, plan: ContainerPlan | undefined, inWarehouse: boolean): Column | null {
  if (c.status === "loading") return plan?.confirmed ? "confirmed" : "planning";
  if (c.status === "shipped") return "at_sea";
  if (c.status === "customs") return "customs";
  return inWarehouse ? "warehouse" : null;
}

function badgeFor(column: Column, c: Container, plan: ContainerPlan | undefined, today: string): BoardCard["badge"] {
  if (column === "at_sea") {
    const late = daysBetween(addDays(c.since, DAYS_AT_SEA), today);
    if (late > 0) return { text: `${late} ${late === 1 ? "day" : "days"} late`, tone: "bad" };
  }
  if ((column === "planning" || column === "confirmed") && plan && plan.loads < today) {
    const late = daysBetween(plan.loads, today);
    return { text: `Loading ${late} ${late === 1 ? "day" : "days"} late`, tone: "bad" };
  }
  if (plan?.changes.some((ch) => ch.from === "us" && ch.standing === "waiting")) return { text: "Change waiting", tone: "warn" };
  if (column === "confirmed") return { text: "Confirmed", tone: "good" };
  return undefined;
}

function whenFor(column: Column, c: Container, plan: ContainerPlan | undefined): string {
  if (column === "planning" || column === "confirmed") return plan ? `Loads ${dayMonth(plan.loads)}` : "Loading date to set";
  if (column === "at_sea") return `Due ${dayMonth(addDays(c.since, DAYS_AT_SEA))}`;
  if (column === "customs") return `Since ${dayMonth(c.since)}`;
  return `Arrived ${dayMonth(c.since)}`;
}

/** The board: every container not yet emptied, in its stage's column, oldest number first; then the jobs waiting. */
export function containerBoard(data: CrmData, plans: ContainerPlans, today: string) {
  const table = containersPage(data, today);
  const cards = new Map<Column, BoardCard[]>(COLUMNS.map((c) => [c.id, []]));
  for (const c of [...table].sort((a, b) => a.number - b.number)) {
    const plan = plans.plans.find((p) => p.number === c.number);
    const column = columnOf(c, plan, c.inWarehouse);
    if (!column) continue;
    const lines = plan?.lines ?? [];
    const weightKg = total(lines, "weightKg");
    cards.get(column)!.push({
      number: c.number,
      factory: plan?.factory,
      when: whenFor(column, c, plan),
      jobs: lines.length,
      weightKg,
      full: fullness(weightKg),
      badge: badgeFor(column, c, plan, today),
    });
  }
  return {
    columns: COLUMNS.map((c) => ({ ...c, cards: cards.get(c.id)! })),
    waiting: [...plans.waiting].sort((a, b) => a.planned.ready.localeCompare(b.planned.ready) || a.code.localeCompare(b.code)),
  };
}

/**
 * The container the Containers page opens on: the loading one with the soonest loading day, or, with
 * nothing loading, the first card on the board. None when the board is empty.
 */
export function nextToLoad(data: CrmData, plans: ContainerPlans, today: string): number | undefined {
  const { columns } = containerBoard(data, plans, today);
  const loadsOn = (n: number) => plans.plans.find((p) => p.number === n)?.loads ?? "9999";
  const loading = columns
    .filter((c) => c.id === "planning" || c.id === "confirmed")
    .flatMap((c) => c.cards.map((card) => card.number))
    .sort((a, b) => loadsOn(a).localeCompare(loadsOn(b)) || a - b);
  return loading[0] ?? columns.flatMap((c) => c.cards)[0]?.number;
}

const STATUS: Record<Column, JobLoad["status"]> = {
  planning: "Planned",
  confirmed: "Confirmed",
  at_sea: "On board",
  customs: "On board",
  warehouse: "In warehouse",
};

function whyNot(w: Waiting, plan: ContainerPlan, left: number): string | undefined {
  if (w.factory !== plan.factory) return `Made at ${w.factory}; this container loads at ${plan.factory}`;
  if (w.planned.ready > plan.loads) return `Ready ${dayMonth(w.planned.ready)}, after loading on ${dayMonth(plan.loads)}`;
  if (w.planned.weightKg > left) return `${kg(w.planned.weightKg)}; ${kg(left)} left in this container`;
  return undefined;
}

/** One container's page, or null when there is no such container. */
export function containerPage(data: CrmData, plans: ContainerPlans, number: number, today: string): ContainerView | null {
  const c = containersPage(data, today).find((x) => x.number === number);
  if (!c) return null;
  const plan = plans.plans.find((p) => p.number === number);
  const column = columnOf(c, plan, c.inWarehouse);
  const lines = plan?.lines ?? [];
  const weightKg = total(lines, "weightKg");
  const loading = column === "planning" || column === "confirmed";

  const jobLoads: JobLoad[] = lines.map((line) => {
    const job = data.jobs.find((j) => j.id === line.jobId);
    const status = column ? STATUS[column] : "Installed";
    return {
      ...line,
      job,
      status: status === "In warehouse" && job?.installation.status === "installed" ? "Installed" : status,
      shown: shownLoad(line),
      differs: (["crates", "weightKg", "ready"] as const).filter((f) => line.confirmed && line.confirmed[f] !== line.planned[f]),
    };
  });

  // The jobs that fit first, then the rest; soonest ready first within each.
  const candidates: Candidate[] =
    loading && plan
      ? plans.waiting
          .map((w) => ({ ...w, why: whyNot(w, plan, WEIGHT_LIMIT_KG - weightKg) }))
          .sort((a, b) => Number(Boolean(a.why)) - Number(Boolean(b.why)) || a.planned.ready.localeCompare(b.planned.ready) || a.code.localeCompare(b.code))
      : [];

  return {
    container: { number: c.number, status: c.status, since: c.since },
    factory: plan?.factory,
    column,
    figures: {
      stage: column ? COLUMNS.find((x) => x.id === column)!.title : "Emptied",
      loads: plan?.loads,
      confirmed: plan?.confirmed,
      daysToLoading: loading && plan ? daysBetween(today, plan.loads) : undefined,
      jobs: lines.length,
      crates: total(lines, "crates"),
      weightKg,
      full: fullness(weightKg),
    },
    lines: jobLoads,
    candidates,
    changes: [...(plan?.changes ?? [])].sort((a, b) => b.date.localeCompare(a.date)),
    due: c.status === "shipped" ? addDays(c.since, DAYS_AT_SEA) : undefined,
    badge: column ? badgeFor(column, c, plan, today) : undefined,
  };
}
