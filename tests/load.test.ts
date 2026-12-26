import { and, eq } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";
import { sampleData, sampleEnquiries, sampleStock, sampleSuppliers } from "../scripts/demo/sample.ts";
import { sampleContainerPlans } from "../scripts/demo/sample-containers.ts";
import { sampleDetail } from "../scripts/demo/sample-detail.ts";
import { balance, dashboard } from "../web/lib/crm/dashboard.ts";
import { numberOf, shown } from "../web/lib/crm/ids.ts";
import { loadContainerPlans, loadCrm, loadJobDetail, loadLeads, loadStock, loadSuppliers } from "../web/lib/crm/load.ts";
import { jobsPage } from "../web/lib/crm/pages.ts";
import type { Database } from "../web/lib/db/index.ts";
import * as s from "../web/lib/db/schema.ts";
import { asStored, demoDb } from "./helpers/demo-db.ts";
import { testDb } from "./helpers/test-db.ts";

const TODAY = "2026-12-01";

describe("loading the practice records", () => {
  let db: Database;
  beforeAll(async () => {
    db = await demoDb(TODAY);
  });

  const jobId = async (number: number) => (await db.select({ id: s.job.id }).from(s.job).where(eq(s.job.number, number)))[0].id;

  it("reads back the jobs and containers the sample wrote", async () => {
    expect(await loadCrm(db)).toStrictEqual(asStored(sampleData(TODAY)));
  });

  it("reads back the leads", async () => {
    expect(await loadLeads(db)).toStrictEqual(asStored(sampleEnquiries(TODAY)));
  });

  it("reads back the container plans, stock and suppliers", async () => {
    expect(await loadContainerPlans(db)).toStrictEqual(asStored(sampleContainerPlans(sampleData(TODAY), TODAY)));
    expect(await loadStock(db)).toStrictEqual(asStored(sampleStock()));
    expect(await loadSuppliers(db)).toStrictEqual(asStored(sampleSuppliers()));
  });

  it("puts each job in the same container in the jobs and in the plans", async () => {
    const [data, { plans }] = [await loadCrm(db), await loadContainerPlans(db)];
    const inContainer = sampleData(TODAY).jobs.filter((j) => j.container !== undefined);
    expect(inContainer.length).toBeGreaterThan(0);
    for (const sample of inContainer) {
      const id = asStored(sample).id;
      expect(data.jobs.find((j) => j.id === id)?.container).toBe(sample.container);
      expect(plans.find((p) => p.number === sample.container)?.lines.map((l) => l.jobId)).toContain(id);
    }
  });

  it("reads a job's detail, and nothing for an id that isn't one", async () => {
    const job = sampleData(TODAY).jobs.find((j) => asStored(j).id === "J-0001")!;
    expect(await loadJobDetail(db, "J-0001")).toStrictEqual(sampleDetail(job, sampleStock()));
    for (const id of ["job-001", "J-12x", "J-99999", "J-0001'--", "C-0001", "J-99999999999"]) {
      expect(await loadJobDetail(db, id)).toBeNull();
    }
  });

  it("reads every job's detail as the sample has it", async () => {
    for (const job of sampleData(TODAY).jobs) {
      expect(await loadJobDetail(db, asStored(job).id)).toStrictEqual(sampleDetail(job, sampleStock()));
    }
  });

  it("dates a note by Sydney's calendar and signs it with the author's role", async () => {
    const id = await jobId(1);
    // 9 am on 2 December in Sydney.
    const writtenAt = new Date("2026-12-01T22:00:00Z");
    await db.insert(s.note).values({ jobId: id, text: "Called in.", authorRole: "owner", writtenAt });
    try {
      expect((await loadJobDetail(db, "J-0001"))!.notes).toContainEqual({ date: "2026-12-02", by: "Owner", text: "Called in." });
    } finally {
      await db.delete(s.note).where(eq(s.note.writtenAt, writtenAt));
    }
  });

  it("gives the same page rows as the sample, on the fill day and 30 days later", async () => {
    const [stored, sample] = [await loadCrm(db), asStored(sampleData(TODAY))];
    for (const day of [TODAY, "2026-12-31"]) {
      expect(jobsPage(stored, day)).toEqual(jobsPage(sample, day));
      expect(dashboard("owner", stored, day, {})).toEqual(dashboard("owner", sample, day, {}));
    }
  });

  it("leaves out a voided payment", async () => {
    const before = (await loadCrm(db)).jobs[0];
    const [gone] = before.payments;
    const mine = and(eq(s.payment.jobId, await jobId(1)), eq(s.payment.amountCents, gone.amountCents));
    await db.update(s.payment).set({ voidedAt: new Date(), voidReason: "Entered twice" }).where(mine);
    try {
      const after = (await loadCrm(db)).jobs[0];
      expect(after.payments).toStrictEqual(before.payments.slice(1));
      expect(balance(after)).toBe(balance(before) + gone.amountCents);
    } finally {
      await db.update(s.payment).set({ voidedAt: null, voidReason: null }).where(mine);
    }
  });

  it("leaves a cancelled or completed job out of the jobs waiting for a container", async () => {
    const [first] = (await loadContainerPlans(db)).waiting;
    const number = numberOf("J", first.jobId)!;
    for (const stage of ["cancelled", "completed"] as const) {
      await db.update(s.job).set({ stage }).where(eq(s.job.number, number));
      try {
        const ids = (await loadContainerPlans(db)).waiting.map((w) => w.jobId);
        expect(ids).toHaveLength(sampleContainerPlans(sampleData(TODAY), TODAY).waiting.length - 1);
        expect(ids).not.toContain(first.jobId);
      } finally {
        await db.update(s.job).set({ stage: "active" }).where(eq(s.job.number, number));
      }
    }
  });

  it("leaves out a lead that has been won or lost", async () => {
    await db.update(s.lead).set({ standing: "lost" }).where(eq(s.lead.number, 1));
    try {
      const ids = (await loadLeads(db)).map((l) => l.id);
      expect(ids).toHaveLength(sampleEnquiries(TODAY).length - 1);
      expect(ids).not.toContain("L-0001");
    } finally {
      await db.update(s.lead).set({ standing: "new" }).where(eq(s.lead.number, 1));
    }
  });
});

describe("choosing what a lead carries", () => {
  it("takes the soonest coming appointment and the latest pending proposal, and skips won and lost leads", async () => {
    const db = await testDb();
    const [{ id: clientId }] = await db
      .insert(s.client)
      .values({ family: "Invented", contact: "Ana Invented", phone: "02 5550 0001" })
      .returning({ id: s.client.id });
    const standings = ["appointment", "proposal", "won", "lost"] as const;
    const leads = await db
      .insert(s.lead)
      .values(standings.map((standing) => ({ clientId, standing, source: "Website" as const, cameIn: "2026-11-01" })))
      .returning({ id: s.lead.id });
    const [visiting, offered] = leads.map((l) => l.id);

    // The done and cancelled ones are sooner than either coming one, and the later coming one is written first.
    const visit = (day: string, state: "coming" | "done" | "cancelled") =>
      ({ leadId: visiting, day, state, time: "10:00", kind: "Yard visit" as const });
    await db
      .insert(s.appointment)
      .values([visit("2026-12-02", "done"), visit("2026-12-03", "cancelled"), visit("2026-12-20", "coming"), visit("2026-12-10", "coming")]);
    // The declined one is newer than either pending one, and the older pending one is written first.
    const offer = (sent: string, state: "pending" | "declined") => ({ leadId: offered, sent, state, what: `Sent ${sent}`, amountCents: 100 });
    await db.insert(s.proposal).values([offer("2026-11-05", "pending"), offer("2026-11-12", "pending"), offer("2026-11-20", "declined")]);

    const loaded = await loadLeads(db);
    expect(loaded.map((l) => l.standing)).toStrictEqual(["appointment", "proposal"]);
    expect(loaded[0].appointment).toStrictEqual({ date: "2026-12-10", time: "10:00", kind: "Yard visit" });
    expect(loaded[1].proposal).toStrictEqual({ what: "Sent 2026-11-12", sent: "2026-11-12", amountCents: 100 });
  });
});

describe("loading an empty database", () => {
  it("gives empty records", async () => {
    const db = await testDb();
    expect(await loadCrm(db)).toStrictEqual({ jobs: [], containers: [] });
    expect(await loadLeads(db)).toStrictEqual([]);
    expect(await loadContainerPlans(db)).toStrictEqual({ plans: [], waiting: [] });
    expect(await loadStock(db)).toStrictEqual([]);
    expect(await loadSuppliers(db)).toStrictEqual([]);
    expect(await loadJobDetail(db, "J-0001")).toBeNull();
  });
});

describe("ids", () => {
  it("shapes ids", () => {
    expect(shown("J", 12)).toBe("J-0012");
    expect(shown("C", 12345)).toBe("C-12345");
    expect(numberOf("J", "J-0012")).toBe(12);
    expect(numberOf("J", "J-12345")).toBe(12345);
  });

  it("refuses anything else", () => {
    for (const id of ["C-0012", "J-012", "J0012", "j-0012", " J-0012", "J-0012 ", "J-0012\n", "J--0012", "J-2147483648", ""]) {
      expect(numberOf("J", id)).toBeNull();
    }
  });
});
