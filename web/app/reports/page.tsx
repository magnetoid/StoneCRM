import type { Metadata } from "next";
import { requirePage } from "../../lib/auth/guard.ts";
import { dataFor } from "../../lib/crm/dashboard.ts";
import { sampleData } from "../../../scripts/demo/sample.ts";
import { todayInSydney } from "../../lib/crm/today.ts";
import { ReportsView } from "./reports-view";

export const metadata: Metadata = { title: "Reports" };

// The sample is counted back from today in Sydney, so "this month" is the office's month.
export const dynamic = "force-dynamic";

export default async function ReportsPage() {
  const user = await requirePage("reports");
  const today = todayInSydney();
  // No database yet: made-up jobs stand in for the company's real ones.
  return <ReportsView data={dataFor(user.role, sampleData(today))} role={user.role} today={today} />;
}
