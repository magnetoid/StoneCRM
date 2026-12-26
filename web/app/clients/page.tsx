import type { Metadata } from "next";
import { requirePage } from "../../lib/auth/guard.ts";
import { dataFor } from "../../lib/crm/dashboard.ts";
import { cleanQuery } from "../../lib/crm/match.ts";
import { sampleData } from "../../../scripts/demo/sample.ts";
import { todayInSydney } from "../../lib/crm/today.ts";
import { ClientsView } from "./clients-view";

export const metadata: Metadata = { title: "Clients" };

// The sample is counted back from today in Sydney, so it always looks current.
export const dynamic = "force-dynamic";

export default async function ClientsPage(props: { searchParams: Promise<{ q?: string | string[] }> }) {
  const user = await requirePage("clients");
  const today = todayInSydney();
  // No database yet: made-up records stand in for the company's real ones, with no money for roles
  // that don't see it.
  return <ClientsView data={dataFor(user.role, sampleData(today))} role={user.role} today={today} query={cleanQuery((await props?.searchParams)?.q)} />;
}
