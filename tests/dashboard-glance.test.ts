import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { LIST_SHOWS, ROLES, dashboard, isCut, quietLists, topRows, type Dashboard } from "../web/lib/crm/dashboard.ts";
import { sampleData, sampleEnquiries, sampleStock, sampleWebsiteVisits } from "../scripts/demo/sample.ts";
import { menuFor } from "../web/lib/menu.ts";

// Dashboard at a glance (docs/superpowers/specs/2026-12-07-dashboard-glance-design.md): no repeated
// numbers, work before history, figures that go somewhere, short lists.
const TODAY = "2026-12-01";
const data = sampleData(TODAY);
const more = { enquiries: sampleEnquiries(TODAY), stock: sampleStock(), visits: sampleWebsiteVisits() };
const view = (role: (typeof ROLES)[number]["id"]) => dashboard(role, data, TODAY, more);

/** Everything on a dashboard a figure can scroll to. */
const anchors = (d: Dashboard) => [
  ...d.lists.map((l) => l.id),
  ...(d.enquiries ? ["enquiries"] : []),
  ...(d.stock ? ["stock"] : []),
  ...(d.containers ?? []).map((c) => c.id),
];

describe("the dashboard's numbers", () => {
  it("no longer repeats the strip in a nine-stage line", () => {
    for (const { id } of ROLES) expect(view(id), id).not.toHaveProperty("line");
  });

  it("sends each figure to a list on the same dashboard or a page in that role's menu", () => {
    for (const { id } of ROLES) {
      const d = view(id);
      const pages = menuFor(id).map((m) => m.href as string);
      const opens = d.figures.flatMap((f) => (f.opens ? [f.opens] : []));
      expect(opens.length, id).toBeGreaterThanOrEqual(3);
      for (const to of opens) {
        if (to.startsWith("#")) expect(anchors(d), `${id} ${to}`).toContain(to.slice(1));
        else expect(pages, `${id} ${to}`).toContain(to);
      }
    }
  });

  it("opens the list a figure counts", () => {
    const opens = (role: (typeof ROLES)[number]["id"]) => Object.fromEntries(view(role).figures.map((f) => [f.id, f.opens]));
    expect(opens("owner")).toEqual({ owed: "/payments", overdue: "#overdue", contracts: "#new-contracts", "on-the-way": "#containers-on-the-way" });
    expect(opens("office")).toMatchObject({ enquiries: "#enquiries", "payments-to-chase": "#payments-to-chase", "signed-this-week": "#signed-this-week" });
    expect(opens("drafter")).toMatchObject({ "drawings-to-make": "#drawings-to-make", "longest-wait": undefined });
    expect(opens("site")).toMatchObject({ "site-visits": "#measurements", footings: "#footings" });
    expect(opens("production")).toMatchObject({ "ready-to-order": "#ready-to-order", loading: "#containers-loading", "on-the-water": "#containers-at-sea" });
  });
});

describe("the office's families figure", () => {
  it("opens the longest of the three lists it counts", () => {
    const office = view("office");
    const counted = office.lists.filter((l) => ["drawings-awaiting", "lettering-awaiting", "photos-awaiting"].includes(l.id));
    const longest = [...counted].sort((a, b) => b.rows.length - a.rows.length)[0];
    expect(longest.id).toBe("lettering-awaiting");
    expect(office.figures.find((f) => f.id === "waiting-on-families")?.opens).toBe(`#${longest.id}`);
  });
});

describe("where the figures land", () => {
  const source = readFileSync(new URL("../web/app/dashboard/dashboard-view.tsx", import.meta.url), "utf8");

  it("gives every list, quiet sentence and container block its id, and the card its link", () => {
    for (const mark of ["<Card id={list.id}", "id={l.id}", "<Card id={id}", 'id="enquiries"', 'id="stock"', "href={figure.opens}"]) {
      expect(source, mark).toContain(mark);
    }
  });

  it("draws the work grid only when it holds a card", () => {
    expect(source).toContain("hasWork &&");
  });
});

describe("short lists", () => {
  const rows = Array.from({ length: 8 }, (_, i) => i);

  it("shows the first five rows until asked for all", () => {
    expect(LIST_SHOWS).toBe(5);
    expect(topRows(rows, false)).toEqual([0, 1, 2, 3, 4]);
    expect(topRows(rows, true)).toEqual(rows);
    expect(topRows([1, 2], false)).toEqual([1, 2]);
  });

  it("leaves a list whole when cutting it would hide one row", () => {
    expect(topRows(rows.slice(0, 6), false)).toHaveLength(6);
    expect(topRows(rows.slice(0, 7), false)).toHaveLength(5);
    expect([5, 6, 7].map(isCut)).toEqual([false, false, true]);
  });

  it("sets aside the lists with nothing in them", () => {
    const lists = [
      { id: "a", title: "A", days: "", empty: "No A.", rows: [] },
      { id: "b", title: "B", days: "", empty: "No B.", rows: [{ job: data.jobs[0], days: 1 }] },
    ];
    expect(quietLists(lists)).toEqual({ busy: [lists[1]], quiet: [lists[0]] });
  });
});

describe("the dashboard's order", () => {
  const source = readFileSync(new URL("../web/app/dashboard/dashboard-view.tsx", import.meta.url), "utf8");
  const body = source.slice(source.indexOf("export function DashboardView"), source.indexOf("\nfunction "));
  const at = (mark: string) => {
    const i = body.indexOf(mark);
    expect(i, mark).toBeGreaterThan(-1);
    return i;
  };

  it("puts the strip, the figures, the planner and the work before the charts", () => {
    const order = [at("<GlanceCard"), at("<FigureLink"), at("<PlannerCard"), at("<ListCard"), at("<ContainersCard"), at("<ChartCard")];
    expect(order).toEqual([...order].sort((a, b) => a - b));
  });

  it("draws no line card", () => {
    expect(source).not.toContain("LineCard");
  });
});
