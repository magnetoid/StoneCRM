import type { Metadata } from "next";
import { requirePage } from "../../lib/auth/guard.ts";
import { enquiriesFor } from "../../lib/crm/dashboard.ts";
import { loadLeads } from "../../lib/crm/load.ts";
import { getDb } from "../../lib/db/index.ts";
import { todayInSydney } from "../../lib/crm/today.ts";
import { LeadsView } from "./leads-view";

export const metadata: Metadata = { title: "Leads" };

// Read from the database on every request; days are counted from today in Sydney.
export const dynamic = "force-dynamic";

export default async function LeadsPage() {
  const user = await requirePage("leads");
  const today = todayInSydney();
  const db = getDb();
  const leads = await loadLeads(db);
  // No proposal amounts for roles that don't see money.
  return <LeadsView enquiries={enquiriesFor(user.role, leads)} role={user.role} today={today} />;
}
