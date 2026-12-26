import { describe, expect, it } from "vitest";
import { STAGES, daysBetween } from "../web/lib/crm/dashboard.ts";
import { FACTORIES, sampleData, sampleEnquiries, sampleStock, sampleSuppliers } from "../scripts/demo/sample.ts";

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

  it("gives every ordered job its own order code, dated the day it was ordered", () => {
    // The factory knows a job only by its code (TAN-YYMMDD-N), so two jobs can never share one.
    const ordered = data.jobs.filter((j) => j.order.status === "ordered");
    const codes = ordered.map((j) => j.order.code);
    expect(codes.filter((c, i) => codes.indexOf(c) !== i)).toEqual([]);
    for (const job of ordered) expect(job.order.code, job.id).toMatch(new RegExp(`^TAN-${job.order.since.slice(2).replace(/-/g, "")}-\\d{2}$`));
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

  it("signed every job installed and still owing within the last year", () => {
    // They are on the owner's and office's dashboards: a stone that waited a year in the warehouse
    // would make a strange story there.
    const owing = data.jobs.filter((j) => j.stage === "installed");
    expect(owing.length).toBeGreaterThanOrEqual(6);
    for (const job of owing) expect(daysBetween(job.contractDate, TODAY), `${job.id} ${job.family}`).toBeLessThanOrEqual(365);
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

  it("a family has one contact, phone and email across its jobs and leads", () => {
    // The database holds them once, on the client.
    const seen = new Map<string, Set<string>>();
    const add = (family: string, contact: string, phone: string, email?: string) => {
      const own = seen.get(family) ?? new Set<string>();
      seen.set(family, own.add(`${contact} | ${phone}${email === undefined ? "" : ` | ${email}`}`));
    };
    for (const j of data.jobs) add(j.family, j.contact, j.phone, j.email);
    // A lead has no email of its own.
    for (const e of sampleEnquiries(TODAY)) {
      const job = data.jobs.find((j) => j.family === e.family);
      add(e.family, e.contact, e.phone, job?.email);
    }
    expect(data.jobs.length).toBeGreaterThan(new Set(data.jobs.map((j) => j.family)).size);
    for (const [family, people] of seen) expect([...people], family).toHaveLength(1);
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

// The client's Phase 1 line (docs/superpowers/specs/2026-12-04-phase1-line-design.md): leads before a
// job is signed, the factories in China before a container, and customs before the warehouse.
describe("leads", () => {
  const data = sampleData(TODAY);
  const leads = sampleEnquiries(TODAY);

  it("has new, called, appointment and proposal leads, from every source", () => {
    const n = (s: string) => leads.filter((l) => l.standing === s).length;
    expect([n("new"), n("called"), n("appointment"), n("proposal")]).toEqual([4, 2, 6, 6]);
    expect(leads.filter((l) => l.source === "Marketing visit").length).toBeGreaterThanOrEqual(3);
    for (const source of ["Marketing visit", "Referral", "Website", "Walk-in", "Funeral director"]) {
      expect(leads.some((l) => l.source === source), source).toBe(true);
    }
  });

  it("books appointments in the next 14 days, never on a Sunday, and only for appointment leads", () => {
    for (const l of leads) {
      expect(l.appointment !== undefined, l.id).toBe(l.standing === "appointment");
      if (!l.appointment) continue;
      const ahead = daysBetween(TODAY, l.appointment.date);
      expect(ahead >= 0 && ahead <= 13, l.id).toBe(true);
      expect(new Date(`${l.appointment.date}T00:00:00Z`).getUTCDay(), l.id).not.toBe(0);
      expect(l.appointment.time, l.id).toMatch(/^\d\d:\d\d$/);
    }
  });

  it("gives a proposal, with an amount and a sent date, only to proposal leads", () => {
    for (const l of leads) {
      expect(l.proposal !== undefined, l.id).toBe(l.standing === "proposal");
      if (l.proposal) expect(l.proposal.amountCents! > 0 && l.proposal.sent <= TODAY, l.id).toBe(true);
    }
  });

  it("uses family names no job uses, each once", () => {
    const jobFamilies = new Set(data.jobs.map((j) => j.family));
    for (const l of leads) expect(jobFamilies.has(l.family), l.family).toBe(false);
    expect(new Set(leads.map((l) => l.family)).size).toBe(leads.length);
  });
});

describe("the factories", () => {
  const data = sampleData(TODAY);

  it("are the two Chinese makers on Suppliers", () => {
    const names = sampleSuppliers().map((s) => s.name);
    for (const f of FACTORIES) expect(names).toContain(f);
  });

  it("send tenders for every job signed off except the newest, and make some ordered jobs not yet in a container", () => {
    const active = data.jobs.filter((j) => j.stage === "active");
    const ready = active.filter(
      (j) => j.order.status === "not_ordered" && j.drawings.status === "approved" && j.lettering.status === "approved" && j.measurement.status === "done",
    );
    const signedOff = (j: (typeof ready)[number]) => [j.drawings.since, j.lettering.since, j.measurement.since].sort().at(-1)!;
    const newest = [...ready].sort((a, b) => signedOff(b).localeCompare(signedOff(a)))[0];
    expect(ready.length).toBeGreaterThan(1);
    expect(newest.making).toBeUndefined();
    for (const j of ready.filter((j) => j !== newest)) expect(j.making?.status, j.id).toBe("tender");
    const atFactory = active.filter((j) => j.order.status === "ordered" && j.container === undefined);
    expect(atFactory.map((j) => j.making?.status).sort()).toEqual(["accepted", "accepted", "working", "working", "working", "working"]);
    expect(atFactory.filter((j) => j.making?.status === "working" && j.making.attention).length).toBeGreaterThanOrEqual(1);
    for (const j of atFactory) expect(FACTORIES as readonly string[], j.id).toContain((j.making as { factory: string }).factory);
  });

  it("has one container with customs", () => {
    expect(data.containers.filter((c) => c.status === "customs").map((c) => c.number)).toEqual([28]);
  });
});
