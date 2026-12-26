// The practice records: the invented sample written into the database's tables, so the staff have
// something to try the app on, and the way to clear them away again before the company's own records
// come in (docs/superpowers/specs/2026-12-26-real-records-design.md). Dates are counted from `today`.

import { getTableName, sql } from "drizzle-orm";
import { addDays, type Container } from "../../web/lib/crm/dashboard.ts";
import type { ContainerPlan, Load } from "../../web/lib/crm/containers.ts";
import type { Database } from "../../web/lib/db/index.ts";
import {
  appointment, client, container, factory, factoryChange, history, job, lead, loadLine, note, payment, proposal, stockHold, stockItem,
} from "../../web/lib/db/schema.ts";
import { FACTORIES, sampleData, sampleEnquiries, sampleStock, sampleSuppliers } from "./sample.ts";
import { DAYS_WITH_CUSTOMS, sampleContainerPlans } from "./sample-containers.ts";
import { sampleDetail } from "./sample-detail.ts";

/** Who the history of a practice record says made it. */
const BY = "Practice record";

type Family = { family: string; contact: string; phone: string; email?: string };

/** One client per family name, in the order the names first appear: the jobs', then the leads'. */
export function clientsOf(jobs: readonly Family[], leads: readonly Family[]): Required<Family>[] {
  const clients = new Map<string, Required<Family>>();
  for (const { family, contact, phone, email = "" } of [...jobs, ...leads]) {
    if (!clients.has(family)) clients.set(family, { family, contact, phone, email });
  }
  return [...clients.values()];
}

/** "job-012" → 12: the running number a sample record gets. */
const numberOf = (id: string) => Number(id.split("-")[1]);

/** The value an earlier step of the fill put under `key`. */
function found<T>(map: ReadonlyMap<string, T>, key: string): T {
  const value = map.get(key);
  if (value === undefined) throw new Error(`The sample names "${key}", which it doesn't have.`);
  return value;
}

/** The days a sample container got to each step, as far as it has got. */
function stepDays(c: Container, plan: ContainerPlan) {
  const gone = c.status !== "loading";
  return {
    status: c.status !== "loading" ? c.status : plan.confirmed ? ("confirmed" as const) : ("planning" as const),
    since: c.since,
    loadsOn: plan.loads,
    confirmedOn: plan.confirmed,
    shippedOn: gone ? addDays(plan.loads, 1) : null,
    customsOn: c.status === "customs" ? c.since : c.status === "arrived" ? addDays(c.since, -DAYS_WITH_CUSTOMS) : null,
    arrivedOn: c.status === "arrived" ? c.since : null,
  };
}

const planned = (load: Load) => ({ plannedCrates: load.crates, plannedWeightKg: load.weightKg, plannedReady: load.ready });
const confirmed = (load?: Load) => load && { confirmedCrates: load.crates, confirmedWeightKg: load.weightKg, confirmedReady: load.ready };

/** Whether there is any job: the fill only goes into a database without one. */
export async function hasJobs(db: Database): Promise<boolean> {
  return (await db.select({ id: job.id }).from(job).limit(1)).length > 0;
}

/** Writes the whole sample, or nothing. Refuses a database that already has jobs. */
export async function fillDemo(db: Database, today: string): Promise<{ clients: number; leads: number; jobs: number; containers: number }> {
  const data = sampleData(today);
  const leads = sampleEnquiries(today);
  const { plans, waiting } = sampleContainerPlans(data, today);
  const stock = sampleStock();
  const suppliers = sampleSuppliers();
  const clients = clientsOf(data.jobs, leads);

  const newId = () => crypto.randomUUID();
  const clientIds = new Map(clients.map((c) => [c.family, newId()]));
  const factoryIds = new Map(suppliers.map((f) => [f.name, newId()]));
  const jobIds = new Map(data.jobs.map((j) => [j.id, newId()]));
  const leadIds = new Map(leads.map((l) => [l.id, newId()]));
  const stockIds = new Map(stock.map((i) => [i.id, newId()]));
  const containerIds = new Map(data.containers.map((c) => [String(c.number), newId()]));
  const containerId = (number: number) => found(containerIds, String(number));
  const planOf = new Map(plans.map((p) => [String(p.number), p]));

  await db.transaction(async (tx) => {
    if (await hasJobs(tx)) throw new Error("This database already has jobs.");

    await tx.insert(client).values(clients.map((c, i) => ({ id: found(clientIds, c.family), number: i + 1, ...c })));

    await tx.insert(factory).values(
      suppliers.map(({ id, onOrder, ...supplier }) => ({
        ...supplier,
        id: found(factoryIds, supplier.name),
        number: numberOf(id),
        openOrders: onOrder,
        makesMonuments: (FACTORIES as readonly string[]).includes(supplier.name),
      })),
    );

    await tx.insert(job).values(
      data.jobs.map((j) => {
        const detail = sampleDetail(j, stock);
        const m = j.making;
        return {
          id: found(jobIds, j.id),
          number: numberOf(j.id),
          clientId: found(clientIds, j.family),
          cemetery: j.cemetery,
          section: j.section,
          grave: j.grave,
          stage: j.stage,
          contractDate: j.contractDate,
          priceCents: j.priceCents,
          deceased: detail.deceased,
          died: detail.died || null,
          stone: detail.stone,
          pieces: detail.pieces,
          lettering: detail.lettering,
          drawingsStatus: j.drawings.status,
          drawingsSince: j.drawings.since,
          letteringStatus: j.lettering.status,
          letteringSince: j.lettering.since,
          photoStatus: j.photo.status,
          photoSince: j.photo.since,
          iconStatus: j.icon.status,
          iconSince: j.icon.since,
          measurementStatus: j.measurement.status,
          measurementSince: j.measurement.since,
          footings: j.measurement.footings,
          measurementBooked: j.measurement.booked,
          permitStatus: j.permit.status,
          permitSince: j.permit.since,
          orderStatus: j.order.status,
          orderSince: j.order.since,
          orderCode: j.order.code,
          installationStatus: j.installation.status,
          installationDate: j.installation.date,
          makingStatus: m?.status,
          makingSince: m?.since,
          ...(m?.status === "tender" ? { makingAsked: m.askedOf.map((name) => found(factoryIds, name)), makingReplies: m.replies } : {}),
          ...(m?.status === "accepted" ? { makingFactoryId: found(factoryIds, m.factory), makingStarts: m.starts } : {}),
          ...(m?.status === "working"
            ? { makingFactoryId: found(factoryIds, m.factory), makingReadyBy: m.readyBy, makingAttention: m.attention }
            : {}),
        };
      }),
    );

    // `seq` is given out in the order of the rows, which is the order of each job's payments.
    await tx.insert(payment).values(
      data.jobs.flatMap((j) =>
        j.payments.map((p) => ({ jobId: found(jobIds, j.id), amountCents: p.amountCents, method: p.method, day: p.date })),
      ),
    );

    // Noon UTC is the same day here and in Sydney. A job's notes come newest first, so within a day
    // each one is written a second before the one above it.
    await tx.insert(note).values(
      data.jobs.flatMap((j) => {
        const { notes } = sampleDetail(j, stock);
        return notes.map((n, i) => ({
          jobId: found(jobIds, j.id),
          text: n.text,
          authorRole: n.by.toLowerCase() as Lowercase<typeof n.by>,
          writtenAt: new Date(Date.parse(`${n.date}T12:00:00Z`) + (notes.length - 1 - i) * 1000),
        }));
      }),
    );

    await tx.insert(lead).values(
      leads.map((l) => ({
        id: found(leadIds, l.id),
        number: numberOf(l.id),
        clientId: found(clientIds, l.family),
        source: l.source,
        cameIn: l.since,
        note: l.note,
        standing: l.standing,
      })),
    );
    await tx.insert(appointment).values(
      leads.flatMap((l) => (l.appointment ? [{ leadId: found(leadIds, l.id), day: l.appointment.date, time: l.appointment.time, kind: l.appointment.kind }] : [])),
    );
    await tx.insert(proposal).values(
      leads.flatMap((l) =>
        l.proposal ? [{ leadId: found(leadIds, l.id), what: l.proposal.what, amountCents: l.proposal.amountCents!, sent: l.proposal.sent }] : [],
      ),
    );

    await tx.insert(container).values(
      data.containers.map((c) => {
        const plan = found(planOf, String(c.number));
        return { id: containerId(c.number), number: c.number, factoryId: found(factoryIds, plan.factory), ...stepDays(c, plan) };
      }),
    );
    await tx.insert(loadLine).values([
      ...plans.flatMap((p) =>
        p.lines.map((l) => ({
          jobId: found(jobIds, l.jobId),
          containerId: containerId(p.number),
          factoryId: found(factoryIds, p.factory),
          product: l.product,
          ...planned(l.planned),
          ...confirmed(l.confirmed),
        })),
      ),
      ...waiting.map((w) => ({ jobId: found(jobIds, w.jobId), factoryId: found(factoryIds, w.factory), product: w.product, ...planned(w.planned) })),
    ]);
    await tx.insert(factoryChange).values(
      plans.flatMap((p) =>
        p.changes.map((c) => ({
          containerId: containerId(p.number),
          day: c.date,
          fromSide: c.from,
          what: c.what,
          standing: c.standing,
          replyText: c.reply?.text,
          replyDay: c.reply?.date,
        })),
      ),
    );

    await tx.insert(stockItem).values(
      stock.map((item) => ({
        id: found(stockIds, item.id),
        number: numberOf(item.id),
        kind: item.kind,
        material: item.material,
        widthMm: item.sizeMm?.[0],
        depthMm: item.sizeMm?.[1],
        heightMm: item.sizeMm?.[2],
        onHand: item.onHand,
        onOrder: item.onOrder,
      })),
    );
    await tx.insert(stockHold).values(
      stock.flatMap((item) => item.setAsideFor.map((id) => ({ stockItemId: found(stockIds, item.id), jobId: found(jobIds, id) }))),
    );

    const created = (recordType: string, ids: ReadonlyMap<string, string>) =>
      [...ids.values()].map((recordId) => ({ recordType, recordId, field: "created", byName: BY }));
    await tx.insert(history).values([
      ...created("client", clientIds),
      ...created("lead", leadIds),
      ...created("job", jobIds),
      ...created("container", containerIds),
    ]);

    // The numbers above were given, so each sequence is moved past the highest of them.
    for (const table of [client, factory, job, lead, stockItem]) {
      await tx.execute(sql`select setval(pg_get_serial_sequence(${getTableName(table)}, 'number'), max(number)) from ${table}`);
    }
  });

  return { clients: clients.length, leads: leads.length, jobs: data.jobs.length, containers: data.containers.length };
}

/** Removes every record and its history, keeps the accounts, and starts the numbers again at 1. */
export async function clearDemo(db: Database): Promise<void> {
  // One statement, so all of it goes or none. Without `cascade` it can never reach the sign-in tables.
  const records = [client, factory, job, lead, appointment, proposal, payment, note, container, loadLine, factoryChange, stockItem, stockHold, history];
  await db.execute(sql`truncate table ${sql.join(records.map((table) => sql`${table}`), sql`, `)} restart identity`);
}
