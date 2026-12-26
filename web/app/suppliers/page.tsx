import type { Metadata } from "next";
import { requirePage } from "../../lib/auth/guard.ts";
import { sampleSuppliers } from "../../../scripts/demo/sample.ts";
import { todayInSydney } from "../../lib/crm/today.ts";
import { SuppliersView } from "./suppliers-view";

export const metadata: Metadata = { title: "Suppliers" };

export const dynamic = "force-dynamic";

export default async function SuppliersPage() {
  const user = await requirePage("suppliers");
  // No database yet: made-up suppliers, with no prices (production sees this page).
  return <SuppliersView suppliers={sampleSuppliers()} role={user.role} today={todayInSydney()} />;
}
