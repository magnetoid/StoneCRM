import { describe, expect, it } from "vitest";
import { ROLES, balance, dashboard, dataFor, type Container, type Job, type Role } from "../web/lib/crm/dashboard.ts";
import { sampleData } from "../web/lib/crm/sample.ts";

const TODAY = "2026-11-30";

/** A job with nothing left to do for anyone, changed field by field in each test. */
function job(id: string, change: Partial<Job> = {}): Job {
  return {
    id,
    family: id,
    contact: "Contact",
    phone: "0400 000 000",
    cemetery: "Rookwood",
    section: "Orthodox 6",
    grave: "12",
    stage: "active",
    contractDate: "2026-06-01",
    priceCents: 20_000_00,
    payments: [{ amountCents: 20_000_00, date: "2026-06-01", method: "Xero" }],
    drawings: { status: "approved", since: "2026-06-10" },
    lettering: { status: "approved", since: "2026-06-20" },
    photo: { status: "not_needed", since: "2026-06-01" },
    icon: { status: "not_needed", since: "2026-06-01" },
    measurement: { status: "done", since: "2026-06-05", footings: false },
    permit: { status: "approved", since: "2026-07-01" },
    order: { status: "ordered", since: "2026-07-02", code: "TAN-260702-01" },
    installation: { status: "not_scheduled" },
    ...change,
  };
}

const ids = (role: Role, list: string, jobs: Job[], containers: Container[] = []) => {
  const found = dashboard(role, { jobs, containers }, TODAY).lists.find((l) => l.id === list);
  if (!found) throw new Error(`${role} has no list ${list}`);
  return found.rows.map((r) => `${r.job.id}:${r.days}`);
};

describe("dashboard lists", () => {
  it("shows the office drawings waiting for the client, oldest first, with days waiting", () => {
    const jobs = [
      job("a", { drawings: { status: "sent", since: "2026-11-20" } }),
      job("b", { drawings: { status: "sent", since: "2026-11-02" } }),
      job("c", { drawings: { status: "not_started", since: "2026-11-01" } }),
    ];
    expect(ids("office", "drawings-awaiting", jobs)).toEqual(["b:28", "a:10"]);
  });

  it("gives the drafter drawings not started and drawings the client wants changed", () => {
    const jobs = [
      job("a", { drawings: { status: "not_started", since: "2026-11-25" } }),
      job("b", { drawings: { status: "changes_requested", since: "2026-11-28" } }),
      job("c", { drawings: { status: "sent", since: "2026-11-01" } }),
    ];
    expect(ids("drafter", "drawings-to-make", jobs)).toEqual(["a:5", "b:2"]);
  });

  it("gives the drafter lettering layouts to make once the lettering is in", () => {
    const jobs = [
      job("a", { lettering: { status: "provided", since: "2026-11-27" } }),
      job("b", { lettering: { status: "waiting", since: "2026-10-01" } }),
      job("c", { lettering: { status: "changes_requested", since: "2026-11-29" } }),
    ];
    expect(ids("drafter", "layouts-to-make", jobs)).toEqual(["a:3", "c:1"]);
  });

  it("lists a job as ready to install only when its container has arrived and the permit is approved", () => {
    const containers: Container[] = [
      { number: 28, status: "arrived", since: "2026-11-21" },
      { number: 29, status: "shipped", since: "2026-11-10" },
    ];
    const jobs = [
      job("a", { container: 28 }),
      job("b", { container: 28, permit: { status: "applied", since: "2026-10-01" } }),
      job("c", { container: 29 }),
      job("d", { container: 28, installation: { status: "installed", date: "2026-11-25" } }),
    ];
    expect(ids("site", "ready-to-install", jobs, containers)).toEqual(["a:9"]);
  });

  it("gives the site the installations booked in the next 14 days, soonest first, with days to go", () => {
    const jobs = [
      job("a", { installation: { status: "scheduled", date: "2026-12-10" } }),
      job("b", { installation: { status: "scheduled", date: "2026-12-02" } }),
      job("c", { installation: { status: "scheduled", date: "2026-12-20" } }),
    ];
    expect(ids("site", "installations-booked", jobs)).toEqual(["b:2", "a:10"]);
  });

  it("lists a job as ready to order only when drawings and lettering are approved and it is measured", () => {
    const notOrdered = { order: { status: "not_ordered" as const, since: "2026-06-01" } };
    const jobs = [
      // Ready since its last approval, the lettering on 20 November.
      job("a", { ...notOrdered, lettering: { status: "approved", since: "2026-11-20" } }),
      job("b", { ...notOrdered, lettering: { status: "layout_sent", since: "2026-11-01" } }),
      job("c", { ...notOrdered, measurement: { status: "to_do", since: "2026-11-01", footings: false } }),
    ];
    expect(ids("production", "ready-to-order", jobs)).toEqual(["a:10"]);
  });

  it("never lists completed or cancelled jobs", () => {
    const jobs = [
      job("a", { stage: "completed", drawings: { status: "sent", since: "2026-11-01" } }),
      job("b", { stage: "cancelled", drawings: { status: "sent", since: "2026-11-01" } }),
    ];
    for (const { id } of ROLES) {
      for (const list of dashboard(id, { jobs, containers: [] }, TODAY).lists) expect(list.rows).toEqual([]);
    }
  });
});

describe("money on the owner's dashboard", () => {
  const unpaid = (id: string, installed: string, paidCents: number, change: Partial<Job> = {}) =>
    job(id, {
      stage: "installed",
      installation: { status: "installed", date: installed },
      payments: [{ amountCents: paidCents, date: "2026-06-01", method: "Xero" }],
      ...change,
    });

  it("counts a payment as overdue only after more than 14 days", () => {
    const jobs = [unpaid("a", "2026-11-15", 15_000_00), unpaid("b", "2026-11-16", 15_000_00)];
    expect(ids("owner", "overdue", jobs)).toEqual(["a:15"]);
  });

  it("leaves out paid and cancelled jobs", () => {
    const jobs = [unpaid("a", "2026-10-01", 20_000_00), unpaid("b", "2026-10-01", 0, { stage: "cancelled" })];
    expect(ids("owner", "overdue", jobs)).toEqual([]);
  });

  it("adds up what is owed on every job that is not cancelled", () => {
    const jobs = [
      unpaid("a", "2026-11-20", 15_000_00),
      job("b", { payments: [] }),
      job("c", { stage: "cancelled", payments: [] }),
    ];
    expect(balance(jobs[0])).toBe(5_000_00);
    const owed = dashboard("owner", { jobs, containers: [] }, TODAY).figures.find((f) => f.id === "owed");
    expect(owed?.value).toBe("$25,000");
  });

  it("counts the contracts signed this month", () => {
    const jobs = [
      job("a", { contractDate: "2026-11-03", priceCents: 12_500_00 }),
      job("b", { contractDate: "2026-11-30", priceCents: 30_000_00 }),
      job("c", { contractDate: "2026-10-31" }),
      job("d", { contractDate: "2026-11-10", stage: "cancelled" }),
    ];
    const figure = dashboard("owner", { jobs, containers: [] }, TODAY).figures.find((f) => f.id === "contracts");
    expect(figure).toMatchObject({ value: "2", detail: "$42,500" });
  });

  it("shows no money to the drafter, site or production", () => {
    const { jobs, containers } = sampleData(TODAY);
    for (const role of ["drafter", "site", "production"] as const) {
      const text = JSON.stringify(dashboard(role, { jobs, containers }, TODAY), (k, v) =>
        k === "job" ? undefined : v,
      );
      expect(text, role).not.toContain("$");
    }
  });
});

describe("money kept from the browser", () => {
  it("leaves the drafter's, site's and production's lists as they were", () => {
    const data = sampleData(TODAY);
    const shown = (role: Role, d: typeof data) =>
      dashboard(role, d, TODAY).lists.map((l) => [l.id, l.rows.map((r) => [r.job.id, r.days, r.note])]);
    for (const role of ["drafter", "site", "production"] as const) {
      expect(shown(role, dataFor(role, data)), role).toEqual(shown(role, data));
    }
  });
});

describe("sample data", () => {
  it("gives every role's lists something to show", () => {
    const data = sampleData(TODAY);
    for (const { id } of ROLES) {
      for (const list of dashboard(id, data, TODAY).lists) expect(list.rows.length, `${id} ${list.id}`).toBeGreaterThan(0);
    }
  });
});
