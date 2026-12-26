// The CRM's start dashboards: what each role needs to act on, worked out from the jobs.
// No database yet: the page passes sample jobs (scripts/demo/sample.ts). Dates are "YYYY-MM-DD".

import { designDone, lineCounts, type LineStage } from "./line.ts";
import type { Enquiry, StockItem } from "./records.ts";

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
  /** The client the job belongs to: what /clients/<id> opens. */
  clientId: string;
  /** The family name the job goes by. */
  family: string;
  contact: string;
  phone: string;
  email: string;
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
  /** `booked`: the day a site visit is booked for, while it is still to do. */
  measurement: Track<"to_do" | "done"> & { footings: boolean; booked?: string };
  permit: Track<"not_applied" | "applied" | "approved">;
  order: Track<"not_ordered" | "ordered"> & { code?: string };
  installation: { status: "not_scheduled" | "scheduled" | "installed"; date?: string };
  /** The shipping container from China the job travels in. */
  container?: number;
  /** The job with the factories in China, before it goes in a container. */
  making?: Making;
};

/**
 * The factories' side of a job: out to tender (not ordered yet), accepted by one factory, or being made
 * there (ordered, not yet in a container). `attention`: why a job being made needs someone to look.
 */
export type Making =
  | { status: "tender"; since: string; askedOf: string[]; replies: number }
  | { status: "accepted"; since: string; factory: string; starts: string }
  | { status: "working"; since: string; factory: string; readyBy: string; attention?: string };

/** Customs comes between the water and the warehouse: a container with customs has not arrived. */
export type Container = { number: number; status: "loading" | "shipped" | "customs" | "arrived"; since: string };

export type Row = { job: Job; days: number; note?: string };
export type List = { id: string; title: string; days: string; empty: string; rows: Row[] };
/** What a colour says: done, waiting on money, overdue or late, out of play. No tone is plain grey. */
export type Tone = "good" | "warn" | "bad" | "muted";
/** `opens`: where the card goes, "#<list id>" on the same dashboard or a page from the role's menu. */
export type Figure = { id: string; label: string; value: string; detail?: string; tone?: Tone; opens?: string };
/** `due`: about when a container at sea reaches Sydney. */
export type ContainerRow = Container & { jobs: Job[]; permitsMissing: number; due?: string };
/** `id`: where a figure's `opens` lands. */
export type ContainerBlock = { id: string; title: string; rows: ContainerRow[] };
export type PlannerItem = { job: Job; what: "Installation" | "Installed" | "Site visit" };
export type PlannerDay = { date: string; past: boolean; items: PlannerItem[] };
/** What some dashboards show beside the jobs: the office's enquiries, production's stock, website visits. */
export type More = { enquiries?: Enquiry[]; stock?: StockItem[]; visits?: number };

/** One tile of the strip at the top of the owner's and office's dashboards. */
export type GlanceTile = {
  id: string;
  group: "sales" | "production";
  label: string;
  when: "last 30 days" | "now" | "this week";
  value: number;
  href?: string;
};

export type Dashboard = {
  figures: Figure[];
  lists: List[];
  /** The client's strip: the sales funnel and where production stands, for the owner and the office. */
  glance?: GlanceTile[];
  containers?: ContainerBlock[];
  enquiries?: { title: string; rows: { enquiry: Enquiry; days: number }[] };
  stock?: { title: string; rows: { item: StockItem; free: number }[] };
  /** Two weeks from Monday of this week, day by day. */
  planner?: PlannerDay[];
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

/** The leads as they may reach this role's browser: roles without money get no proposal amounts. */
export function enquiriesFor(role: Role, enquiries: Enquiry[]): Enquiry[] {
  if (seesMoney(role)) return enquiries;
  return enquiries.map((e) => (e.proposal ? { ...e, proposal: { what: e.proposal.what, sent: e.proposal.sent } } : e));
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

const SHORT = new Intl.DateTimeFormat("en-AU", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" });
/** "Thu 3 Dec". */
export const shortDate = (date: string) => SHORT.format(new Date(`${date}T00:00:00Z`)).replace(",", "");
export const addDays = (date: string, n: number) => new Date(time(date) + n * DAY).toISOString().slice(0, 10);
const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** About how long a container takes from China to Sydney. */
export const DAYS_AT_SEA = 35;
/** Stock is running low when this many or fewer are left once the jobs' set-asides are taken out. */
const LOW_STOCK = 2;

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

function containerRows(data: CrmData, statuses: Container["status"][]): ContainerRow[] {
  return data.containers
    .filter((c) => statuses.includes(c.status))
    .sort((a, b) => a.number - b.number)
    .map((c) => {
      const jobs = data.jobs.filter((j) => open(j) && j.container === c.number);
      const due = c.status === "shipped" ? addDays(c.since, DAYS_AT_SEA) : undefined;
      return { ...c, jobs, permitsMissing: jobs.filter((j) => j.permit.status === "not_applied").length, due };
    });
}

export function dashboard(role: Role, data: CrmData, today: string, more: More = {}): Dashboard {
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
    // Customs counts as on the way: its jobs have not arrived.
    const onTheWay = containerRows(data, ["shipped", "customs"]);
    return {
      figures: [
        { id: "owed", label: "Owed to us", value: money(live.reduce((s, j) => s + Math.max(0, balance(j)), 0)), opens: "/payments" },
        {
          id: "overdue",
          label: "Overdue",
          value: String(overdue.rows.length),
          detail: money(overdue.rows.reduce((s, r) => s + balance(r.job), 0)),
          tone: overdue.rows.length ? "bad" : undefined,
          opens: "#overdue",
        },
        { id: "contracts", label: "Contracts this month", value: String(signed.length), detail: money(signed.reduce((s, j) => s + j.priceCents, 0)), opens: "#new-contracts" },
        {
          id: "on-the-way",
          label: "Containers on the way",
          value: String(onTheWay.length),
          detail: `${onTheWay.reduce((s, c) => s + c.jobs.length, 0)} jobs`,
          opens: "#containers-on-the-way",
        },
      ],
      lists: [overdue, contracts],
      glance: glance(data, more, today),
      containers: [{ id: "containers-on-the-way", title: "Containers on the way", rows: onTheWay }],
    };
  }

  if (role === "office") {
    const enquiries = (more.enquiries ?? [])
      .filter((enquiry) => enquiry.standing === "new")
      .map((enquiry) => ({ enquiry, days: daysBetween(enquiry.since, today) }))
      .sort((a, b) => b.days - a.days || a.enquiry.family.localeCompare(b.enquiry.family));
    const signed = list("signed-this-week", "Signed in the last 7 days", "Days since signed", "No contracts signed in the last 7 days.", jobs,
      (j) => {
        const ago = daysBetween(j.contractDate, today);
        return ago >= 0 && ago <= 6 && { since: j.contractDate, note: money(j.priceCents) };
      }, today);
    const chase = list("payments-to-chase", "Payments to chase", "Days since installed", "No payments to chase.", jobs, (j) =>
      j.stage === "installed" && balance(j) > 0 && {
        since: installedOn(j) ?? j.contractDate,
        note: `Balance ${money(balance(j))}`,
      }, today);
    const onFamilies = jobs.filter(
      (j) =>
        open(j) &&
        (waiting(j.drawings, ["sent"]) ||
          waiting(j.lettering, ["waiting", "layout_sent"]) ||
          waiting(j.photo, ["sent_for_approval"]) ||
          waiting(j.icon, ["sent_for_approval"])),
    );
    // The three lists "Waiting on families" counts; the card opens the longest of them.
    const withFamilies = [
      list("drawings-awaiting", "Drawings waiting for the client", "Days since sent", "No drawings are waiting for a client.", jobs,
        (j) => waiting(j.drawings, ["sent"]) && { since: j.drawings.since }, today),
      list("lettering-awaiting", "Lettering waiting for the client", "Days waiting", "No lettering is waiting for a client.", jobs,
        (j) => waiting(j.lettering, ["waiting", "layout_sent"]) && {
          since: j.lettering.since,
          note: j.lettering.status === "waiting" ? "Lettering not received" : "Layout sent",
        }, today),
      list("photos-awaiting", "Photos and icons waiting for approval", "Days since sent", "No photo or icon is waiting for approval.", jobs,
        (j) => items(j, "sent_for_approval"), today),
    ];
    const longest = withFamilies.reduce((a, b) => (b.rows.length > a.rows.length ? b : a));
    return {
      figures: [
        {
          id: "enquiries",
          label: "Leads to call back",
          value: String(enquiries.length),
          detail: enquiries.length ? `Oldest ${count(enquiries[0].days, "day")}` : undefined,
          opens: "#enquiries",
        },
        {
          id: "signed-this-week",
          label: "Signed in the last 7 days",
          value: String(signed.rows.length),
          detail: money(signed.rows.reduce((s, r) => s + r.job.priceCents, 0)),
          opens: "#signed-this-week",
        },
        { id: "waiting-on-families", label: "Waiting on families", value: String(onFamilies.length), opens: `#${longest.id}` },
        {
          id: "payments-to-chase",
          label: "Payments to chase",
          value: String(chase.rows.length),
          detail: money(chase.rows.reduce((s, r) => s + balance(r.job), 0)),
          tone: chase.rows.length ? "warn" : undefined,
          opens: "#payments-to-chase",
        },
      ],
      enquiries: { title: "Leads to call back", rows: enquiries },
      glance: glance(data, more, today),
      lists: [
        ...withFamilies,
        chase,
        list("permits-awaiting", "Permits waiting for the cemetery", "Days since applied", "No permit is waiting for the cemetery.", jobs,
          (j) => waiting(j.permit, ["applied"]) && { since: j.permit.since }, today),
        signed,
      ],
    };
  }

  if (role === "drafter") {
    const drawings = list("drawings-to-make", "Drawings to make", "Days waiting", "No drawings to make.", jobs,
      (j) => waiting(j.drawings, ["not_started", "changes_requested"]) && {
        since: j.drawings.since,
        note: j.drawings.status === "changes_requested" ? "Client asked for changes" : "New job",
      }, today);
    const layouts = list("layouts-to-make", "Lettering layouts to make", "Days waiting", "No lettering layouts to make.", jobs,
      (j) => waiting(j.lettering, ["provided", "changes_requested"]) && {
        since: j.lettering.since,
        note: j.lettering.status === "changes_requested" ? "Client asked for changes" : "Lettering received",
      }, today);
    const out = list("with-families", "Waiting for the family", "Days since sent", "Nothing is out with a family.", jobs, (j) =>
      j.drawings.status === "sent"
        ? { since: j.drawings.since, note: "Drawings" }
        : j.lettering.status === "layout_sent" && { since: j.lettering.since, note: "Lettering layout" }, today);
    const longest = [
      ...drawings.rows.map((row) => ({ row, what: "drawings" })),
      ...layouts.rows.map((row) => ({ row, what: "lettering layout" })),
    ].sort((a, b) => b.row.days - a.row.days)[0];
    return {
      figures: [
        { id: "drawings-to-make", label: "Drawings to make", value: String(drawings.rows.length), opens: "#drawings-to-make" },
        { id: "layouts-to-make", label: "Lettering layouts to make", value: String(layouts.rows.length), opens: "#layouts-to-make" },
        { id: "with-families", label: "Waiting for families", value: String(out.rows.length), opens: "#with-families" },
        {
          id: "longest-wait",
          label: "Longest wait",
          value: longest ? count(longest.row.days, "day") : "None",
          detail: longest ? `${longest.row.job.family}, ${longest.what}` : undefined,
        },
      ],
      lists: [drawings, layouts, out],
    };
  }

  if (role === "site") {
    const arrived = new Map(data.containers.filter((c) => c.status === "arrived").map((c) => [c.number, c]));
    const measurements = list("measurements", "Site measurements to do", "Days waiting", "No site measurements to do.", jobs,
      (j) => waiting(j.measurement, ["to_do"]) && {
        since: j.measurement.since,
        note: j.measurement.booked ? `Booked ${shortDate(j.measurement.booked)}` : "Not booked yet",
      }, today);
    const footings = list("footings", "Jobs that need footings", "Days since measured", "No job needs footings.", jobs,
      (j) => j.measurement.status === "done" && j.measurement.footings && j.installation.status !== "installed" && {
        since: j.measurement.since,
      }, today);
    const ready = list("ready-to-install", "Ready to install", "Days since arrived", "Nothing is ready to install.", jobs, (j) => {
      const box = j.container === undefined ? undefined : arrived.get(j.container);
      return box && j.permit.status === "approved" && j.installation.status === "not_scheduled"
        ? { since: box.since, note: `Container ${box.number}` }
        : null;
    }, today);
    const booked = (within: number) =>
      soonestFirst(
        list("installations-booked", `Installations in the next ${within} days`, "Days to go", `No installations booked in the next ${within} days.`, jobs,
          (j) => {
            const date = j.installation.date;
            const ahead = date ? daysBetween(today, date) : -1;
            return j.installation.status === "scheduled" && date && ahead >= 0 && ahead <= within ? { since: date } : null;
          }, today),
      );
    const thisWeek = booked(6);
    const visits = measurements.rows.filter((r) => r.job.measurement.booked).length;
    return {
      figures: [
        { id: "site-visits", label: "Site visits to do", value: String(measurements.rows.length), detail: `${visits} booked`, opens: "#measurements" },
        {
          id: "installations-next-7-days",
          label: "Installations, next 7 days",
          value: String(thisWeek.rows.length),
          detail: thisWeek.rows.length ? `Next ${shortDate(thisWeek.rows[0].job.installation.date!)}` : undefined,
          opens: "#installations-booked",
        },
        { id: "ready-to-install", label: "Ready to install", value: String(ready.rows.length), opens: "#ready-to-install" },
        { id: "footings", label: "Need footings", value: String(footings.rows.length), opens: "#footings" },
      ],
      planner: planner(jobs, today),
      lists: [measurements, footings, ready, booked(14)],
    };
  }

  // Production and ordering.
  const ready = list("ready-to-order", "Ready to order from China", "Days waiting", "Nothing is ready to order.", jobs,
    (j) => j.order.status === "not_ordered" && !j.making && designDone(j) && {
        since: [j.drawings.since, j.lettering.since, j.measurement.since].sort().at(-1)!,
      }, today);
  const toOrder = list("photos-to-order", "Photos and icons to order", "Days waiting", "No photos or icons to order.", jobs,
    (j) => items(j, "to_order"), today);
  const loading = containerRows(data, ["loading"]);
  const customs = containerRows(data, ["customs"]);
  const atSea = containerRows(data, ["shipped"]);
  const next = atSea.map((c) => c.due!).sort()[0];
  const stock = (more.stock ?? [])
    .map((item) => ({ item, free: item.onHand - item.setAsideFor.length }))
    .filter((r) => r.free <= LOW_STOCK)
    .sort((a, b) => a.free - b.free || a.item.kind.localeCompare(b.item.kind) || a.item.material.localeCompare(b.item.material));
  return {
    figures: [
      { id: "ready-to-order", label: "Ready to order", value: String(ready.rows.length), opens: "#ready-to-order" },
      { id: "items-to-order", label: "Photos and icons to order", value: String(toOrder.rows.length), opens: "#photos-to-order" },
      {
        id: "loading",
        label: "Containers loading",
        value: String(loading.length),
        detail: count(loading.reduce((s, c) => s + c.jobs.length, 0), "job"),
        opens: "#containers-loading",
      },
      {
        id: "on-the-water",
        label: "Containers on the water",
        value: String(atSea.length),
        detail: next === undefined ? undefined : next <= today ? "Due any day" : `Next due ${shortDate(next)}`,
        opens: "#containers-at-sea",
      },
    ],
    lists: [ready, toOrder],
    containers: [
      { id: "containers-loading", title: "Containers being loaded", rows: loading },
      { id: "containers-customs", title: "Containers with customs", rows: customs },
      { id: "containers-at-sea", title: "Containers on the water", rows: atSea },
    ],
    stock: { title: "Stock running low", rows: stock },
  };
}

/** How many rows a dashboard list shows before "Show all". The rows are sorted, so these are the worst. */
export const LIST_SHOWS = 5;
/** A list is cut only when that hides at least two rows: "Show all 6" under five rows saves nothing. */
export const isCut = (n: number) => n > LIST_SHOWS + 1;
export const topRows = <T,>(rows: T[], all: boolean): T[] => (all || !isCut(rows.length) ? rows : rows.slice(0, LIST_SHOWS));

/** The lists with rows, and the ones with nothing waiting, which share one line instead of a card each. */
export function quietLists(lists: List[]): { busy: List[]; quiet: List[] } {
  return { busy: lists.filter((l) => l.rows.length > 0), quiet: lists.filter((l) => l.rows.length === 0) };
}

/** Whether a list of containers needs its "Due about" column: any of them at sea with a due date. */
export function dueColumn(rows: ContainerRow[]): boolean {
  return rows.some((c) => c.due !== undefined);
}

const mondayOf = (date: string) => addDays(date, -((new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7));

/**
 * The client's strip: the sales funnel over the last 30 days (website visits only when there is a count),
 * then where production stands now, with installations booked or done this week, Monday to Sunday.
 */
function glance(data: CrmData, more: More, today: string): GlanceTile[] {
  const leads = more.enquiries ?? [];
  const last30 = (date: string) => {
    const d = daysBetween(date, today);
    return d >= 0 && d <= 30;
  };
  const recent = leads.filter((l) => last30(l.since));
  const line = new Map(lineCounts(data, leads).map((c) => [c.stage, c.count]));
  const now = (stage: LineStage) => line.get(stage) ?? 0;
  const monday = mondayOf(today);
  const sunday = addDays(monday, 6);
  const installs = data.jobs.filter((j) => {
    const date = j.installation.date;
    return j.stage !== "cancelled" && j.installation.status !== "not_scheduled" && date !== undefined && date >= monday && date <= sunday;
  });
  const sales = (id: string, label: string, when: GlanceTile["when"], value: number, href?: string): GlanceTile => ({ id, group: "sales", label, when, value, href });
  const making = (id: string, label: string, when: GlanceTile["when"], value: number, href: string): GlanceTile => ({ id, group: "production", label, when, value, href });
  return [
    ...(more.visits === undefined ? [] : [sales("visits", "Website visits", "last 30 days", more.visits)]),
    sales("leads", "Leads", "last 30 days", recent.length, "/leads"),
    sales("appointments", "Appointments", "last 30 days", recent.filter((l) => l.standing === "appointment" || l.standing === "proposal").length, "/leads#appointments"),
    sales("proposals", "Proposals out", "now", now("proposals"), "/proposals"),
    sales("accepted", "Accepted", "last 30 days", data.jobs.filter((j) => j.stage !== "cancelled" && last30(j.contractDate)).length, "/proposals"),
    making("design", "In design", "now", now("design"), "/designs"),
    making("manufacturer", "With manufacturer", "now", now("manufacturer"), "/manufacturing"),
    making("containers", "In containers", "now", now("container"), "/containers"),
    making("customs", "With customs", "now", now("customs"), "/containers"),
    making("warehouse", "In warehouse", "now", now("warehouse"), "/containers"),
    making("installs", "Installs", "this week", installs.length, "/installations"),
  ];
}

/** Installations and booked site visits, day by day, from Monday of this week to Sunday of next. */
function planner(jobs: Job[], today: string): PlannerDay[] {
  const monday = mondayOf(today);
  const live = jobs.filter((j) => j.stage !== "cancelled");
  return Array.from({ length: 14 }, (_, i) => {
    const date = addDays(monday, i);
    const installs: PlannerItem[] = live
      .filter((j) => j.installation.date === date && j.installation.status !== "not_scheduled")
      .map((job) => ({ job, what: job.installation.status === "installed" ? "Installed" : "Installation" }));
    const visits: PlannerItem[] = live
      .filter((j) => j.measurement.status === "to_do" && j.measurement.booked === date)
      .map((job) => ({ job, what: "Site visit" }));
    const byFamily = (a: PlannerItem, b: PlannerItem) => a.job.family.localeCompare(b.job.family);
    return { date, past: date < today, items: [...installs.sort(byFamily), ...visits.sort(byFamily)] };
  });
}

/** The booked list counts days to go: turn "days since" into days ahead and put the soonest first. */
function soonestFirst(l: List): List {
  const rows = l.rows.map((r) => ({ ...r, days: -r.days }));
  rows.sort((a, b) => a.days - b.days || a.job.family.localeCompare(b.job.family));
  return { ...l, rows };
}
