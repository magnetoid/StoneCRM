import { describe, expect, it } from "vitest";
import { dataFor, type Container, type CrmData, type Job } from "../web/lib/crm/dashboard.ts";
import {
  WEIGHT_LIMIT_KG,
  containerBoard,
  containerPage,
  nextToLoad,
  shortDay,
  type ContainerPlan,
  type ContainerPlans,
  type PlanLine,
} from "../web/lib/crm/containers.ts";
import { jobPage } from "../web/lib/crm/job-page.ts";
import { jobLineStage } from "../web/lib/crm/line.ts";
import { containersPage } from "../web/lib/crm/pages.ts";
import { FACTORIES, sampleData } from "../scripts/demo/sample.ts";
import { sampleContainerPlans } from "../scripts/demo/sample-containers.ts";

// The client's container management, on the shared sample: a board by stage, a page per container,
// what China confirmed against what we planned, and the changes with the factory.
const TODAY = "2026-12-05";
const data = sampleData(TODAY);
const plans = sampleContainerPlans(data, TODAY);
const planOf = (n: number) => plans.plans.find((p) => p.number === n)!;
const shown = (line: PlanLine) => line.confirmed ?? line.planned;

describe("the sample container plans", () => {
  it("plans every container with exactly the jobs in it, from one of the two factories", () => {
    expect(plans.plans.map((p) => p.number).sort((a, b) => a - b)).toEqual(data.containers.map((c) => c.number).sort((a, b) => a - b));
    for (const plan of plans.plans) {
      const jobs = data.jobs.filter((j) => j.container === plan.number).map((j) => j.id).sort();
      expect(plan.lines.map((l) => l.jobId).sort(), `container ${plan.number}`).toEqual(jobs);
      expect(FACTORIES, `container ${plan.number}`).toContain(plan.factory);
    }
  });

  it("has one container being planned and one the factory confirmed, both loading after today", () => {
    expect(planOf(31).confirmed).toBeUndefined();
    expect(planOf(30).confirmed! <= TODAY).toBe(true);
    for (const n of [30, 31]) expect(planOf(n).loads > TODAY, `container ${n}`).toBe(true);
    for (const plan of plans.plans.filter((p) => p.number < 30)) expect(plan.confirmed, `container ${plan.number}`).toBeDefined();
  });

  it("has every job ready at the factory before its container loads", () => {
    for (const plan of plans.plans) for (const line of plan.lines) expect(shown(line).ready <= plan.loads, line.code).toBe(true);
  });

  it("gives every job its order code, a product, crates and a believable weight", () => {
    const codes = new Map(data.jobs.map((j) => [j.id, j.order.code]));
    for (const line of [...plans.plans.flatMap((p) => p.lines), ...plans.waiting]) {
      expect(line.code).toBe(codes.get(line.jobId));
      expect(line.product).not.toBe("");
      expect(line.planned.crates).toBeGreaterThan(0);
      expect(line.planned.weightKg).toBeGreaterThanOrEqual(500);
      expect(line.planned.weightKg).toBeLessThanOrEqual(7_000);
    }
  });

  it("waits only on the jobs being made or accepted at a factory, from that factory", () => {
    const making = data.jobs.filter((j) => j.making && j.making.status !== "tender");
    expect(plans.waiting.map((w) => w.jobId).sort()).toEqual(making.map((j) => j.id).sort());
    for (const w of plans.waiting) {
      const job = making.find((j) => j.id === w.jobId)!;
      expect(w.factory).toBe(job.making!.status !== "tender" && job.making!.factory);
      if (job.making!.status === "working") expect(w.planned.ready).toBe(job.making!.readyBy);
    }
  });

  it("explains every difference between planned and confirmed with an update from the factory, and makes none up", () => {
    let differences = 0;
    for (const plan of plans.plans) {
      for (const line of plan.lines) {
        const changed = line.confirmed && JSON.stringify(line.confirmed) !== JSON.stringify(line.planned);
        const updates = plan.changes.filter((c) => c.from === "factory" && c.standing === "update" && c.what.includes(line.code));
        expect(updates.length > 0, `${plan.number} ${line.code}`).toBe(Boolean(changed));
        if (changed) differences++;
      }
    }
    expect(differences).toBeGreaterThanOrEqual(3);
    // The confirmed container shows one, so the client sees it where it matters.
    expect(planOf(30).lines.some((l) => l.confirmed && JSON.stringify(l.confirmed) !== JSON.stringify(l.planned))).toBe(true);
  });

  it("has a request still waiting on the confirmed container, and one the factory declined", () => {
    expect(planOf(30).changes.some((c) => c.from === "us" && c.standing === "waiting")).toBe(true);
    expect(plans.plans.some((p) => p.changes.some((c) => c.standing === "declined" && c.reply))).toBe(true);
    expect(planOf(31).changes).toEqual([]);
  });

  it("confirms nothing and writes nothing to the factory before its jobs were ordered", () => {
    const ordered = (id: string) => data.jobs.find((j) => j.id === id)!.order.since;
    for (const plan of plans.plans) {
      const latest = plan.lines.map((l) => ordered(l.jobId)).sort().at(-1);
      if (!latest) continue;
      if (plan.confirmed) expect(plan.confirmed > latest, `container ${plan.number} confirmed`).toBe(true);
      for (const change of plan.changes) expect(change.date >= latest, `container ${plan.number}: ${change.what}`).toBe(true);
      for (const line of plan.lines) {
        expect(line.planned.ready > ordered(line.jobId), line.code).toBe(true);
        if (line.confirmed) expect(line.confirmed.ready > ordered(line.jobId), line.code).toBe(true);
      }
    }
  });

  it("names jobs to the factory by order code only, never by family", () => {
    const families = data.jobs.map((j) => j.family);
    for (const change of plans.plans.flatMap((p) => p.changes)) {
      const text = `${change.what} ${change.reply?.text ?? ""}`;
      for (const family of families) expect(text, family).not.toMatch(new RegExp(`\\b${family}\\b`));
    }
  });

  it("keeps every sample container within the weight limit and seven jobs, on any day", () => {
    // A finished job comes from a container that arrived before it was installed; that must never pile
    // more stone into one container than a 20 ft container may carry.
    for (const day of ["2026-12-01", "2026-12-06", "2027-03-15"]) {
      const sample = sampleData(day);
      for (const plan of sampleContainerPlans(sample, day).plans) {
        const kg = plan.lines.reduce((s, l) => s + shown(l).weightKg, 0);
        expect(kg, `${day}: container ${plan.number}, ${plan.lines.length} jobs`).toBeLessThanOrEqual(WEIGHT_LIMIT_KG);
        expect(plan.lines.length, `${day}: container ${plan.number}`).toBeLessThanOrEqual(7);
      }
    }
  });
});

describe("the board", () => {
  const board = containerBoard(data, plans, TODAY);
  const column = (n: number) => board.columns.find((c) => c.cards.some((card) => card.number === n))?.id;

  it("has the mockup's five stages in order", () => {
    expect(board.columns.map((c) => c.title)).toEqual(["Planning", "Confirmed with factory", "At sea", "With customs", "In warehouse"]);
  });

  it("puts each container where the line and the Containers table put it", () => {
    const table = containersPage(data, TODAY);
    for (const c of table) {
      const expected =
        c.status === "loading"
          ? planOf(c.number).confirmed ? "confirmed" : "planning"
          : c.status === "shipped" ? "at_sea" : c.status === "customs" ? "customs" : c.inWarehouse ? "warehouse" : undefined;
      expect(column(c.number), `container ${c.number}`).toBe(expected);
    }
    // And the line agrees: every open job in a container on the board is at the matching stage.
    const stage = { planning: "container", confirmed: "container", at_sea: "container", customs: "customs" } as const;
    for (const col of board.columns.filter((c) => c.id in stage)) {
      for (const card of col.cards) {
        for (const job of data.jobs.filter((j) => j.container === card.number && j.stage === "active")) {
          expect(jobLineStage(job, data.containers), job.id).toBe(stage[col.id as keyof typeof stage]);
        }
      }
    }
  });

  it("adds up each card's jobs and weight, confirmed figures first, and how full it is", () => {
    for (const col of board.columns) {
      for (const card of col.cards) {
        const plan = planOf(card.number);
        const weight = plan.lines.reduce((s, l) => s + shown(l).weightKg, 0);
        expect(card.jobs).toBe(plan.lines.length);
        expect(card.weightKg).toBe(weight);
        expect(card.full).toBe(Math.round((weight / WEIGHT_LIMIT_KG) * 100));
        expect(card.factory).toBe(plan.factory);
      }
    }
  });

  it("marks the confirmed container with the change waiting on the factory", () => {
    const card = board.columns.find((c) => c.id === "confirmed")!.cards.find((c) => c.number === 30)!;
    expect(card.badge).toEqual({ text: "Change waiting", tone: "warn" });
  });

  it("says when it loads, when it is due and when it arrived", () => {
    const when = (n: number) => board.columns.flatMap((c) => c.cards).find((c) => c.number === n)!.when;
    expect(when(31)).toMatch(/^Loads \d+ [A-Z][a-z]+$/);
    expect(when(29)).toMatch(/^Due \d+ [A-Z][a-z]+$/);
    expect(when(28)).toMatch(/^Since \d+ [A-Z][a-z]+$/);
    expect(when(27)).toMatch(/^Arrived \d+ [A-Z][a-z]+$/);
  });

  it("lists the jobs waiting for a container with their factory and ready date", () => {
    expect(board.waiting.map((w) => w.jobId).sort()).toEqual(plans.waiting.map((w) => w.jobId).sort());
    const ready = board.waiting.map((w) => w.planned.ready);
    expect(ready).toEqual([...ready].sort());
  });
});

describe("the next container to load", () => {
  // What the Containers page opens on when no container is asked for.
  it("is the loading container with the soonest loading day", () => {
    expect(nextToLoad(data, plans, TODAY)).toBe(30);
    const sooner = { ...plans, plans: plans.plans.map((p) => (p.number === 31 ? { ...p, loads: TODAY } : p)) };
    expect(nextToLoad(data, sooner, TODAY)).toBe(31);
  });

  it("is the first card on the board when nothing is loading", () => {
    const notLoading = { ...data, containers: data.containers.filter((c) => c.status !== "loading") };
    expect(nextToLoad(notLoading, plans, TODAY)).toBe(29);
  });

  it("is none when the board is empty", () => {
    expect(nextToLoad({ ...data, containers: [] }, plans, TODAY)).toBeUndefined();
  });
});

describe("badges on fixtures", () => {
  const job = (id: string, container: number): Job => ({ ...data.jobs.find((j) => j.container === 29)!, id, container, stage: "active" });
  const line = (jobId: string, weightKg: number): PlanLine => ({
    jobId, code: `TAN-${jobId}`, product: "Headstone and base", planned: { crates: 2, weightKg, ready: "2026-10-01" },
  });
  const plan = (number: number, over: Partial<ContainerPlan>): ContainerPlan => ({
    number, factory: FACTORIES[0], loads: "2026-10-10", confirmed: "2026-10-01", lines: [], changes: [], ...over,
  });

  it("says how many days late a container at sea is, once its due day has passed", () => {
    const fixture: CrmData = { jobs: [job("a", 40)], containers: [{ number: 40, status: "shipped", since: "2026-10-20" }] };
    const book: ContainerPlans = { plans: [plan(40, { lines: [line("a", 1_000)] })], waiting: [] };
    // Shipped 20 Oct, due 35 days later, 24 Nov: on 5 Dec it is 11 days late.
    expect(containerBoard(fixture, book, TODAY).columns.find((c) => c.id === "at_sea")!.cards[0].badge).toEqual({ text: "11 days late", tone: "bad" });
  });

  it("calls a container still loading after its loading day late, and a confirmed one plainly confirmed", () => {
    const containers: Container[] = [
      { number: 41, status: "loading", since: "2026-11-01" },
      { number: 42, status: "loading", since: "2026-11-01" },
    ];
    const book: ContainerPlans = {
      plans: [plan(41, { loads: "2026-12-01", confirmed: undefined }), plan(42, { loads: "2026-12-20" })],
      waiting: [],
    };
    const cards = containerBoard({ jobs: [], containers }, book, TODAY).columns.flatMap((c) => c.cards);
    expect(cards.find((c) => c.number === 41)!.badge).toEqual({ text: "Loading 4 days late", tone: "bad" });
    expect(cards.find((c) => c.number === 42)!.badge).toEqual({ text: "Confirmed", tone: "good" });
  });

  it("gives a container's page the same badge as its card on the board", () => {
    const containers: Container[] = [{ number: 41, status: "loading", since: "2026-11-01" }];
    const book: ContainerPlans = { plans: [plan(41, { loads: "2026-12-01", confirmed: undefined })], waiting: [] };
    expect(containerPage({ jobs: [], containers }, book, 41, TODAY)!.badge).toEqual({ text: "Loading 4 days late", tone: "bad" });
    for (const card of containerBoard(data, plans, TODAY).columns.flatMap((c) => c.cards)) {
      expect(containerPage(data, plans, card.number, TODAY)!.badge, `container ${card.number}`).toEqual(card.badge);
    }
  });

  it("still draws a container with no plan or no jobs", () => {
    const containers: Container[] = [{ number: 43, status: "loading", since: "2026-11-01" }];
    const card = containerBoard({ jobs: [], containers }, { plans: [], waiting: [] }, TODAY).columns[0].cards[0];
    expect(card).toMatchObject({ number: 43, jobs: 0, weightKg: 0, full: 0 });
    expect(containerPage({ jobs: [], containers }, { plans: [], waiting: [] }, 43, TODAY)).toMatchObject({ lines: [], changes: [] });
  });
});

describe("a container's page", () => {
  it("is null for a container that doesn't exist", () => {
    expect(containerPage(data, plans, 999, TODAY)).toBeNull();
    expect(containerPage(data, plans, Number.NaN, TODAY)).toBeNull();
  });

  it("gives the stage, loading day, days to loading, jobs, crates and weight", () => {
    const page = containerPage(data, plans, 30, TODAY)!;
    const plan = planOf(30);
    expect(page.column).toBe("confirmed");
    expect(page.figures).toMatchObject({
      stage: "Confirmed with factory",
      loads: plan.loads,
      daysToLoading: Math.round((Date.parse(plan.loads) - Date.parse(TODAY)) / 86_400_000),
      jobs: plan.lines.length,
      crates: plan.lines.reduce((s, l) => s + shown(l).crates, 0),
      weightKg: plan.lines.reduce((s, l) => s + shown(l).weightKg, 0),
    });
    expect(containerPage(data, plans, 29, TODAY)!.figures.daysToLoading).toBeUndefined();
  });

  it("marks each job's status by the container's stage", () => {
    const statuses = (n: number) => [...new Set(containerPage(data, plans, n, TODAY)!.lines.map((l) => l.status))];
    expect(statuses(31)).toEqual(["Planned"]);
    expect(statuses(30)).toEqual(["Confirmed"]);
    expect(statuses(29)).toEqual(["On board"]);
    expect(statuses(28)).toEqual(["On board"]);
    expect(statuses(27).every((s) => s === "In warehouse" || s === "Installed")).toBe(true);
  });

  it("flags which of crates, weight and ready date China changed", () => {
    for (const plan of plans.plans) {
      for (const line of containerPage(data, plans, plan.number, TODAY)!.lines) {
        const fields = (["crates", "weightKg", "ready"] as const).filter((f) => line.confirmed && line.confirmed[f] !== line.planned[f]);
        expect(line.differs, line.code).toEqual(fields);
      }
    }
  });

  it("lists the jobs that could join a container being planned or confirmed, with why not", () => {
    const page = containerPage(data, plans, 31, TODAY)!;
    const plan = planOf(31);
    expect(page.candidates.map((c) => c.jobId).sort()).toEqual(plans.waiting.map((w) => w.jobId).sort());
    for (const c of page.candidates) {
      if (c.factory !== plan.factory) expect(c.why, c.code).toBe(`Made at ${c.factory}; this container loads at ${plan.factory}`);
      else if (c.planned.ready > plan.loads) expect(c.why, c.code).toMatch(/^Ready .*, after loading on /);
      else expect(c.why, c.code).toBeUndefined();
    }
    expect(page.candidates.some((c) => c.why === undefined)).toBe(true);
    // The ones that fit come first.
    const fits = page.candidates.map((c) => c.why === undefined);
    expect(fits).toEqual([...fits].sort((a, b) => Number(b) - Number(a)));
    expect(containerPage(data, plans, 29, TODAY)!.candidates).toEqual([]);
  });

  it("turns away a job too heavy for what is left", () => {
    const containers: Container[] = [{ number: 44, status: "loading", since: "2026-11-01" }];
    const heavy: PlanLine & { factory: string } = {
      jobId: "h", code: "TAN-H", product: "Monument", factory: FACTORIES[0], planned: { crates: 7, weightKg: 5_000, ready: "2026-12-06" },
    };
    const full: PlanLine = { jobId: "f", code: "TAN-F", product: "Monument", planned: { crates: 30, weightKg: 20_000, ready: "2026-12-01" } };
    const book: ContainerPlans = {
      plans: [{ number: 44, factory: FACTORIES[0], loads: "2026-12-20", lines: [full], changes: [] }],
      waiting: [heavy],
    };
    expect(containerPage({ jobs: [], containers }, book, 44, TODAY)!.candidates[0].why).toBe("5,000 kg; 4,000 kg left in this container");
  });

  it("shows the changes newest first, and a waiting request leaves the loading day alone", () => {
    const page = containerPage(data, plans, 30, TODAY)!;
    const dates = page.changes.map((c) => c.date);
    expect(dates).toEqual([...dates].sort().reverse());
    expect(page.figures.loads).toBe(planOf(30).loads);
  });
});

describe("dates on the container pages", () => {
  it("leave the year out for this year and put it in for any other", () => {
    expect(shortDay("2026-10-16", TODAY)).toBe("16 Oct");
    expect(shortDay("2025-10-16", TODAY)).toBe("16 Oct 2025");
    expect(shortDay("2027-01-09", TODAY)).toBe("9 Jan 2027");
  });
});

describe("the job page's container line", () => {
  it("calls a container still at the factory not yet shipped, whether planned or confirmed", () => {
    for (const n of [30, 31]) {
      const job = data.jobs.find((j) => j.container === n)!;
      expect(jobPage(data, job.id, TODAY)!.tracks.find((t) => t.label === "Container")?.status).toBe(`No. ${n}, not yet shipped`);
    }
  });
});

describe("money", () => {
  it("sends nothing priced to production", () => {
    const production = dataFor("production", data);
    const sent = JSON.stringify([
      containerBoard(production, plans, TODAY),
      ...plans.plans.map((p) => containerPage(production, plans, p.number, TODAY)),
    ]);
    expect(sent).not.toContain("$");
    expect(sent).not.toMatch(/"priceCents":[1-9]/);
    expect(sent).not.toMatch(/"amountCents"/);
  });
});
