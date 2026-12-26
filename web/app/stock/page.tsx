import type { Metadata } from "next";
import { requirePage } from "../../lib/auth/guard.ts";
import { dataFor } from "../../lib/crm/dashboard.ts";
import { loadCrm, loadStock } from "../../lib/crm/load.ts";
import { getDb } from "../../lib/db/index.ts";
import { todayInSydney } from "../../lib/crm/today.ts";
import { StockView } from "./stock-view";

export const metadata: Metadata = { title: "Stock" };

// Read from the database on every request; days are counted from today in Sydney.
export const dynamic = "force-dynamic";

export default async function StockPage() {
  const user = await requirePage("stock");
  const today = todayInSydney();
  const db = getDb();
  const [crm, stock] = await Promise.all([loadCrm(db), loadStock(db)]);
  // No money (prices or payments) for roles that don't see it.
  return <StockView data={dataFor(user.role, crm)} stock={stock} role={user.role} today={today} />;
}
