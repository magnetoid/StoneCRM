import { describe, expect, it } from "vitest";
import { STAGES } from "../web/lib/crm/dashboard.ts";
import { sampleData, sampleEnquiries, sampleStock, sampleSuppliers } from "../web/lib/crm/sample.ts";

// The invented data every page shows until the CRM has real records. Enough of it to judge the pages
// by, the same on every load, and never a real client's name.
const TODAY = "2026-12-01";
const REAL_JOBS = ["bouzounis", "tzifas", "sourlango"];

describe("the shared sample", () => {
  const data = sampleData(TODAY);

  it("has a lot of jobs, each with its own id", () => {
    expect(data.jobs.length).toBeGreaterThanOrEqual(90);
    expect(new Set(data.jobs.map((j) => j.id)).size).toBe(data.jobs.length);
  });

  it("has jobs at every stage, and two years of finished ones", () => {
    for (const { id } of STAGES) expect(data.jobs.some((j) => j.stage === id), id).toBe(true);
    const done = data.jobs.filter((j) => j.stage === "completed");
    expect(done.length).toBeGreaterThanOrEqual(40);
    const months = new Set(done.map((j) => j.installation.date?.slice(0, 7)));
    expect(months.has(undefined)).toBe(false);
    expect(months.size).toBeGreaterThanOrEqual(18);
  });

  it("puts every job's container among containers 18 to 31", () => {
    expect(data.containers.map((c) => c.number).sort((a, b) => a - b)).toEqual(
      Array.from({ length: 14 }, (_, i) => 18 + i),
    );
    const numbers = new Set(data.containers.map((c) => c.number));
    for (const job of data.jobs) if (job.container !== undefined) expect(numbers.has(job.container), job.id).toBe(true);
  });

  it("never uses a real client's family name", () => {
    for (const job of data.jobs) expect(REAL_JOBS, job.family).not.toContain(job.family.toLowerCase());
    for (const e of sampleEnquiries(TODAY)) expect(REAL_JOBS, e.family).not.toContain(e.family.toLowerCase());
  });

  it("is the same on every load", () => {
    expect(sampleData(TODAY)).toEqual(data);
    expect(sampleEnquiries(TODAY)).toEqual(sampleEnquiries(TODAY));
  });
});

describe("the other sample lists", () => {
  it("has enquiries that haven't signed yet", () => {
    const enquiries = sampleEnquiries(TODAY);
    expect(enquiries.length).toBeGreaterThanOrEqual(8);
    for (const e of enquiries) expect(e.since <= TODAY, e.id).toBe(true);
  });

  it("has stock with no prices, since production sees it", () => {
    const stock = sampleStock();
    expect(stock.length).toBeGreaterThanOrEqual(25);
    for (const item of stock) for (const key of Object.keys(item)) expect(key).not.toMatch(/price|cost/i);
  });

  it("has suppliers with made-up addresses", () => {
    const suppliers = sampleSuppliers();
    expect(suppliers.length).toBeGreaterThanOrEqual(8);
    for (const s of suppliers) {
      expect(s.email, s.id).toMatch(/@example\.com$/);
      for (const key of Object.keys(s)) expect(key).not.toMatch(/price|cost/i);
    }
  });
});
