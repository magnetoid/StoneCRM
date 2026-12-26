// A test database holding the practice records, and the sample as those records should read back.
import { clientsOf, fillDemo } from "../../scripts/demo/fill.ts";
import { clientSlug, sampleData, sampleEnquiries } from "../../scripts/demo/sample.ts";
import { shown } from "../../web/lib/crm/ids.ts";
import type { Database } from "../../web/lib/db/index.ts";
import { testDb } from "./test-db.ts";

/** A fresh database filled by `fillDemo`. About half a second, so call it once per file. */
export async function demoDb(today: string): Promise<Database> {
  const db = await testDb();
  await fillDemo(db, today);
  return db;
}

// The sample's families and their order don't depend on the day, so any day numbers them as the fill does.
const CLIENT_NUMBERS = new Map(
  clientsOf(sampleData("2026-01-01").jobs, sampleEnquiries("2026-01-01")).map((c, i) => [clientSlug(c.family), i + 1]),
);
const PREFIXES = { job: "J", enquiry: "L", stock: "S", supplier: "F" } as const;

function stored(value: unknown, key?: string): unknown {
  if (typeof value === "string") {
    if (key === "clientId") {
      const number = CLIENT_NUMBERS.get(value);
      if (number === undefined) throw new Error(`No sample client "${value}".`);
      return shown("C", number);
    }
    const id = /^(job|enquiry|stock|supplier)-(\d+)$/.exec(value);
    return id ? shown(PREFIXES[id[1] as keyof typeof PREFIXES], Number(id[2])) : value;
  }
  if (Array.isArray(value)) return value.map((item) => stored(item));
  if (value === null || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value)
      .filter(([, v]) => v !== undefined)
      .map(([k, v]) => [k, stored(v, k)]),
  );
}

/**
 * The sample with its ids rewritten to the stored ones (job-012 → J-0012, a client's slug → C-…).
 * Keys set to `undefined` are dropped, so `toStrictEqual` holds a loader to leaving them out.
 */
export const asStored = <T>(sample: T): T => stored(sample) as T;
