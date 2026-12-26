import type { Metadata } from "next";
import { requirePage } from "../../lib/auth/guard.ts";
import { dataFor, enquiriesFor } from "../../lib/crm/dashboard.ts";
import { sampleData, sampleEnquiries } from "../../../scripts/demo/sample.ts";
import { todayInSydney } from "../../lib/crm/today.ts";
import { ProposalsView } from "./proposals-view";

export const metadata: Metadata = { title: "Proposals" };

// The sample is counted back from today in Sydney, so it always looks current.
export const dynamic = "force-dynamic";

export default async function ProposalsPage() {
  const user = await requirePage("proposals");
  const today = todayInSydney();
  // No database yet: made-up proposals and jobs stand in for the company's real ones, with no money for
  // roles that don't see it.
  return (
    <ProposalsView
      data={dataFor(user.role, sampleData(today))}
      enquiries={enquiriesFor(user.role, sampleEnquiries(today))}
      role={user.role}
      today={today}
    />
  );
}
