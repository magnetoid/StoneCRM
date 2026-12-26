import { describe, expect, it } from "vitest";
import { daysBetween, dataFor } from "../web/lib/crm/dashboard.ts";
import { leadFigures, leadsPage, manufacturingFigures, manufacturingPage, proposalFigures, proposalsPage } from "../web/lib/crm/line-pages.ts";
import { sampleData, sampleEnquiries } from "../scripts/demo/sample.ts";

// The pages for the line's new stages: Leads, Proposals and Manufacturing, on the shared sample.
const TODAY = "2026-12-04";
const data = sampleData(TODAY);
const leads = sampleEnquiries(TODAY);
const figure = (figures: { label: string; value: string; tone?: string }[], label: string) => figures.find((f) => f.label === label);

describe("Leads", () => {
  const page = leadsPage(leads, TODAY);

  it("lists every lead, newest first", () => {
    expect(page.leads).toHaveLength(leads.length);
    for (let i = 1; i < page.leads.length; i++) expect(page.leads[i - 1].days <= page.leads[i].days).toBe(true);
  });

  it("lists the next 14 days' appointments by day, only appointment leads, soonest first", () => {
    expect(page.appointments.flatMap((d) => d.items)).toHaveLength(leads.filter((l) => l.appointment).length);
    for (const day of page.appointments) {
      expect(day.ahead, day.date).toBe(daysBetween(TODAY, day.date));
      expect(day.ahead >= 0 && day.ahead <= 13, day.date).toBe(true);
      expect(day.items.length, day.date).toBeGreaterThan(0);
      for (const l of day.items) expect([l.standing, l.appointment?.date], l.id).toEqual(["appointment", day.date]);
      const times = day.items.map((l) => l.appointment!.time);
      expect(times).toEqual([...times].sort());
    }
    const dates = page.appointments.map((d) => d.date);
    expect(dates).toEqual([...dates].sort());
  });

  it("counts new leads this week, appointments in the next 7 days, marketing visits and the longest wait for a call", () => {
    const figures = leadFigures(page);
    expect(figures.map((f) => f.label)).toEqual(["Came in this week", "Appointments, next 7 days", "From marketing visits", "Longest waiting for a call"]);
    expect(figure(figures, "Came in this week")?.value).toBe(String(leads.filter((l) => daysBetween(l.since, TODAY) <= 6).length));
    const soon = leads.filter((l) => l.appointment && daysBetween(TODAY, l.appointment.date) <= 6).length;
    expect(figure(figures, "Appointments, next 7 days")?.value).toBe(String(soon));
    expect(figure(figures, "From marketing visits")?.value).toBe(String(leads.filter((l) => l.source === "Marketing visit").length));
    const oldest = Math.max(...leads.filter((l) => l.standing === "new").map((l) => daysBetween(l.since, TODAY)));
    expect(figure(figures, "Longest waiting for a call")?.value).toBe(`${oldest} days`);
    expect(figure(leadFigures(leadsPage([], TODAY)), "Longest waiting for a call")?.value).toBe("None");
  });
});

describe("Proposals", () => {
  const page = proposalsPage(data, leads, TODAY);

  it("lists the six pending proposals, longest waiting first", () => {
    expect(page.pending.map((p) => p.lead.id).sort()).toEqual(leads.filter((l) => l.standing === "proposal").map((l) => l.id).sort());
    for (let i = 1; i < page.pending.length; i++) expect(page.pending[i - 1].days >= page.pending[i].days).toBe(true);
    for (const p of page.pending) expect(p.days, p.lead.id).toBe(daysBetween(p.lead.proposal!.sent, TODAY));
  });

  it("lists as accepted the jobs signed in the last 30 days, newest first", () => {
    expect(page.accepted.length).toBeGreaterThan(0);
    for (const a of page.accepted) {
      expect(daysBetween(a.job.contractDate, TODAY) <= 30 && a.job.stage !== "cancelled", a.job.id).toBe(true);
    }
    const expected = data.jobs.filter((j) => j.stage !== "cancelled" && daysBetween(j.contractDate, TODAY) <= 30).length;
    expect(page.accepted).toHaveLength(expected);
    for (let i = 1; i < page.accepted.length; i++) expect(page.accepted[i - 1].days <= page.accepted[i].days).toBe(true);
  });

  it("counts pending proposals, their value, those accepted and the longest wait", () => {
    const figures = proposalFigures(page);
    expect(figures.map((f) => f.label)).toEqual(["Pending", "Pending value", "Accepted, last 30 days", "Waiting longest"]);
    expect(figure(figures, "Pending")?.value).toBe("6");
    expect(figure(figures, "Pending value")?.value).toMatch(/^\$\d{1,3}(,\d{3})+$/);
    expect(figure(figures, "Accepted, last 30 days")?.value).toBe(String(page.accepted.length));
    expect(figure(figures, "Waiting longest")?.value).toBe(`${page.pending[0].days} days`);
  });
});

describe("Manufacturing", () => {
  const page = manufacturingPage(data, TODAY);

  it("sorts the active jobs with the factories into tenders out, accepted and being made", () => {
    expect(page.tenders.length).toBeGreaterThan(0);
    for (const t of page.tenders) expect([t.job.stage, t.making.status, t.days], t.job.id).toEqual(["active", "tender", daysBetween(t.making.since, TODAY)]);
    expect(page.accepted).toHaveLength(2);
    expect(page.working).toHaveLength(4);
    expect(page.working[0].making.attention).toBeTruthy();
    const calm = page.working.filter((w) => !w.making.attention).map((w) => w.making.readyBy);
    expect(calm).toEqual([...calm].sort());
  });

  it("sends production no prices", () => {
    const sent = JSON.stringify(manufacturingPage(dataFor("production", data), TODAY));
    expect(sent).not.toContain('"amountCents"');
    expect(sent).not.toMatch(/"priceCents":[1-9]/);
  });

  it("counts tenders, acceptances, jobs being made and those needing attention, in red", () => {
    const figures = manufacturingFigures(page);
    expect(figures.map((f) => [f.label, f.value])).toEqual([
      ["Tenders out", String(page.tenders.length)],
      ["Accepted", "2"],
      ["Being made", "4"],
      ["Needs attention", String(page.working.filter((w) => w.making.attention).length)],
    ]);
    expect(figure(figures, "Needs attention")?.tone).toBe("bad");
  });
});
