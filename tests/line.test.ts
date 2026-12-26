import { describe, expect, it } from "vitest";
import type { Container, Job } from "../web/lib/crm/dashboard.ts";
import { LINE, jobLineStage, leadLineStage, lineCounts } from "../web/lib/crm/line.ts";
import type { Enquiry } from "../web/lib/crm/records.ts";
import { sampleData, sampleEnquiries } from "../scripts/demo/sample.ts";

// The client's Phase 1 line: where each job and lead is, worked out from its tracks, never stored.
const TODAY = "2026-12-04";
const SINCE = "2026-11-01";

/** An active job with nothing done yet. */
const job = (over: Partial<Job> = {}): Job => ({
  id: "job-x",
  family: "Example",
  contact: "Sam Example",
  phone: "02 5550 0999",
  clientId: "c-example",
  email: "sam.example@example.com",
  cemetery: "Rookwood",
  section: "Orthodox 6",
  grave: "1",
  stage: "active",
  contractDate: SINCE,
  priceCents: 0,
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

const designed: Partial<Job> = {
  drawings: { status: "approved", since: SINCE },
  lettering: { status: "approved", since: SINCE },
  measurement: { status: "done", since: SINCE, footings: false },
};
const ordered: Partial<Job> = { ...designed, order: { status: "ordered", since: SINCE, code: "TAN-261101-01" } };

const CONTAINERS: Container[] = [
  { number: 27, status: "arrived", since: SINCE },
  { number: 28, status: "customs", since: SINCE },
  { number: 29, status: "shipped", since: SINCE },
  { number: 30, status: "loading", since: SINCE },
];

const lead = (standing: Enquiry["standing"]): Enquiry => ({
  id: `lead-${standing}`,
  family: "Lead",
  contact: "Lee Lead",
  phone: "02 5550 1999",
  since: SINCE,
  note: "",
  source: "Website",
  standing,
});

describe("a job's stage on the line", () => {
  it("puts completed and cancelled jobs outside the line", () => {
    expect(jobLineStage(job({ ...ordered, container: 27, stage: "completed" }), CONTAINERS)).toBeNull();
    expect(jobLineStage(job({ stage: "cancelled" }), CONTAINERS)).toBeNull();
  });

  it("follows the rules, first match wins", () => {
    const at = (over: Partial<Job>) => jobLineStage(job(over), CONTAINERS);
    expect(at({ ...ordered, container: 27, installation: { status: "scheduled", date: "2026-12-10" } })).toBe("installs");
    expect(at({ ...ordered, container: 27, stage: "installed", installation: { status: "installed", date: "2026-11-20" } })).toBe("installs");
    expect(at({ ...ordered, container: 27 })).toBe("warehouse");
    expect(at({ ...ordered, container: 28 })).toBe("customs");
    expect(at({ ...ordered, container: 29 })).toBe("container");
    expect(at({ ...ordered, container: 30 })).toBe("container");
    expect(at({ ...ordered, making: { status: "working", since: SINCE, factory: "Eastern Granite Works", readyBy: "2026-12-20" } })).toBe("manufacturer");
    expect(at({ ...designed, making: { status: "tender", since: SINCE, askedOf: ["Eastern Granite Works"], replies: 0 } })).toBe("manufacturer");
    expect(at(designed)).toBe("design");
    expect(at({ drawings: { status: "sent", since: SINCE } })).toBe("design");
  });

  it("never counts a customs container's job as in the warehouse", () => {
    expect(jobLineStage(job({ ...ordered, container: 28, permit: { status: "approved", since: SINCE } }), CONTAINERS)).toBe("customs");
  });
});

describe("a lead's stage on the line", () => {
  it("counts each lead once, by standing", () => {
    expect(["new", "called", "appointment", "proposal"].map((s) => leadLineStage(lead(s as Enquiry["standing"])))).toEqual([
      "leads",
      "leads",
      "appointments",
      "proposals",
    ]);
  });
});

describe("the line's counts", () => {
  it("adds up on the sample", () => {
    const data = sampleData(TODAY);
    const leads = sampleEnquiries(TODAY);
    const counts = lineCounts(data, leads);
    expect(counts.map((c) => c.stage)).toEqual(LINE.map((s) => s.id));
    expect(counts.map((c) => [c.label, c.href])).toEqual(LINE.map((s) => [s.label, s.href]));
    const sum = (from: number, to?: number) => counts.slice(from, to).reduce((s, c) => s + c.count, 0);
    expect(sum(0, 3)).toBe(leads.length);
    const outside = data.jobs.filter((j) => j.stage === "completed" || j.stage === "cancelled").length;
    expect(sum(3) + outside).toBe(data.jobs.length);
    for (const c of counts) expect(c.count, c.stage).toBeGreaterThan(0);
  });
});
