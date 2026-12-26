import type { Metadata } from "next";
import { requirePage } from "../../lib/auth/guard.ts";
import { dataFor } from "../../lib/crm/dashboard.ts";
import { cleanQuery } from "../../lib/crm/match.ts";
import { isJobFilter } from "../../lib/crm/pages.ts";
import { loadCrm } from "../../lib/crm/load.ts";
import { getDb } from "../../lib/db/index.ts";
import { todayInSydney } from "../../lib/crm/today.ts";
import { JobsView } from "./jobs-view";

export const metadata: Metadata = { title: "Jobs" };

// Read from the database on every request; days are counted from today in Sydney.
export const dynamic = "force-dynamic";

export default async function JobsPage(props: { searchParams: Promise<{ stage?: string | string[]; q?: string | string[] }> }) {
  const user = await requirePage("jobs");
  const today = todayInSydney();
  // `/jobs?stage=customs` narrows the list to one stage of the line; anything else shows every job.
  // Tests open the page with no props at all, so read them defensively.
  const { stage, q } = (await props?.searchParams) ?? {};
  const db = getDb();
  const crm = await loadCrm(db);
  // No money (prices or payments) for roles that don't see it.
  return <JobsView data={dataFor(user.role, crm)} role={user.role} today={today} stage={isJobFilter(stage) ? stage : undefined} query={cleanQuery(q)} />;
}
