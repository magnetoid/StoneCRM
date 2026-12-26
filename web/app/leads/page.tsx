import type { Metadata } from "next";
import { requirePage } from "../../lib/auth/guard.ts";
import { enquiriesFor } from "../../lib/crm/dashboard.ts";
import { sampleEnquiries } from "../../../scripts/demo/sample.ts";
import { todayInSydney } from "../../lib/crm/today.ts";
import { LeadsView } from "./leads-view";

export const metadata: Metadata = { title: "Leads" };

// The sample is counted back from today in Sydney, so it always looks current.
export const dynamic = "force-dynamic";

export default async function LeadsPage() {
  const user = await requirePage("leads");
  const today = todayInSydney();
  // No database yet: made-up leads stand in for the company's real ones, with no proposal amounts for
  // roles that don't see money.
  return <LeadsView enquiries={enquiriesFor(user.role, sampleEnquiries(today))} role={user.role} today={today} />;
}
