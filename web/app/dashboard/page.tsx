import type { Metadata } from "next";
import { requirePage } from "../../lib/auth/guard.ts";
import { can } from "../../lib/auth/roles.ts";
import { dataFor } from "../../lib/crm/dashboard.ts";
import { sampleData } from "../../lib/crm/sample.ts";
import { todayInSydney } from "../../lib/crm/today.ts";
import { DashboardView } from "./dashboard-view";

export const metadata: Metadata = { title: "Dashboard" };

// Today in Sydney, where the company works, so "days waiting" matches the office's calendar.
export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const user = await requirePage("dashboard");
  const today = todayInSydney();
  // No database yet: made-up jobs stand in for the company's real ones.
  return (
    <DashboardView
      data={dataFor(user.role, sampleData(today))}
      today={today}
      role={user.role}
      canSwitch={can(user.role, "switch-role")}
    />
  );
}
