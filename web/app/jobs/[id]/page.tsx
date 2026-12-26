import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requirePage } from "../../../lib/auth/guard.ts";
import { can } from "../../../lib/auth/roles.ts";
import { dataFor } from "../../../lib/crm/dashboard.ts";
import { jobPage } from "../../../lib/crm/job-page.ts";
import { loadCrm, loadJobDetail } from "../../../lib/crm/load.ts";
import { getDb } from "../../../lib/db/index.ts";
import { todayInSydney } from "../../../lib/crm/today.ts";
import { JobView } from "./job-view";

export const metadata: Metadata = { title: "Job" };

// Read from the database on every request; days are counted from today in Sydney.
export const dynamic = "force-dynamic";

export default async function JobPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requirePage("jobs");
  const { id } = await params;
  const today = todayInSydney();
  const db = getDb();
  const [crm, detail] = await Promise.all([loadCrm(db), loadJobDetail(db, id)]);
  // No money (prices or payments) for roles that don't see it.
  const page = jobPage(dataFor(user.role, crm), id, today);
  if (!page || !detail) notFound();
  return (
    <JobView
      page={page}
      detail={detail}
      role={user.role}
      today={today}
      clientHref={can(user.role, "clients") ? `/clients/${page.job.clientId}` : undefined}
      containerHref={can(user.role, "containers") && page.job.container !== undefined ? `/containers?container=${page.job.container}#container` : undefined}
    />
  );
}
