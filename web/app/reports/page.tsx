import type { Metadata } from "next";
import { requirePage } from "../../lib/auth/guard.ts";
import { dataFor } from "../../lib/crm/dashboard.ts";
import { loadCrm } from "../../lib/crm/load.ts";
import { getDb } from "../../lib/db/index.ts";
import { todayInSydney } from "../../lib/crm/today.ts";
import { ReportsView } from "./reports-view";

export const metadata: Metadata = { title: "Reports" };

// Read from the database on every request; days are counted from today in Sydney.
export const dynamic = "force-dynamic";

export default async function ReportsPage() {
  const user = await requirePage("reports");
  const today = todayInSydney();
  const db = getDb();
  const crm = await loadCrm(db);
  return <ReportsView data={dataFor(user.role, crm)} role={user.role} today={today} />;
}
