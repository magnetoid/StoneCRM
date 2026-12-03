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

  it("tells each job's story in a possible order", () => {
    // The pages list contract, payment, order, container and installation dates side by side, so
    // a stone ordered after its container arrived, or a deposit weeks after signing, would show.
    const box = new Map(data.containers.map((c) => [c.number, c]));
    const wrong: string[] = [];
    for (const job of data.jobs) {
      const say = (what: string) => wrong.push(`${job.id} ${job.family}: ${what}`);
      if (job.payments.length && job.payments[0].date !== job.contractDate) say("first payment not on the contract date");
      for (const p of job.payments) if (p.date < job.contractDate) say("a payment before the contract");
      if (job.order.status === "ordered" && job.order.since < job.contractDate) say("ordered before the contract");
      const c = job.container === undefined ? undefined : box.get(job.container);
      if (c && job.order.since > c.since) say(`ordered after container ${c.number} was ${c.status}`);
      const installed = job.installation.date;
      if (installed && c?.status === "arrived" && installed < c.since) say("installed before the stone arrived");
      if (job.installation.status === "installed" && job.permit.status === "approved" && installed && job.permit.since > installed) {
        say("permit approved after installation");
      }
    }
    expect(wrong).toEqual([]);
  });

  it("books about half the site visits still to do, in the next fortnight, never on a Sunday", () => {
    const toDo = data.jobs.filter((j) => j.stage === "active" && j.measurement.status === "to_do");
    const booked = toDo.flatMap((j) => (j.measurement.booked ? [j.measurement.booked] : []));
    expect(booked.length).toBeGreaterThanOrEqual(Math.floor(toDo.length / 3));
    expect(booked.length).toBeLessThan(toDo.length);
    const fortnight = new Date(Date.parse(`${TODAY}T00:00:00Z`) + 14 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    for (const date of booked) {
      expect(date > TODAY && date <= fortnight, date).toBe(true);
      expect(new Date(`${date}T00:00:00Z`).getUTCDay(), date).not.toBe(0);
    }
    for (const j of data.jobs) if (j.measurement.status === "done") expect(j.measurement.booked, j.id).toBeUndefined();
  });

  it("uses only phone numbers set aside for fiction", () => {
    // ACMA keeps (0x) 5550 xxxx and (0x) 7010 xxxx for made-up works; nobody can own them.
    const fiction = /^0[2378] (5550|7010) \d{4}$/;
    for (const job of data.jobs) expect(job.phone, job.id).toMatch(fiction);
    for (const e of sampleEnquiries(TODAY)) expect(e.phone, e.id).toMatch(fiction);
    for (const s of sampleSuppliers()) expect(s.phone, s.id).toMatch(s.place.endsWith("NSW") || s.place.endsWith("VIC") ? fiction : /^Email only$/);
  });

  it("gives each family name to one family", () => {
    const contacts = new Map<string, Set<string>>();
    for (const job of data.jobs) contacts.set(job.family, (contacts.get(job.family) ?? new Set()).add(job.contact));
    for (const [family, people] of contacts) expect([...people], family).toHaveLength(1);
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
