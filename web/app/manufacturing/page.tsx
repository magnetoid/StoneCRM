import type { Metadata } from "next";
import { requirePage } from "../../lib/auth/guard.ts";
import { dataFor } from "../../lib/crm/dashboard.ts";
import { sampleData } from "../../../scripts/demo/sample.ts";
import { todayInSydney } from "../../lib/crm/today.ts";
import { ManufacturingView } from "./manufacturing-view";

export const metadata: Metadata = { title: "Manufacturing" };

// The sample is counted back from today in Sydney, so it always looks current.
export const dynamic = "force-dynamic";

export default async function ManufacturingPage() {
  const user = await requirePage("manufacturing");
  const today = todayInSydney();
  // No database yet: made-up jobs stand in for the company's real ones, with no money for roles that
  // don't see it. The page itself shows no prices.
  return <ManufacturingView data={dataFor(user.role, sampleData(today))} role={user.role} today={today} />;
}
