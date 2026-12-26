// Opening a page the way the server does, for the route tests. The test file mocks
// web/lib/auth/guard.ts and web/lib/db/index.ts; this helper then picks up the mocked guard.
import { vi } from "vitest";
import type { ReactElement } from "react";
import { requirePage, type AppUser } from "../../web/lib/auth/guard.ts";
import type { Role } from "../../web/lib/crm/dashboard.ts";

/** The menu's pages and the view each one draws. */
export const MENU_PAGES = [
  ["jobs", "JobsView"],
  ["clients", "ClientsView"],
  ["installations", "InstallationsView"],
  ["designs", "DesignsView"],
  ["payments", "PaymentsView"],
  ["permits", "PermitsView"],
  ["cemeteries", "CemeteriesView"],
  ["containers", "ContainersView"],
  ["stock", "StockView"],
  ["suppliers", "SuppliersView"],
  ["reports", "ReportsView"],
  ["leads", "LeadsView"],
  ["proposals", "ProposalsView"],
  ["manufacturing", "ManufacturingView"],
] as const;

export const userOf = (role: Role): AppUser => ({ id: "u1", name: "Test", email: "t@monument.test", role });

type Props = Record<string, unknown>;
type Page = (props: { params: Promise<Record<string, string>>; searchParams: Promise<Props> }) => Promise<ReactElement<Props>>;

/** The element the page at web/app/<path> returns when `role` opens it. */
export async function openPage(path: string, role: Role, params: Record<string, string> = {}, search: Props = {}) {
  vi.mocked(requirePage).mockResolvedValue(userOf(role));
  // Imported by a path the root type check doesn't follow: pages are type-checked with web/tsconfig.json.
  const file = `../../web/app/${path}/page.tsx`;
  const { default: Page } = (await import(file)) as { default: Page };
  return Page({ params: Promise.resolve(params), searchParams: Promise.resolve(search) });
}
