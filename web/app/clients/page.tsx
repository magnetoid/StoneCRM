import type { Metadata } from "next";
import { requirePage } from "../../lib/auth/guard.ts";
import { dataFor } from "../../lib/crm/dashboard.ts";
import { cleanQuery } from "../../lib/crm/match.ts";
import { loadCrm } from "../../lib/crm/load.ts";
import { getDb } from "../../lib/db/index.ts";
import { todayInSydney } from "../../lib/crm/today.ts";
import { ClientsView } from "./clients-view";

export const metadata: Metadata = { title: "Clients" };

// Read from the database on every request; days are counted from today in Sydney.
export const dynamic = "force-dynamic";

export default async function ClientsPage(props: { searchParams: Promise<{ q?: string | string[] }> }) {
  const user = await requirePage("clients");
  const today = todayInSydney();
  const db = getDb();
  const crm = await loadCrm(db);
  // No money (prices or payments) for roles that don't see it.
  return <ClientsView data={dataFor(user.role, crm)} role={user.role} today={today} query={cleanQuery((await props?.searchParams)?.q)} />;
}
