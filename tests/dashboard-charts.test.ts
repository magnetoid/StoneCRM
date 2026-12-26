import { describe, expect, it } from "vitest";
import { ROLES, dataFor, seesMoney, type Job, type Role } from "../web/lib/crm/dashboard.ts";
import { chartsFor, type DashboardChart } from "../web/lib/crm/dashboard-charts.ts";
import { DESIGN_STEPS } from "../web/lib/crm/design-steps.ts";
import { manufacturingPage } from "../web/lib/crm/line-pages.ts";
import { lineCounts } from "../web/lib/crm/line.ts";
import { designsPage } from "../web/lib/crm/pages.ts";
import { sampleData, sampleEnquiries } from "../scripts/demo/sample.ts";

// The charts on each role's dashboard, on the shared sample. Each role's charts are worked out from
// what its page sends it, so drafter, site and production get jobs with the money taken out.
const TODAY = "2026-12-04";
const data = sampleData(TODAY);
const leads = sampleEnquiries(TODAY);
const more = { enquiries: leads };
const chartsOf = (role: Role) => chartsFor(role, seesMoney(role) ? data : dataFor(role, data), TODAY, more);
const chart = (role: Role, id: string) => chartsOf(role).find((c) => c.id === id)!;
const total = (c: DashboardChart) => c.points.reduce((s, p) => s + p.value, 0);
const MONTHS = ["Jul", "Aug", "Sept", "Oct", "Nov", "Dec"];
const inWindow = (date?: string) => date !== undefined && date >= "2026-07-01" && date <= "2026-12-31";

const SINCE = "2026-06-01";
/** A job with nothing done yet, changed field by field. */
const job = (id: string, over: Partial<Job> = {}): Job => ({
  id,
  family: id,
  contact: "Sam Example",
  phone: "02 5550 0999",
  clientId: id,
  email: "sam.example@example.com",
  cemetery: "Rookwood",
  section: "Orthodox 6",
  grave: "1",
  stage: "active",
  contractDate: SINCE,
  priceCents: 1_000_00,
  payments: [],
  drawings: { status: "not_started", since: SINCE },
  lettering: { status: "waiting", since: SINCE },
  photo: { status: "not_needed", since: SINCE },
  icon: { status: "not_needed", since: SINCE },
  measurement: { status: "to_do", since: SINCE, footings: false },
  permit: { status: "not_applied", since: SINCE },
  order: { status: "not_ordered", since: SINCE },
  installation: { status: "not_scheduled" },
  ...over,
});

describe("each role's charts", () => {
  it("labels every column with a short value: thousands of dollars, or the bare count", () => {
    const columns = (role: Role, id: string) => chart(role, id).points;
    expect(columns("owner", "contracts-by-month").map((p) => p.short)).toEqual(
      columns("owner", "contracts-by-month").map((p) => "$" + Math.round(p.value / 100_000) + "k"),
    );
    for (const [role, id] of [["drafter", "drawings-by-month"], ["site", "installs-by-month"], ["production", "jobs-per-container"]] as const) {
      for (const p of columns(role, id)) expect(p.short, `${id} ${p.label}`).toBe(String(p.value));
    }
  });

  it("gives every role two charts: months as columns, parts of a whole as bars", () => {
    expect(Object.fromEntries(ROLES.map((r) => [r.id, chartsOf(r.id).map((c) => `${c.id} ${c.kind}`)]))).toEqual({
      owner: ["contracts-by-month columns", "leads-by-source bars"],
      office: ["leads-by-source bars", "contracts-by-month columns"],
      drafter: ["design-steps bars", "drawings-by-month columns"],
      site: ["installs-by-month columns", "open-jobs-by-cemetery bars"],
      production: ["factory-work bars", "jobs-per-container columns"],
    });
  });

  it("never shows drafter, site or production money", () => {
    for (const role of ["drafter", "site", "production"] as const) {
      const sent = JSON.stringify(chartsOf(role));
      expect(sent, role).not.toContain("$");
      expect(sent, role).not.toContain("contracts-by-month");
    }
  });

  it("leaves a chart out when its page sent nothing for it", () => {
    expect(chartsFor("production", { jobs: data.jobs, containers: [] }, TODAY, {}).map((c) => c.id)).toEqual(["factory-work"]);
    expect(chartsFor("office", data, TODAY, {}).map((c) => c.id)).toEqual(["contracts-by-month"]);
  });
});

describe("contracts signed by month", () => {
  it("adds up the value signed in each of the last six months, this month so far", () => {
    const c = chart("owner", "contracts-by-month");
    expect(c.points.map((p) => p.label)).toEqual(MONTHS);
    const signed = data.jobs.filter((j) => j.stage !== "cancelled" && inWindow(j.contractDate));
    expect(total(c)).toBe(signed.reduce((s, j) => s + j.priceCents, 0));
    const dec = c.points.at(-1)!;
    expect(dec.display).toMatch(/^\$\d/);
    expect(dec.detail).toBe(`${signed.filter((j) => j.contractDate.startsWith("2026-12")).length} contracts`);
  });

  it("starts on the first day of the oldest month and leaves out cancelled jobs", () => {
    const jobs = [
      job("june", { contractDate: "2026-06-30" }),
      job("july", { contractDate: "2026-07-01" }),
      job("cancelled", { contractDate: "2026-11-10", stage: "cancelled" }),
    ];
    const c = chartsFor("owner", { jobs, containers: [] }, TODAY, {}).find((x) => x.id === "contracts-by-month")!;
    expect(c.points.map((p) => [p.label, p.value, p.detail, p.short])).toEqual([
      ["Jul", 1_000_00, "1 contract", "$1k"],
      ["Aug", 0, "0 contracts", "$0"],
      ["Sept", 0, "0 contracts", "$0"],
      ["Oct", 0, "0 contracts", "$0"],
      ["Nov", 0, "0 contracts", "$0"],
      ["Dec", 0, "0 contracts", "$0"],
    ]);
  });
});

describe("leads by where they came from", () => {
  it("counts every lead once, most first", () => {
    const c = chart("office", "leads-by-source");
    expect(total(c)).toBe(leads.length);
    expect(c.points.map((p) => p.label).sort()).toEqual(["Funeral director", "Marketing visit", "Referral", "Walk-in", "Website"]);
    const values = c.points.map((p) => p.value);
    expect(values).toEqual([...values].sort((a, b) => b - a));
  });
});

describe("the drafter's charts", () => {
  it("counts the jobs at design steps 2 to 6, as the Designs page does", () => {
    const c = chart("drafter", "design-steps");
    const steps = designsPage(dataFor("drafter", data), [], TODAY).slice(1);
    expect(c.points.map((p) => [p.label, p.value])).toEqual(steps.map((s, i) => [DESIGN_STEPS[i + 1].title, s.rows.length]));
  });

  it("counts the drawings approved in each of the last six months", () => {
    const c = chart("drafter", "drawings-by-month");
    expect(c.points.map((p) => p.label)).toEqual(MONTHS);
    const approved = data.jobs.filter((j) => j.stage !== "cancelled" && j.drawings.status === "approved" && inWindow(j.drawings.since));
    expect(total(c)).toBe(approved.length);
  });
});

describe("the site's charts", () => {
  it("counts installations done or booked in each of the last six months, this month in full", () => {
    const c = chart("site", "installs-by-month");
    expect(c.points.map((p) => p.label)).toEqual(MONTHS);
    const installs = data.jobs.filter((j) => j.stage !== "cancelled" && j.installation.status !== "not_scheduled" && inWindow(j.installation.date));
    expect(total(c)).toBe(installs.length);
    expect(c.points.at(-1)!.value).toBeGreaterThan(0);
  });

  it("counts every open job by its cemetery, most first", () => {
    const c = chart("site", "open-jobs-by-cemetery");
    expect(total(c)).toBe(data.jobs.filter((j) => j.stage === "active").length);
    const values = c.points.map((p) => p.value);
    expect(values).toEqual([...values].sort((a, b) => b - a));
  });
});

describe("production's charts", () => {
  it("counts the jobs with the factories and on the way, as Manufacturing and the line do", () => {
    const factories = manufacturingPage(data, TODAY);
    const line = new Map(lineCounts(data, []).map((c) => [c.stage, c.count]));
    expect(chart("production", "factory-work").points.map((p) => [p.label, p.value])).toEqual([
      ["Tenders out", factories.tenders.length],
      ["Accepted", factories.accepted.length],
      ["Being made", factories.working.length],
      ["In a container", line.get("container")],
      ["With customs", line.get("customs")],
    ]);
  });

  it("counts the jobs in each of the last six containers, oldest first, with where each is", () => {
    const c = chart("production", "jobs-per-container");
    const last = [...data.containers].sort((a, b) => a.number - b.number).slice(-6);
    expect(c.points.map((p) => [p.label, p.value, p.detail])).toEqual(
      last.map((box) => [
        `No. ${box.number}`,
        data.jobs.filter((j) => j.container === box.number).length,
        { loading: "Loading", shipped: "On the water", customs: "With customs", arrived: "Arrived" }[box.status],
      ]),
    );
  });
});
