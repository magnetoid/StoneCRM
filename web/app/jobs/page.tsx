import type { Metadata } from "next";
import { requirePage } from "../../lib/auth/guard.ts";
import { dataFor } from "../../lib/crm/dashboard.ts";
import { isJobFilter } from "../../lib/crm/pages.ts";
import { sampleData } from "../../lib/crm/sample.ts";
import { todayInSydney } from "../../lib/crm/today.ts";
import { JobsView } from "./jobs-view";

export const metadata: Metadata = { title: "Jobs" };

// The sample is counted back from today in Sydney, so it always looks current.
export const dynamic = "force-dynamic";

export default async function JobsPage(props: { searchParams: Promise<{ stage?: string | string[] }> }) {
  const user = await requirePage("jobs");
  const today = todayInSydney();
  // `/jobs?stage=customs` narrows the list to one stage of the line; anything else shows every job.
  // Tests open the page with no props at all, so read them defensively.
  const stage = (await props?.searchParams)?.stage;
  // No database yet: made-up records stand in for the company's real ones, with no money for roles
  // that don't see it.
  return <JobsView data={dataFor(user.role, sampleData(today))} role={user.role} today={today} stage={isJobFilter(stage) ? stage : undefined} />;
}
