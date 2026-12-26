import { asc, count, eq, isNotNull, isNull } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";
import { confirmsClear } from "../scripts/db-demo.ts";
import { clearDemo, clientsOf, fillDemo } from "../scripts/demo/fill.ts";
import { sampleData, sampleEnquiries, sampleStock, sampleSuppliers, FACTORIES } from "../scripts/demo/sample.ts";
import { sampleContainerPlans } from "../scripts/demo/sample-containers.ts";
import { sampleDetail } from "../scripts/demo/sample-detail.ts";
import type { Database } from "../web/lib/db/index.ts";
import * as s from "../web/lib/db/schema.ts";
import { testDb } from "./helpers/test-db.ts";

const TODAY = "2026-12-01";
const data = sampleData(TODAY);
const leads = sampleEnquiries(TODAY);
const plans = sampleContainerPlans(data, TODAY);
const RECORD_TABLES = [
  s.client, s.factory, s.job, s.lead, s.appointment, s.proposal, s.payment, s.note, s.container, s.loadLine,
  s.factoryChange, s.stockItem, s.stockHold, s.history,
];

const rows = async (db: Database, table: (typeof RECORD_TABLES)[number]) => (await db.select({ n: count() }).from(table))[0].n;
const sampleNumber = (id: string) => Number(id.split("-")[1]);

describe("filling an empty database", () => {
  let db: Database;
  let counts: Awaited<ReturnType<typeof fillDemo>>;
  beforeAll(async () => {
    db = await testDb();
    counts = await fillDemo(db, TODAY);
  });

  it("stores every sample record", async () => {
    expect(counts).toEqual({
      clients: new Set([...data.jobs, ...leads].map((r) => r.family)).size,
      leads: leads.length,
      jobs: data.jobs.length,
      containers: data.containers.length,
    });
    const notes = data.jobs.reduce((n, j) => n + sampleDetail(j, sampleStock()).notes.length, 0);
    const lines = plans.plans.reduce((n, p) => n + p.lines.length, 0) + plans.waiting.length;
    expect(await rows(db, s.client)).toBe(counts.clients);
    expect(await rows(db, s.job)).toBe(data.jobs.length);
    expect(await rows(db, s.lead)).toBe(leads.length);
    expect(await rows(db, s.appointment)).toBe(leads.filter((l) => l.appointment).length);
    expect(await rows(db, s.proposal)).toBe(leads.filter((l) => l.proposal).length);
    expect(await rows(db, s.payment)).toBe(data.jobs.reduce((n, j) => n + j.payments.length, 0));
    expect(await rows(db, s.note)).toBe(notes);
    expect(await rows(db, s.container)).toBe(data.containers.length);
    expect(await rows(db, s.loadLine)).toBe(lines);
    expect(await rows(db, s.factoryChange)).toBe(plans.plans.reduce((n, p) => n + p.changes.length, 0));
    expect(await rows(db, s.factory)).toBe(sampleSuppliers().length);
    expect(await rows(db, s.stockItem)).toBe(sampleStock().length);
    expect(await rows(db, s.stockHold)).toBe(sampleStock().reduce((n, i) => n + i.setAsideFor.length, 0));
  });

  it("numbers records from the sample's ids", async () => {
    const jobs = await db.select({ number: s.job.number, cemetery: s.job.cemetery, grave: s.job.grave }).from(s.job).orderBy(asc(s.job.number));
    expect(jobs).toEqual(data.jobs.map((j) => ({ number: sampleNumber(j.id), cemetery: j.cemetery, grave: j.grave })));
    const came = await db.select({ number: s.lead.number, note: s.lead.note }).from(s.lead).orderBy(asc(s.lead.number));
    expect(came).toEqual(leads.map((l) => ({ number: sampleNumber(l.id), note: l.note })));
    const stock = await db.select({ number: s.stockItem.number, material: s.stockItem.material }).from(s.stockItem).orderBy(asc(s.stockItem.number));
    expect(stock).toEqual(sampleStock().map((i) => ({ number: sampleNumber(i.id), material: i.material })));
    const makers = await db.select({ number: s.factory.number, name: s.factory.name, makes: s.factory.makesMonuments }).from(s.factory).orderBy(asc(s.factory.number));
    expect(makers).toEqual(sampleSuppliers().map((f) => ({ number: sampleNumber(f.id), name: f.name, makes: (FACTORIES as readonly string[]).includes(f.name) })));
  });

  it("stores every field of every job", async () => {
    const stored = await db.select().from(s.job).orderBy(asc(s.job.number));
    const makers = new Map((await db.select().from(s.factory)).map((f) => [f.id, f.name]));
    const expected = data.jobs.map((j) => {
      const { notes: _, ...detail } = sampleDetail(j, sampleStock());
      const m = j.making;
      return {
        cemetery: j.cemetery, section: j.section, grave: j.grave, stage: j.stage, contractDate: j.contractDate, priceCents: j.priceCents,
        ...detail,
        drawings: j.drawings, lettering_: j.lettering, photo: j.photo, icon: j.icon, permit: j.permit,
        measurement: j.measurement, order: j.order, installation: j.installation,
        making: m ?? null,
      };
    });
    /** A column that holds nothing is a field the sample leaves out. */
    const only = <T extends object>(o: T) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null)) as T;
    expect(
      stored.map((r) => ({
        cemetery: r.cemetery, section: r.section, grave: r.grave, stage: r.stage, contractDate: r.contractDate, priceCents: r.priceCents,
        deceased: r.deceased, died: r.died ?? "", stone: r.stone, pieces: r.pieces, lettering: r.lettering,
        drawings: { status: r.drawingsStatus, since: r.drawingsSince },
        lettering_: { status: r.letteringStatus, since: r.letteringSince },
        photo: { status: r.photoStatus, since: r.photoSince },
        icon: { status: r.iconStatus, since: r.iconSince },
        permit: { status: r.permitStatus, since: r.permitSince },
        measurement: only({ status: r.measurementStatus, since: r.measurementSince, footings: r.footings, booked: r.measurementBooked }),
        order: only({ status: r.orderStatus, since: r.orderSince, code: r.orderCode }),
        installation: only({ status: r.installationStatus, date: r.installationDate }),
        making:
          r.makingStatus &&
          only({
            status: r.makingStatus, since: r.makingSince,
            askedOf: r.makingAsked?.map((id) => makers.get(id)) ?? null, replies: r.makingReplies,
            factory: r.makingFactoryId && makers.get(r.makingFactoryId), starts: r.makingStarts,
            readyBy: r.makingReadyBy, attention: r.makingAttention,
          }),
      })),
    ).toEqual(expected);
  });

  it("stores every field of the leads, stock, suppliers, load plans and factory changes", async () => {
    const came = await db.select().from(s.lead).orderBy(asc(s.lead.number));
    const booked = await db.select().from(s.appointment);
    const sent = await db.select().from(s.proposal);
    expect(
      came.map((l) => {
        const a = booked.find((row) => row.leadId === l.id);
        const p = sent.find((row) => row.leadId === l.id);
        return {
          since: l.cameIn, note: l.note, source: l.source, standing: l.standing,
          appointment: a && { date: a.day, time: a.time, kind: a.kind, state: a.state },
          proposal: p && { what: p.what, sent: p.sent, amountCents: p.amountCents, state: p.state },
        };
      }),
    ).toEqual(
      leads.map(({ since, note, source, standing, appointment, proposal }) => ({
        since, note, source, standing,
        appointment: appointment && { ...appointment, state: "coming" },
        proposal: proposal && { ...proposal, state: "pending" },
      })),
    );

    const stock = await db.select().from(s.stockItem).orderBy(asc(s.stockItem.number));
    const holds = await db.select({ item: s.stockHold.stockItemId, job: s.job.number }).from(s.stockHold).innerJoin(s.job, eq(s.stockHold.jobId, s.job.id));
    expect(
      stock.map((i) => ({
        kind: i.kind, material: i.material, sizeMm: i.widthMm === null ? undefined : [i.widthMm, i.depthMm, i.heightMm],
        onHand: i.onHand, onOrder: i.onOrder, setAsideFor: holds.filter((h) => h.item === i.id).map((h) => h.job).sort((a, b) => a - b),
      })),
    ).toEqual(sampleStock().map(({ id: _, sizeMm, setAsideFor, ...i }) => ({ ...i, sizeMm, setAsideFor: setAsideFor.map(sampleNumber) })));

    const makers = await db.select().from(s.factory).orderBy(asc(s.factory.number));
    expect(
      makers.map(({ name, supplies, place, contact, phone, email, leadWeeks, openOrders }) => ({ name, supplies, place, contact, phone, email, leadWeeks, onOrder: openOrders })),
    ).toEqual(sampleSuppliers().map(({ id: _, ...f }) => f));

    const lines = await db
      .select({ line: s.loadLine, job: s.job.number })
      .from(s.loadLine)
      .innerJoin(s.job, eq(s.loadLine.jobId, s.job.id));
    const stored = new Map(lines.map((l) => [l.job, l.line]));
    for (const l of [...plans.plans.flatMap((p) => p.lines), ...plans.waiting]) {
      const row = stored.get(sampleNumber(l.jobId))!;
      const load = "confirmed" in l ? l.confirmed : undefined;
      expect(
        [row.product, row.plannedCrates, row.plannedWeightKg, row.plannedReady, row.confirmedCrates, row.confirmedWeightKg, row.confirmedReady],
        l.jobId,
      ).toEqual([l.product, l.planned.crates, l.planned.weightKg, l.planned.ready, load?.crates ?? null, load?.weightKg ?? null, load?.ready ?? null]);
    }

    const changes = await db.select().from(s.factoryChange).orderBy(asc(s.factoryChange.seq));
    expect(
      changes.map((c) => ({
        date: c.day, from: c.fromSide, what: c.what, standing: c.standing,
        reply: c.replyDay === null ? undefined : { date: c.replyDay, text: c.replyText },
      })),
    ).toEqual(plans.plans.flatMap((p) => p.changes));
  });

  it("gives a family one client, with its own details, numbered in order of first appearance", async () => {
    const clients = await db.select().from(s.client).orderBy(asc(s.client.number));
    expect(clients.map((c) => c.number)).toEqual(clients.map((_, i) => i + 1));
    expect(clients.map((c) => c.family)).toEqual([...new Set([...data.jobs, ...leads].map((r) => r.family))]);
    const byJob = await db
      .select({ family: s.client.family, contact: s.client.contact, phone: s.client.phone, email: s.client.email })
      .from(s.job)
      .innerJoin(s.client, eq(s.job.clientId, s.client.id))
      .orderBy(asc(s.job.number));
    expect(byJob).toEqual(data.jobs.map(({ family, contact, phone, email }) => ({ family, contact, phone, email })));
  });

  it("keeps a job's payments, notes and factory changes in the sample's order", async () => {
    const paid = await db
      .select({ job: s.job.number, amountCents: s.payment.amountCents, date: s.payment.day, method: s.payment.method })
      .from(s.payment)
      .innerJoin(s.job, eq(s.payment.jobId, s.job.id))
      .orderBy(asc(s.job.number), asc(s.payment.seq));
    expect(paid).toEqual(data.jobs.flatMap((j) => j.payments.map((p) => ({ job: sampleNumber(j.id), ...p }))));

    const written = await db
      .select({ job: s.job.number, at: s.note.writtenAt, by: s.note.authorRole, text: s.note.text, author: s.note.authorId })
      .from(s.note)
      .innerJoin(s.job, eq(s.note.jobId, s.job.id));
    // Newest first, as the job page lists them. The day is the UTC day.
    written.sort((a, b) => a.job - b.job || b.at.getTime() - a.at.getTime());
    expect(written.map((n) => ({ job: n.job, date: n.at.toISOString().slice(0, 10), by: n.by, text: n.text, author: n.author }))).toEqual(
      data.jobs.flatMap((j) =>
        sampleDetail(j, sampleStock()).notes.map((n) => ({ job: sampleNumber(j.id), date: n.date, by: n.by.toLowerCase(), text: n.text, author: null })),
      ),
    );

    const changes = await db
      .select({ number: s.container.number, what: s.factoryChange.what })
      .from(s.factoryChange)
      .innerJoin(s.container, eq(s.factoryChange.containerId, s.container.id))
      .orderBy(asc(s.factoryChange.seq));
    expect(changes).toEqual(plans.plans.flatMap((p) => p.changes.map((c) => ({ number: p.number, what: c.what }))));
  });

  it("stores a loading container as confirmed or planning, and no other as loading", async () => {
    const stored = await db.select().from(s.container).orderBy(asc(s.container.number));
    expect(stored.map((c) => c.status)).toEqual(
      data.containers.map((c) => (c.status !== "loading" ? c.status : plans.plans.find((p) => p.number === c.number)!.confirmed ? "confirmed" : "planning")),
    );
    expect(stored.map((c) => [c.since, c.loadsOn, c.confirmedOn])).toEqual(
      data.containers.map((c, i) => [c.since, plans.plans[i].loads, plans.plans[i].confirmed ?? null]),
    );
  });

  it("puts waiting jobs' loads in no container, at their own factory", async () => {
    const select = () =>
      db
        .select({ job: s.job.number, factory: s.factory.name, weightKg: s.loadLine.plannedWeightKg, confirmed: s.loadLine.confirmedWeightKg })
        .from(s.loadLine)
        .innerJoin(s.job, eq(s.loadLine.jobId, s.job.id))
        .innerJoin(s.factory, eq(s.loadLine.factoryId, s.factory.id));
    const waiting = await select().where(isNull(s.loadLine.containerId)).orderBy(asc(s.job.number));
    expect(waiting).toEqual(
      plans.waiting.map((w) => ({ job: sampleNumber(w.jobId), factory: w.factory, weightKg: w.planned.weightKg, confirmed: null })),
    );
    const boxed = await select().where(isNotNull(s.loadLine.containerId)).orderBy(asc(s.job.number));
    expect(boxed).toEqual(
      plans.plans
        .flatMap((p) => p.lines.map((l) => ({ job: sampleNumber(l.jobId), factory: p.factory, weightKg: l.planned.weightKg, confirmed: l.confirmed?.weightKg ?? null })))
        .sort((a, b) => a.job - b.job),
    );
  });

  it("writes one created row of history per client, lead, job and container", async () => {
    const written = await db.select().from(s.history);
    expect(written).toHaveLength(counts.clients + counts.leads + counts.jobs + counts.containers);
    expect(new Set(written.map((h) => `${h.field} ${h.byName} ${h.byUserId}`))).toEqual(new Set(["created Practice record null"]));
    for (const [type, table, n] of [
      ["client", s.client, counts.clients], ["lead", s.lead, counts.leads], ["job", s.job, counts.jobs], ["container", s.container, counts.containers],
    ] as const) {
      const ids = (await db.select({ id: table.id }).from(table)).map((r) => r.id);
      const recorded = written.filter((h) => h.recordType === type).map((h) => h.recordId);
      expect(recorded.sort(), type).toEqual(ids.sort());
      expect(recorded, type).toHaveLength(n);
    }
  });

  it("refuses a database that already has jobs, and doubles nothing", async () => {
    await expect(fillDemo(db, TODAY)).rejects.toThrow("This database already has jobs.");
    expect(await rows(db, s.job)).toBe(data.jobs.length);
    expect(await rows(db, s.client)).toBe(counts.clients);
  });

  it("leaves the running numbers past the highest used", async () => {
    const [{ id: clientId, number: clientNumber }] = await db.insert(s.client).values({ family: "Next", contact: "N Next", phone: "02 5550 0001" }).returning();
    expect(clientNumber).toBe(counts.clients + 1);
    const [next] = await db.insert(s.lead).values({ clientId, source: "Website", cameIn: TODAY }).returning();
    expect(next.number).toBe(leads.length + 1);
    const [stock] = await db.insert(s.stockItem).values({ kind: "Lamp", material: "Bronze", onHand: 0, onOrder: 0 }).returning();
    expect(stock.number).toBe(sampleStock().length + 1);
    const [maker] = await db
      .insert(s.factory)
      .values({ name: "Next", supplies: "s", place: "p", contact: "c", phone: "Email only", email: "n@example.com", leadWeeks: 1 })
      .returning();
    expect(maker.number).toBe(sampleSuppliers().length + 1);
    const [job] = await db
      .insert(s.job)
      .values({
        clientId, cemetery: "Botany", section: "Orthodox 3", grave: "1", contractDate: TODAY, priceCents: 1,
        drawingsSince: TODAY, letteringSince: TODAY, photoSince: TODAY, iconSince: TODAY, measurementSince: TODAY, permitSince: TODAY, orderSince: TODAY,
      })
      .returning();
    expect(job.number).toBe(Math.max(...data.jobs.map((j) => sampleNumber(j.id))) + 1);
  });
});

it("gives one client to a family with a lead and a job", () => {
  // The sample has no such family, so this is one made up here.
  const job = { family: "Sample", contact: "Sam Sample", phone: "02 5550 0001", email: "sam.sample@example.com" };
  const lead = { family: "Sample", contact: "Sam Sample", phone: "02 5550 0001" };
  const other = { family: "Other", contact: "Olive Other", phone: "02 5550 0002" };
  expect(clientsOf([job], [lead, other])).toEqual([job, { ...other, email: "" }]);
});

it("clears the records, keeps the accounts, and can fill again from number 1", async () => {
  const db = await testDb();
  await db.insert(s.user).values({ id: "u1", name: "Olga Test", email: "owner@monument.test", role: "owner" });
  await db.insert(s.session).values({ id: "s1", token: "t", userId: "u1", expiresAt: new Date("2027-01-01") });
  await db.insert(s.account).values({ id: "a1", accountId: "u1", providerId: "credential", userId: "u1" });
  await db.insert(s.verification).values({ id: "v1", identifier: "i", value: "v", expiresAt: new Date("2027-01-01") });
  const first = await fillDemo(db, TODAY);

  await clearDemo(db);
  for (const table of RECORD_TABLES) expect(await rows(db, table)).toBe(0);
  for (const table of [s.user, s.session, s.account, s.verification]) expect(await db.select().from(table)).toHaveLength(1);

  expect(await fillDemo(db, TODAY)).toEqual(first);
  const lowest = async (table: typeof s.job | typeof s.client) =>
    (await db.select({ n: table.number }).from(table).orderBy(asc(table.number)).limit(1))[0].n;
  expect(await lowest(s.job)).toBe(1);
  expect(await lowest(s.client)).toBe(1);
  expect((await db.select({ n: s.history.id }).from(s.history).orderBy(asc(s.history.id)).limit(1))[0].n).toBe(1);
  expect((await db.select({ n: s.payment.seq }).from(s.payment).orderBy(asc(s.payment.seq)).limit(1))[0].n).toBe(1);
});

it("clears only on the word clear, typed exactly", () => {
  expect(confirmsClear("clear")).toBe(true);
  for (const typed of ["", "Clear", "CLEAR", " clear", "clear ", "yes", "clear all"]) expect(confirmsClear(typed), typed).toBe(false);
});
