import type { Metadata } from "next";
import { requirePage } from "../../lib/auth/guard.ts";
import { dataFor, enquiriesFor } from "../../lib/crm/dashboard.ts";
import { sampleData, sampleEnquiries } from "../../../scripts/demo/sample.ts";
import { todayInSydney } from "../../lib/crm/today.ts";
import { DesignsView } from "./designs-view";

export const metadata: Metadata = { title: "Designs" };

// The sample is counted back from today in Sydney, so it always looks current.
export const dynamic = "force-dynamic";

export default async function DesignsPage() {
  const user = await requirePage("designs");
  const today = todayInSydney();
  // No database yet: made-up records stand in for the company's real ones, with no money (prices,
  // payments or proposal amounts) for roles that don't see it.
  return <DesignsView data={dataFor(user.role, sampleData(today))} enquiries={enquiriesFor(user.role, sampleEnquiries(today))} role={user.role} today={today} />;
}
