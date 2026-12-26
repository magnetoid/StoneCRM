import type { Metadata } from "next";
import rules from "../../../rules/cemetery-rules.json" with { type: "json" };
import { requirePage } from "../../lib/auth/guard.ts";
import { dataFor } from "../../lib/crm/dashboard.ts";
import { sampleData } from "../../../scripts/demo/sample.ts";
import { todayInSydney } from "../../lib/crm/today.ts";
import { CemeteriesView } from "./cemeteries-view";

export const metadata: Metadata = { title: "Cemeteries" };

// The sample is counted back from today in Sydney, so it always looks current.
export const dynamic = "force-dynamic";

export default async function CemeteriesPage() {
  const user = await requirePage("cemeteries");
  const today = todayInSydney();
  // No database yet: made-up records stand in for the company's real ones, with no money for roles
  // that don't see it.
  return <CemeteriesView data={dataFor(user.role, sampleData(today))} ruleBooks={rules.cemeteries.map((c) => ({ id: c.id, name: c.name }))} role={user.role} today={today} />;
}
