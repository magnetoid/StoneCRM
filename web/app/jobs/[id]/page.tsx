import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requirePage } from "../../../lib/auth/guard.ts";
import { can } from "../../../lib/auth/roles.ts";
import { dataFor } from "../../../lib/crm/dashboard.ts";
import { clientSlug, jobPage } from "../../../lib/crm/job-page.ts";
import { sampleData, sampleStock } from "../../../lib/crm/sample.ts";
import { sampleDetail } from "../../../lib/crm/sample-detail.ts";
import { todayInSydney } from "../../../lib/crm/today.ts";
import { JobView } from "./job-view";

export const metadata: Metadata = { title: "Job" };

// The sample is counted back from today in Sydney, so it always looks current.
export const dynamic = "force-dynamic";

export default async function JobPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePage("jobs");
  const { id } = await params;
  const today = todayInSydney();
  // No database yet: a made-up job, with no money for roles that don't see it.
  const page = jobPage(dataFor(user.role, sampleData(today)), id, today);
  if (!page) notFound();
  return (
    <JobView
      page={page}
      detail={sampleDetail(page.job, sampleStock())}
      role={user.role}
      today={today}
      clientHref={can(user.role, "clients") ? `/clients/${clientSlug(page.job.family)}` : undefined}
      containerHref={can(user.role, "containers") && page.job.container !== undefined ? `/containers?container=${page.job.container}#container` : undefined}
    />
  );
}
