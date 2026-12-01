import { beforeEach, describe, expect, it, vi } from "vitest";
import type { AppUser } from "../web/lib/auth/guard.ts";
import type { CrmData, Role } from "../web/lib/crm/dashboard.ts";

// The page runs on the server; whatever it passes to the client view reaches the browser, even what
// the view doesn't draw. So the test looks at what the page hands over, not at what it draws.
vi.mock("../web/lib/auth/guard.ts", () => ({ requirePage: vi.fn() }));
vi.mock("../web/app/dashboard/dashboard-view", () => ({ DashboardView: () => null }));

const { requirePage } = await import("../web/lib/auth/guard.ts");
// Imported by a path the root type check doesn't follow: pages are type-checked with web/tsconfig.json.
const PAGE = "../web/app/dashboard/page.tsx";
const { default: DashboardPage } = (await import(PAGE)) as { default: () => Promise<unknown> };

async function sentTo(role: Role): Promise<{ data: CrmData; role: Role; canSwitch: boolean }> {
  const user: AppUser = { id: "u1", name: "Test", email: "t@monument.test", role };
  vi.mocked(requirePage).mockResolvedValue(user);
  const element = (await DashboardPage()) as { props: { data: CrmData; role: Role; canSwitch: boolean } };
  return element.props;
}

beforeEach(() => vi.mocked(requirePage).mockReset());

describe("what the dashboard page sends to the browser", () => {
  it("sends the drafter, site and production no prices or payments", async () => {
    for (const role of ["drafter", "site", "production"] as const) {
      const { data } = await sentTo(role);
      expect(data.jobs.length, role).toBeGreaterThan(0);
      for (const job of data.jobs) {
        expect(job.priceCents, `${role} ${job.id}`).toBe(0);
        expect(job.payments, `${role} ${job.id}`).toEqual([]);
      }
    }
  });

  it("sends the owner and the office the money", async () => {
    for (const role of ["owner", "office"] as const) {
      const { data } = await sentTo(role);
      expect(data.jobs.some((j) => j.priceCents > 0 && j.payments.length > 0), role).toBe(true);
    }
  });
});
