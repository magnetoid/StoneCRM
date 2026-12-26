// The CRM tables' own rules: what the database refuses, whatever the app asks of it.
import { eq } from "drizzle-orm";
import { beforeAll, describe, expect, it } from "vitest";
import { client, factory, job, loadLine, note } from "../web/lib/db/crm-schema.ts";
import { testDb } from "./helpers/test-db.ts";

const day = "2026-12-01";
const tracks = {
  drawingsSince: day,
  letteringSince: day,
  photoSince: day,
  iconSince: day,
  measurementSince: day,
  permitSince: day,
  orderSince: day,
};
const newJob = (clientId: string) => ({ clientId, cemetery: "Rookwood", section: "Orthodox 6", grave: "1", contractDate: day, priceCents: 1_000_000, ...tracks });
/** The database's refusal, by the name of the rule that made it. */
const refusedBy = (constraint: string) => ({ cause: { constraint } });

describe("the CRM's tables", () => {
  let db: Awaited<ReturnType<typeof testDb>>;
  let clientId: string;
  const jobIds: string[] = [];
  const numbers: number[] = [];

  beforeAll(async () => {
    db = await testDb();
    [{ id: clientId }] = await db.insert(client).values({ family: "Sample", contact: "Sam Sample", phone: "02 5550 0001" }).returning();
    for (let i = 0; i < 2; i++) {
      const [row] = await db.insert(job).values(newJob(clientId)).returning();
      jobIds.push(row.id);
      numbers.push(row.number);
    }
  });

  it("gives jobs running numbers from 1", () => {
    expect(numbers).toEqual([1, 2]);
  });

  it("refuses a second load line for the same job", async () => {
    const [{ id: factoryId }] = await db
      .insert(factory)
      .values({ name: "Sample Works", supplies: "Monuments", place: "Xiamen", contact: "Lin", phone: "Email only", email: "lin@example.com", leadWeeks: 14 })
      .returning();
    const line = { jobId: jobIds[0], factoryId, product: "Headstone and base", plannedCrates: 2, plannedWeightKg: 950, plannedReady: day };
    await db.insert(loadLine).values(line);
    await expect(db.insert(loadLine).values(line)).rejects.toMatchObject(refusedBy("load_line_job_id_unique"));
    // A confirmed load is all three figures or none.
    await expect(db.insert(loadLine).values({ ...line, jobId: jobIds[1], confirmedCrates: 2 })).rejects.toMatchObject(
      refusedBy("load_line_confirmed_check"),
    );
  });

  it("refuses a status the app doesn't know", async () => {
    await expect(db.insert(job).values({ ...newJob(clientId), stage: "paused" as "active" })).rejects.toMatchObject(refusedBy("job_stage_check"));
  });

  it("refuses to delete a client that has a job", async () => {
    await expect(db.delete(client).where(eq(client.id, clientId))).rejects.toMatchObject(refusedBy("job_client_id_client_id_fk"));
  });

  it("refuses a note on neither a job nor a lead", async () => {
    await expect(db.insert(note).values({ text: "Loose", authorRole: "office" })).rejects.toMatchObject(refusedBy("note_one_record_check"));
  });
});
