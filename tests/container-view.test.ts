import { describe, expect, it, vi } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createElement, type ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { FACTORIES, sampleData } from "../scripts/demo/sample.ts";
import { sampleContainerPlans } from "../scripts/demo/sample-containers.ts";
import { containerBoard, containerPage, type BoardCard, type Candidate, type Column, type ContainerView, type JobLoad } from "../web/lib/crm/containers.ts";

// What the Containers page draws, rendered as the server would. The views import the app's `@/`
// components; vitest.config.ts points `@` at web/, as the type check does.
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: () => {} }) }));
// Imported by a path the root type check doesn't follow: views are type-checked with web/tsconfig.json.
const view = "../web/app/containers/container-detail";
const { Candidates, ContainerDetail } = (await import(view)) as {
  Candidates: (props: CandidatesProps) => ReactElement;
  ContainerDetail: (props: { page: ContainerView; families: Map<string, string>; today: string }) => ReactElement;
};
const boardView = "../web/app/containers/container-board";
const { Board } = (await import(boardView)) as { Board: (props: { columns: { id: Column; title: string; cards: BoardCard[] }[]; chosen?: number }) => ReactElement };
type CandidatesProps = { candidates: Candidate[]; families: Map<string, string>; factory?: string; loads?: string; today: string };

const waiting = (code: string, factory: string, why?: string): Candidate => ({
  jobId: `job-${code}`, code, product: "Headstone and base", factory, planned: { crates: 2, weightKg: 1_000, ready: "2026-12-10" }, why,
});

// Each job in a load plan has its own colour (the dataviz reference palette's eight, in its order),
// shared by its block and the square beside it in the jobs table. Nothing else uses them.
const SERIES = ["#257de0", "#f47230", "#00b894", "#f2a600", "#ee7fac", "#008a17", "#6a4ce2", "#ec4647"];
const seriesModule = "../web/app/containers/series";
const { seriesClass, seriesInk } = (await import(seriesModule)) as { seriesClass: (i: number) => string; seriesInk: (i: number) => string };
const loadPlanModule = "../web/app/containers/load-plan";
const { LoadPlan } = (await import(loadPlanModule)) as { LoadPlan: (props: { lines: JobLoad[]; weightKg: number; full: number }) => ReactElement };

const job = (i: number): JobLoad => {
  const load = { crates: 2, weightKg: 2_400, ready: "2026-12-10" };
  return { jobId: `job-${i}`, code: `TAN-261201-0${i}`, product: "Headstone and base", planned: load, shown: load, status: "Planned", differs: [] };
};

describe("a colour per job", () => {
  it("gives the first eight jobs the series colours in order, and grey after", () => {
    expect(Array.from({ length: 9 }, (_, i) => seriesClass(i))).toEqual([...SERIES.map((_, i) => `bg-series-${i + 1}`), "bg-chart-2"]);
  });

  it("writes each block's label in whichever of white and near-black reads better on its colour", () => {
    const luminance = (hex: string) => {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const contrast = (a: string, b: string) => {
      const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
      return (hi + 0.05) / (lo + 0.05);
    };
    SERIES.forEach((hex, i) => {
      const better = contrast(hex, "#0b0b0b") > contrast(hex, "#ffffff") ? "text-[#0b0b0b]" : "text-white";
      expect(seriesInk(i), `${i + 1} ${hex}`).toBe(better);
    });
    // The grey after the eighth: oklch(0.556 0 0), about #737373.
    expect(seriesInk(8)).toBe("text-white");
  });

  it("are the theme's colours, in the palette's order", () => {
    const css = readFileSync(fileURLToPath(new URL("../web/app/globals.css", import.meta.url)), "utf8");
    SERIES.forEach((hex, i) => {
      expect(css).toContain(`--series-${i + 1}: ${hex};`);
      expect(css).toContain(`--color-series-${i + 1}: var(--series-${i + 1});`);
    });
  });

  it("fills each block in the load plan with its job's colour", () => {
    const lines = Array.from({ length: 9 }, (_, i) => job(i + 1));
    const html = renderToStaticMarkup(createElement(LoadPlan, { lines, weightKg: 21_600, full: 90 }));
    expect(html.match(/bg-(?:series-\d|chart-2)/g)).toEqual(Array.from({ length: 9 }, (_, i) => seriesClass(i)));
  });
});

describe("the board and the chosen container", () => {
  const TODAY = "2026-12-06";
  const data = sampleData(TODAY);
  const plans = sampleContainerPlans(data, TODAY);

  it("outlines the chosen container's card, and only that one, and chooses without leaving the page", () => {
    const html = renderToStaticMarkup(createElement(Board, { columns: containerBoard(data, plans, TODAY).columns, chosen: 30 }));
    const current = html.match(/<a[^>]*aria-current="true"[^>]*>/g) ?? [];
    expect(current).toHaveLength(1);
    expect(current[0]).toContain('href="/containers?container=30"');
    expect(html).toContain('href="/containers?container=31"');
  });

  it("outlines no card for an emptied container, which has none, and still draws it", () => {
    const html = renderToStaticMarkup(createElement(Board, { columns: containerBoard(data, plans, TODAY).columns, chosen: 20 }));
    expect(html).not.toContain('aria-current="true"');
    const page = containerPage(data, plans, 20, TODAY)!;
    const detail = renderToStaticMarkup(createElement(ContainerDetail, { page, families: new Map(), today: TODAY }));
    expect(detail).toContain("Container 20");
    expect(detail).toContain("Emptied");
    expect(detail).toMatch(/Every job from it has been installed/);
  });

  it("answers a click on a card at once, before the container under the board is ready", () => {
    // Each card holds a marker that shows while its link is pending (useLinkStatus).
    const html = renderToStaticMarkup(createElement(Board, { columns: containerBoard(data, plans, TODAY).columns, chosen: 30 }));
    const cards = html.match(/href="\/containers\?container=\d+"/g) ?? [];
    expect(cards.length).toBeGreaterThan(0);
    expect(html.match(/data-pending="false"/g)).toHaveLength(cards.length);
  });

  it("puts each job's colour beside its code in the jobs table, as in its block", () => {
    const page = containerPage(data, plans, 30, TODAY)!;
    const html = renderToStaticMarkup(createElement(ContainerDetail, { page, families: new Map(), today: TODAY }));
    expect(html).toContain("Container 30");
    // One block in the load plan and one square in the table, for each of the two jobs.
    expect(html.match(/bg-series-1\b/g)).toHaveLength(2);
    expect(html.match(/bg-series-2\b/g)).toHaveLength(2);
  });
});

describe("arriving at a container from another page", () => {
  // Coming from a job page, Next looks for #container while the page's loading outline is still up, finds
  // nothing and gives up; the section scrolls itself into view once it is drawn.
  const scrollModule = "../web/app/containers/scroll-to-container";
  const load = async () => (await import(scrollModule)) as { scrollToContainer: (w: FakeWindow) => void };
  type FakeWindow = { location: { hash: string }; document: { getElementById: (id: string) => { scrollIntoView: () => void } | null } };
  const fake = (hash: string) => {
    const asked: string[] = [];
    const w: FakeWindow = { location: { hash }, document: { getElementById: (id) => ({ scrollIntoView: () => asked.push(id) }) } };
    return { w, asked };
  };

  it("scrolls to the container when the address asks for it", async () => {
    const { scrollToContainer } = await load();
    const { w, asked } = fake("#container");
    scrollToContainer(w);
    expect(asked).toEqual(["container"]);
  });

  it("stays put when it doesn't", async () => {
    const { scrollToContainer } = await load();
    const { w, asked } = fake("");
    scrollToContainer(w);
    expect(asked).toEqual([]);
  });

  it("is part of the container's section", () => {
    const source = readFileSync(fileURLToPath(new URL("../web/app/containers/container-detail.tsx", import.meta.url)), "utf8");
    expect(source).toContain("<ScrollToContainer />");
  });
});

describe("the jobs that could join a container", () => {
  it("lists the waiting jobs with why each can't join, even when none fits", () => {
    const why = `Made at ${FACTORIES[1]}; this container loads at ${FACTORIES[0]}`;
    const html = renderToStaticMarkup(
      createElement(Candidates, { candidates: [waiting("TAN-A", FACTORIES[1], why)], families: new Map(), factory: FACTORIES[0], loads: "2026-12-11", today: "2026-12-05" }),
    );
    expect(html).toContain("TAN-A");
    expect(html).toContain(why.replace("&", "&amp;"));
    expect(html).not.toContain("No jobs are waiting");
    expect(html).toMatch(/None of them fits/);
  });

  it("says so when no job is waiting at the factories", () => {
    const html = renderToStaticMarkup(createElement(Candidates, { candidates: [], families: new Map(), factory: FACTORIES[0], loads: "2026-12-11", today: "2026-12-05" }));
    expect(html).toContain("No jobs are waiting at the factories.");
  });
});

describe("rows that open a job", () => {
  // CLAUDE.md: a row that opens a job or client is a ClickableRow, so the whole row opens it.
  const app = fileURLToPath(new URL("../web/app", import.meta.url));
  const views = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
      e.isDirectory() ? views(join(dir, e.name)) : e.name.endsWith(".tsx") ? [join(dir, e.name)] : [],
    );

  it("are ClickableRows in every table that links to a job", () => {
    const plain = views(app).filter((file) => {
      const source = readFileSync(file, "utf8");
      // A plain <TableRow> whose cells link to /jobs/…, in a view that never uses ClickableRow for them.
      return /<TableRow\b[^>]*>(?:(?!<\/TableRow>)[\s\S])*\/jobs\/\$\{/.test(source);
    });
    expect(plain.map((f) => f.slice(app.length + 1))).toEqual([]);
  });
});
