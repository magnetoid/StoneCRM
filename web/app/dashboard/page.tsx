import type { Metadata } from "next";
import { requirePage } from "../../lib/auth/guard.ts";
import { can } from "../../lib/auth/roles.ts";
import { dataFor } from "../../lib/crm/dashboard.ts";
import { loadCrm, loadLeads, loadStock } from "../../lib/crm/load.ts";
import { getDb } from "../../lib/db/index.ts";
import { todayInSydney } from "../../lib/crm/today.ts";
import { DashboardView } from "./dashboard-view";

export const metadata: Metadata = { title: "Dashboard" };

// Today in Sydney, where the company works, so "days waiting" matches the office's calendar.
export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await requirePage("dashboard");
  const today = todayInSydney();
  // The owner can view any role's dashboard; the others get only what their own dashboard shows.
  const sees = (...roles: string[]) => user.role === "owner" || roles.includes(user.role);
  const db = getDb();
  const [crm, leads, stock] = await Promise.all([
    loadCrm(db),
    sees("office") ? loadLeads(db) : [],
    sees("production") ? loadStock(db) : [],
  ]);
  // No website visits: there is no source for them yet, so the strip leaves the tile out.
  return (
    <DashboardView
      data={dataFor(user.role, crm)}
      enquiries={leads}
      stock={stock}
      today={today}
      role={user.role}
      canSwitch={can(user.role, "switch-role")}
    />
  );
}
