import { describe, expect, it } from "vitest";
import { balance, type Job } from "../web/lib/crm/dashboard.ts";
import { clientPage, jobPage } from "../web/lib/crm/job-page.ts";
import { formatDate, jobStep } from "../web/lib/crm/pages.ts";
import { clientSlug, givenNamesOf, sampleData, sampleStock } from "../scripts/demo/sample.ts";
import { sampleDetail } from "../scripts/demo/sample-detail.ts";

// One job, and one family, in full: what /jobs/<id> and /clients/<family> draw.
const TODAY = "2026-12-01";
const data = sampleData(TODAY);
const stock = sampleStock();
const find = (test: (j: Job) => boolean) => {
  const job = data.jobs.find(test);
  if (!job) throw new Error("no sample job fits");
  return job;
};

describe("a job's page", () => {
  it("is there only for a job that exists", () => {
    expect(jobPage(data, "job-999", TODAY)).toBeNull();
    expect(jobPage(data, data.jobs[0].id, TODAY)?.job).toBe(data.jobs[0]);
  });

  it("shows every track in the same order, each with where it stands", () => {
    const page = jobPage(data, "job-001", TODAY)!;
    expect(page.tracks.map((t) => t.label)).toEqual([
      "Drawings",
      "Lettering",
      "Photo",
      "Icon",
      "Site measurement",
      "Permit",
      "Order",
      "Container",
      "Installation",
    ]);
    for (const t of page.tracks) expect(t.status, t.label).not.toMatch(/_|undefined/);
  });

  it("names the container and the order code once a job is on its way", () => {
    const shipped = find((j) => j.order.status === "ordered" && j.container !== undefined);
    const tracks = jobPage(data, shipped.id, TODAY)!.tracks;
    expect(tracks.find((t) => t.label === "Order")?.status).toContain(shipped.order.code);
    expect(tracks.find((t) => t.label === "Container")?.status).toContain(String(shipped.container));
  });

  it("tells the job's story newest first, from the contract, nothing after today", () => {
    for (const job of data.jobs) {
      const { timeline } = jobPage(data, job.id, TODAY)!;
      expect(timeline.at(-1), job.id).toEqual({ date: job.contractDate, what: "Contract signed" });
      for (let i = 1; i < timeline.length; i++) expect(timeline[i - 1].date >= timeline[i].date, job.id).toBe(true);
      for (const e of timeline) expect(e.date <= TODAY && e.date >= job.contractDate, `${job.id} ${e.what}`).toBe(true);
    }
  });

  it("puts a booked installation under what is coming", () => {
    const booked = find((j) => j.installation.status === "scheduled" && (j.installation.date ?? "") > TODAY);
    const page = jobPage(data, booked.id, TODAY)!;
    expect(page.coming).toEqual([{ date: booked.installation.date, what: "Installation booked" }]);
    expect(page.timeline.map((e) => e.what)).not.toContain("Installation booked");
  });

  it("shows a booked site visit on its track and under what is coming", () => {
    const booked = find((j) => j.stage === "active" && j.measurement.booked !== undefined);
    const page = jobPage(data, booked.id, TODAY)!;
    expect(page.tracks.find((t) => t.label === "Site measurement")?.status).toMatch(/^To do, visit booked for \d+ \w+ \d{4}$/);
    expect(page.coming).toContainEqual({ date: booked.measurement.booked, what: "Site visit booked" });
    const drawn = { ...booked, drawings: { status: "approved" as const, since: booked.contractDate } };
    expect(jobStep(drawn, data, TODAY)).toBe(`Site visit booked for ${formatDate(booked.measurement.booked)}`);
  });

  it("says when the stone arrived for a job whose container is in", () => {
    const box = data.containers.find((c) => c.status === "arrived" && data.jobs.some((j) => j.container === c.number && j.stage === "active"))!;
    const job = find((j) => j.container === box.number && j.stage === "active");
    expect(jobPage(data, job.id, TODAY)!.timeline).toContainEqual({ date: box.since, what: `Container ${box.number} arrived` });
  });
});

describe("the invented details of a sample job", () => {
  it("are the same on every load", () => {
    for (const job of data.jobs) expect(sampleDetail(job, stock)).toEqual(sampleDetail(job, stock));
  });

  it("put someone of the same family in the grave, who died before the contract", () => {
    for (const job of data.jobs) {
      const d = sampleDetail(job, stock);
      expect(d.deceased.endsWith(` ${job.family}`), job.id).toBe(true);
      expect(d.deceased, job.id).not.toBe(job.contact);
      expect(d.died < job.contractDate, job.id).toBe(true);
    }
  });

  it("give the person in the grave a name from the family's own community", () => {
    for (const job of data.jobs) {
      const given = givenNamesOf(job.family);
      expect(given.length, job.family).toBeGreaterThan(0);
      expect(given, job.id).toContain(sampleDetail(job, stock).deceased.split(" ")[0]);
    }
    expect(givenNamesOf("Haddad")).toEqual(givenNamesOf("Abboud"));
    expect(givenNamesOf("Milosevic")).toEqual(givenNamesOf("Babic"));
    expect(givenNamesOf("Kyriakou")).toEqual(givenNamesOf("Andreou"));
  });

  it("use the stone the yard has set aside for the job", () => {
    expect(sampleDetail(find((j) => j.id === "job-012"), stock).stone).toBe("Blue Pearl");
    expect(sampleDetail(find((j) => j.id === "job-009"), stock).stone).toBe("Absolute Black");
    expect(sampleDetail(find((j) => j.id === "job-011"), stock).stone).toBe("Steel Grey");
  });

  it("list a photo only for a job that has one", () => {
    for (const job of data.jobs) {
      const pieces = sampleDetail(job, stock).pieces.join(" ");
      expect(/photo/i.test(pieces), job.id).toBe(job.photo.status !== "not_needed");
    }
  });

  it("keep notes newest first, within the job's life, and never about money", () => {
    for (const job of data.jobs) {
      const { notes } = sampleDetail(job, stock);
      expect(notes.length, job.id).toBeGreaterThan(0);
      for (let i = 1; i < notes.length; i++) expect(notes[i - 1].date >= notes[i].date, job.id).toBe(true);
      for (const n of notes) {
        expect(n.date >= job.contractDate && n.date <= TODAY, `${job.id} ${n.text}`).toBe(true);
        expect(n.text, job.id).not.toMatch(/\$|\bpaid\b|deposit|balance|price|invoice/i);
        expect(["Office", "Drafter", "Site", "Production"]).toContain(n.by);
      }
    }
  });
});

describe("a family's page", () => {
  it("gives every sample job a client id and an email", () => {
    for (const j of data.jobs) {
      expect(j.clientId).toBe(clientSlug(j.family));
      expect(j.email).toMatch(/@example\.com$/);
    }
  });

  it("finds a client by its id, not by a family name", () => {
    const [job] = data.jobs;
    expect(clientPage(data, job.clientId, TODAY)?.family).toBe(job.family);
    expect(clientPage({ ...data, jobs: [{ ...job, clientId: "C-0007" }] }, "C-0007", TODAY)?.email).toBe(job.email);
  });

  it("has the sample's ids made from the family name, in lower case", () => {
    expect(clientSlug("Andreou")).toBe("andreou");
    expect(clientSlug("Haddad-Nasr")).toBe("haddad-nasr");
    expect(clientPage(data, "nobody", TODAY)).toBeNull();
  });

  it("holds all the family's jobs, newest first, and what they still owe", () => {
    const family = data.jobs.find((j) => data.jobs.filter((k) => k.family === j.family).length > 1)!.family;
    const page = clientPage(data, clientSlug(family), TODAY)!;
    const theirs = data.jobs.filter((j) => j.family === family);
    expect(page.jobs.map((r) => r.job.id).sort()).toEqual(theirs.map((j) => j.id).sort());
    for (let i = 1; i < page.jobs.length; i++) expect(page.jobs[i - 1].job.contractDate >= page.jobs[i].job.contractDate).toBe(true);
    expect(page.balanceCents).toBe(theirs.filter((j) => j.stage !== "cancelled").reduce((s, j) => s + Math.max(0, balance(j)), 0));
    expect(page.payments).toHaveLength(theirs.reduce((s, j) => s + j.payments.length, 0));
    for (let i = 1; i < page.payments.length; i++) expect(page.payments[i - 1].date >= page.payments[i].date).toBe(true);
    expect(page.email).toMatch(/@example\.com$/);
  });
});
