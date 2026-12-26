import type { Metadata } from "next";
import { requirePage } from "../../lib/auth/guard.ts";
import { dataFor } from "../../lib/crm/dashboard.ts";
import { sampleData, sampleStock } from "../../../scripts/demo/sample.ts";
import { todayInSydney } from "../../lib/crm/today.ts";
import { StockView } from "./stock-view";

export const metadata: Metadata = { title: "Stock" };

// The sample is counted back from today in Sydney, so it always looks current.
export const dynamic = "force-dynamic";

export default async function StockPage() {
  const user = await requirePage("stock");
  const today = todayInSydney();
  // No database yet: made-up records stand in for the company's real ones, with no money for roles
  // that don't see it.
  return <StockView data={dataFor(user.role, sampleData(today))} stock={sampleStock()} role={user.role} today={today} />;
}
