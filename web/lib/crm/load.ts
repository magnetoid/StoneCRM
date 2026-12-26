// The database's records read back into the shapes the pages and their rules take (dashboard.ts,
// records.ts, containers.ts). A few queries per loader, joined here. Nothing is worked out: a stage, a
// balance or a count is the rules' work. An optional field with nothing in it is left out, not null.

import { and, asc, desc, eq, inArray, isNull } from "drizzle-orm";
import type { Database } from "../db/index.ts";
import { appointment, client, container, factory, factoryChange, job, lead, loadLine, note, payment, proposal, stockHold, stockItem } from "../db/schema.ts";
import type { ContainerPlans, PlanLine } from "./containers.ts";
import type { Container, CrmData, Job, Making } from "./dashboard.ts";
import { numberOf, shown } from "./ids.ts";
import type { Enquiry, JobDetail, Note, StockItem, Supplier } from "./records.ts";
import { dayInSydney } from "./today.ts";

/** The rows under each key, keeping their order. */
function grouped<T>(rows: readonly T[], key: (row: T) => string): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const row of rows) {
    const group = groups.get(key(row));
    if (group) group.push(row);
    else groups.set(key(row), [row]);
  }
  return groups;
}

async function factoryNames(db: Database): Promise<(id: string) => string> {
  const names = new Map((await db.select({ id: factory.id, name: factory.name }).from(factory)).map((f) => [f.id, f.name]));
  return (id) => {
    const name = names.get(id);
    if (name === undefined) throw new Error(`No factory has the id "${id}".`);
    return name;
  };
}

/** The job with the factories, from the columns its status fills. */
function makingOf(row: typeof job.$inferSelect, factoryName: (id: string) => string): Making | undefined {
  if (!row.makingStatus) return undefined;
  const since = row.makingSince!;
  switch (row.makingStatus) {
    case "tender":
      return { status: "tender", since, askedOf: (row.makingAsked ?? []).map(factoryName), replies: row.makingReplies ?? 0 };
    case "accepted":
      return { status: "accepted", since, factory: factoryName(row.makingFactoryId!), starts: row.makingStarts! };
    case "working":
      return {
        status: "working",
        since,
        factory: factoryName(row.makingFactoryId!),
        readyBy: row.makingReadyBy!,
        ...(row.makingAttention !== null ? { attention: row.makingAttention } : {}),
      };
  }
}

/** A container still with us, planned or confirmed, is `loading` to the line and the dashboards. */
const containerStatus = (stored: (typeof container.$inferSelect)["status"]): Container["status"] =>
  stored === "planning" || stored === "confirmed" ? "loading" : stored;

/** Every job and container, by number. */
export async function loadCrm(db: Database): Promise<CrmData> {
  const [jobRows, paymentRows, containerRows, factoryName] = await Promise.all([
    db
      .select({ job, client, containerNumber: container.number })
      .from(job)
      .innerJoin(client, eq(job.clientId, client.id))
      // A job travels once, so these joins never repeat it.
      .leftJoin(loadLine, eq(loadLine.jobId, job.id))
      .leftJoin(container, eq(loadLine.containerId, container.id))
      .orderBy(asc(job.number)),
    db.select().from(payment).where(isNull(payment.voidedAt)).orderBy(asc(payment.day), asc(payment.seq)),
    db.select().from(container).orderBy(asc(container.number)),
    factoryNames(db),
  ]);
  const payments = grouped(paymentRows, (p) => p.jobId);

  const jobs = jobRows.map(({ job: j, client: c, containerNumber }): Job => {
    const making = makingOf(j, factoryName);
    return {
      id: shown("J", j.number),
      clientId: shown("C", c.number),
      family: c.family,
      contact: c.contact,
      phone: c.phone,
      email: c.email,
      cemetery: j.cemetery,
      section: j.section,
      grave: j.grave,
      stage: j.stage,
      contractDate: j.contractDate,
      priceCents: j.priceCents,
      payments: (payments.get(j.id) ?? []).map((p) => ({ amountCents: p.amountCents, date: p.day, method: p.method })),
      drawings: { status: j.drawingsStatus, since: j.drawingsSince },
      lettering: { status: j.letteringStatus, since: j.letteringSince },
      photo: { status: j.photoStatus, since: j.photoSince },
      icon: { status: j.iconStatus, since: j.iconSince },
      measurement: {
        status: j.measurementStatus,
        since: j.measurementSince,
        footings: j.footings,
        ...(j.measurementBooked !== null ? { booked: j.measurementBooked } : {}),
      },
      permit: { status: j.permitStatus, since: j.permitSince },
      order: { status: j.orderStatus, since: j.orderSince, ...(j.orderCode !== null ? { code: j.orderCode } : {}) },
      installation: { status: j.installationStatus, ...(j.installationDate !== null ? { date: j.installationDate } : {}) },
      ...(containerNumber !== null ? { container: containerNumber } : {}),
      ...(making ? { making } : {}),
    };
  });

  return { jobs, containers: containerRows.map((c) => ({ number: c.number, status: containerStatus(c.status), since: c.since })) };
}

/** The leads on the line (not yet won or lost), by number. */
export async function loadLeads(db: Database): Promise<Enquiry[]> {
  const onTheLine = ["new", "called", "appointment", "proposal"] as const;
  const [leadRows, appointments, proposals] = await Promise.all([
    db
      .select({ lead, client })
      .from(lead)
      .innerJoin(client, eq(lead.clientId, client.id))
      .where(inArray(lead.standing, [...onTheLine]))
      .orderBy(asc(lead.number)),
    db.select().from(appointment).where(eq(appointment.state, "coming")).orderBy(asc(appointment.day), asc(appointment.time)),
    db.select().from(proposal).where(eq(proposal.state, "pending")).orderBy(desc(proposal.sent), desc(proposal.createdAt)),
  ]);
  // With more than one, the soonest appointment and the latest proposal.
  const coming = grouped(appointments, (a) => a.leadId);
  const pending = grouped(proposals, (p) => p.leadId);

  return leadRows.map(({ lead: l, client: c }): Enquiry => {
    const standing = l.standing as Enquiry["standing"];
    // Only an appointment lead carries an appointment, only a proposal lead a proposal (records.ts).
    const visit = standing === "appointment" ? coming.get(l.id)?.[0] : undefined;
    const offer = standing === "proposal" ? pending.get(l.id)?.[0] : undefined;
    return {
      id: shown("L", l.number),
      family: c.family,
      contact: c.contact,
      phone: c.phone,
      since: l.cameIn,
      note: l.note,
      source: l.source,
      standing,
      ...(visit ? { appointment: { date: visit.day, time: visit.time, kind: visit.kind } } : {}),
      ...(offer ? { proposal: { what: offer.what, sent: offer.sent, amountCents: offer.amountCents } } : {}),
    };
  });
}

/**
 * Every container's plan, and the jobs waiting for a container. A container with no loading day yet has
 * no plan: the rules show it as "Loading date to set".
 */
export async function loadContainerPlans(db: Database): Promise<ContainerPlans> {
  const [containerRows, lineRows, changeRows, factoryName] = await Promise.all([
    db.select().from(container).orderBy(asc(container.number)),
    db
      .select({ line: loadLine, number: job.number, orderCode: job.orderCode, stage: job.stage })
      .from(loadLine)
      .innerJoin(job, eq(loadLine.jobId, job.id))
      .orderBy(asc(job.number)),
    db.select().from(factoryChange).orderBy(asc(factoryChange.seq)),
    factoryNames(db),
  ]);
  const lines = grouped(lineRows, (r) => r.line.containerId ?? "");
  const changes = grouped(changeRows, (c) => c.containerId);

  const planLine = ({ line, number, orderCode }: (typeof lineRows)[number]): PlanLine => ({
    jobId: shown("J", number),
    // The factory knows a job by its order code; one without a code goes by the job's id.
    code: orderCode ?? shown("J", number),
    product: line.product,
    planned: { crates: line.plannedCrates, weightKg: line.plannedWeightKg, ready: line.plannedReady },
    // The table holds all three confirmed figures or none.
    ...(line.confirmedCrates !== null
      ? { confirmed: { crates: line.confirmedCrates, weightKg: line.confirmedWeightKg!, ready: line.confirmedReady! } }
      : {}),
  });

  return {
    plans: containerRows.flatMap((c) =>
      c.loadsOn === null
        ? []
        : [
            {
              number: c.number,
              factory: factoryName(c.factoryId),
              loads: c.loadsOn,
              ...(c.confirmedOn !== null ? { confirmed: c.confirmedOn } : {}),
              lines: (lines.get(c.id) ?? []).map(planLine),
              changes: (changes.get(c.id) ?? []).map((ch) => ({
                date: ch.day,
                from: ch.fromSide,
                what: ch.what,
                standing: ch.standing,
                ...(ch.replyDay !== null ? { reply: { date: ch.replyDay, text: ch.replyText! } } : {}),
              })),
            },
          ],
    ),
    // A job that is cancelled or completed waits for nothing.
    waiting: lineRows
      .filter((r) => r.line.containerId === null && r.stage !== "cancelled" && r.stage !== "completed")
      .map((r) => ({ ...planLine(r), factory: factoryName(r.line.factoryId) })),
  };
}

/** What is in the yard, by number, with the jobs each item is set aside for. */
export async function loadStock(db: Database): Promise<StockItem[]> {
  const [items, holds] = await Promise.all([
    db.select().from(stockItem).orderBy(asc(stockItem.number)),
    db
      .select({ itemId: stockHold.stockItemId, number: job.number })
      .from(stockHold)
      .innerJoin(job, eq(stockHold.jobId, job.id))
      .orderBy(asc(job.number)),
  ]);
  const held = grouped(holds, (h) => h.itemId);
  return items.map((i) => ({
    id: shown("S", i.number),
    kind: i.kind,
    material: i.material,
    // The table holds all three sizes or none.
    ...(i.widthMm !== null ? { sizeMm: [i.widthMm, i.depthMm!, i.heightMm!] as [number, number, number] } : {}),
    onHand: i.onHand,
    onOrder: i.onOrder,
    setAsideFor: (held.get(i.id) ?? []).map((h) => shown("J", h.number)),
  }));
}

/** The factories and other suppliers, by number. */
export async function loadSuppliers(db: Database): Promise<Supplier[]> {
  const rows = await db.select().from(factory).orderBy(asc(factory.number));
  return rows.map((f) => ({
    id: shown("F", f.number),
    name: f.name,
    supplies: f.supplies,
    place: f.place,
    contact: f.contact,
    phone: f.phone,
    email: f.email,
    leadWeeks: f.leadWeeks,
    onOrder: f.openOrders,
  }));
}

const ROLE_LABEL: Record<(typeof note.$inferSelect)["authorRole"], Note["by"]> = {
  owner: "Owner",
  office: "Office",
  drafter: "Drafter",
  site: "Site",
  production: "Production",
};

/** What one job's record holds beyond its tracks, or null when `id` is not a job's. */
export async function loadJobDetail(db: Database, id: string): Promise<JobDetail | null> {
  const number = numberOf("J", id);
  if (number === null) return null;
  const [[found], notes] = await Promise.all([
    db.select().from(job).where(eq(job.number, number)),
    db
      .select({ text: note.text, authorRole: note.authorRole, writtenAt: note.writtenAt })
      .from(note)
      .innerJoin(job, and(eq(note.jobId, job.id), eq(job.number, number)))
      .orderBy(desc(note.writtenAt), desc(note.id)),
  ]);
  if (!found) return null;
  return {
    deceased: found.deceased,
    died: found.died ?? "",
    stone: found.stone,
    pieces: found.pieces,
    lettering: found.lettering,
    notes: notes.map((n) => ({ date: dayInSydney(n.writtenAt), by: ROLE_LABEL[n.authorRole], text: n.text })),
  };
}
