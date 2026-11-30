import type { Metadata } from "next";
import { requirePage } from "../../lib/auth/guard.ts";
import { sampleData } from "../../lib/crm/sample.ts";
import { DashboardView } from "./dashboard-view";

export const metadata: Metadata = { title: "Dashboard" };

// Today in Sydney, where the company works, so "days waiting" matches the office's calendar.
export const dynamic = "force-dynamic";

function todayInSydney(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Australia/Sydney" }).format(new Date());
}

export default async function DashboardPage() {
  await requirePage("dashboard");
  const today = todayInSydney();
  // No database yet: made-up jobs stand in for the company's real ones.
  return <DashboardView data={sampleData(today)} today={today} />;
}
