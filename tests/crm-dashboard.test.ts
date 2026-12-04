import { describe, expect, it } from "vitest";
import { ROLES, balance, dashboard, dataFor, dueColumn, enquiriesFor, type Container, type ContainerRow, type Job, type Role } from "../web/lib/crm/dashboard.ts";
import { LINE, lineCounts } from "../web/lib/crm/line.ts";
import { proposalsPage } from "../web/lib/crm/line-pages.ts";
import { sampleData, sampleEnquiries, sampleStock, sampleWebsiteVisits, type Enquiry, type StockItem } from "../web/lib/crm/sample.ts";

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

  it("leaves a job already out to tender off ready to order: it is with the factories", () => {
    const ready = {
      order: { status: "not_ordered" as const, since: "2026-06-01" },
      lettering: { status: "approved" as const, since: "2026-11-20" },
    };
    const jobs = [
      job("a", ready),
      job("b", { ...ready, making: { status: "tender", since: "2026-11-25", askedOf: ["Eastern Granite Works"], replies: 0 } }),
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
  it("keeps proposal amounts from roles without money, and gives them to the owner and office", () => {
    const leads = sampleEnquiries(TODAY);
    for (const role of ["drafter", "site", "production"] as const) {
      expect(JSON.stringify(enquiriesFor(role, leads)), role).not.toContain('"amountCents"');
      expect(enquiriesFor(role, leads).filter((l) => l.proposal).length, role).toBe(leads.filter((l) => l.proposal).length);
    }
    for (const role of ["owner", "office"] as const) expect(enquiriesFor(role, leads), role).toEqual(leads);
  });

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
  it("gives every role's lists and cards something to show", () => {
    const data = sampleData(TODAY);
    const more = { enquiries: sampleEnquiries(TODAY), stock: sampleStock() };
    for (const { id } of ROLES) {
      const view = dashboard(id, data, TODAY, more);
      for (const list of view.lists) expect(list.rows.length, `${id} ${list.id}`).toBeGreaterThan(0);
      expect(view.figures.length, id).toBe(4);
      if (view.enquiries) expect(view.enquiries.rows.length, id).toBeGreaterThan(0);
      if (view.stock) expect(view.stock.rows.length, id).toBeGreaterThan(0);
      if (view.planner) expect(view.planner.flatMap((d) => d.items).length, id).toBeGreaterThan(0);
    }
  });
});

/** Each headline number on `role`'s dashboard, by id: [value, detail]. */
const figures = (role: Role, jobs: Job[], containers: Container[] = [], more = {}, today = TODAY) =>
  Object.fromEntries(dashboard(role, { jobs, containers }, today, more).figures.map((f) => [f.id, [f.value, f.detail]]));

const visit = (booked?: string) => ({ measurement: { status: "to_do" as const, since: "2026-11-20", footings: false, ...(booked ? { booked } : {}) } });

describe("the office's dashboard", () => {
  const enquiry = (id: string, since: string): Enquiry => ({
    id,
    family: id,
    contact: `${id} Contact`,
    phone: "02 5550 1000",
    since,
    note: "Asked about a headstone",
    source: "Website",
    standing: "new",
  });

  it("lists the leads to call back, oldest first", () => {
    const view = dashboard("office", { jobs: [], containers: [] }, TODAY, {
      enquiries: [enquiry("a", "2026-11-28"), enquiry("b", "2026-11-20")],
    });
    expect(view.enquiries?.rows.map((r) => `${r.enquiry.id}:${r.days}`)).toEqual(["b:10", "a:2"]);
  });

  it("lists the jobs signed in the last 7 days", () => {
    const jobs = [job("a", { contractDate: "2026-11-24" }), job("b", { contractDate: "2026-11-23" }), job("c", { contractDate: "2026-11-30" })];
    expect(ids("office", "signed-this-week", jobs)).toEqual(["a:6", "c:0"]);
  });

  it("counts what the office has to chase", () => {
    const jobs = [
      job("a", { drawings: { status: "sent", since: "2026-11-20" }, lettering: { status: "layout_sent", since: "2026-11-21" } }),
      job("b", { photo: { status: "sent_for_approval", since: "2026-11-25" } }),
      job("c", { contractDate: "2026-11-28", priceCents: 12_000_00, payments: [] }),
      job("d", {
        stage: "installed",
        installation: { status: "installed", date: "2026-11-01" },
        payments: [{ amountCents: 15_000_00, date: "2026-06-01", method: "Xero" }],
      }),
    ];
    expect(figures("office", jobs, [], { enquiries: [enquiry("e", "2026-11-26")] })).toEqual({
      enquiries: ["1", "Oldest 4 days"],
      "signed-this-week": ["1", "$12,000"],
      "waiting-on-families": ["2", undefined],
      "payments-to-chase": ["1", "$5,000"],
    });
  });
});

describe("the drafter's dashboard", () => {
  it("lists drawings and lettering layouts sent out and waiting for the family", () => {
    const jobs = [
      job("a", { drawings: { status: "sent", since: "2026-11-20" } }),
      job("b", { lettering: { status: "layout_sent", since: "2026-11-27" } }),
      job("c", { drawings: { status: "approved", since: "2026-11-01" } }),
    ];
    const list = dashboard("drafter", { jobs, containers: [] }, TODAY).lists.find((l) => l.id === "with-families");
    expect(list?.rows.map((r) => [r.job.id, r.days, r.note])).toEqual([
      ["a", 10, "Drawings"],
      ["b", 3, "Lettering layout"],
    ]);
  });

  it("counts the drafter's work and names the longest wait", () => {
    const jobs = [
      job("a", { drawings: { status: "not_started", since: "2026-11-18" } }),
      job("b", { drawings: { status: "changes_requested", since: "2026-11-28" } }),
      job("c", { lettering: { status: "provided", since: "2026-11-25" } }),
      job("d", { drawings: { status: "sent", since: "2026-11-01" } }),
    ];
    expect(figures("drafter", jobs)).toEqual({
      "drawings-to-make": ["2", undefined],
      "layouts-to-make": ["1", undefined],
      "with-families": ["1", undefined],
      "longest-wait": ["12 days", "a, drawings"],
    });
    expect(figures("drafter", [])["longest-wait"]).toEqual(["None", undefined]);
  });
});

describe("the site's dashboard", () => {
  it("plans two weeks from this Monday, with installations and booked site visits", () => {
    const WEDNESDAY = "2026-12-02";
    const jobs = [
      job("a", { installation: { status: "scheduled", date: "2026-12-04" } }),
      job("b", visit("2026-12-03")),
      job("c", { stage: "installed", installation: { status: "installed", date: "2026-12-01" } }),
      job("d", { installation: { status: "scheduled", date: "2026-12-20" } }),
      job("e", visit()),
    ];
    const planner = dashboard("site", { jobs, containers: [] }, WEDNESDAY).planner ?? [];
    const dates = Array.from({ length: 14 }, (_, i) => new Date(Date.UTC(2026, 10, 30 + i)).toISOString().slice(0, 10));
    expect(planner.map((d) => d.date)).toEqual(dates);
    expect(planner.filter((d) => d.past).map((d) => d.date)).toEqual(["2026-11-30", "2026-12-01"]);
    const on = (date: string) => planner.find((d) => d.date === date)?.items.map((i) => `${i.job.id} ${i.what}`);
    expect(on("2026-12-01")).toEqual(["c Installed"]);
    expect(on("2026-12-03")).toEqual(["b Site visit"]);
    expect(on("2026-12-04")).toEqual(["a Installation"]);
    expect(planner.flatMap((d) => d.items)).toHaveLength(3);
  });

  it("says when each site visit is booked, or that it isn't", () => {
    const jobs = [job("a", visit("2026-12-03")), job("b", { measurement: { status: "to_do", since: "2026-11-25", footings: false } })];
    const list = dashboard("site", { jobs, containers: [] }, TODAY).lists.find((l) => l.id === "measurements");
    expect(list?.rows.map((r) => [r.job.id, r.note])).toEqual([
      ["a", "Booked Thu 3 Dec"],
      ["b", "Not booked yet"],
    ]);
  });

  it("counts the site's work", () => {
    const containers: Container[] = [{ number: 28, status: "arrived", since: "2026-11-21" }];
    const jobs = [
      job("a", visit("2026-12-03")),
      job("b", visit()),
      job("c", { installation: { status: "scheduled", date: "2026-12-04" } }),
      job("d", { installation: { status: "scheduled", date: "2026-12-08" } }),
      job("e", { container: 28 }),
      job("f", { measurement: { status: "done", since: "2026-11-01", footings: true } }),
    ];
    expect(figures("site", jobs, containers)).toEqual({
      "site-visits": ["2", "1 booked"],
      "installations-next-7-days": ["1", "Next Fri 4 Dec"],
      "ready-to-install": ["1", undefined],
      footings: ["1", undefined],
    });
  });
});

describe("production's dashboard", () => {
  const item = (id: string, onHand: number, setAsideFor: string[]): StockItem => ({
    id,
    kind: "Granite slab",
    material: id,
    onHand,
    onOrder: 0,
    setAsideFor,
  });

  it("shows stock running low once the set-asides are taken out, lowest first", () => {
    const stock = [item("a", 4, ["j1"]), item("b", 2, []), item("c", 1, ["j2"]), item("d", 6, [])];
    const view = dashboard("production", { jobs: [], containers: [] }, TODAY, { stock });
    expect(view.stock?.rows.map((r) => `${r.item.id}:${r.free}`)).toEqual(["c:0", "b:2"]);
  });

  it("shows containers being loaded and on the water, with the day each at sea is due", () => {
    const containers: Container[] = [
      { number: 29, status: "shipped", since: "2026-10-01" },
      { number: 28, status: "shipped", since: "2026-11-13" },
      { number: 30, status: "loading", since: "2026-11-21" },
      { number: 27, status: "arrived", since: "2026-11-24" },
    ];
    const blocks = dashboard("production", { jobs: [], containers }, TODAY).containers ?? [];
    expect(blocks.map((b) => [b.title, b.rows.map((r) => [r.number, r.due])])).toEqual([
      ["Containers being loaded", [[30, undefined]]],
      ["Containers with customs", []],
      ["Containers on the water", [[28, "2026-12-18"], [29, "2026-11-05"]]],
    ]);
  });

  it("counts production's work", () => {
    const containers: Container[] = [
      { number: 28, status: "shipped", since: "2026-11-13" },
      { number: 29, status: "shipped", since: "2026-11-28" },
      { number: 30, status: "loading", since: "2026-11-21" },
    ];
    const jobs = [
      job("a", { order: { status: "not_ordered", since: "2026-06-01" } }),
      job("b", { photo: { status: "to_order", since: "2026-11-20" } }),
      job("c", { container: 30 }),
      job("d", { container: 30 }),
    ];
    expect(figures("production", jobs, containers)).toEqual({
      "ready-to-order": ["1", undefined],
      "items-to-order": ["1", undefined],
      loading: ["1", "2 jobs"],
      "on-the-water": ["2", "Next due Fri 18 Dec"],
    });
  });
});

describe("the Phase 1 line on the dashboards", () => {
  const data = sampleData(TODAY);
  const more = { enquiries: sampleEnquiries(TODAY), stock: sampleStock() };

  it("shows the owner and the office the nine-stage line, and no one else", () => {
    for (const role of ["owner", "office"] as const) {
      expect(dashboard(role, data, TODAY, more).line?.map((s) => s.stage), role).toEqual(LINE.map((s) => s.id));
    }
    for (const role of ["drafter", "site", "production"] as const) expect(dashboard(role, data, TODAY, more).line, role).toBeUndefined();
    expect(dashboard("owner", data, TODAY, more)).not.toHaveProperty("stages");
  });

  it("counts a container with customs as on the way, not arrived", () => {
    expect(dashboard("owner", data, TODAY, more).containers?.map((b) => [b.title, b.rows.map((c) => c.number)])).toEqual([
      ["Containers on the way", [28, 29]],
    ]);
    const production = dashboard("production", data, TODAY, more).containers?.map((b) => [b.title, b.rows.map((c) => c.number)]);
    expect(production).toEqual([
      ["Containers being loaded", [30, 31]],
      ["Containers with customs", [28]],
      ["Containers on the water", [29]],
    ]);
    const in28 = new Set(data.jobs.filter((j) => j.container === 28).map((j) => j.id));
    expect(in28.size).toBeGreaterThan(0);
    const site = dashboard("site", data, TODAY, more);
    for (const r of site.lists.find((l) => l.id === "ready-to-install")!.rows) expect(in28.has(r.job.id), r.job.id).toBe(false);
    for (const day of site.planner ?? []) for (const item of day.items) expect(in28.has(item.job.id), item.job.id).toBe(false);
  });

  it("calls back only new leads", () => {
    const lead = (id: string, standing: Enquiry["standing"]): Enquiry => ({
      id, family: id, contact: `${id} Contact`, phone: "02 5550 1000", since: "2026-11-28", note: "", source: "Website", standing,
    });
    const view = dashboard("office", { jobs: [], containers: [] }, TODAY, {
      enquiries: [lead("a", "new"), lead("b", "called"), lead("c", "proposal")],
    });
    expect(view.figures.find((f) => f.id === "enquiries")).toMatchObject({ label: "Leads to call back", value: "1" });
    expect(view.enquiries?.title).toBe("Leads to call back");
    expect(view.enquiries?.rows.map((r) => r.enquiry.id)).toEqual(["a"]);
  });

  it("shows the due column when any container on the way has a due date", () => {
    const row = (number: number, status: Container["status"], due?: string): ContainerRow => ({ number, status, since: "2026-11-20", jobs: [], permitsMissing: 0, due });
    expect(dueColumn([row(28, "customs"), row(29, "shipped", "2026-12-25")])).toBe(true);
    expect(dueColumn([row(28, "customs")])).toBe(false);
  });
});

describe("the strip at the top of the dashboard", () => {
  const data = sampleData(TODAY);
  const leads = sampleEnquiries(TODAY);
  const more = { enquiries: leads, stock: sampleStock(), visits: sampleWebsiteVisits() };
  const tile = (id: string) => dashboard("owner", data, TODAY, more).glance!.find((t) => t.id === id)!;
  const inLast30 = (date: string) => {
    const d = (Date.parse(TODAY) - Date.parse(date)) / 86_400_000;
    return d >= 0 && d <= 30;
  };

  it("shows the owner and the office the client's eleven tiles, in order, and no one else", () => {
    for (const role of ["owner", "office"] as const) {
      expect(dashboard(role, data, TODAY, more).glance?.map((t) => [t.label, t.when, t.href]), role).toEqual([
        ["Website visits", "last 30 days", undefined],
        ["Leads", "last 30 days", "/leads"],
        ["Appointments", "last 30 days", "/leads#appointments"],
        ["Proposals out", "now", "/proposals"],
        ["Accepted", "last 30 days", "/proposals"],
        ["In design", "now", "/designs"],
        ["With manufacturer", "now", "/manufacturing"],
        ["In containers", "now", "/containers"],
        ["With customs", "now", "/containers"],
        ["In warehouse", "now", "/containers"],
        ["Installs", "this week", "/installations"],
      ]);
    }
    for (const role of ["drafter", "site", "production"] as const) expect(dashboard(role, data, TODAY, more).glance, role).toBeUndefined();
  });

  it("splits the tiles into the sales funnel and production", () => {
    const glance = dashboard("owner", data, TODAY, more).glance!;
    expect(glance.filter((t) => t.group === "sales").map((t) => t.id)).toEqual(["visits", "leads", "appointments", "proposals", "accepted"]);
    expect(glance.filter((t) => t.group === "production").map((t) => t.id)).toEqual([
      "design",
      "manufacturer",
      "containers",
      "customs",
      "warehouse",
      "installs",
    ]);
  });

  it("leaves out website visits when there is no count for them", () => {
    expect(dashboard("owner", data, TODAY, { enquiries: leads }).glance?.map((t) => t.id)).not.toContain("visits");
  });

  it("counts the last 30 days' leads, those that got to an appointment, and the contracts signed", () => {
    expect(tile("visits").value).toBe(more.visits);
    const recent = leads.filter((l) => inLast30(l.since));
    expect(tile("leads").value).toBe(recent.length);
    expect(tile("appointments").value).toBe(recent.filter((l) => l.standing === "appointment" || l.standing === "proposal").length);
    expect(tile("appointments").value).toBeGreaterThan(0);
    expect(tile("accepted").value).toBe(proposalsPage(data, leads, TODAY).accepted.length);
  });

  it("agrees with the line for what stands where now", () => {
    const line = new Map(lineCounts(data, leads).map((c) => [c.stage, c.count]));
    expect(
      ["proposals", "design", "manufacturer", "containers", "customs", "warehouse"].map((id) => tile(id).value),
    ).toEqual([line.get("proposals"), line.get("design"), line.get("manufacturer"), line.get("container"), line.get("customs"), line.get("warehouse")]);
  });

  it("counts installations booked or done this week, Monday to Sunday", () => {
    // TODAY is Monday 30 November, so the week runs to Sunday 6 December.
    const at = (id: string, date: string, status: "scheduled" | "installed" = "scheduled", change: Partial<Job> = {}) =>
      job(id, { installation: { status, date }, ...change });
    const jobs = [
      at("monday", "2026-11-30"),
      at("sunday", "2026-12-06", "installed"),
      at("last-sunday", "2026-11-29", "installed"),
      at("next-monday", "2026-12-07"),
      at("cancelled", "2026-12-02", "scheduled", { stage: "cancelled" }),
    ];
    const glance = dashboard("owner", { jobs, containers: [] }, TODAY, { enquiries: [] }).glance!;
    expect(glance.find((t) => t.id === "installs")?.value).toBe(2);
  });
});

