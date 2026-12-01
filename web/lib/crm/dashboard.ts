// The CRM's start dashboards: what each role needs to act on, worked out from the jobs.
// No database yet: the page passes sample jobs (sample.ts). Dates are "YYYY-MM-DD".

export type Role = "owner" | "office" | "drafter" | "site" | "production";

export const ROLES: readonly { id: Role; label: string }[] = [
  { id: "owner", label: "Owner" },
  { id: "office", label: "Office" },
  { id: "drafter", label: "Drafter" },
  { id: "site", label: "Site and installation" },
  { id: "production", label: "Production and ordering" },
];

export type Stage = "active" | "installed" | "completed" | "cancelled";

export const STAGES: readonly { id: Stage; label: string }[] = [
  { id: "active", label: "Active" },
  { id: "installed", label: "Installed, chasing payment" },
  { id: "completed", label: "Completed" },
  { id: "cancelled", label: "Cancelled" },
];

/** One production track: where it stands and the day it got there. */
export type Track<S extends string> = { status: S; since: string };

type ItemStatus = "not_needed" | "to_order" | "ordered" | "received" | "sent_for_approval" | "approved";

export type Job = {
  id: string;
  /** The family name the job goes by. */
  family: string;
  contact: string;
  phone: string;
  cemetery: string;
  section: string;
  grave: string;
  stage: Stage;
  contractDate: string;
  priceCents: number;
  payments: { amountCents: number; date: string; method: string }[];
  drawings: Track<"not_started" | "sent" | "approved" | "changes_requested">;
  lettering: Track<"waiting" | "provided" | "layout_sent" | "approved" | "changes_requested">;
  photo: Track<ItemStatus>;
  icon: Track<ItemStatus>;
  measurement: Track<"to_do" | "done"> & { footings: boolean };
  permit: Track<"not_applied" | "applied" | "approved">;
  order: Track<"not_ordered" | "ordered"> & { code?: string };
  installation: { status: "not_scheduled" | "scheduled" | "installed"; date?: string };
  /** The shipping container from China the job travels in. */
  container?: number;
};

export type Container = { number: number; status: "loading" | "shipped" | "arrived"; since: string };

export type Row = { job: Job; days: number; note?: string };
export type List = { id: string; title: string; days: string; empty: string; rows: Row[] };
export type Figure = { id: string; label: string; value: string; detail?: string };
export type ContainerRow = Container & { jobs: Job[]; permitsMissing: number };

export type Dashboard = {
  figures: Figure[];
  lists: List[];
  stages?: { stage: Stage; label: string; count: number }[];
  containers?: { title: string; rows: ContainerRow[] };
};

export type CrmData = { jobs: Job[]; containers: Container[] };

/** Only these roles see prices and payments. */
const SEES_MONEY: readonly Role[] = ["owner", "office"];
export const seesMoney = (role: Role) => SEES_MONEY.includes(role);

/**
 * The jobs as they may reach this role's browser. Hiding money on screen is not enough: whatever the
 * page passes to the client can be read there, so roles without money get no prices or payments.
 */
export function dataFor(role: Role, data: CrmData): CrmData {
  if (seesMoney(role)) return data;
  return { ...data, jobs: data.jobs.map((job) => ({ ...job, priceCents: 0, payments: [] })) };
}

const DAY = 24 * 60 * 60 * 1000;
const time = (date: string) => Date.parse(`${date}T00:00:00Z`);
/** Whole days from `from` to `to`. */
export const daysBetween = (from: string, to: string) => Math.round((time(to) - time(from)) / DAY);

const AUD = new Intl.NumberFormat("en-AU", {
  style: "currency",
  currency: "AUD",
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});
export const money = (cents: number) => AUD.format(cents / 100);

export const paid = (job: Job) => job.payments.reduce((sum, p) => sum + p.amountCents, 0);
export const balance = (job: Job) => job.priceCents - paid(job);

const open = (job: Job) => job.stage === "active" || job.stage === "installed";

/** A list of open jobs, the longest-waiting first. */
function list(
  id: string,
  title: string,
  days: string,
  empty: string,
  jobs: Job[],
  pick: (job: Job) => { since: string; note?: string } | null | undefined | false,
  today: string,
): List {
  const rows: Row[] = [];
  for (const job of jobs.filter(open)) {
    const hit = pick(job);
    if (hit) rows.push({ job, days: daysBetween(hit.since, today), note: hit.note });
  }
  rows.sort((a, b) => b.days - a.days || a.job.family.localeCompare(b.job.family));
  return { id, title, days, empty, rows };
}

const waiting = (s: Track<string>, statuses: string[]) => statuses.includes(s.status);

/** "Photo", "Icon" or "Photo and icon", for the items in the given status. */
function items(job: Job, status: ItemStatus): { since: string; note: string } | null {
  const photo = job.photo.status === status;
  const icon = job.icon.status === status;
  if (!photo && !icon) return null;
  const since = photo && icon ? (job.photo.since < job.icon.since ? job.photo.since : job.icon.since) : photo ? job.photo.since : job.icon.since;
  return { since, note: photo && icon ? "Photo and icon" : photo ? "Photo" : "Icon" };
}

function installedOn(job: Job): string | undefined {
  return job.installation.status === "installed" ? job.installation.date : undefined;
}

function containerRows(data: CrmData, status: Container["status"]): ContainerRow[] {
  return data.containers
    .filter((c) => c.status === status)
    .sort((a, b) => a.number - b.number)
    .map((c) => {
      const jobs = data.jobs.filter((j) => open(j) && j.container === c.number);
      return { ...c, jobs, permitsMissing: jobs.filter((j) => j.permit.status === "not_applied").length };
    });
}

export function dashboard(role: Role, data: CrmData, today: string): Dashboard {
  const { jobs } = data;

  if (role === "owner") {
    const live = jobs.filter((j) => j.stage !== "cancelled");
    const overdue = list("overdue", "Overdue payments", "Days since installed", "No payment is overdue.", jobs, (j) => {
      const installed = installedOn(j);
      return installed && balance(j) > 0 && daysBetween(installed, today) > 14
        ? { since: installed, note: `Balance ${money(balance(j))}` }
        : null;
    }, today);
    const month = today.slice(0, 7);
    const signed = live.filter((j) => j.contractDate.slice(0, 7) === month);
    const contracts = list("new-contracts", "Contracts this month", "Days since signed", "No contracts signed this month.", jobs, (j) =>
      j.contractDate.slice(0, 7) === month ? { since: j.contractDate, note: money(j.priceCents) } : null, today);
    const onTheWay = containerRows(data, "shipped");
    return {
      figures: [
        { id: "owed", label: "Owed to us", value: money(live.reduce((s, j) => s + Math.max(0, balance(j)), 0)) },
        {
          id: "overdue",
          label: "Overdue",
          value: String(overdue.rows.length),
          detail: money(overdue.rows.reduce((s, r) => s + balance(r.job), 0)),
        },
        { id: "contracts", label: "Contracts this month", value: String(signed.length), detail: money(signed.reduce((s, j) => s + j.priceCents, 0)) },
        {
          id: "on-the-way",
          label: "Containers on the way",
          value: String(onTheWay.length),
          detail: `${onTheWay.reduce((s, c) => s + c.jobs.length, 0)} jobs`,
        },
      ],
      lists: [overdue, contracts],
      stages: STAGES.map(({ id, label }) => ({ stage: id, label, count: jobs.filter((j) => j.stage === id).length })),
      containers: { title: "Containers on the way", rows: onTheWay },
    };
  }

  if (role === "office") {
    return {
      figures: [],
      lists: [
        list("drawings-awaiting", "Drawings waiting for the client", "Days since sent", "No drawings are waiting for a client.", jobs,
          (j) => waiting(j.drawings, ["sent"]) && { since: j.drawings.since }, today),
        list("lettering-awaiting", "Lettering waiting for the client", "Days waiting", "No lettering is waiting for a client.", jobs,
          (j) => waiting(j.lettering, ["waiting", "layout_sent"]) && {
            since: j.lettering.since,
            note: j.lettering.status === "waiting" ? "Lettering not received" : "Layout sent",
          }, today),
        list("photos-awaiting", "Photos and icons waiting for approval", "Days since sent", "No photo or icon is waiting for approval.", jobs,
          (j) => items(j, "sent_for_approval"), today),
        list("payments-to-chase", "Payments to chase", "Days since installed", "No payments to chase.", jobs, (j) =>
          j.stage === "installed" && balance(j) > 0 && {
            since: installedOn(j) ?? j.contractDate,
            note: `Balance ${money(balance(j))}`,
          }, today),
        list("permits-awaiting", "Permits waiting for the cemetery", "Days since applied", "No permit is waiting for the cemetery.", jobs,
          (j) => waiting(j.permit, ["applied"]) && { since: j.permit.since }, today),
      ],
    };
  }

  if (role === "drafter") {
    return {
      figures: [],
      lists: [
        list("drawings-to-make", "Drawings to make", "Days waiting", "No drawings to make.", jobs,
          (j) => waiting(j.drawings, ["not_started", "changes_requested"]) && {
            since: j.drawings.since,
            note: j.drawings.status === "changes_requested" ? "Client asked for changes" : "New job",
          }, today),
        list("layouts-to-make", "Lettering layouts to make", "Days waiting", "No lettering layouts to make.", jobs,
          (j) => waiting(j.lettering, ["provided", "changes_requested"]) && {
            since: j.lettering.since,
            note: j.lettering.status === "changes_requested" ? "Client asked for changes" : "Lettering received",
          }, today),
      ],
    };
  }

  if (role === "site") {
    const arrived = new Map(data.containers.filter((c) => c.status === "arrived").map((c) => [c.number, c]));
    return {
      figures: [],
      lists: [
        list("measurements", "Site measurements to do", "Days waiting", "No site measurements to do.", jobs,
          (j) => waiting(j.measurement, ["to_do"]) && { since: j.measurement.since }, today),
        list("footings", "Jobs that need footings", "Days since measured", "No job needs footings.", jobs,
          (j) => j.measurement.status === "done" && j.measurement.footings && j.installation.status !== "installed" && {
            since: j.measurement.since,
          }, today),
        list("ready-to-install", "Ready to install", "Days since arrived", "Nothing is ready to install.", jobs, (j) => {
          const box = j.container === undefined ? undefined : arrived.get(j.container);
          return box && j.permit.status === "approved" && j.installation.status === "not_scheduled"
            ? { since: box.since, note: `Container ${box.number}` }
            : null;
        }, today),
        soonestFirst(
          list("installations-booked", "Installations in the next 14 days", "Days to go", "No installations booked in the next 14 days.", jobs,
            (j) => {
              const date = j.installation.date;
              const ahead = date ? daysBetween(today, date) : -1;
              return j.installation.status === "scheduled" && date && ahead >= 0 && ahead <= 14 ? { since: date } : null;
            }, today),
        ),
      ],
    };
  }

  // Production and ordering.
  return {
    figures: [],
    lists: [
      list("ready-to-order", "Ready to order from China", "Days waiting", "Nothing is ready to order.", jobs,
        (j) => j.order.status === "not_ordered" && j.drawings.status === "approved" && j.lettering.status === "approved" &&
          j.measurement.status === "done" && {
            since: [j.drawings.since, j.lettering.since, j.measurement.since].sort().at(-1)!,
          }, today),
      list("photos-to-order", "Photos and icons to order", "Days waiting", "No photos or icons to order.", jobs,
        (j) => items(j, "to_order"), today),
    ],
    containers: { title: "Containers being loaded", rows: containerRows(data, "loading") },
  };
}

/** The booked list counts days to go: turn "days since" into days ahead and put the soonest first. */
function soonestFirst(l: List): List {
  const rows = l.rows.map((r) => ({ ...r, days: -r.days }));
  rows.sort((a, b) => a.days - b.days || a.job.family.localeCompare(b.job.family));
  return { ...l, rows };
}
