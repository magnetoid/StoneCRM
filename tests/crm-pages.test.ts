import { describe, expect, it } from "vitest";
import rules from "../rules/cemetery-rules.json" with { type: "json" };
import { balance, dashboard, money, type Job } from "../web/lib/crm/dashboard.ts";
import { DESIGN_STEPS } from "../web/lib/crm/design-steps.ts";
import { lineCounts } from "../web/lib/crm/line.ts";
import {
  cemeteriesPage,
  clientsPage,
  containerFigures,
  containersPage,
  designFigures,
  designsPage,
  formatDate,
  installationsPage,
  isJobFilter,
  jobStep,
  jobPlace,
  jobsPage,
  paymentsPage,
  permitsPage,
  reportsPage,
  stageLabel,
  stockFigures,
  stockPage,
} from "../web/lib/crm/pages.ts";
import { sampleData, sampleEnquiries, sampleStock } from "../web/lib/crm/sample.ts";

// Each page's rows, worked out from the shared sample. The pages only draw them.
const TODAY = "2026-12-01";
const data = sampleData(TODAY);
const ids = (jobs: { job: Job }[]) => jobs.map((r) => r.job.id);

describe("Jobs", () => {
  it("lists every job, newest contract first, each saying where it is", () => {
    const { rows, filters, total } = jobsPage(data, TODAY);
    expect(rows).toHaveLength(data.jobs.length);
    expect(total).toBe(data.jobs.length);
    for (let i = 1; i < rows.length; i++) expect(rows[i - 1].job.contractDate >= rows[i].job.contractDate).toBe(true);
    for (const r of rows) {
      expect(r.step.length, r.job.id).toBeGreaterThan(0);
      expect(r.step, r.job.id).not.toMatch(/undefined|NaN/);
    }
    expect(filters.reduce((s, c) => s + c.count, 0)).toBe(data.jobs.length);
    expect(filters.map((f) => f.id)).toEqual(["design", "manufacturer", "container", "customs", "warehouse", "installs", "completed", "cancelled"]);
  });

  it("narrows to one stage of the line, keeping every count", () => {
    const page = jobsPage(data, TODAY, "customs");
    expect(page.rows.map((r) => r.job.id).sort()).toEqual(data.jobs.filter((j) => j.stage === "active" && j.container === 28).map((j) => j.id).sort());
    for (const r of page.rows) expect(r.stage, r.job.id).toBe("customs");
    expect(page.total).toBe(data.jobs.length);
    expect(page.filters).toEqual(jobsPage(data, TODAY).filters);
    expect(jobsPage(data, TODAY, "cancelled").rows.every((r) => r.job.stage === "cancelled")).toBe(true);
  });

  it("knows a stage filter from anything else in the address", () => {
    expect(isJobFilter("customs")).toBe(true);
    expect(isJobFilter("completed")).toBe(true);
    for (const v of ["nope", undefined, ["design"], "leads"]) expect(isJobFilter(v), String(v)).toBe(false);
  });

  it("says plainly where a job without a container or date is", () => {
    const fresh = data.jobs.find((j) => j.drawings.status === "not_started")!;
    expect(jobStep(fresh, data, TODAY)).toBe("Drawings to make");
    const ready = data.jobs.find((j) => j.stage === "active" && j.order.status === "not_ordered" && j.making?.status === "tender")!;
    expect(jobStep(ready, data, TODAY)).toBe("Tenders out to 2 factories");
    expect(jobStep({ ...ready, making: undefined }, data, TODAY)).toBe("Ready to order");
    expect(formatDate(undefined)).toBe("—");
    expect(formatDate("2026-12-03")).toBe("3 Dec 2026");
  });

  it("says where a job is with the factories and with customs", () => {
    const making = (status: string, attention: boolean) =>
      data.jobs.find((j) => j.making?.status === status && Boolean((j.making as { attention?: string }).attention) === attention)!;
    const accepted = making("accepted", false);
    expect(jobStep(accepted, data, TODAY)).toBe(`Accepted by ${(accepted.making as { factory: string }).factory}`);
    const working = making("working", false);
    expect(jobStep(working, data, TODAY)).toBe(`Being made by ${(working.making as { factory: string }).factory}`);
    const late = { ...working, making: { status: "working" as const, since: TODAY, factory: "Eastern Granite Works", readyBy: TODAY, attention: "Running 6 days late" } };
    expect(jobStep(late, data, TODAY)).toBe("Being made by Eastern Granite Works: Running 6 days late");
    const held = data.jobs.find((j) => j.stage === "active" && j.container === 28)!;
    expect(jobStep(held, data, TODAY)).toBe("With customs in container 28");
    const permits = permitsPage(data, TODAY);
    const note = [...permits.notApplied, ...permits.applied, ...permits.approved].find((r) => r.job.id === held.id)?.note;
    expect(note).toBe("With customs in container 28");
  });

  it("doesn't tell roles without money that a job is chasing payment", () => {
    expect(stageLabel("installed", true)).toBe("Installed, chasing payment");
    expect(stageLabel("installed", false)).toBe("Installed");
  });
});

describe("Clients", () => {
  it("gives each family one row, with what all its jobs still owe", () => {
    const clients = clientsPage(data);
    expect(new Set(clients.map((c) => `${c.family}|${c.contact}`)).size).toBe(clients.length);
    expect(clients.reduce((s, c) => s + c.jobs.length, 0)).toBe(data.jobs.length);
    const owed = data.jobs.filter((j) => j.stage !== "cancelled").reduce((s, j) => s + Math.max(0, balance(j)), 0);
    expect(clients.reduce((s, c) => s + c.balanceCents, 0)).toBe(owed);
    for (const c of clients) expect(c.email, c.family).toMatch(/^[a-z.]+@example\.com$/);
  });

  it("has families who came back, for the grave beside the first", () => {
    expect(clientsPage(data).filter((c) => c.jobs.length > 1).length).toBeGreaterThanOrEqual(3);
  });
});

describe("Installations", () => {
  it("puts booked installations soonest first, and the rest in their groups", () => {
    const page = installationsPage(data, TODAY);
    expect(page.booked.length).toBeGreaterThan(0);
    for (const r of page.booked) expect(r.job.installation.status).toBe("scheduled");
    for (let i = 1; i < page.booked.length; i++) expect(page.booked[i - 1].days <= page.booked[i].days).toBe(true);
    for (const r of page.ready) expect([r.job.permit.status, r.job.installation.status]).toEqual(["approved", "not_scheduled"]);
    for (const r of page.waitingOnPermit) expect(r.job.permit.status).not.toBe("approved");
    expect(page.recent.length).toBeGreaterThan(0);
    for (const r of page.recent) expect(r.days).toBeLessThanOrEqual(90);
  });
});

describe("A job's place and stage, as the dashboard's job panel shows it", () => {
  it("tells roles without money only that the job is installed, never that payment is chased", () => {
    const installed = data.jobs.find((j) => j.stage === "installed")!;
    const where = `${installed.cemetery}, ${installed.section}, grave ${installed.grave}`;
    expect(jobPlace(installed, false)).toBe(`${where} · Installed`);
    expect(jobPlace(installed, true)).toBe(`${where} · Installed, chasing payment`);
  });
});

describe("Designs", () => {
  it("shows the owner's six steps, each with something at it, each job at one step only", () => {
    const steps = designsPage(data, sampleEnquiries(TODAY), TODAY);
    expect(steps.map((s) => s.title)).toEqual(DESIGN_STEPS.map((s) => s.title));
    for (const s of steps) expect(s.rows.length, s.title).toBeGreaterThan(0);
    const families = steps.slice(1).flatMap((s) => s.rows.map((r) => r.family));
    expect(new Set(families).size).toBe(families.length);
  });

  it("leaves off jobs already with the factories, so steps 2 to 6 hold the line's In design jobs", () => {
    const steps = designsPage(data, sampleEnquiries(TODAY), TODAY);
    const atFactories = new Set(data.jobs.filter((j) => j.making).map((j) => j.family));
    expect(steps.flatMap((s) => s.rows).filter((r) => atFactories.has(r.family))).toEqual([]);
    const inDesign = lineCounts(data, sampleEnquiries(TODAY)).find((c) => c.stage === "design")!.count;
    expect(steps.slice(1).reduce((s, step) => s + step.rows.length, 0)).toBe(inDesign);
  });

  it("counts site visits to book apart from jobs already measured", () => {
    const steps = designsPage(data, sampleEnquiries(TODAY), TODAY);
    const n = (i: number) => steps[i].rows.length;
    expect(designFigures(steps).map((f) => [f.label, f.value])).toEqual([
      ["Leads", String(n(0))],
      ["Drawings in progress", String(n(1))],
      ["Site visits to book", String(steps[2].rows.filter((r) => r.note === "Site visit to book").length)],
      ["Final layout and sign-off", String(n(4) + n(5))],
    ]);
  });

  it("tells booked site visits apart from those still to book", () => {
    const notes = designsPage(data, sampleEnquiries(TODAY), TODAY)[2].rows.map((r) => r.note);
    expect(notes).toContain("Site visit booked");
    expect(notes).toContain("Site visit to book");
  });

  it("keeps the owner's six steps, in order", () => {
    expect(DESIGN_STEPS.map((s) => s.title)).toEqual([
      "Customer consultation and initial concept",
      "Initial SketchUp design",
      "Contract signed",
      "On-site measurements and footing assessment",
      "Final detailed layout",
      "Final customer sign-off",
    ]);
  });
});

describe("Payments", () => {
  it("lists every payment received, newest first, and only balances still owing", () => {
    const page = paymentsPage(data, TODAY);
    const all = data.jobs.flatMap((j) => j.payments);
    expect(page.received).toHaveLength(all.length);
    expect(page.received.reduce((s, p) => s + p.amountCents, 0)).toBe(all.reduce((s, p) => s + p.amountCents, 0));
    for (let i = 1; i < page.received.length; i++) expect(page.received[i - 1].date >= page.received[i].date).toBe(true);
    for (const b of page.balances) expect(b.balanceCents, b.job.id).toBeGreaterThan(0);
    expect(page.owedCents).toBe(page.balances.reduce((s, b) => s + b.balanceCents, 0));
    const thisMonth = all.filter((p) => p.date.slice(0, 7) === "2026-12").reduce((s, p) => s + p.amountCents, 0);
    expect(page.paidThisMonthCents).toBe(thisMonth);
  });
});

describe("Permits", () => {
  it("sorts every active job into one permit group", () => {
    const page = permitsPage(data, TODAY);
    const grouped = [...ids(page.notApplied), ...ids(page.applied), ...ids(page.approved)];
    expect(new Set(grouped).size).toBe(grouped.length);
    expect(grouped.sort()).toEqual(data.jobs.filter((j) => j.stage === "active").map((j) => j.id).sort());
  });
});

describe("Cemeteries", () => {
  it("lists each cemetery once, with its rule book where there is one", () => {
    const page = cemeteriesPage(data, rules.cemeteries);
    const names = page.map((c) => c.name);
    expect(new Set(names).size).toBe(names.length);
    expect(names.sort()).toEqual([...new Set(data.jobs.map((j) => j.cemetery))].sort());
    expect(page.find((c) => c.name === "Rookwood")?.ruleBook).toBe("Rookwood General Cemetery");
    expect(page.find((c) => c.name === "Woronora")?.ruleBook).toBe("Woronora Memorial Park");
    expect(page.find((c) => c.name === "Botany")?.ruleBook).toBeUndefined();
    expect(page.reduce((s, c) => s + c.totalJobs, 0)).toBe(data.jobs.length);
  });

  it("matches a rule book by its id, not by the first word of its name", () => {
    const page = cemeteriesPage(data, [
      { id: "macquarie_park", name: "Macquarie Park Cemetery" },
      { id: "eastern_suburbs", name: "Botany Cemetery" },
    ]);
    expect(page.find((c) => c.name === "Macquarie Park")?.ruleBook).toBe("Macquarie Park Cemetery");
    expect(page.find((c) => c.name === "Botany")?.ruleBook).toBeUndefined();
  });
});

describe("Containers", () => {
  it("keeps an arrived container in the warehouse only while it holds a job not yet installed", () => {
    const page = containersPage(data, TODAY);
    const kept = page.filter((c) => c.inWarehouse).map((c) => c.number);
    expect(kept).toEqual([27]);
    for (const c of page.filter((c) => c.status === "arrived" && !c.inWarehouse)) {
      expect(c.jobs.every((j) => j.stage !== "active"), String(c.number)).toBe(true);
    }
    expect(page.filter((c) => c.status !== "arrived").some((c) => c.inWarehouse)).toBe(false);
  });

  it("counts loading, on the water, with customs and in the warehouse", () => {
    const figures = containerFigures(containersPage(data, TODAY));
    expect(figures.map((f) => [f.label, f.value])).toEqual([
      ["Loading", "2"],
      ["On the water", "1"],
      ["With customs", "1"],
      ["In warehouse", "1"],
    ]);
  });

  it("lists containers newest first, each job in one container at most", () => {
    const page = containersPage(data, TODAY);
    expect(page.map((c) => c.number)).toEqual(Array.from({ length: 14 }, (_, i) => 31 - i));
    const carried = page.flatMap((c) => c.jobs.map((j) => j.id));
    expect(new Set(carried).size).toBe(carried.length);
  });
});

describe("Stock", () => {
  it("names the families stock is set aside for", () => {
    const page = stockPage(sampleStock(), data);
    const blue = page.find((s) => s.setAsideFor.includes("job-012"))!;
    expect(blue.setAsideFamilies).toContain("Ioannou");
  });

  it("counts only slabs and blanks as slabs and blanks", () => {
    const items = stockPage(sampleStock(), data);
    const slabs = items.filter((i) => i.kind === "Granite slab" || i.kind === "Headstone blank").reduce((s, i) => s + i.onHand, 0);
    expect(stockFigures(items).find((f) => f.label === "Slabs and blanks on hand")?.value).toBe(String(slabs));
  });
});

describe("Reports", () => {
  it("counts the last 12 months' contracts, ending this month", () => {
    const page = reportsPage(data, TODAY);
    expect(page.months).toHaveLength(12);
    expect(page.months.at(-1)?.month).toBe("2026-12");
    expect(page.months[0].month).toBe("2026-01");
    const signed = data.jobs.filter((j) => j.stage !== "cancelled" && j.contractDate >= "2026-01-01");
    expect(page.months.reduce((s, m) => s + m.contracts, 0)).toBe(signed.length);
    expect(page.months.reduce((s, m) => s + m.valueCents, 0)).toBe(signed.reduce((s, j) => s + j.priceCents, 0));
    for (const a of page.averages) expect(a.days, a.label).toBeGreaterThan(0);
  });

  it("means the same by overdue as Payments and the dashboard: how many, and how much", () => {
    const owner = dashboard("owner", data, TODAY).figures.find((f) => f.id === "overdue")!;
    const payments = paymentsPage(data, TODAY);
    const reports = reportsPage(data, TODAY);
    expect([String(payments.overdue), money(payments.overdueCents)]).toEqual([owner.value, owner.detail]);
    expect([String(reports.overdue), money(reports.overdueCents)]).toEqual([owner.value, owner.detail]);
  });
});
