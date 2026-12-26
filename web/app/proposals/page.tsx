import type { Metadata } from "next";
import { requirePage } from "../../lib/auth/guard.ts";
import { dataFor, enquiriesFor } from "../../lib/crm/dashboard.ts";
import { loadCrm, loadLeads } from "../../lib/crm/load.ts";
import { getDb } from "../../lib/db/index.ts";
import { todayInSydney } from "../../lib/crm/today.ts";
import { ProposalsView } from "./proposals-view";

export const metadata: Metadata = { title: "Proposals" };

// Read from the database on every request; days are counted from today in Sydney.
export const dynamic = "force-dynamic";

export default async function ProposalsPage() {
  const user = await requirePage("proposals");
  const today = todayInSydney();
  const db = getDb();
  const [crm, leads] = await Promise.all([loadCrm(db), loadLeads(db)]);
  // No money (prices, payments or proposal amounts) for roles that don't see it.
  return (
    <ProposalsView
      data={dataFor(user.role, crm)}
      enquiries={enquiriesFor(user.role, leads)}
      role={user.role}
      today={today}
    />
  );
}
