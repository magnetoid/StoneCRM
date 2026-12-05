import type { Metadata } from "next";
import { requirePage } from "../../lib/auth/guard.ts";
import { dataFor } from "../../lib/crm/dashboard.ts";
import { sampleData } from "../../lib/crm/sample.ts";
import { sampleContainerPlans } from "../../lib/crm/sample-containers.ts";
import { todayInSydney } from "../../lib/crm/today.ts";
import { ContainersView } from "./containers-view";

export const metadata: Metadata = { title: "Containers" };

// The sample is counted back from today in Sydney, so it always looks current.
export const dynamic = "force-dynamic";

export default async function ContainersPage() {
  const user = await requirePage("containers");
  const today = todayInSydney();
  // No database yet: made-up records stand in for the company's real ones, with no money for roles
  // that don't see it.
  const data = dataFor(user.role, sampleData(today));
  return <ContainersView data={data} plans={sampleContainerPlans(data, today)} role={user.role} today={today} />;
}
