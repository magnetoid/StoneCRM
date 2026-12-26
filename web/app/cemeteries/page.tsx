import type { Metadata } from "next";
import rules from "../../../rules/cemetery-rules.json" with { type: "json" };
import { requirePage } from "../../lib/auth/guard.ts";
import { dataFor } from "../../lib/crm/dashboard.ts";
import { loadCrm } from "../../lib/crm/load.ts";
import { getDb } from "../../lib/db/index.ts";
import { todayInSydney } from "../../lib/crm/today.ts";
import { CemeteriesView } from "./cemeteries-view";

export const metadata: Metadata = { title: "Cemeteries" };

// Read from the database on every request; days are counted from today in Sydney.
export const dynamic = "force-dynamic";

export default async function CemeteriesPage() {
  const user = await requirePage("cemeteries");
  const today = todayInSydney();
  const db = getDb();
  const crm = await loadCrm(db);
  // No money (prices or payments) for roles that don't see it.
  return <CemeteriesView data={dataFor(user.role, crm)} ruleBooks={rules.cemeteries.map((c) => ({ id: c.id, name: c.name }))} role={user.role} today={today} />;
}
