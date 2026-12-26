import type { Metadata } from "next";
import { requirePage } from "../../lib/auth/guard.ts";
import { can } from "../../lib/auth/roles.ts";
import { dataFor } from "../../lib/crm/dashboard.ts";
import { sampleData, sampleEnquiries, sampleStock, sampleWebsiteVisits } from "../../../scripts/demo/sample.ts";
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
  // No database yet: made-up jobs, enquiries, stock and website visits stand in for the company's real ones.
  return (
    <DashboardView
      data={dataFor(user.role, sampleData(today))}
      enquiries={sees("office") ? sampleEnquiries(today) : []}
      stock={sees("production") ? sampleStock() : []}
      visits={sees("office") ? sampleWebsiteVisits() : undefined}
      today={today}
      role={user.role}
      canSwitch={can(user.role, "switch-role")}
    />
  );
}
