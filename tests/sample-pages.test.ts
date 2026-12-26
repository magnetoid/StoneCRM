import { beforeEach, describe, expect, it, vi } from "vitest";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { can } from "../web/lib/auth/roles.ts";
import { ROLES, seesMoney, type Role } from "../web/lib/crm/dashboard.ts";
import { demoDb } from "./helpers/demo-db.ts";
import { MENU_PAGES as PAGES, openPage } from "./helpers/pages.ts";
import { todayInSydney } from "../web/lib/crm/today.ts";

// The menu's pages, filled with the practice records. Like the dashboard's test, this looks at what each
// page hands its view: whatever a page passes on could reach the browser, drawn or not.
const root = fileURLToPath(new URL("..", import.meta.url));

vi.mock("../web/lib/db/index.ts", async (original) => ({ ...(await original<object>()), getDb: vi.fn() }));
vi.mock("../web/lib/auth/guard.ts", () => ({ requirePage: vi.fn() }));
vi.mock("../web/app/jobs/jobs-view", () => ({ JobsView: () => null }));
vi.mock("../web/app/clients/clients-view", () => ({ ClientsView: () => null }));
vi.mock("../web/app/installations/installations-view", () => ({ InstallationsView: () => null }));
vi.mock("../web/app/designs/designs-view", () => ({ DesignsView: () => null }));
vi.mock("../web/app/payments/payments-view", () => ({ PaymentsView: () => null }));
vi.mock("../web/app/permits/permits-view", () => ({ PermitsView: () => null }));
vi.mock("../web/app/cemeteries/cemeteries-view", () => ({ CemeteriesView: () => null }));
vi.mock("../web/app/containers/containers-view", () => ({ ContainersView: () => null }));
vi.mock("../web/app/stock/stock-view", () => ({ StockView: () => null }));
vi.mock("../web/app/suppliers/suppliers-view", () => ({ SuppliersView: () => null }));
vi.mock("../web/app/reports/reports-view", () => ({ ReportsView: () => null }));
vi.mock("../web/app/leads/leads-view", () => ({ LeadsView: () => null }));
vi.mock("../web/app/proposals/proposals-view", () => ({ ProposalsView: () => null }));
vi.mock("../web/app/manufacturing/manufacturing-view", () => ({ ManufacturingView: () => null }));

const { requirePage } = await import("../web/lib/auth/guard.ts");
const { getDb } = await import("../web/lib/db/index.ts");
// The practice records, filled once for this file.
const db = await demoDb(todayInSydney());
vi.mocked(getDb).mockReturnValue(db as unknown as ReturnType<typeof getDb>);

/** What the page at web/app/<slug> hands its view when `role` opens it. */
const sentTo = async (slug: string, role: Role) => (await openPage(slug, role)).props;

beforeEach(() => vi.mocked(requirePage).mockReset());

describe("the menu's pages", () => {
  it("each check the session for their own use first, then draw their own view", () => {
    for (const [slug, view] of PAGES) {
      const page = readFileSync(`${root}/web/app/${slug}/page.tsx`, "utf8");
      expect(page, slug).toContain(`await requirePage("${slug}")`);
      expect(page, slug).toContain(`<${view}`);
      expect(page, slug).not.toMatch(/placeholder/i);
    }
    expect(existsSync(`${root}/web/app/placeholder-view.tsx`)).toBe(false);
    expect(existsSync(`${root}/web/lib/placeholders.ts`)).toBe(false);
  });

  it("pass no prices or payments to a role without money", async () => {
    for (const [slug] of PAGES) {
      for (const { id: role } of ROLES) {
        if (!can(role, slug) || seesMoney(role)) continue;
        const sent = JSON.stringify(await sentTo(slug, role));
        expect(sent.length, `${slug} ${role}`).toBeGreaterThan(50);
        expect(sent, `${slug} ${role}`).not.toMatch(/"priceCents":[1-9]/);
        expect(sent, `${slug} ${role}`).not.toContain('"amountCents"');
      }
    }
  });

  it("pass the owner the money on the pages that show it", async () => {
    for (const slug of ["jobs", "clients", "payments", "reports", "proposals"]) {
      const sent = JSON.stringify(await sentTo(slug, "owner"));
      expect(sent, slug).toMatch(/"priceCents":[1-9]/);
      expect(sent, slug).toContain('"amountCents"');
    }
  });
});

describe("stage names on screen", () => {
  it("come only through stageLabel, so roles without money never read that payment is chased", () => {
    const files = (dir: string): string[] =>
      readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
        e.isDirectory() ? (e.name === ".next" ? [] : files(`${dir}/${e.name}`)) : /\.tsx?$/.test(e.name) ? [`${dir}/${e.name}`] : [],
      );
    const raw = files(`${root}web/app`).filter((f) => /\bSTAGES\b/.test(readFileSync(f, "utf8")));
    expect(raw.map((f) => f.slice(root.length))).toEqual([]);
  });
});
