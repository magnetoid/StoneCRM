import type { Metadata } from "next";
import { requirePage } from "../../lib/auth/guard.ts";
import { loadSuppliers } from "../../lib/crm/load.ts";
import { getDb } from "../../lib/db/index.ts";
import { todayInSydney } from "../../lib/crm/today.ts";
import { SuppliersView } from "./suppliers-view";

export const metadata: Metadata = { title: "Suppliers" };

export const dynamic = "force-dynamic";

export default async function SuppliersPage() {
  const user = await requirePage("suppliers");
  const db = getDb();
  const suppliers = await loadSuppliers(db);
  // Suppliers carry no prices (production sees this page).
  return <SuppliersView suppliers={suppliers} role={user.role} today={todayInSydney()} />;
}
